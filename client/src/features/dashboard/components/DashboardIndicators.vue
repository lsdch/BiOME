<template>
  <v-alert v-if="isError" type="error" variant="tonal">
    Unable to load dashboard totals.
    <v-btn variant="text" @click="refetch()">Retry</v-btn>
  </v-alert>
  <div v-else class="indicators" :aria-busy="isPending">
    <v-card
      v-for="item in indicators"
      :key="item.key"
      :to="item.route ? { name: item.route } : undefined"
      :tag="item.route ? 'div' : 'button'"
      class="indicator d-flex align-center ga-3 pa-4"
      @click="!item.route && emit('showSamplings')"
    >
      <v-icon :icon="item.icon" color="primary" size="26" />
      <div>
        <div class="text-body-small text-medium-emphasis">{{ item.label }}</div>
        <div class="total font-weight-medium">{{ data?.[item.key].toLocaleString() ?? '—' }}</div>
      </div>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { getDashboardSummaryOptions } from '@/api/gen/@tanstack/vue-query.gen'
import { useQuery } from '@tanstack/vue-query'

const emit = defineEmits<{ showSamplings: [] }>()
const { data, isPending, isError, refetch } = useQuery(getDashboardSummaryOptions())

const indicators = [
  {
    key: 'occurrences_count',
    label: 'Occurrences',
    icon: 'mdi-list-box-outline',
    route: 'occurrences'
  },
  {
    key: 'samplings_count',
    label: 'Samplings',
    icon: 'mdi-map-marker-radius-outline',
    route: null
  },
  { key: 'taxa_count', label: 'Observed taxa', icon: 'mdi-family-tree', route: 'taxonomy' },
  {
    key: 'datasets_count',
    label: 'Public datasets',
    icon: 'mdi-folder-table',
    route: 'occurrence-datasets'
  },
  { key: 'countries_count', label: 'Countries', icon: 'mdi-earth', route: 'mapping' }
] as const
</script>

<style scoped>
.indicators {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  container-type: inline-size;
}

.indicator {
  flex: 1 1 130px;
  text-align: start;
}

.total {
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

@container (width < 900px) {
  .indicator {
    flex-direction: column;
    text-align: center;
  }
}

@container (width < 700px) {
  .indicator {
    flex-basis: calc(50% - 6px);
  }
}
</style>
