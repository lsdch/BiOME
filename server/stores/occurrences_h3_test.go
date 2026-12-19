package stores

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/lsdch/biome/db"
	"github.com/stretchr/testify/require"
)

type h3QueryRecorder struct {
	db.Querier
	sql string
}

func (q *h3QueryRecorder) Query(_ context.Context, sql string, _ ...any) (pgx.Rows, error) {
	q.sql = sql
	return nil, errors.New("query recorded")
}

func TestSamplingsH3IncludesSamplingsWithoutOccurrences(t *testing.T) {
	q := &h3QueryRecorder{}
	_, err := NewOccurrenceStore().ListSamplingsH3(t.Context(), q, 2, ListSamplingsParams{})
	require.ErrorContains(t, err, "query recorded")
	require.Contains(t, q.sql, "LEFT JOIN public.occurrences")
	require.Contains(t, q.sql, "COUNT(DISTINCT samplings.id)")
	require.Contains(t, q.sql, "COUNT(DISTINCT occurrences.id)")
}
