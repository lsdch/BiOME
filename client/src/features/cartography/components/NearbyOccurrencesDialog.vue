<template>
  <OccurrencesOverviewDialog :data="samplings" :max-width="1400">
    <template #samplings-table="{ samplings }">
      <SamplingWithOccurrencesTable
        :samplings="samplings"
        :extend-headers="[
          {
            position: 1,
            key: 'distance_meters',
            title: 'Distance'
          }
        ]"
      >
        <template #item.distance_meters="{ value }">
          <DistanceDisplay :distance="value" />
        </template>
      </SamplingWithOccurrencesTable>
    </template>
    <template #occurrences-table="{ occurrences }">
      <OccurrencesTable
        with-site
        :occurrences="occurrences"
        :extend-headers="[
          {
            position: 1,
            key: 'sampling.distance_meters',
            title: 'Distance'
          }
        ]"
      >
        <template #[`item.sampling.distance_meters`]="{ value }">
          <DistanceDisplay :distance="value" />
        </template>
      </OccurrencesTable>
    </template>
    <template #sampled-taxa-table="{ occurrences }">
      <SampledTaxaTable
        :occurrences="occurrences"
        :extend-headers="[
          {
            position: 1,
            key: 'distance_meters',
            title: 'Distance'
          }
        ]"
      >
        <template #item.distance_meters="{ value }: { value: number }">
          <DistanceDisplay :distance="value" />
        </template>
      </SampledTaxaTable>
    </template>
    <template #prepend-body>
      <v-card-text>
        <ProximityRadiusSlider v-model="radius" label="Radius" />
      </v-card-text>
    </template>
    <template #activator="{ props }">
      <v-btn
        prepend-icon="mdi-list-box"
        :text="btnText"
        color=""
        variant="tonal"
        rounded="md"
        v-tooltip="`See list of sites and occurrences within radius`"
        v-bind="props"
        :disabled="disabled"
        :size="btnSize"
      >
        <slot name="btn-text" :samplings></slot>
      </v-btn>
    </template>
  </OccurrencesOverviewDialog>
</template>

<script setup lang="ts">
import type { SamplingWithOccurrencesAndDistance } from '@/api'
import { DistanceDisplay } from '@/components/toolkit/ui/DistanceDisplay.tsx'
import OccurrencesOverviewDialog from '@/features/occurrences/components/tables/OccurrencesOverviewDialog.vue'
import OccurrencesTable from '@/features/occurrences/components/tables/OccurrencesTable.vue'
import SampledTaxaTable from '@/features/occurrences/components/tables/SampledTaxaTable.vue'
import SamplingWithOccurrencesTable from '@/features/occurrences/components/tables/SamplingWithOccurrencesTable.vue'
import ProximityRadiusSlider from './ProximityRadiusSlider.vue'

const { btnText = 'Check nearby occurrences' } = defineProps<{
  samplings: SamplingWithOccurrencesAndDistance[]
  disabled: boolean
  btnText?: string
  btnSize?: 'small' | 'default' | 'large'
}>()
const radius = defineModel<number>({ required: true })
</script>
