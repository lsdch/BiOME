import type { OccurrencesService, SamplingsService } from '@/api'
import {
  createOccurrencesAtSamplingMutation,
  createOccurrencesMutation,
  createSamplingMutation,
  getDatasetByIdQueryKey,
  listAccessPointsQueryKey,
  listCollectionNamesQueryKey,
  listCountriesSummaryQueryKey,
  listDatasetsQueryKey,
  listOccurrencesQueryKey,
  listSamplingsWithOccurrencesQueryKey,
  listSamplingYearsQueryKey,
  loadOccurrencesForDatasetQueryKey,
  occurrencesTaxaOverviewQueryKey
} from '@/api/gen/@tanstack/vue-query.gen'
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/vue-query'
import { computed, shallowRef } from 'vue'
import type { CreationResult, Submission } from '../models/occurrenceDraft'

// These Hey API keys require a cell, resolution or coordinates. Match every parameter combination.
const spatialQueries = [
  'listSamplingsH3',
  'listOccurrencesH3',
  'listSamplingsWithOccurrencesAtCell',
  'listOccurringTaxaAtCell',
  'listOccurrencesAtProximity',
  'listSamplingsAtProximity',
  'listSamplingsH3AtProximity'
] satisfies (keyof typeof OccurrencesService | keyof typeof SamplingsService)[]

export function useOccurrenceCreation() {
  const client = useQueryClient()
  const sampling = useMutation(createSamplingMutation())
  const batch = useMutation(createOccurrencesMutation())
  const atSampling = useMutation(createOccurrencesAtSamplingMutation())
  const isPending = computed(
    () => sampling.isPending.value || batch.isPending.value || atSampling.isPending.value
  )
  const result = shallowRef<CreationResult>()

  function invalidate({ draft }: Submission) {
    const keys: QueryKey[] = [
      listSamplingsWithOccurrencesQueryKey(),
      listCountriesSummaryQueryKey(),
      ...spatialQueries.map((_id) => [{ _id }])
    ]
    if ('sampling' in draft) {
      keys.push(listSamplingYearsQueryKey())
      if (draft.sampling.access_points?.length) keys.push(listAccessPointsQueryKey())
    }
    if (draft.occurrences.length) {
      keys.push(listOccurrencesQueryKey(), occurrencesTaxaOverviewQueryKey())
      if (draft.occurrences.some((o) => o.collections?.length))
        keys.push(listCollectionNamesQueryKey())
      const datasets = new Set(draft.occurrences.flatMap((o) => o.datasets ?? []))
      if (datasets.size) keys.push(listDatasetsQueryKey())
      for (const ulid of datasets) {
        const path = { ulid }
        keys.push(getDatasetByIdQueryKey({ path }), loadOccurrencesForDatasetQueryKey({ path }))
      }
    }
    // Refresh active queries in the background so the result page can open immediately.
    for (const queryKey of keys) void client.invalidateQueries({ queryKey })
  }

  async function create(submission: Submission) {
    const { draft, existingSampling } = submission
    const { occurrences } = draft
    if (existingSampling) {
      const data = await atSampling.mutateAsync({
        path: { id: draft.samplingId },
        body: occurrences
      })
      result.value = { sampling: existingSampling, occurrences: data, isExistingSampling: true }
    } else if (occurrences.length === 0) {
      // An empty list records a negative sampling. The batch endpoints require at least one occurrence.
      const data = await sampling.mutateAsync({ body: draft.sampling })
      result.value = { sampling: data, occurrences: [], isExistingSampling: false }
    } else {
      // Every occurrence in the batch carries the same newly created sampling.
      const data = await batch.mutateAsync({ body: draft })
      result.value = { sampling: data[0]!.sampling, occurrences: data, isExistingSampling: false }
    }
    invalidate(submission)
  }

  return { create, isPending, result }
}
