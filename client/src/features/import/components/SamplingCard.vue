<template>
  <SamplingSummaryCard :sampling="existingSampling" existing class="flex-grow-1">
    <template #append>
      <v-btn
        icon="mdi-arrow-u-left-top"
        variant="tonal"
        rounded="xl"
        class="ml-3"
        v-tooltip="'Drop selected sampling'"
        @click="emit('clear-selection')"
      />
    </template>
    <v-divider />
    <v-list density="compact">
      <SamplingListItems :sampling="existingSampling" />
    </v-list>
  </SamplingSummaryCard>
</template>

<script setup lang="ts">
import type { SamplingWithDetails } from '@/api'
import SamplingSummaryCard from './SamplingSummaryCard.vue'
import SamplingListItems from '@/features/occurrences/components/sampling/SamplingListItems.vue'

defineProps<{ existingSampling: SamplingWithDetails }>()

const emit = defineEmits<{ 'clear-selection': [] }>()
</script>
