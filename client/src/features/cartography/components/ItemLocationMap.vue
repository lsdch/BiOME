<template>
  <v-sheet :height class="d-flex flex-column">
    <NearbyStationsMap
      ref="map"
      class="flex-grow-1"
      v-model:item="item"
      v-model:selection="selection"
      :marker-options="markerOptions"
      :no-popups
      :nearby-cells="nearbyCells"
      :nearby-sampling-cells="nearbySamplingCells"
      :proximity-radius="proximityRadius"
    />

    <v-list-item>
      <ProximityRadiusSlider v-model="proximityRadius" />
      <template #prepend>
        <v-progress-circular
          indeterminate
          color="primary"
          v-if="showProximityProgress"
          size="small"
          class="mr-2"
        />
        <NearbyOccurrencesDialog
          v-else
          v-model="proximityRadius"
          :samplings="nearbySamplings"
          :disabled="nearbyDialogDisabled"
        />
      </template>
    </v-list-item>
    <div class="flex-shrink-0">
      <slot name="footer" :selection />
    </div>
  </v-sheet>
</template>

<script setup lang="ts" generic="Item extends DeepPartial<ItemWithCoordinates>">
import type { H3CellWithRichness, H3CellWithRichnessAndDistance } from '@/api/adapters.ts'
import type { MarkerOptions } from 'maplibre-gl'
import { useTemplateRef } from 'vue'
import { ComponentExposed } from 'vue-component-type-helpers'
import { useNearbySamplings } from '../composables/useNearbySamplings'
import type { MarkerSelectionInfo } from '../composables/marker-selection'
import { ItemWithCoordinates } from '../coordinates'
import NearbyOccurrencesDialog from './NearbyOccurrencesDialog.vue'
import NearbyStationsMap from './NearbyStationsMap.vue'
import { PinMarker } from './layers-manager/map-layers'
import ProximityRadiusSlider from './ProximityRadiusSlider.vue'

const item = defineModel<Item>('item')
const selection = defineModel<
  | MarkerSelectionInfo<H3CellWithRichnessAndDistance, H3CellWithRichness, PinMarker<Item>>
  | undefined
>('selection', { default: undefined })

const { height, markerOptions, excludeIds } = defineProps<{
  height?: number
  markerOptions?: MarkerOptions
  excludeIds?: UUID[]
  noPopups?: boolean
}>()

const {
  proximityRadius,
  nearbyCells,
  nearbySamplings,
  nearbySamplingCells,
  nearbySelectionLoading,
  nearbyDialogDisabled,
  samplingsInCell,
  showProximityProgress
} = useNearbySamplings(
  () => item.value?.coordinates,
  () => excludeIds
)
const map = useTemplateRef<ComponentExposed<typeof NearbyStationsMap<Item>>>('map')

function selectCell(cell?: string) {
  map.value?.selectCell(cell)
}

defineExpose({ nearbySamplings, nearbySelectionLoading, selectCell, samplingsInCell })
</script>

<style scoped lang="scss"></style>
