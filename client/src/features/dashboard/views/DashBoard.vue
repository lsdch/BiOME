<template>
  <v-container class="fill-height align-start" fluid>
    <v-row class="w-100">
      <v-col v-if="dashboardMessage?.trim()" cols="12">
        <v-card>
          <v-card-text>
            <MdPreview
              id="dashboard-message"
              class="dashboard-markdown"
              :model-value="dashboardMessage"
              :theme="theme.current.value.dark ? 'dark' : 'light'"
            />
          </v-card-text>
        </v-card>
      </v-col>
      <v-col v-else-if="isDashboardMessageError" cols="12">
        <v-alert type="error" variant="tonal">Unable to load the dashboard message.</v-alert>
      </v-col>
      <v-col cols="12">
        <DashboardIndicators @show-samplings="geography?.showSamplings()" />
      </v-col>
      <v-col cols="12" lg="6">
        <OccurrenceSunburst
          :items="items ?? []"
          :error
          :loading="isPending"
          title="Occurrences overview"
          compact
        ></OccurrenceSunburst>
      </v-col>
      <v-col cols="12" lg="6">
        <GeographicOverview ref="geography" />
      </v-col>
      <v-col cols="12">
        <TemporalOverview />
      </v-col>
    </v-row>
  </v-container>
  <!-- <DatasetsDrawer /> -->
</template>

<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useTemplateRef } from 'vue'
import { MdPreview } from 'md-editor-v3'
import 'md-editor-v3/lib/preview.css'
import { useTheme } from 'vuetify'
import DashboardIndicators from '../components/DashboardIndicators.vue'
import GeographicOverview from '../components/GeographicOverview.vue'
import TemporalOverview from '../components/TemporalOverview.vue'
// import DatasetsDrawer from '../components/DatasetsDrawer.vue'
import OccurrenceSunburst from '../components/OccurrenceSunburst.vue'
import {
  getDashboardMessageOptions,
  occurrencesTaxaOverviewOptions
} from '@/api/gen/@tanstack/vue-query.gen'

const theme = useTheme()
const geography = useTemplateRef('geography')
const { data: dashboardMessage, isError: isDashboardMessageError } = useQuery(
  getDashboardMessageOptions()
)
const { data: items, error, isPending } = useQuery(occurrencesTaxaOverviewOptions())
</script>

<style scoped></style>
