package services

import (
	"context"
	"net/http"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lsdch/biome/db"
	"github.com/lsdch/biome/lib/app_errors"
	"github.com/lsdch/biome/models"
	"github.com/stretchr/testify/require"
)

func TestValidateOccurrenceBatch(t *testing.T) {
	_, err := validateOccurrenceBatch(nil)
	require.Error(t, err)

	inputs := make([]models.OccurrenceInput, 2)
	first, second := uuid.New(), uuid.New()
	inputs[0].Identification.TaxonID = first
	inputs[1].Identification.TaxonID = second
	ids, err := validateOccurrenceBatch(inputs)
	require.NoError(t, err)
	require.Equal(t, []uuid.UUID{first, second}, ids)

	inputs[1].Identification.TaxonID = first
	inputs[1].Identification.Confer = true
	inputs[1].Identification.Addendum = models.NewOptional("form A")
	_, err = validateOccurrenceBatch(inputs)
	require.Error(t, err)
	require.Equal(t, http.StatusConflict, app_errors.AsAppError(err).GetStatus())
}

func TestCheckSamplingTaxaConcurrentCreation(t *testing.T) {
	dsn := os.Getenv("BIOME_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("BIOME_TEST_DATABASE_URL is required")
	}
	ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
	defer cancel()
	cfg, err := pgxpool.ParseConfig(dsn)
	require.NoError(t, err)
	schema := pgx.Identifier{"occurrence_test_" + uuid.NewString()}.Sanitize()
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	cfg.MaxConns = 3
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	require.NoError(t, err)
	defer pool.Close()
	_, err = pool.Exec(ctx, "CREATE SCHEMA "+schema)
	require.NoError(t, err)
	defer func() {
		_, err := pool.Exec(t.Context(), "DROP SCHEMA "+schema+" CASCADE")
		require.NoError(t, err)
	}()
	_, err = pool.Exec(ctx, `
 CREATE TABLE samplings (id uuid PRIMARY KEY);
 CREATE TABLE occurrences (sampling_id uuid REFERENCES samplings(id), taxon_id uuid);`)
	require.NoError(t, err)
	sampling, other, taxon := uuid.New(), uuid.New(), uuid.New()
	_, err = pool.Exec(ctx, "INSERT INTO samplings VALUES ($1), ($2)", sampling, other)
	require.NoError(t, err)
	database := db.NewDB(pool)
	check := func(id uuid.UUID, taxa ...uuid.UUID) error {
		return database.WithTx(ctx, func(tx *db.Tx) error { return checkSamplingTaxa(ctx, tx, id, taxa) })
	}
	require.ErrorIs(t, check(uuid.New(), taxon), pgx.ErrNoRows)

	pending := make(chan error, 1)
	err = database.WithTx(ctx, func(tx *db.Tx) error {
		if err := checkSamplingTaxa(ctx, tx, sampling, []uuid.UUID{taxon}); err != nil {
			return err
		}
		var pid int32
		if err := tx.QueryRow(ctx, "INSERT INTO occurrences VALUES ($1, $2) RETURNING pg_backend_pid()", sampling, taxon).Scan(&pid); err != nil {
			return err
		}
		go func() { pending <- check(sampling, uuid.New(), taxon) }()
		// Commit only once the competing batch is waiting for this transaction.
		for {
			var blocked bool
			err := pool.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid)))", pid).Scan(&blocked)
			if err != nil || blocked {
				return err
			}
			time.Sleep(10 * time.Millisecond)
		}
	})
	require.NoError(t, err)
	err = <-pending
	require.Error(t, err)
	require.Equal(t, http.StatusConflict, app_errors.AsAppError(err).GetStatus())
	require.NoError(t, check(other, taxon))
	require.NoError(t, check(sampling, uuid.New()))
}
