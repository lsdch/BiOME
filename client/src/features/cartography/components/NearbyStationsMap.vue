<template>
  <DeckGlMap
    ref="map"
    :zoom="0.1"
    :min-zoom="0.1"
    :pinMarkers="pinMarker ? [pinMarker] : undefined"
    :marker-layers="proximityRadius ? markerLayers : undefined"
    :auto-fit="proximityRadius || item?.coordinates?.precision"
    @drag-pin="(_index, { latitude, longitude }) => setCoordinates(latitude, longitude)"
    @selection-change="(s) => (selection = s)"
  >
    <template #legend v-if="highlightedCells && markerLayers.some((layer) => layer.data?.length)">
      <div class="marker-legend bg-surface rounded elevation-1 px-2 py-1 text-label-small">
        <div v-for="layer in markerLayers" :key="layer.id" class="d-flex align-center ga-2">
          <span
            class="marker-dot rounded-circle"
            :style="{ backgroundColor: layer.config.fillColor, borderColor: layer.config.color }"
          />
          {{ layer.name }}
        </div>
      </div>
    </template>
    <template #popup="{ selection }" v-if="!noPopups">
      <SiteClusterPopup
        v-if="selection.type === 'marker' && !!selection.info.object"
        :data="selection.info.object"
        :resolution="12"
        :params="selection.params"
      >
        <template #append-item v-if="'distance_meters' in selection.info.object">
          <v-divider />
          <v-list-item title="Distance" prepend-icon="mdi-ruler" class="text-muted">
            <template #append>
              <DistanceDisplay :distance="selection.info.object.distance_meters" />
            </template>
          </v-list-item>
        </template>
      </SiteClusterPopup>
    </template>
  </DeckGlMap>
</template>

<script setup lang="ts" generic="Item extends DeepPartial<ItemWithCoordinates>">
import type { H3CellWithRichness, H3CellWithRichnessAndDistance } from '@/api/adapters.ts'
import { DistanceDisplay } from '@/components/toolkit/ui/DistanceDisplay.tsx'
import { circle } from '@turf/turf'
import { cellToLatLng } from 'h3-js'
import type { GeoJSONSource, MarkerOptions } from 'maplibre-gl'
import { computed, useTemplateRef, watch } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'
import type { MarkerSelectionInfo } from '../composables/marker-selection'
import { Coordinates, ItemWithCoordinates } from '../coordinates'
import DeckGlMap from './DeckGlMap.vue'
import { makeMarkerLayer, markerLayerFromSpec, PinMarker } from './layers-manager/map-layers'
import SiteClusterPopup from './popups/MultiSamplingsPopup.vue'

const item = defineModel<Item>('item')
const selection = defineModel<
  | MarkerSelectionInfo<H3CellWithRichnessAndDistance, H3CellWithRichness, PinMarker<Item>>
  | undefined
>('selection', { default: undefined })

const {
  markerOptions,
  noPopups,
  nearbyCells,
  nearbySamplingCells,
  highlightedCells,
  proximityRadius
} = defineProps<{
  markerOptions?: MarkerOptions
  noPopups?: boolean
  nearbyCells?: H3CellWithRichnessAndDistance[]
  nearbySamplingCells: ReadonlySet<string>
  highlightedCells?: ReadonlySet<string>
  proximityRadius: number
}>()

function setCoordinates(latitude: number, longitude: number) {
  if (!item.value || markerOptions?.draggable === false) return

  item.value.coordinates = {
    latitude,
    longitude,
    precision: item.value.coordinates?.precision
  }
}

const map = useTemplateRef<ComponentExposed<typeof DeckGlMap<Item, CellMarker>>>('map')

const proximityCircle = computed(() => {
  const coordinates = item.value?.coordinates
  const radius = proximityRadius
  if (!radius || !Coordinates.isValidCoordinates(coordinates)) return

  return circle([coordinates.longitude, coordinates.latitude], radius, {
    steps: 64,
    units: 'meters'
  })
})

// The initial circle can be computed before the map is ready to accept a GeoJSON source.
watch(
  [() => (map.value?.ready ? map.value.instance : undefined), proximityCircle],
  ([instance, geometry]) => {
    if (!instance) return

    const sourceId = 'proximity-radius'
    const layerId = 'proximity-radius-outline'
    const source = instance.getSource<GeoJSONSource>(sourceId)

    if (!geometry) {
      if (instance.getLayer(layerId)) instance.removeLayer(layerId)
      if (source) instance.removeSource(sourceId)
      return
    }

    if (source) {
      source.setData(geometry)
      return
    }

    instance.addSource(sourceId, { type: 'geojson', data: geometry })
    instance.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      paint: {
        'line-color': '#068DB1',
        'line-width': 3,
        'line-dasharray': [1, 1]
      }
    })
  }
)

const pinMarker = computed<PinMarker<Item> | undefined>(() =>
  item.value && Coordinates.isValidCoordinates(item.value.coordinates)
    ? {
        data: item.value,
        coordinates: item.value.coordinates,
        options: markerOptions
      }
    : undefined
)

type CellMarker = H3CellWithRichnessAndDistance & {
  coordinates: Coordinates
}

const proximalMarkersSpec = makeMarkerLayer('Proximal sites', { ready: true })
const proximalMarkers = computed(() => {
  return markerLayerFromSpec(
    proximalMarkersSpec,
    (proximityRadius > 0 ? nearbyCells : undefined)
      ?.filter(
        ({ distance_meters, h3_index }) =>
          distance_meters <= proximityRadius || nearbySamplingCells.has(h3_index)
      )
      .map<CellMarker>((cell) => {
        const [latitude, longitude] = cellToLatLng(cell.h3_index)
        return {
          coordinates: { latitude, longitude },
          ...cell
        }
      }) ?? [],
    {
      radius: (item) => item.occurrences_count,
      getText: (item) => (item.occurrences_count > 1 ? `${item.occurrences_count}` : ''),
      getPosition: (item) => [item.coordinates.longitude, item.coordinates.latitude]
    }
  )
})

const highlightedLayerId = crypto.randomUUID()
const markerLayers = computed(() => {
  const layer = proximalMarkers.value
  if (!highlightedCells) return [layer]

  const regular: CellMarker[] = []
  const highlighted: CellMarker[] = []
  for (const marker of layer.data ?? []) {
    if (highlightedCells.has(marker.h3_index)) highlighted.push(marker)
    else regular.push(marker)
  }

  return [
    {
      ...layer,
      name: 'No matching taxon',
      data: regular,
      config: { ...layer.config, color: '#1565C0', fillColor: '#1565C099' }
    },
    {
      ...layer,
      id: highlightedLayerId,
      name: 'At least one selected taxon',
      data: highlighted,
      config: { ...layer.config, color: '#BF360C', fillColor: '#E65100D9' }
    }
  ]
})

// Changing the search radius can remove the selected cell from the visible layer.
watch(proximalMarkers, ({ data }) => {
  const marker = selection.value
  if (
    marker?.type === 'marker' &&
    !data?.some(({ h3_index }) => h3_index === marker.info.object?.h3_index)
  ) {
    map.value?.setSelection(undefined)
  }
})

function selectCell(cell?: string) {
  const layer = proximalMarkers.value
  const index = layer.data?.findIndex(({ h3_index }) => h3_index === cell) ?? -1
  const marker = layer.data?.[index]
  map.value?.setSelection(
    marker
      ? {
          type: 'marker',
          source: 'programmatic',
          info: {
            object: marker,
            index,
            picked: true,
            x: 0,
            y: 0,
            pixelRatio: 1,
            color: null,
            layer: null
          },
          coordinates: marker.coordinates,
          params: layer.filters,
          resolution: layer.resolution
        }
      : undefined
  )
}

defineExpose({ selectCell })
</script>

<style scoped>
.marker-legend {
  pointer-events: none;
  opacity: 0.9;
}

.marker-dot {
  width: 10px;
  height: 10px;
  border: 1px solid;
}
</style>
