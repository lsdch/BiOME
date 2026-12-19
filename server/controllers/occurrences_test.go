package controllers

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/gin-gonic/gin"
	"github.com/lsdch/biome/router"
	"github.com/stretchr/testify/require"
)

func TestDashboardSummaryRoute(t *testing.T) {
	r := router.New(gin.New(), "", huma.DefaultConfig("test", "1"))
	NewOccurrenceController(nil, nil).RegisterRoutes(&r)
	spec := r.API.OpenAPI()
	operation := spec.Paths["/occurrences/dashboard-summary"].Get
	body := operation.Responses["200"].Content["application/json"].Schema
	require.Equal(t, "#/components/schemas/DashboardSummary", body.Ref)
	summary := spec.Components.Schemas.Map()["DashboardSummary"]
	require.ElementsMatch(t, []string{
		"occurrences_count", "samplings_count", "taxa_count", "datasets_count", "countries_count",
	}, summary.Required)
}

func TestCreateOccurrencesRoutesAcceptNonEmptyBatches(t *testing.T) {
	r := router.New(gin.New(), "", huma.DefaultConfig("test", "1"))
	NewOccurrenceController(nil, nil).RegisterRoutes(&r)
	spec := r.API.OpenAPI()

	create := spec.Paths["/occurrences"].Post
	body := create.RequestBody.Content["application/json"].Schema
	require.Equal(t, "#/components/schemas/CreateOccurrencesBody", body.Ref)
	batch := spec.Components.Schemas.Map()["CreateOccurrencesBody"]
	require.ElementsMatch(t, []string{"sampling", "occurrences"}, batch.Required)

	atSampling := spec.Paths["/occurrences/samplings/{id}"].Post
	require.Contains(t, create.Responses, "409")
	require.Contains(t, atSampling.Responses, "409")
	for _, schema := range []*huma.Schema{
		batch.Properties["occurrences"],
		atSampling.RequestBody.Content["application/json"].Schema,
	} {
		require.Equal(t, huma.TypeArray, schema.Type)
		require.Equal(t, 1, *schema.MinItems)
		require.Equal(t, "#/components/schemas/OccurrenceInput", schema.Items.Ref)
	}

	created := create.Responses["200"].Content["application/json"].Schema
	require.Equal(t, huma.TypeArray, created.Type)
	require.Equal(t, "#/components/schemas/OccurrenceWithDetails", created.Items.Ref)

	added := atSampling.Responses["200"].Content["application/json"].Schema
	require.Equal(t, huma.TypeArray, added.Type)
	require.Equal(t, "#/components/schemas/OccurrenceWithMetadata", added.Items.Ref)
}

func TestCreateOccurrencesCalendarDates(t *testing.T) {
	_, api := humatest.New(t)
	var received *CreateOccurrencesBody
	huma.Post(api, "/occurrences", func(_ context.Context, input *BodyTransporter[CreateOccurrencesBody]) (*struct{}, error) {
		received = &input.Body
		return nil, nil
	})

	const body = `{
		"sampling":{"site":{},"coordinates":{"latitude":48,"longitude":2},"performed_on":%s},
		"occurrences":[{"identification":{"taxon_id":"11111111-1111-4111-8111-111111111111","confer":false,"identified_on":%s}}]
	}`
	const year = `{"date":{"year":2024},"precision":"year"}`
	const month = `{"date":{"year":2024,"month":2},"precision":"month"}`
	const leapDay = `{"date":{"year":2024,"month":2,"day":29},"precision":"day"}`
	for _, tc := range []struct {
		name, sampling, identification, expected string
	}{
		{"year and month", year, month, "2024-01-01"},
		{"leap day", leapDay, month, "2024-02-29"},
		{"invalid sampling day", `{"date":{"year":2024,"month":2,"day":31},"precision":"day"}`, month, ""},
		{"invalid identification day", year, `{"date":{"year":2023,"month":2,"day":29},"precision":"day"}`, ""},
		{"missing month", `{"date":{"year":2024},"precision":"month"}`, month, ""},
		{"missing day", year, `{"date":{"year":2024,"month":2},"precision":"day"}`, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			received = nil
			resp := api.Post("/occurrences", "Content-Type: application/json", strings.NewReader(fmt.Sprintf(body, tc.sampling, tc.identification)))
			if tc.expected == "" {
				require.Equal(t, http.StatusUnprocessableEntity, resp.Code, resp.Body.String())
				require.Contains(t, resp.Body.String(), "invalid calendar date")
				require.Nil(t, received)
				return
			}
			require.Equal(t, http.StatusNoContent, resp.Code, resp.Body.String())
			require.NotNil(t, received)
			require.Equal(t, tc.expected, received.Sampling.ToParams().EventDate.Time.Format("2006-01-02"))
			identified := received.Occurrences[0].Identification.IdentifiedOn.Value
			require.Equal(t, "2024-02-01", identified.Date.ToTime().Format("2006-01-02"))
			require.Equal(t, "month", string(identified.Precision))
		})
	}
}
