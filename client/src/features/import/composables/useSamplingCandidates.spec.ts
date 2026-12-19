import { expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { initialModel } from '@/models/sampling'
import {
  compareSamplingDistance,
  groupSamplingPositions,
  useSamplingCandidates
} from './useSamplingCandidates'

const station = {
  site: { name: 'Station' },
  coordinates: { latitude: 48, longitude: 2, precision: 0 },
  altitude: 0
}
const samplings = [
  { ...station, id: 'far', h3_cell: 'a', distance_meters: 30 },
  { ...station, id: 'near', h3_cell: 'a', distance_meters: 10 },
  { ...station, id: 'other', h3_cell: 'b', distance_meters: 20 }
]

vi.mock('@/features/cartography/composables/useNearbySamplings', () => ({
  useNearbySamplings() {
    const proximityRadius = ref(25)
    return {
      proximityRadius,
      nearbyCells: ref([]),
      nearbyOccurrences: ref(
        samplings.map((s) => ({
          ...s,
          occurrences: s.id === 'near' ? [] : [{ identification: { taxon: { id: s.id } } }]
        }))
      ),
      nearbySamplingCells: ref(new Set()),
      nearbySelectionLoading: ref(false),
      showProximityProgress: ref(false),
      nearbySamplings: computed(() =>
        samplings.filter((s) => s.distance_meters <= proximityRadius.value)
      ),
      samplingsInCell: (cell: string) => samplings.filter((s) => s.h3_cell === cell)
    }
  }
}))

function setup(taxa: { id: string }[] = []) {
  const scope = effectScope()
  const model = ref(initialModel())
  const selectCell = vi.fn()
  const state = scope.run(() => useSamplingCandidates(model, selectCell, () => taxa))!
  function select(cell: string, source?: 'programmatic') {
    state.map.selection = {
      type: 'marker',
      source,
      info: { object: { h3_index: cell, samplings_count: cell === 'a' ? 2 : 1 } }
    } as typeof state.map.selection
  }
  selectCell.mockImplementation((cell?: string) => {
    if (cell) select(cell, 'programmatic')
    else state.map.selection = undefined
  })
  return { ...state, select, model, scope }
}

it('matches individual cells and clusters with a matching member beyond the radius', ({
  onTestFinished
}) => {
  const { map, scope } = setup([{ id: 'far' }, { id: 'other' }])
  onTestFinished(() => scope.stop())
  expect(map.matchingCells).toEqual(new Set(['a', 'b']))
})

it('breaks equal distance ties by ID', () => {
  const rows = [
    { id: 'z', distance_meters: 4 },
    { id: 'a', distance_meters: 4 },
    { id: 'b', distance_meters: 1 }
  ]
  expect(rows.toSorted(compareSamplingDistance).map((row) => row.id)).toEqual(['b', 'a', 'z'])
})

it('groups identical positions but keeps different names, altitudes and precision separate', () => {
  const options = groupSamplingPositions([
    station,
    { ...station },
    { ...station, altitude: undefined },
    { ...station, site: { name: 'Other' } },
    { ...station, coordinates: { ...station.coordinates, precision: 5 } }
  ])
  expect(options.map((o) => o.count)).toEqual([2, 1, 1, 1])
})

it('uses all positions in a cluster while filtering the autocomplete by radius', async ({
  onTestFinished
}) => {
  const { map, candidates, select, scope } = setup()
  onTestFinished(() => scope.stop())
  select('a')
  await nextTick()
  expect(candidates.clusterSamplings.map((s) => s.id)).toEqual(['near'])
  expect(candidates.positionOptions[0]?.count).toBe(2)
  map.proximityRadius = 30
  expect(candidates.clusterSamplings.map((s) => s.id)).toEqual(['near', 'far'])
  candidates.selectedSamplingId = 'far'
  await nextTick()
  expect(candidates.clusterFilter).toBe(true)
  expect(candidates.selectedSampling?.id).toBe('far')
  expect(candidates.positionOptions[0]?.count).toBe(1)
})

it('clears the cluster filter when changing cells and clears the map on deselection', async ({
  onTestFinished
}) => {
  const { map, candidates, select, actions, scope } = setup()
  onTestFinished(() => scope.stop())
  select('a')
  await nextTick()
  candidates.selectedSamplingId = 'near'
  actions.browseCluster()
  expect(candidates.selectedSamplingId).toBeNull()
  candidates.selectedSamplingId = 'other'
  await nextTick()
  expect(candidates.clusterFilter).toBe(false)
  expect(candidates.selectedCell?.info.object?.h3_index).toBe('b')
  candidates.selectedSamplingId = null
  expect(map.selection).toBeUndefined()
})

it('copies a single position independently and preserves unrelated draft fields', async ({
  onTestFinished
}) => {
  const { model, candidates, select, actions, scope } = setup()
  onTestFinished(() => scope.stop())
  model.value.comments = 'Keep'
  select('b')
  await nextTick()
  expect(candidates.selectedSamplingId).toBe('other')
  actions.copyPosition(candidates.positionOptions[0]!.source)
  expect(model.value).toMatchObject({ ...station, comments: 'Keep' })
  model.value.coordinates.latitude = 42
  expect(station.coordinates.latitude).toBe(48)
})
