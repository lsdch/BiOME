<template>
  <CardDialog
    v-model="open"
    title="Occurrence creation summary"
    prepend-icon="mdi-clipboard-text-outline"
    :max-width="700"
  >
    <v-card-text v-if="summary" class="d-flex flex-column ga-4">
      <SamplingSummaryCard
        :sampling="summary.existingSampling ?? summary.draft.sampling"
        :existing="!!summary.existingSampling"
      />
      <v-card title="Identified taxa" class="small-card-title" variant="outlined" density="compact">
        <v-card-text>
          <ul v-if="identifiedTaxa.length" class="d-flex flex-column ga-2 pa-0">
            <li
              v-for="({ identification, fallbackLabel, datasetNames }, index) in identifiedTaxa"
              :key="index"
              class="d-flex flex-wrap align-center ga-2"
            >
              <IdentificationChip
                v-if="identification"
                :identification="identification"
                size="small"
              />
              <v-chip v-else size="small">{{ fallbackLabel }}</v-chip>
              <span v-if="datasetNames" class="text-caption text-muted">{{ datasetNames }}</span>
            </li>
          </ul>
          <span v-else class="text-muted">No taxa recorded</span>
        </v-card-text>
      </v-card>
    </v-card-text>
    <template #actions>
      <v-spacer />
      <v-btn
        text="Confirm creation"
        color="primary"
        variant="flat"
        :loading="submitting"
        :disabled="submitting"
        @click="emit('confirm')"
      />
    </template>
  </CardDialog>
</template>

<script setup lang="ts">
import { listDatasetsOptions } from '@/api/gen/@tanstack/vue-query.gen'
import CardDialog from '@/components/toolkit/ui/CardDialog.vue'
import IdentificationChip from '@/features/taxonomy/components/IdentificationChip'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import type { Submission } from '../models/occurrenceDraft'
import SamplingSummaryCard from './SamplingSummaryCard.vue'

const summary = defineModel<Submission | undefined>({ required: true })
const emit = defineEmits<{ confirm: [] }>()
defineProps<{ submitting?: boolean }>()

const open = computed({
  get: () => !!summary.value,
  set: (value: boolean) => {
    if (!value) summary.value = undefined
  }
})

const taxaById = computed(() => new Map(summary.value?.taxa.map((taxon) => [taxon.id, taxon])))
// Dataset IDs are enough for submission. Fetch labels only when the open summary needs them.
const { data: datasets } = useQuery({
  ...listDatasetsOptions(),
  enabled: computed(
    () =>
      !!summary.value && summary.value.draft.occurrences.some(({ datasets }) => datasets?.length)
  )
})
const datasetLabels = computed(() => new Map(datasets.value?.map(({ id, label }) => [id, label])))
const identifiedTaxa = computed(() =>
  (summary.value?.draft.occurrences ?? []).map(
    ({ identification: { taxon_id, confer = false, addendum }, datasets }) => {
      const taxon = taxaById.value.get(taxon_id)
      const datasetNames = [...new Set(datasets)].map((id) => datasetLabels.value.get(id) ?? id)
      return {
        identification: taxon ? { taxon, confer, addendum } : undefined,
        fallbackLabel: [confer && 'cf.', 'Unknown taxon', addendum].filter(Boolean).join(' '),
        datasetNames: datasetNames.join(', ')
      }
    }
  )
)
</script>
