package models

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestTemporalOverviewUndatedAndNegativeSamplings(t *testing.T) {
	data, err := json.Marshal([]TemporalOverviewItem{
		{SamplingsCount: 2, OccurrencesCount: 3},
		{Year: 2024, SamplingsCount: 1},
	})
	require.NoError(t, err)
	require.JSONEq(t, `[
 {"samplings_count":2,"occurrences_count":3},
 {"year":2024,"samplings_count":1,"occurrences_count":0}
 ]`, string(data))
}
