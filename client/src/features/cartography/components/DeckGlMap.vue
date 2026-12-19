<template>
  <div
    ref="mapContainer"
    id="map-container"
    class="deck-map-container fill-height"
    @mouseleave="cursorCoordinates = undefined"
  >
    <div ref="mapHost" class="deck-map"></div>

    <div class="map-control top-left">
      <div class="d-flex flex-column ga-1 screenshot-exclude">
        <layers-control
          :hexgrid
          :marker-layers
          :hasSiteMarkers="!!pinMarkers?.length"
          v-model:site-markers-visible="siteMarkersVisible"
          v-model:regions="regions"
          v-model:roads="roads"
          @toggleHexgrid="(v) => emit('toggleHexgrid', v)"
          @toggleMarkers="(index, v) => emit('toggleMarkers', index, v)"
        />
        <v-btn
          v-tooltip="{ text: 'Fit view', openDelay: 300 }"
          class="bg-white screenshot-exclude"
          color="white"
          :rounded="false"
          icon="mdi-fit-to-screen"
          :width="30"
          density="compact"
          @click="fitMapView(typeof autoFit === 'number' ? autoFit : 0)"
        />
        <v-btn
          v-tooltip="{ text: 'Toggle fullscreen', openDelay: 300 }"
          color="white"
          class="bg-white screenshot-exclude"
          :rounded="false"
          :icon="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
          :width="30"
          density="compact"
          @click="toggleFullscreen"
        />
        <v-btn
          v-tooltip="{ text: 'Screenshot', openDelay: 300 }"
          color="white"
          class="bg-white screenshot-exclude"
          :rounded="false"
          icon="mdi-camera"
          :width="30"
          density="compact"
          @click="downloadMapScreenshot()"
        />
      </div>
    </div>

    <div v-if="closable" class="map-control top-right">
      <v-btn
        title="Close"
        color="white"
        class="bg-white screenshot-exclude"
        :rounded="false"
        icon="mdi-close"
        :width="35"
        :height="35"
        density="compact"
        @click="emit('close')"
      />
    </div>

    <div class="d-flex top-right ga-2 map-control">
      <slot name="legend" />
      <div
        v-if="
          hexgrid?.active && hexgrid.colorBinding.binding !== 'constant' && !!hexgrid.data?.length
        "
      >
        <color-scale-widget
          :min="colorDomain.min"
          :max="colorDomain.max"
          :color-range="colorScale.range()"
          :binding-spec="hexgrid.colorBinding"
          :hidden="false"
        />
      </div>
    </div>

    <div class="d-flex bottom-right ga-2 map-control">
      <div v-if="cursorCoordinates" class="pointer-events-none screenshot-exclude">
        <v-card density="compact" class="pa-2 opacity-70" theme="light" rounded="0">
          <code class="text-label-small font-monospace d-block">
            <div class="d-flex justify-space-between ga-2">
              <span>Lat:</span> {{ cursorCoordinates.lat.toFixed(4) }}
            </div>
            <div class="d-flex justify-space-between ga-2">
              <span>Lng:</span> {{ cursorCoordinates.lng.toFixed(4) }}
            </div>
            <div class="d-flex justify-space-between ga-2">
              <span>Zoom:</span> {{ currentZoom.toFixed(2) }}
            </div>
          </code>
        </v-card>
      </div>
    </div>

    <div class="map-popup bottom-left">
      <div v-if="selected && !!map && !!mapContainer" class="screenshot-exclude">
        <slot name="popup" :selection="selected" :map :map-container />
      </div>
      <!-- <div v-else-if="selected?.type === 'site'">
        <slot name="pin-popup" :item="selected.info" :zoom="currentZoom" />
      </div> -->
      <!-- <div v-else-if="selected?.type === 'cluster' && selected?.info.object">
        <slot name="cluster-popup" :data="selected.info.object" :type="selected.type" />
      </div> -->
      <!-- <div
        v-else-if="
          selected?.type === 'hexagon' &&
          selected?.info.object &&
          selected.info.object.points?.length === 1
        "
      >
        <slot name="popup" :item="selected.info.object" :zoom="currentZoom" />
      </div> -->

      <!-- <div v-else-if="selected?.type === 'hexagon' && selected?.info.object">
        <slot
          name="cluster-popup"
          :data="selected.info.object"
          :resolution="selected.resolution"
          :params="selected.params"
          :type="selected.type"
        />
      </div>
      <div v-else-if="selected?.type === 'marker' && selected?.info.object">
        <slot
          name="cluster-popup"
          :data="selected.info.object"
          :resolution="12"
          :params="selected.params"
          :type="selected.type"
        />
      </div> -->
    </div>

    <div
      v-if="hoverTooltip"
      class="map-popup hex-hover-tooltip pointer-events-none"
      :style="{ left: `${hoverTooltip.x}px`, top: `${hoverTooltip.y}px` }"
    >
      <div class="hex-hover-tooltip__content text-label-small font-monospace">
        {{ hoverTooltip.text }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
const DEFAULT_MARKER_OPTIONS: GlobalMarkerOptions = {
  cluster: {
    radiusScaleFactor: 1,
    labelZoomThreshold: 8
  },
  tooltips: true
}

export default {
  name: 'DeckGlMap'
}
</script>

<script setup lang="ts" generic="PinMarkerData, MarkerData extends H3CellWithRichness">
import type { Layer } from '@deck.gl/core'
import { MapboxOverlay } from '@deck.gl/mapbox'
import {
  computedAsync,
  onKeyStroke,
  useDebounceFn,
  useFullscreen,
  useThrottleFn
} from '@vueuse/core'
import { LngLatBounds, Map, Marker, setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  watchEffect
} from 'vue'

import type { Coordinates, ItemWithCoordinates } from '@/features/cartography/coordinates'
import { useMarkerLayers } from '../composables/useMarkerLayers'
import {
  mappingFiltersToQuery,
  markerLayerFromSpec,
  type H3Cell,
  type HexgridLayer,
  type MarkerLayer,
  type PinMarker
} from './layers-manager/map-layers'

import '@deck.gl/widgets/stylesheet.css'
import * as turf from '@turf/turf'
import { useHexgridLayer, useHexgridMarkersLayer } from '../composables/hexgrid-layer'
import { MarkerSelectionInfo, useMarkerSelection } from '../composables/marker-selection'
import {
  createRegionLayers,
  createRoadsLayers,
  regionsLayerStyle,
  updateRegionsLayerVisibility,
  updateRoadsLayerVisibility
} from '../regions-overlay'
import ColorScaleWidget from './controls/ColorScaleWidget.vue'
import LayersControl from './controls/LayersControl.vue'

// import { H3CellWithRichness } from '@/api/adapters.ts'
import { H3CellWithRichness } from '@/api/adapters.ts'
import { listOccurrencesH3Options } from '@/api/gen/@tanstack/vue-query.gen.ts'
import { useQuery } from '@tanstack/vue-query'
import { Position } from 'geojson'
import { cellToLatLng } from 'h3-js'

import { toBlob } from 'html-to-image'

export type GlobalMarkerOptions = {
  cluster: {
    radiusScaleFactor: number
    labelZoomThreshold: number
  }
  tooltips?: boolean
}

// setWorkerUrl(workerUrl)

type HexData = H3CellWithRichness
// type MarkerData = HexData

// type Item = {
//   // distance_meters: number;
//   h3_index: string;
//   occurrences_count: number;
//   samplings_count: number;
// }

const mapContainer = ref<HTMLElement>()
const mapHost = ref<HTMLElement>()
const map = shallowRef<Map>()
const overlay = shallowRef<MapboxOverlay>()
const mapInitialized = ref(false)

const regions = defineModel<boolean>('regions', { default: true })
const roads = defineModel<boolean>('roads', { default: false })
watch(regions, (value) => updateRegionsLayerVisibility(map, value), { immediate: true })
watch(roads, (value) => updateRoadsLayerVisibility(map, value), { immediate: true })

const currentZoom = defineModel<number>('zoom', { default: 2 })
const {
  hexgrid,
  minZoom = 1,
  maxZoom = 18,
  autoFit = true,
  center = [0, 0],
  // zoom = 2,
  markerOptions = DEFAULT_MARKER_OPTIONS,
  ...props
} = defineProps<{
  hexgrid?: HexgridLayer<HexData>
  pinMarkers?: PinMarker<PinMarkerData>[]
  markerLayers?: MarkerLayer<MarkerData>[]
  autoFit?: boolean | number
  closable?: boolean
  center?: [number, number]
  minZoom?: number
  maxZoom?: number
  // zoom?: number
  markerOptions?: GlobalMarkerOptions
}>()

defineSlots<{
  legend?: () => unknown
  popup: (props: {
    selection: MarkerSelectionInfo<MarkerData, HexData, PinMarker<PinMarkerData>>
    map: Map
    mapContainer: HTMLElement
  }) => any
  // 'pin-popup': (props: { item: PinMarker<PinMarkerData>; zoom: number }) => any
  // 'cluster-popup': (props: {
  //   data?: HexData | MarkerData
  //   type: 'marker' | 'hexagon'
  //   resolution: number
  //   params: MappingFilters
  // }) => any
}>()

const emit = defineEmits<{
  toggleHexgrid: [active: boolean]
  toggleMarkers: [layerIndex: number, active: boolean]
  dragPin: [index: number, coords: Coordinates, marker: PinMarker<PinMarkerData>]
  selectionChange: [
    selection: MarkerSelectionInfo<MarkerData, HexData, PinMarker<PinMarkerData>> | undefined
  ]
  close: []
}>()

const cursorCoordinates = ref<{ lat: number; lng: number }>()
// const currentZoom = ref(zoom)
const hoverTooltip = ref<{ x: number; y: number; text: string }>()

const { isFullscreen, exit, toggle } = useFullscreen(mapContainer)
onKeyStroke('Escape', () => exit())
const toggleFullscreen = useThrottleFn(toggle, 150)

const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: regionsLayerStyle.glyphs,
  sources: {
    arcgisImagery: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      ],
      tileSize: 256,
      attribution:
        "Powered by <a href='https://www.esri.com/'>Esri</a> — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
    },
    openmaptiles: {
      type: 'vector',
      url: regionsLayerStyle.sources.openmaptiles.url
    }
  },
  layers: [
    {
      id: 'arcgis-imagery',
      type: 'raster',
      source: 'arcgisImagery'
    },
    ...createRegionLayers(regions.value),
    ...createRoadsLayers(false)
  ]
}

const { selected, select, highlightLayer, clear } = useMarkerSelection<
  MarkerData,
  HexData,
  PinMarker<PinMarkerData>
>()

function displaySiteRadius(site: ItemWithCoordinates) {
  if (!site.coordinates.precision) return
  const radius = site.coordinates.precision
  const c = turf.circle([site.coordinates.longitude, site.coordinates.latitude], radius, {
    steps: 64,
    units: 'meters'
  })
  map.value?.addSource(`site-radius`, {
    type: 'geojson',
    data: c
  })
  map.value?.addLayer({
    id: `site-radius`,
    type: 'fill',
    source: `site-radius`,
    paint: {
      'fill-color': 'rgba(0, 123, 255, 0.2)'
    }
  })
  map.value?.addLayer({
    id: `site-radius-outline`,
    type: 'line',
    source: `site-radius`,
    paint: {
      'line-color': '#fb8c00',
      'line-width': 2,
      'line-dasharray': [2, 2]
    }
  })
}

function removeSiteRadius(mapInstance: Map) {
  if (mapInstance.getLayer(`site-radius`)) mapInstance.removeLayer(`site-radius`)
  if (mapInstance.getLayer(`site-radius-outline`)) mapInstance.removeLayer(`site-radius-outline`)
  if (mapInstance.getSource(`site-radius`)) mapInstance.removeSource(`site-radius`)
}

watch(selected, (selection) => {
  emit('selectionChange', selection)
  if (!map.value) return
  removeSiteRadius(map.value)
  // if (selected.value?.type === 'item') displaySiteRadius(selected.value.info.object!)
  // else if (selected.value?.type === 'site') displaySiteRadius(selected.value.info)
})

const { markerDeckLayers } = useMarkerLayers<MarkerData>(
  {
    markerLayers: () => props.markerLayers ?? []
  },
  {
    currentZoom,
    hoverTooltip,
    select,
    markerOptions
  }
)

const { hexgridLayer, colorScale, colorDomain } = useHexgridLayer<HexData>(
  { hexgrid: () => hexgrid },
  {
    selected,
    select,
    currentZoom,
    hoverTooltip
  }
)

const { data: hexMarkersData } = useQuery(
  computed(() => ({
    enabled: !!hexgrid?.active && hexgrid.markers.minZoomMode !== 'never',
    ...listOccurrencesH3Options({
      query: hexgrid
        ? hexgrid.mode === 'occurrences'
          ? mappingFiltersToQuery(hexgrid.filters, 'occurrences')
          : mappingFiltersToQuery(hexgrid.filters, 'samplings')
        : {},
      path: { resolution: hexgrid?.markers.resolution ?? 12 }
    })
  }))
)

const hexMarkersLayer = computed(() => {
  if (!hexgrid || !hexgrid.active) return []

  const hexMarkers = markerLayerFromSpec(hexgrid.markers, hexMarkersData.value ?? [], {
    radius: (item: HexData) => item.occurrences_count,
    getText: (item: HexData) => {
      return item.occurrences_count > 1 ? item.occurrences_count.toString() : ''
    },
    getPosition: (item: HexData) => {
      const [lat, lng] = cellToLatLng(item.h3_index)
      return [lng, lat]
    }
  })

  const { hexMarkersLayer } = useHexgridMarkersLayer<HexData>(
    { hexgrid: () => hexgrid, markers: () => hexMarkers },
    {
      select,
      currentZoom,
      hoverTooltip,
      markerOptions: () => {
        return markerOptions
      }
    }
  )
  return hexMarkersLayer.value ?? []
})

const deckLayers = computedAsync<Layer[]>(async () => {
  console.debug('Recomputing deck layers')
  const layers = [
    hexgridLayer.value,
    ...hexMarkersLayer.value,
    ...markerDeckLayers.value,
    ...highlightLayer.value
  ].filter((layer) => layer !== undefined)
  return layers satisfies Layer[]
})

const fitSignature = computed(() => {
  const hexSignature = [hexgrid?.active].join(':')
  // hexgrid
  //   ? [
  //       hexgrid.data?.length ?? 0,
  //       hexgrid.data?.[0] ?? ''
  //       // hexgrid.data?.[0]?.coordinates.longitude ?? ''
  //     ].join(':')
  //   : 'none'

  const markerSignature = (props.markerLayers ?? [])
    .map((layer) => layer.active)
    // .map((layer) => [layer.data?.length ?? 0, layer.data?.[0]?.h3_index ?? ''].join(':'))
    .join('|')

  const markerSignatureSingle = (props.pinMarkers ?? []).length

  return [autoFit, hexSignature, markerSignature, markerSignatureSingle].join('::')
})

function computeAllPoints(): Position[] {
  const hexPoints = hexgrid?.active ? (hexgrid.data ?? []) : []
  const markerLayerPoints = (props.markerLayers ?? [])
    .filter((layer) => layer.active)
    .flatMap((layer) => layer.data ?? [])
  const singleMarkers = props.pinMarkers ?? []
  return [
    ...hexPoints.map(({ h3_index }) => {
      const [lat, lng] = cellToLatLng(h3_index)
      return [lng, lat]
    }),
    ...markerLayerPoints.map(({ h3_index }) => {
      const [lat, lng] = cellToLatLng(h3_index)
      return [lng, lat]
    }),
    ...singleMarkers.map(({ coordinates }) => [coordinates.longitude, coordinates.latitude])
  ]
}

function fitMapView(radiusMeters = 0) {
  if (autoFit === false || !map.value || !mapInitialized.value) return

  console.debug('Fitting map view to data with radius', radiusMeters)

  const points = computeAllPoints()
  if (!points.length) return

  const geojsonPoints = turf.points(points)
  const buffered =
    radiusMeters > 0 && points.length > 0
      ? turf.buffer(geojsonPoints, radiusMeters, { units: 'meters' })
      : undefined
  const [minLng, minLat, maxLng, maxLat] = turf.bbox(buffered ?? geojsonPoints)
  const bufferedBounds = new LngLatBounds([minLng, minLat], [maxLng, maxLat])
  map.value.fitBounds(bufferedBounds, {
    padding: 40,
    duration: 350,
    maxZoom: maxZoom
  })
}

function fitViewToSite({ coordinates: { latitude, longitude } }: ItemWithCoordinates) {
  map.value?.easeTo({
    center: [longitude, latitude],
    zoom: Math.max(10, currentZoom.value),
    duration: 300
  })
}

watch(deckLayers, () => scheduleOverlayUpdate(), { flush: 'post' })
watch(
  fitSignature,
  () => {
    if (!mapInitialized.value) return
    fitMapView(typeof autoFit === 'number' ? autoFit : 0)
  },
  { flush: 'post' }
)

const mapMarkers = ref<Marker[]>()
const siteMarkersVisible = ref<boolean>(true)
watchEffect(() => {
  if (!map.value) return
  mapMarkers.value?.forEach((marker) => marker.remove())
  if (!siteMarkersVisible.value) return
  mapMarkers.value = props.pinMarkers?.map((marker, index) => {
    const m = new Marker(marker.options)
      .setLngLat([marker.coordinates.longitude, marker.coordinates.latitude])
      .addTo(map.value!)

    m.on('click', () => {
      select({ type: 'site', info: marker })
    })
    if (m.isDraggable()) {
      m.on('dragend', () => {
        const { lng, lat } = m.getLngLat()
        emit('dragPin', index, { longitude: lng, latitude: lat }, marker)
      })
    }
    return m
  })
})

function updateOverlayLayers() {
  overlay.value?.setProps({ layers: deckLayers.value })
}

const scheduleOverlayUpdate = useDebounceFn(async () => {
  if (!mapInitialized.value) return
  await nextTick()
  updateOverlayLayers()
}, 16)

async function downloadMapScreenshot() {
  const blob = await captureMap().catch((err) => {
    console.error('Error capturing map screenshot:', err)
    return undefined
  })
  if (!blob) return

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = 'map.png'
  link.click()

  URL.revokeObjectURL(url)
}

async function waitForMapIdle(mapInstance: Map) {
  if (mapInstance.loaded() && !mapInstance.isMoving() && !mapInstance.isZooming()) {
    return
  }

  await new Promise<void>((resolve) => {
    mapInstance.once('idle', () => resolve())
  })
}

async function nextFrame() {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

async function captureMap(): Promise<Blob> {
  if (!map.value || !mapInitialized.value || !mapContainer.value) {
    throw new Error('Map is not initialized')
  }

  const mapInstance = map.value
  const container = mapContainer.value

  // Make sure the current MapLibre/DeckGL rendering is complete.
  await waitForMapIdle(mapInstance)
  await nextFrame()

  const blob = await toBlob(container, {
    pixelRatio: 2,
    filter: (node) => {
      if (!(node instanceof HTMLElement)) return true

      // Don't include interactive controls in the screenshot.
      return (
        !node.classList.contains('screenshot-exclude') &&
        !node.classList.contains('maplibregl-ctrl-attrib')
      )
    }
  })

  if (!blob) {
    throw new Error('Unable to capture map')
  }

  return blob
}

onMounted(() => {
  void nextTick(() => {
    if (!mapHost.value || !mapContainer.value) return
    if (mapHost.value.clientWidth === 0 || mapHost.value.clientHeight === 0) return

    const [lat, lng] = center
    const mapInstance = new Map({
      container: mapHost.value,
      style: mapStyle,
      center: [lng, lat],
      zoom: currentZoom.value,
      minZoom: minZoom,
      maxZoom: maxZoom,
      pixelRatio: 2,
      canvasContextAttributes: {
        preserveDrawingBuffer: true
      },
      attributionControl: {
        compact: true
      }
    })

    map.value = mapInstance

    // disable map rotation using right click + drag
    mapInstance.dragRotate.disable()
    // disable map rotation using keyboard
    mapInstance.keyboard.disable()
    // disable map rotation using touch rotation gesture
    mapInstance.touchZoomRotate.disableRotation()

    // track cursor position and zoom level
    mapInstance.on('mousemove', (event) => {
      cursorCoordinates.value = {
        lat: event.lngLat.lat,
        lng: event.lngLat.lng
      }
    })
    mapInstance.on('move', () => {
      currentZoom.value = mapInstance.getZoom()
    })

    mapInstance.on('click', () => {
      clear()
    })

    mapInstance.on('load', () => {
      const deckOverlay = new MapboxOverlay({
        getCursor({ isDragging, isHovering }) {
          if (isDragging) return 'grabbing'
          if (isHovering) return 'pointer'
          return 'grab'
        },
        // useDevicePixels: 1,
        interleaved: true,
        layers: deckLayers.value
      })

      mapInstance.addControl(deckOverlay)
      overlay.value = deckOverlay
      mapInitialized.value = true
      updateOverlayLayers()
      fitMapView(typeof autoFit === 'number' ? autoFit : 0)
    })
  })
})

onUnmounted(() => {
  overlay.value?.finalize()
  map.value?.remove()
  overlay.value = undefined
  map.value = undefined
  mapInitialized.value = false
})

defineExpose({
  fitMapView,
  fitViewToSite,
  select,
  clear,
  setSelection: (selection: typeof selected.value) => {
    selected.value = selection
  },
  instance: map,
  ready: mapInitialized,
  el: mapContainer
})
</script>

<style scoped lang="scss">
.deck-map-container {
  position: relative;
  width: 100%;
  height: 100%;
  // overflow: hidden;
}

.deck-map {
  width: 100%;
  height: 100%;
}

.map-control {
  position: absolute;
  z-index: 10;
}

.top-left {
  top: 12px;
  left: 12px;
}

.top-right {
  top: 12px;
  right: 12px;
}

.bottom-right {
  bottom: 48px; // leave space for the attribution control
  right: 12px;
}

.bottom-left {
  bottom: 12px;
  left: 12px;
}

.pointer-events-none {
  pointer-events: none;
}

.map-popup {
  position: absolute;
  z-index: 11;
  max-width: min(480px, calc(100% - 24px));
}

.hex-hover-tooltip {
  transform: translate(12px, 12px);
  max-width: min(240px, calc(100% - 24px));
}

.hex-hover-tooltip__content {
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(0, 0, 0, 0.12);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.16);
  padding: 8px 12px;
}
</style>
