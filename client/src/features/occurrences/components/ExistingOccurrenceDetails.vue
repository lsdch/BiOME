<template>
  <v-card-text v-if="isPending">
    <CenteredSpinner />
  </v-card-text>
  <v-card-text v-else-if="error">
    <v-alert type="error">Failed to load occurrence details.</v-alert>
  </v-card-text>
  <v-card-text v-else-if="occurrence">
    <OccurrenceDetailsCards :item="occurrence" border="md" variant="flat" />
  </v-card-text>
</template>

<script setup lang="ts">
import { getOccurrenceOptions } from '@/api/gen/@tanstack/vue-query.gen'
import CenteredSpinner from '@/components/toolkit/ui/CenteredSpinner'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import OccurrenceDetailsCards from './OccurrenceDetailsCards.vue'

const { id } = defineProps<{ id: string }>()
const {
  data: occurrence,
  isPending,
  error
} = useQuery(computed(() => getOccurrenceOptions({ path: { ulid: id } })))
</script>
