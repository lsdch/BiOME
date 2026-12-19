package services

import (
	"testing"

	"github.com/lsdch/biome/models"
	"github.com/stretchr/testify/require"
)

func TestValidateOccurrenceBatch(t *testing.T) {
	require.Error(t, validateOccurrenceBatch(nil))
	require.Error(t, validateOccurrenceBatch([]models.OccurrenceInput{}))
	require.NoError(t, validateOccurrenceBatch(make([]models.OccurrenceInput, 1)))
	require.NoError(t, validateOccurrenceBatch(make([]models.OccurrenceInput, 2)))
}
