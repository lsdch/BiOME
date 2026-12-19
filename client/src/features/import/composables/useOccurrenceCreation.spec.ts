import { OccurrencesService, type Taxon } from '@/api'
import {
  getDatasetByIdQueryKey,
  listOccurrencesAtProximityQueryKey,
  listOccurrencesInfiniteQueryKey,
  listOccurrencesH3QueryKey,
  listSamplingYearsQueryKey
} from '@/api/gen/@tanstack/vue-query.gen'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import type { Submission } from '../models/occurrenceDraft'
import { useOccurrenceCreation } from './useOccurrenceCreation'

it.each([true, false])(
  'invalidates affected queries only after success (existing sampling: %s)',
  async (existing) => {
    const client = new QueryClient()
    let creation!: ReturnType<typeof useOccurrenceCreation>
    const wrapper = mount(
      {
        setup() {
          creation = useOccurrenceCreation()
        },
        render: () => null
      },
      { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } }
    )
    const coordinates = { latitude: 48, longitude: 2 }
    const sampling = { id: 's1', coordinates, site: {}, h3_cell: 'cell' }
    const taxon: Taxon = {
      id: 't1',
      name: 'Lutra lutra',
      gbif_id: 1,
      rank: 'species',
      status: 'accepted'
    }
    const occurrences = [
      { identification: { taxon_id: taxon.id, confer: false }, datasets: ['river'] }
    ]
    const submission: Submission = existing
      ? {
          existingSampling: sampling,
          draft: { samplingId: sampling.id, occurrences },
          taxa: [taxon]
        }
      : { draft: { sampling: { coordinates, site: {} }, occurrences }, taxa: [taxon] }
    const affected = [
      listOccurrencesInfiniteQueryKey({ query: { limit: 10 } }),
      listOccurrencesH3QueryKey({ path: { resolution: 8 } }),
      listOccurrencesAtProximityQueryKey({ query: { ...coordinates, radius_meters: 300 } }),
      getDatasetByIdQueryKey({ path: { ulid: 'river' } })
    ]
    const unrelated = getDatasetByIdQueryKey({ path: { ulid: 'forest' } })
    const years = listSamplingYearsQueryKey()
    for (const key of [...affected, unrelated, years]) client.setQueryData(key, [])
    const response = {
      data: [{ id: 'o1', code: 'A', sampling, identification: { taxon, confer: false } }],
      request: new Request('http://localhost/occurrences'),
      response: new Response()
    }
    const mutation = existing
      ? vi.spyOn(OccurrencesService, 'createOccurrencesAtSampling').mockResolvedValue(response)
      : vi.spyOn(OccurrencesService, 'createOccurrences').mockResolvedValue(response)
    try {
      mutation.mockRejectedValueOnce(new Error('Rejected'))
      await expect(creation.create(submission)).rejects.toThrow('Rejected')
      for (const key of affected) expect(client.getQueryState(key)?.isInvalidated).toBe(false)
      const pending = creation.create(submission)
      expect(creation.isPending.value).toBe(true)
      await pending
      expect(creation.isPending.value).toBe(false)
      expect(creation.result.value?.isExistingSampling).toBe(existing)
      for (const key of affected) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
      expect(client.getQueryState(years)?.isInvalidated).toBe(!existing)
      expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false)
    } finally {
      mutation.mockRestore()
      wrapper.unmount()
      client.clear()
    }
  }
)
