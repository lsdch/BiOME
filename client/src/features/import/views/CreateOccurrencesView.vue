<template>
  <OccurrenceCreationResult v-if="submission.result" v-bind="submission.result" />
  <v-card
    v-else
    flat
    title="Create sampling and occurrences"
    class="d-flex flex-column h-100"
    prepend-icon="mdi-package-variant-plus"
  >
    <template #append>
      <v-btn
        color="primary"
        text="Submit"
        prepend-icon="mdi-upload"
        :disabled="!submission.canSubmit"
        @click="submission.prepare"
      />
    </template>
    <v-divider />
    <div v-if="submission.error" class="flex-shrink-0">
      <v-alert
        class="ma-3"
        type="error"
        closable
        title="Creation failed"
        :text="submission.error"
        @click:close="submission.error = undefined"
      />
    </div>
    <v-container class="bg-main overflow-y-auto flex-grow-1" fluid>
      <v-row>
        <v-col>
          <v-card
            title="Occurring taxa"
            :subtitle="
              sampling.existing
                ? 'Taxa to add to the selected sampling'
                : 'Leave empty to register a negative sampling'
            "
            prepend-icon="mdi-family-tree"
          >
            <v-card-text>
              <TaxonPicker
                v-model="occurrences.taxa"
                return-object
                multiple
                clearable
                chips
                closable-chips
                :ranks="TaxonRank.ranksUpTo('family')"
              />
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
      <v-row class="bg-main align-stretch">
        <v-col cols="12" lg="6">
          <div class="d-flex flex-column ga-2 justify-space-between">
            <SamplingCard
              v-if="sampling.existing"
              :existing-sampling="sampling.existing"
              @clear-selection="sampling.existing = undefined"
            />
            <v-card
              v-else
              title="Sampling"
              subtitle="Location and date of the sampling event"
              prepend-icon="mdi-package-down"
              class="flex-grow-1"
            >
              <v-divider />
              <v-card-text>
                <SamplingCoreFields v-model:sampling="sampling.model" />
              </v-card-text>
            </v-card>
          </div>
        </v-col>
        <v-col cols="12" lg="6">
          <v-card height="100%" :min-height="600" class="d-flex flex-column">
            <NearbyStationsMap
              ref="locationMap"
              v-model:item="mapItem"
              v-model:selection="map.selection"
              :nearby-cells="map.nearbyCells"
              :nearby-sampling-cells="map.nearbySamplingCells"
              :highlighted-cells="map.matchingCells"
              :proximity-radius="sampling.existing ? 0 : map.proximityRadius"
              no-popups
              :marker-options="{ draggable: !sampling.existing }"
              class="flex-grow-1"
            />
          </v-card>
        </v-col>
      </v-row>
      <v-row v-if="!sampling.existing && map.nearbyCells?.length">
        <v-col>
          <SamplingCandidatesCard
            v-model:proximity-radius="map.proximityRadius"
            v-model:selected-sampling-id="candidates.selectedSamplingId"
            :candidates
            @browse-cluster="actions.browseCluster"
            @copy-position="actions.copyPosition"
            @use-sampling="sampling.existing = $event"
          />
        </v-col>
      </v-row>
      <v-row v-if="!sampling.existing">
        <v-col>
          <SamplingMetadataForm
            v-model:sampling="sampling.model"
            v-model:manual-location="sampling.manualLocation"
            v-model:sections="sampling.sections"
            @resolving="sampling.resolvingLocation = $event"
          />
        </v-col>
      </v-row>
      <v-row>
        <v-col>
          <v-card
            title="Occurrences"
            subtitle="Identified organisms at the sampling site"
            prepend-icon="mdi-package-variant"
          >
            <v-divider />
            <v-alert
              v-if="occurrences.duplicates.length"
              class="ma-3"
              type="warning"
              variant="tonal"
              title="Already recorded in this sampling"
              :text="`The following taxa will be skipped: ${occurrences.duplicates.map(({ name }) => name).join(', ')}.`"
            />
            <template v-if="occurrenceTabs.length">
              <v-tabs v-model="occurrenceTab">
                <v-tab
                  v-for="tab in occurrenceTabs"
                  :key="tab.id"
                  :value="tab.id"
                  :text="tab.label"
                >
                  <template #prepend>
                    <v-badge v-if="tab.type === 'new'" color="success" inline icon="mdi-plus" />
                    <v-icon v-else icon="mdi-circle-medium" color="purple" />
                  </template>
                </v-tab>
              </v-tabs>
              <v-divider />
              <v-tabs-window v-model="occurrenceTab">
                <v-tabs-window-item v-for="tab in occurrenceTabs" :key="tab.id" :value="tab.id">
                  <OccurrenceForm
                    v-if="tab.type === 'new'"
                    v-model="tab.entry.model"
                    v-model:sections="tab.entry.sections"
                    :taxon="tab.entry.taxon"
                    locked-taxon
                  />
                  <ExistingOccurrenceDetails v-else :id="tab.id" />
                </v-tabs-window-item>
              </v-tabs-window>
            </template>
            <v-card-text v-else>
              {{
                sampling.existing
                  ? 'Select a taxon to add an occurrence.'
                  : 'No taxa selected. A new sampling can be registered without occurrences.'
              }}
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
    <OccurrenceCreationSummary
      v-model="submission.summary"
      :submitting="submission.busy"
      @confirm="submission.confirm"
    />
  </v-card>
</template>

<script setup lang="ts">
import { TaxonRank } from '@/api'
import OccurrenceForm from '@/components/forms/occurrence/OccurrenceForm.vue'
import SamplingCoreFields from '@/components/forms/sampling/SamplingCoreFields.vue'
import SamplingMetadataForm from '@/components/forms/sampling/SamplingMetadataForm.vue'
import NearbyStationsMap from '@/features/cartography/components/NearbyStationsMap.vue'
import ExistingOccurrenceDetails from '@/features/occurrences/components/ExistingOccurrenceDetails.vue'
import TaxonPicker from '@/features/taxonomy/components/TaxonPicker.vue'
import { SamplingModel } from '@/models'
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'
import OccurrenceCreationResult from '../components/OccurrenceCreationResult.vue'
import OccurrenceCreationSummary from '../components/OccurrenceCreationSummary.vue'
import SamplingCandidatesCard from '../components/SamplingCandidatesCard.vue'
import SamplingCard from '../components/SamplingCard.vue'
import { useOccurrenceDraft } from '../composables/useOccurrenceDraft'
import { useSamplingCandidates } from '../composables/useSamplingCandidates'

const samplingModel = defineModel<SamplingModel.SamplingModel>('sampling', {
  default: (): SamplingModel.SamplingModel => reactive(SamplingModel.initialModel())
})

const { sampling, occurrences, submission } = useOccurrenceDraft(samplingModel)

// The map can replace the item or mutate its coordinates directly. While viewing an
// existing sampling, isolate both the saved location and the unfinished draft from edits.
const mapItem = computed<SamplingModel.SamplingModel>({
  get() {
    const existing = sampling.existing
    if (!existing) return sampling.model
    return {
      site: { name: existing.site.name },
      coordinates: { ...existing.coordinates }
    }
  },
  set(item) {
    if (!sampling.existing) sampling.model = item
  }
})

const locationMap =
  useTemplateRef<ComponentExposed<typeof NearbyStationsMap<SamplingModel.SamplingModel>>>(
    'locationMap'
  )
const { map, candidates, actions } = useSamplingCandidates(
  samplingModel,
  (cell) => locationMap.value?.selectCell(cell),
  () => occurrences.taxa
)

const occurrenceTab = ref<string>()
const occurrenceTabs = computed(() => [
  ...(sampling.existing?.occurrences ?? []).map(({ id, identification }) => ({
    type: 'existing' as const,
    id,
    label: identification.taxon.name
  })),
  ...occurrences.entries.map((entry) => ({
    type: 'new' as const,
    id: `new-${entry.taxon.id}`,
    label: entry.taxon.name,
    entry
  }))
])

watch(occurrenceTabs, (tabs) => {
  // Keep the active tab when possible, then prefer an editable draft over a saved occurrence.
  if (!tabs.some((tab) => tab.id === occurrenceTab.value)) {
    occurrenceTab.value = (tabs.find((tab) => tab.type === 'new') ?? tabs[0])?.id
  }
})
</script>
