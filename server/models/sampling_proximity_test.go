package models

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
)

func TestProximityExcludesOnlyExplicitSamplingIDs(t *testing.T) {
	id := uuid.New()
	for _, tc := range []struct {
		name string
		ids  []uuid.UUID
		want []uuid.UUID
	}{
		{name: "omitted", want: []uuid.UUID{}},
		{name: "empty", ids: []uuid.UUID{}, want: []uuid.UUID{}},
		{name: "excluded", ids: []uuid.UUID{id}, want: []uuid.UUID{id}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			input := ListSamplingsAtProximityInput{ExcludeIds: tc.ids}
			require.Equal(t, tc.want, input.ToParams().ExcludeSamplingIds)
			require.Equal(t, tc.want, input.ToParamsH3().ExcludeSamplingIds)
		})
	}
}
