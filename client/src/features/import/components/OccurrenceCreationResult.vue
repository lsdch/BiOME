<template>
  <v-card
    flat
    title="Creation successful"
    prepend-icon="mdi-check-circle-outline"
    class="d-flex flex-column h-100"
  >
    <v-divider />
    <v-card-text class="d-flex flex-column ga-4 overflow-y-auto">
      <SamplingSummaryCard :sampling :existing="isExistingSampling" />
      <v-card variant="outlined">
        <v-list v-if="occurrences.length" density="compact">
          <v-list-subheader>
            Created {{ pluralizeWithCount(occurrences.length, 'occurrence') }}
          </v-list-subheader>
          <v-divider></v-divider>
          <v-list-item v-for="item in occurrences" :key="item.id">
            <RouterLink :to="{ name: 'occurrence-item', params: { id: item.id, code: item.code } }">
              {{ item.code }}
            </RouterLink>
            <template #append>
              <IdentificationChip :identification="item.identification" size="small" />
            </template>
          </v-list-item>
        </v-list>
        <span v-else class="text-muted">No occurrences were created.</span>
      </v-card>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import type { OccurrenceWithMetadata, SamplingWithDetails } from '@/api'
import SamplingSummaryCard from './SamplingSummaryCard.vue'
import IdentificationChip from '@/features/taxonomy/components/IdentificationChip'
import { pluralizeWithCount } from '@/lib/text'
import { RouterLink } from 'vue-router'

defineProps<{
  sampling: SamplingWithDetails
  occurrences: OccurrenceWithMetadata[]
  isExistingSampling: boolean
}>()
</script>
