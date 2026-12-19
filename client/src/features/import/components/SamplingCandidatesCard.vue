<template>
  <v-card
    title="Sampling candidates"
    subtitle="The sampling event might already exist in the database. If so, you can select it to avoid creating duplicates, or use its position to fill in the sampling details."
    prepend-icon="mdi-list-box"
  >
    <template #append>
      <div class="d-flex align-center ga-2">
        <v-chip v-if="candidates.clusterFilter" closable @click:close="selectedSamplingId = null">
          Selected cluster · {{ candidates.clusterSamplings.length }} nearby samplings
        </v-chip>
        <NearbyOccurrencesDialog
          v-model="proximityRadius"
          btn-text="Table view"
          :samplings="candidates.nearbySamplings"
          :disabled="candidates.nearbySamplings.length === 0"
        >
          <template #btn-text="{ samplings }">
            Table view <v-badge inline :content="samplings.length" color="info" />
          </template>
        </NearbyOccurrencesDialog>
      </div>
    </template>
    <v-card-text class="d-flex ga-3">
      <div class="flex-grow-1 d-flex flex-column ga-3">
        <v-list-item>
          <ProximityRadiusSlider v-model="proximityRadius" label="Radius" />
          <template #prepend>
            <v-progress-circular
              v-if="candidates.showProximityProgress"
              indeterminate
              color="primary"
              size="small"
              class="mr-2"
            />
          </template>
        </v-list-item>
        <v-autocomplete
          v-model="selectedSamplingId"
          :items="
            candidates.clusterFilter ? candidates.clusterSamplings : candidates.nearbySamplings
          "
          :item-title="(sampling) => sampling.site.name || 'Unnamed site'"
          item-value="id"
          :label="`Nearby samplings ${candidates.clusterFilter ? `in selected cluster (${candidates.clusterSamplings.length})` : `(${candidates.nearbySamplings.length})`}`"
          :loading="candidates.nearbySelectionLoading"
          :readonly="candidates.nearbySelectionLoading"
          no-data-text="No matching nearby samplings"
          clearable
          class="flex-grow-0"
        >
          <template #item="{ item, props }">
            <v-list-item
              v-bind="props"
              :subtitle="DateWithPrecision.format(item.performed_on, undefined, 'Unknown date')"
            >
              <template #append>
                <DistanceDisplay :distance="item.distance_meters" suffix=" away" />
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>
        <div class="d-flex align-center ga-3 flex-wrap">
          <v-menu max-width="560" location="bottom start">
            <template #activator="{ props }">
              <v-btn
                class="flex-grow-1"
                v-bind="candidates.positionOptions.length > 1 ? props : {}"
                text="Use sampling position"
                prepend-icon="mdi-map-marker"
                :append-icon="candidates.positionOptions.length > 1 ? 'mdi-menu-down' : undefined"
                :disabled="!candidates.positionOptions.length"
                :loading="
                  candidates.isCluster &&
                  !candidates.selectedSampling &&
                  candidates.nearbySelectionLoading
                "
                @click="useExistingPosition"
              />
            </template>
            <v-list max-height="360" class="overflow-y-auto">
              <v-list-item
                v-for="{ key, source, count } in candidates.positionOptions"
                :key="key"
                :title="source.site.name || 'Unnamed site'"
                @click="emit('copy-position', source)"
              >
                <template #subtitle>
                  <span class="font-monospace">
                    {{ source.coordinates.latitude }}, {{ source.coordinates.longitude }}
                  </span>
                  <CoordPrecisionChip
                    :precision="source.coordinates.precision"
                    class="ml-2"
                    size="small"
                  />
                  <v-chip v-if="source.altitude" class="font-monospace"
                    >{{ source.altitude }}m</v-chip
                  >
                </template>
                <template #append>
                  <span class="text-caption"
                    >{{ count }} {{ count === 1 ? 'sampling' : 'samplings' }}</span
                  >
                </template>
              </v-list-item>
            </v-list>
          </v-menu>
          <v-btn
            text="Add occurrences to selected sampling"
            class="flex-grow-1"
            :disabled="!selectedSamplingId"
            prepend-icon="mdi-package-variant"
            @click="
              candidates.selectedSampling && emit('use-sampling', candidates.selectedSampling)
            "
          />
        </div>
      </div>
      <div class="flex-grow-1">
        <MultiSamplingsPopup
          v-if="candidates.selectedCell?.info.object"
          :data="candidates.selectedCell.info.object"
          :sampling="candidates.selectedSampling"
          :resolution="candidates.selectedCell.resolution"
          :params="candidates.selectedCell.params"
          class="flex-shrink-0"
          variant="outlined"
        >
          <template #prepend-item v-if="candidates.selectedSampling && candidates.isCluster">
            <v-list-item
              title="Back to cluster samplings"
              prepend-icon="mdi-arrow-left"
              @click="browseCluster"
            />
          </template>
          <template #cluster-samplings v-if="candidates.isCluster">
            <v-list-subheader>Samplings in this cluster</v-list-subheader>
            <div :style="{ maxHeight: '16rem', overflowY: 'auto' }">
              <v-list-item
                v-for="candidate in visibleClusterSamplings"
                :key="candidate.id"
                :title="candidate.site.name || 'Unnamed site'"
                :subtitle="
                  DateWithPrecision.format(candidate.performed_on, undefined, 'Unknown date')
                "
                @click="selectedSamplingId = candidate.id"
              >
                <template #append>
                  <DistanceDisplay :distance="candidate.distance_meters" />
                </template>
              </v-list-item>
              <v-list-item
                v-if="!candidates.clusterSamplings.length"
                title="No samplings within this radius"
              />
            </div>
            <v-list-item
              v-if="candidates.clusterSamplings.length > clusterPreviewLimit"
              :title="
                showAllClusterSamplings
                  ? 'Show nearest samplings'
                  : `View all ${candidates.clusterSamplings.length} nearby samplings`
              "
              :append-icon="showAllClusterSamplings ? 'mdi-chevron-up' : 'mdi-chevron-down'"
              @click="showAllClusterSamplings = !showAllClusterSamplings"
            />
          </template>
          <template #append-item v-if="selectedDistance !== undefined">
            <v-divider />
            <v-list-item title="Distance" prepend-icon="mdi-ruler" class="text-muted">
              <template #append>
                <DistanceDisplay :distance="selectedDistance" />
              </template>
            </v-list-item>
          </template>
        </MultiSamplingsPopup>
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import { DateWithPrecision } from '@/api'
import type { PositionSource, SamplingCandidates } from '../composables/useSamplingCandidates'
import CoordPrecisionChip from '@/components/toolkit/ui/CoordPrecisionChip'
import { DistanceDisplay } from '@/components/toolkit/ui/DistanceDisplay'
import NearbyOccurrencesDialog from '@/features/cartography/components/NearbyOccurrencesDialog.vue'
import MultiSamplingsPopup from '@/features/cartography/components/popups/MultiSamplingsPopup.vue'
import ProximityRadiusSlider from '@/features/cartography/components/ProximityRadiusSlider.vue'
import { computed, ref, watch } from 'vue'

const { candidates } = defineProps<{ candidates: SamplingCandidates }>()

const proximityRadius = defineModel<number>('proximityRadius', { required: true })
const selectedSamplingId = defineModel<string | null>('selectedSamplingId', { required: true })

const emit = defineEmits<{
  'browse-cluster': []
  'copy-position': [source: PositionSource]
  'use-sampling': [sampling: NonNullable<SamplingCandidates['selectedSampling']>]
}>()

const clusterPreviewLimit = 4
const showAllClusterSamplings = ref(false)
const visibleClusterSamplings = computed(() =>
  showAllClusterSamplings.value
    ? candidates.clusterSamplings
    : candidates.clusterSamplings.slice(0, clusterPreviewLimit)
)
// The cell distance is a fallback until the user picks a specific sampling.
const selectedDistance = computed(() => {
  const cell = candidates.selectedCell?.info.object
  return (
    candidates.selectedSampling?.distance_meters ??
    (cell && 'distance_meters' in cell && typeof cell.distance_meters === 'number'
      ? cell.distance_meters
      : undefined)
  )
})

watch(
  () => candidates.selectedCell,
  (marker, previousMarker) => {
    if (
      marker?.source !== 'programmatic' ||
      marker.info.object?.h3_index !== previousMarker?.info.object?.h3_index
    ) {
      showAllClusterSamplings.value = false
    }
  }
)

function browseCluster() {
  showAllClusterSamplings.value = false
  emit('browse-cluster')
}

function useExistingPosition() {
  const [position, nextPosition] = candidates.positionOptions
  if (position && !nextPosition) emit('copy-position', position.source)
}
</script>
