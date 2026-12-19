import { getGeoapifyStatusOptions, reverseGeocodeOptions } from '@/api/gen/@tanstack/vue-query.gen'
import { Coordinates, MaybeCoordinates } from '@/features/cartography/coordinates'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { defineStore } from 'pinia'
import { computed, MaybeRef, unref, watch } from 'vue'

export const useGeoapify = defineStore('geoapify', () => {
  const client = useQueryClient()

  const {
    data: status,
    error,
    isPending: statusPending
  } = useQuery({
    ...getGeoapifyStatusOptions(),
    gcTime: Infinity
  })

  const isAvailable = computed(() => !!status.value?.available)

  function reverseGeocodeQuery(
    coords: MaybeRef<MaybeCoordinates>,
    options?: { enabled?: MaybeRef<boolean>; staleTime?: number }
  ) {
    const q = useQuery(
      computed(() => ({
        enabled:
          isAvailable.value &&
          Coordinates.isValidCoordinates(unref(coords)) &&
          (unref(options?.enabled) ?? true),

        staleTime: options?.staleTime,
        ...reverseGeocodeOptions({
          query: { latitude: unref(coords).latitude, longitude: unref(coords).longitude }
        })
      }))
    )

    // Update API usage
    watch(q.isFetching, (fetching, wasFetching) => {
      if (!fetching && wasFetching) {
        client.invalidateQueries({
          queryKey: getGeoapifyStatusOptions().queryKey
        })
      }
    })
    return q
  }

  watch(error, (err) => {
    console.error('Failed to get Geoapify status', err)
  })

  return { status, statusPending, reverseGeocodeQuery }
})
