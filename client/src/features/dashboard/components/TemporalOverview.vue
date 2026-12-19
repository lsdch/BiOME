<template>
  <v-card title="Temporal coverage">
    <CenteredSpinner v-if="isPending" :height="300" color="primary" />
    <v-card-text v-else>
      <v-alert v-if="isError" type="error" variant="tonal">
        Unable to load temporal coverage.
        <v-btn variant="text" @click="refetch()">Retry</v-btn>
      </v-alert>
      <v-chart v-else-if="option" class="chart" :option autoresize />
      <v-alert v-else type="info" variant="tonal">
        {{ undated ? 'No dated samplings to display' : 'No samplings to display' }}
      </v-alert>
      <div v-if="undated && !isError" class="text-body-small mt-3">
        Unknown sampling year · Occurrences {{ undated.occurrences_count.toLocaleString() }} ·
        Samplings {{ undated.samplings_count.toLocaleString() }}
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import { temporalOverviewOptions } from '@/api/gen/@tanstack/vue-query.gen'
import type { TemporalOverviewItem } from '@/api/gen/types.gen'
import CenteredSpinner from '@/components/toolkit/ui/CenteredSpinner'
import { useQuery } from '@tanstack/vue-query'
import { BarChart } from 'echarts/charts'
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent
} from 'echarts/components'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import { computed } from 'vue'
import VChart from 'vue-echarts'
import { useTheme } from 'vuetify'

use([SVGRenderer, BarChart, GridComponent, LegendComponent, TooltipComponent, DataZoomComponent])

const theme = useTheme()
const { data, isPending, isError, refetch } = useQuery(temporalOverviewOptions())
const undated = computed(() => data.value?.find((item) => item.year == null))

const option = computed<EChartsOption | undefined>(() => {
  const byYear = new Map<number, TemporalOverviewItem>()
  for (const item of data.value ?? []) {
    if (item.year != null) byYear.set(item.year, item)
  }
  if (!byYear.size) return

  // Keep the distance between years proportional even when no events were recorded.
  const first = Math.min(...byYear.keys())
  const last = Math.max(...byYear.keys())
  const years = Array.from({ length: last - first + 1 }, (_, index) => first + index)
  const { colors } = theme.current.value
  const textStyle = { color: String(colors['on-surface']) }
  const zoomable = years.length > 20

  return {
    color: [String(colors.primary), String(colors.warning)],
    legend: { textStyle, top: 0 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { top: 44, left: 8, right: 12, bottom: zoomable ? 50 : 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: years.map(String),
      axisLabel: { ...textStyle, hideOverlap: true }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: textStyle,
      splitLine: { lineStyle: { color: textStyle.color, opacity: 0.12 } }
    },
    dataZoom: zoomable ? [{ type: 'slider', bottom: 0, height: 24, textStyle }] : [],
    series: [
      {
        name: 'Occurrences',
        type: 'bar',
        barMaxWidth: 42,
        data: years.map((year) => byYear.get(year)?.occurrences_count ?? 0)
      },
      {
        name: 'Samplings',
        type: 'bar',
        barMaxWidth: 42,
        data: years.map((year) => byYear.get(year)?.samplings_count ?? 0)
      }
    ]
  }
})
</script>

<style scoped>
.chart {
  height: 300px;
}
</style>
