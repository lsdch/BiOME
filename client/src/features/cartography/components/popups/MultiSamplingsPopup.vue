<template>
  <OccurrencesOverviewDialog
    v-model="dialog"
    v-model:tab="dialogTab"
    :max-width="1200"
    :data="cellContent ?? []"
    :taxa="occurringTaxa"
    v-bind="$attrs"
  />
  <v-card :min-width="250" :variant>
    <v-list density="compact">
      <slot name="prepend-item" />
      <template v-if="samplingsCount > 1">
        <slot name="cluster-samplings">
          <v-list-item
            :title="pluralize(samplingsCount, 'Sampling event')"
            prepend-icon="mdi-package-down"
            @click="() => !loading && openDialog('samplings')"
          >
            <template #append>
              <v-badge inline :content="samplingsCount" color="info" />
            </template>
          </v-list-item>
        </slot>
      </template>
      <template v-else-if="cellContent?.[0]">
        <v-list-item :title="cellContent[0].site.name" :subtitle="cellContent[0].site.locality">
          <template #append v-if="cellContent[0].site.country">
            <CountryChip :country="cellContent[0].site.country" size="small" class="ml-2" />
          </template>
        </v-list-item>
        <v-list-item prepend-icon="mdi-crosshairs-gps">
          <span class="text-overline">
            {{ cellContent[0].coordinates.latitude }}°N,
            {{ cellContent[0].coordinates.longitude }}°E
          </span>
          <template #append>
            <CoordPrecisionChip :precision="cellContent[0].coordinates.precision" size="small" />
          </template>
        </v-list-item>
        <v-list-item
          v-if="cellContent[0].performed_on"
          prepend-icon="mdi-calendar"
          :title="DateWithPrecision.format(cellContent[0].performed_on, undefined, 'Unknown date')"
        >
        </v-list-item>
        <v-divider></v-divider>
      </template>

      <v-list-item
        v-if="occurrencesCount === 1 && !!cellContent && cellContent?.[0]?.occurrences?.length == 1"
        :title="cellContent?.[0]?.occurrences?.[0]?.code"
        :to="{
          name: 'occurrence-item',
          params: {
            id: cellContent[0].occurrences[0].id,
            code: cellContent[0].occurrences[0].code
          }
        }"
        target="_blank"
        append-icon="mdi-open-in-new"
        subtitle="Occurrence"
      >
        <template #title="{ title }">
          <span class="text-overline text-label-medium">{{ title }}</span>
        </template>
        <!-- <template #subtitle>
          <IdentificationChip
            size="small"
            :identification="cellContent?.[0]?.occurrences?.[0]?.identification"
          />
        </template> -->
      </v-list-item>
      <v-list-item
        v-else
        :title="pluralize(occurrencesCount ?? 0, 'Occurrence')"
        prepend-icon="mdi-crosshairs-gps"
        @click="() => !loading && openDialog('occurrences')"
      >
        <template #append>
          <v-badge inline :content="occurrencesCount" color="success" />
        </template>
      </v-list-item>

      <v-list-item
        v-if="!sampling && data.occurring_taxa > 1"
        :title="pluralize(data.occurring_taxa, 'Sampled taxon', 'Sampled taxa')"
        prepend-icon="mdi-family-tree"
        @click="() => !loading && openDialog('sampled_taxa')"
      >
        <template #append>
          <v-badge inline :content="data.occurring_taxa" color="" />
        </template>
      </v-list-item>
      <v-list-item
        v-else-if="
          (!sampling || occurrencesCount === 1) &&
          cellContent?.[0]?.occurrences?.[0]?.identification?.taxon
        "
      >
        <IdentificationChip
          v-if="occurrencesCount === 1"
          :identification="cellContent[0].occurrences[0].identification"
        />
        <TaxonChip v-else :taxon="cellContent[0].occurrences[0].identification.taxon" />
        <template #prepend>
          <span class="text-muted text-label"> Sampled taxon: </span>
        </template>
      </v-list-item>
      <slot name="append-item" />
    </v-list>
    <template #actions v-if="$slots['actions']">
      <slot name="actions"></slot>
    </template>
  </v-card>
</template>

<script setup lang="ts">
import { DateWithPrecision, H3CellWithRichness, SamplingWithOccurrences } from '@/api'
import {
  listOccurringTaxaAtCellOptions,
  listSamplingsWithOccurrencesAtCellOptions
} from '@/api/gen/@tanstack/vue-query.gen'
import CoordPrecisionChip from '@/components/toolkit/ui/CoordPrecisionChip'
import CountryChip from '@/components/toolkit/ui/CountryChip'
// import OccurrencesOverviewDialog from '@/features/occurrences/components/tables/OccurrencesOverviewDialog.vue'
import IdentificationChip from '@/features/taxonomy/components/IdentificationChip'
import TaxonChip from '@/features/taxonomy/components/TaxonChip'
import { pluralize } from '@/lib/text'
import { useQuery } from '@tanstack/vue-query'
import { computed, defineAsyncComponent, ref } from 'vue'
import { MappingFilters, mappingFiltersToQuery } from '../layers-manager/map-layers'
import { VCard } from 'vuetify/components'

const OccurrencesOverviewDialog = defineAsyncComponent(
  () => import('@/features/occurrences/components/tables/OccurrencesOverviewDialog.vue')
)

const dialog = ref(false)
const dialogTab = ref<'samplings' | 'occurrences' | 'sampled_taxa'>('samplings')

function openDialog(tab: typeof dialogTab.value) {
  dialogTab.value = tab
  dialog.value = true
}

const { data, params, resolution, sampling } = defineProps<{
  data: H3CellWithRichness
  params: MappingFilters
  resolution: number
  sampling?: SamplingWithOccurrences
  variant?: VCard['$props']['variant']
}>()

// type DialogType = ComponentExposed<typeof OccurrencesOverviewDialog>
// const dialog = useTemplateRef<DialogType>('dialog')

const { data: cellSamplings, isPending } = useQuery(
  computed(() => ({
    enabled: !sampling,
    initialData: [],
    ...listSamplingsWithOccurrencesAtCellOptions({
      query: mappingFiltersToQuery(params, 'occurrences'),
      path: { resolution, cell: data.h3_index }
    })
  }))
)

const { data: cellTaxa } = useQuery(
  computed(() => ({
    enabled: !sampling,
    initialData: [],
    ...listOccurringTaxaAtCellOptions({
      query: mappingFiltersToQuery(params, 'occurrences'),
      path: { resolution, cell: data.h3_index }
    })
  }))
)
const cellContent = computed(() => (sampling ? [sampling] : cellSamplings.value))
const occurringTaxa = computed(() => (sampling ? undefined : cellTaxa.value))
const loading = computed(() => !sampling && isPending.value)
const samplingsCount = computed(() => (sampling ? 1 : data.samplings_count))
const occurrencesCount = computed(() =>
  sampling ? (sampling.occurrences?.length ?? 0) : data.occurrences_count
)
</script>

<style scoped lang="scss"></style>
