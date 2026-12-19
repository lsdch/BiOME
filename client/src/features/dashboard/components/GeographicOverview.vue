<template>
  <v-card ref="card" height="600" class="d-flex flex-column">
    <div class="d-flex align-center justify-space-between flex-wrap px-4 py-2 ga-2">
      <span class="text-h6">Geographic distribution</span>
      <v-chip-group v-model="mode" mandatory color="primary">
        <v-chip value="occurrences">Occurrences</v-chip>
        <v-chip value="samplings">Samplings</v-chip>
      </v-chip-group>
    </div>
    <div class="position-relative flex-grow-1">
      <DeckGlMap
        v-if="initialized"
        ref="map"
        v-model:zoom="zoom"
        :hexgrid="layer"
        :auto-fit="initialPadding"
        :min-zoom="0"
        @toggle-hexgrid="active = $event"
      >
        <template #popup="{ selection, mapContainer }">
          <template v-if="selection.type === 'hexagon' && selection.info.object">
            <MultiSamplingsPopup
              v-if="mode === 'occurrences'"
              :data="selection.info.object"
              :resolution="selection.resolution"
              :params="selection.params"
              :attach="mapContainer"
            />
            <v-card v-else class="pa-3">
              <div>Samplings: {{ selection.info.object.samplings_count }}</div>
              <div>Occurrences: {{ selection.info.object.occurrences_count }}</div>
            </v-card>
          </template>
        </template>
      </DeckGlMap>
      <v-progress-linear v-if="isPending" absolute indeterminate color="primary" />
      <v-alert v-else-if="isError" class="status" type="error">
        Unable to load {{ mode }}.
        <v-btn variant="text" @click="refetch()">Retry</v-btn>
      </v-alert>
      <v-alert v-else-if="!cells?.length" class="status" type="info">
        No {{ mode }} to display
      </v-alert>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { listOccurrencesH3Options, listSamplingsH3Options } from '@/api/gen/@tanstack/vue-query.gen'
import DeckGlMap from '@/features/cartography/components/DeckGlMap.vue'
import {
  automaticResolution,
  makeHexLayer,
  type HexLayerSpec
} from '@/features/cartography/components/layers-manager/map-layers'
import MultiSamplingsPopup from '@/features/cartography/components/popups/MultiSamplingsPopup.vue'
import { hexgridLayerFromSpec } from '@/features/cartography/composables/hexgrid-layer'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, useTemplateRef, watch } from 'vue'

const mode = ref<HexLayerSpec['mode']>('occurrences')
const zoom = ref(0)
const active = ref(true)
const card = useTemplateRef('card')
function showSamplings() {
  active.value = true
  mode.value = 'samplings'
  card.value?.$el.scrollIntoView({ block: 'center' })
}
defineExpose({ showSamplings })

const map = useTemplateRef('map')
const spec = makeHexLayer()
spec.markers.minZoomMode = 'never'
const resolution = computed(() => automaticResolution(spec, zoom.value))

const {
  data: cells,
  isPending,
  isError,
  refetch
} = useQuery(
  computed(() => {
    const path = { resolution: resolution.value }
    return mode.value === 'samplings'
      ? listSamplingsH3Options({ path })
      : listOccurrencesH3Options({ path })
  })
)

const layer = computed(() =>
  hexgridLayerFromSpec(
    {
      ...spec,
      active: active.value,
      mode: mode.value,
      resolution: resolution.value,
      colorBinding: { log: true, binding: mode.value }
    },
    cells.value ?? []
  )
)

// Fit once with data available, then preserve the viewport across requests.
const initialized = ref(false)
const initialPadding = ref(0)
watch(
  cells,
  (data) => {
    if (initialized.value || !data?.length) return
    // A single resolution-2 centroid would otherwise zoom straight to street level.
    initialPadding.value = data.length === 1 ? 200_000 : 0
    initialized.value = true
  },
  { immediate: true }
)

watch([mode, resolution, active], () => map.value?.setSelection(undefined))
</script>

<style scoped>
.status {
  position: absolute;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
}
</style>
