import {
  listOccurrencesAtProximityOptions,
  listSamplingsH3AtProximityOptions
} from '@/api/gen/@tanstack/vue-query.gen'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { Coordinates, type MaybeCoordinates } from '../coordinates'

export function useNearbySamplings(
  coordinates: () => MaybeCoordinates | undefined,
  excludeIds?: () => UUID[] | undefined
) {
  const proximityRadius = ref(1_000)

  const hasValidCoordinates = computed(() => Coordinates.isValidCoordinates(coordinates()))

  const { data: nearbyCells, isPending } = useQuery(
    computed(() => ({
      enabled: hasValidCoordinates.value,
      ...listSamplingsH3AtProximityOptions({
        query: {
          latitude: coordinates()?.latitude ?? 0,
          longitude: coordinates()?.longitude ?? 0,
          radius_meters: 100_000,
          exclude_ids: excludeIds?.()
        }
      })
    }))
  )

  const { data: nearbyOccurrences, isFetching: nearbySamplingsLoading } = useQuery(
    computed(() => ({
      enabled: hasValidCoordinates.value,
      ...listOccurrencesAtProximityOptions({
        query: {
          latitude: coordinates()?.latitude ?? 0,
          longitude: coordinates()?.longitude ?? 0,
          radius_meters: 100_000,
          exclude_ids: excludeIds?.()
        }
      })
    }))
  )

  const nearbySamplings = computed(() =>
    hasValidCoordinates.value && proximityRadius.value > 0
      ? (nearbyOccurrences.value ?? []).filter(
          ({ distance_meters }) => distance_meters <= proximityRadius.value
        )
      : []
  )
  const nearbySamplingCells = computed(
    () => new Set(nearbySamplings.value.map(({ h3_cell }) => h3_cell))
  )

  const nearbySelectionLoading = computed(
    () => hasValidCoordinates.value && (isPending.value || nearbySamplingsLoading.value)
  )

  // Cluster markers use the full proximity query, before applying the slider radius.
  function samplingsInCell(cell: string) {
    if (!hasValidCoordinates.value) return []
    return nearbyOccurrences.value?.filter(({ h3_cell }) => h3_cell === cell) ?? []
  }

  const nearbyDialogDisabled = computed(
    () =>
      !hasValidCoordinates.value || nearbyCells.value?.length === 0 || proximityRadius.value === 0
  )

  return {
    proximityRadius,
    nearbyCells,
    nearbyOccurrences,
    nearbySamplings,
    nearbySamplingCells,
    nearbySelectionLoading,
    nearbyDialogDisabled,
    samplingsInCell,
    showProximityProgress: computed(() => hasValidCoordinates.value && isPending.value)
  }
}
