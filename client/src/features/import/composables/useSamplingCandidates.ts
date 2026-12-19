import type { H3CellWithRichness, H3CellWithRichnessAndDistance, Sampling } from '@/api'
import type { PinMarker } from '@/features/cartography/components/layers-manager/map-layers'
import type { MarkerSelectionInfo } from '@/features/cartography/composables/marker-selection'
import { useNearbySamplings } from '@/features/cartography/composables/useNearbySamplings'
import type { SamplingModel } from '@/models/sampling'
import { computed, reactive, ref, shallowRef, watch, type Ref } from 'vue'

export type PositionSource = Pick<Sampling, 'site' | 'coordinates' | 'altitude'>

type DistanceCandidate = { id: string; distance_meters: number }

export function compareSamplingDistance(a: DistanceCandidate, b: DistanceCandidate) {
  return a.distance_meters - b.distance_meters || a.id.localeCompare(b.id)
}

// Group samplings only when copying either one would populate exactly the same fields.
export function groupSamplingPositions(sources: PositionSource[]) {
  const positions = new Map<string, { key: string; source: PositionSource; count: number }>()
  for (const source of sources) {
    const { latitude, longitude, precision } = source.coordinates
    const key = JSON.stringify([source.site.name, latitude, longitude, precision, source.altitude])
    const position = positions.get(key)
    if (position) {
      position.count++
    } else {
      positions.set(key, { key, source, count: 1 })
    }
  }
  return [...positions.values()]
}

export function useSamplingCandidates(
  sampling: Ref<SamplingModel>,
  selectCell: (cell?: string) => void,
  selectedTaxa: () => readonly { id: string }[]
) {
  const selection = shallowRef<
    | MarkerSelectionInfo<
        H3CellWithRichnessAndDistance,
        H3CellWithRichness,
        PinMarker<SamplingModel>
      >
    | undefined
  >(undefined)

  const {
    proximityRadius,
    nearbyCells,
    nearbyOccurrences,
    nearbySamplings: samplingsWithinRadius,
    nearbySamplingCells,
    nearbySelectionLoading,
    samplingsInCell,
    showProximityProgress
  } = useNearbySamplings(() => sampling.value.coordinates)

  // A visible cluster can include samplings beyond the slider radius.
  const matchingCells = computed(() => {
    const ids = new Set(selectedTaxa().map(({ id }) => id))
    const cells = new Set<string>()
    if (ids.size) {
      for (const { h3_cell, occurrences } of nearbyOccurrences.value ?? []) {
        if (occurrences?.some(({ identification }) => ids.has(identification.taxon.id))) {
          cells.add(h3_cell)
        }
      }
    }
    return cells
  })

  const nearbySamplings = computed(() =>
    samplingsWithinRadius.value.toSorted(compareSamplingDistance)
  )
  const selectedCell = computed(() =>
    selection.value?.type === 'marker' ? selection.value : undefined
  )
  const selectedCellData = computed(() => selectedCell.value?.info.object)
  const isCluster = computed(() => (selectedCellData.value?.samplings_count ?? 0) > 1)
  const clusterSamplings = computed(() =>
    nearbySamplings.value.filter(({ h3_cell }) => h3_cell === selectedCellData.value?.h3_index)
  )
  const clusterFilter = ref(false)
  // A map click identifies an H3 cell. The autocomplete also identifies a specific
  // sampling, so remember its ID while the map selects the corresponding cell.
  const preferredSamplingId = ref<string>()
  const selectedSampling = computed(() => {
    if (selectedCell.value?.source === 'programmatic') {
      return clusterSamplings.value.find(({ id }) => id === preferredSamplingId.value)
    }
    if (selectedCellData.value?.samplings_count === 1) return clusterSamplings.value[0]
  })
  function browseCluster() {
    preferredSamplingId.value = undefined
    clusterFilter.value = true
  }

  // Keep the cluster filter when the user picks a member of the current cell.
  // Moving to another cell through the autocomplete clears the previous filter.
  watch(selectedCell, (marker, previousMarker) => {
    if (marker?.source !== 'programmatic') {
      if (isCluster.value) {
        browseCluster()
      } else {
        clusterFilter.value = false
      }
    } else if (marker.info.object?.h3_index !== previousMarker?.info.object?.h3_index) {
      clusterFilter.value = false
    }
  })

  const selectedSamplingId = computed({
    get: () => selectedSampling.value?.id ?? null,
    set: (id: string | null) => {
      const candidate = nearbySamplings.value.find((candidate) => candidate.id === id)
      preferredSamplingId.value = candidate?.id
      selectCell(candidate?.h3_cell)
    }
  })
  // A cluster represents the full cell, including sites outside the slider radius.
  // Use the original sampling coordinates because the marker sits at the cell center.
  const positionSources = computed(() => {
    const cell = selectedCellData.value
    return selectedSampling.value
      ? [selectedSampling.value]
      : cell && isCluster.value && !nearbySelectionLoading.value
        ? samplingsInCell(cell.h3_index)
        : []
  })

  function copyPosition(source: PositionSource) {
    sampling.value = reactive({
      ...sampling.value,
      site: { ...sampling.value.site, name: source.site.name },
      coordinates: { ...source.coordinates },
      altitude: source.altitude
    })
  }

  const positionOptions = computed(() => groupSamplingPositions(positionSources.value))

  const candidates = reactive({
    selectedSamplingId,
    clusterFilter,
    clusterSamplings,
    nearbySamplings,
    nearbySelectionLoading,
    showProximityProgress,
    positionOptions,
    selectedCell,
    selectedSampling,
    isCluster
  })
  return {
    map: reactive({ selection, nearbyCells, nearbySamplingCells, matchingCells, proximityRadius }),
    candidates,
    actions: { browseCluster, copyPosition }
  }
}

export type SamplingCandidates = ReturnType<typeof useSamplingCandidates>['candidates']
