<template>
  <v-card title="Sampling" class="small-card-title" variant="outlined" density="compact">
    <template #append>
      <v-chip size="small" :color="existing ? 'purple' : 'primary'" variant="tonal">
        {{ existing ? 'Existing sampling' : 'New sampling' }}
      </v-chip>
      <slot name="append" />
    </template>
    <v-card-text>
      <dl class="summary-fields">
        <dt>Site name</dt>
        <dd>
          <span v-if="sampling.site.name?.trim()">{{ sampling.site.name }}</span>
          <span v-else class="text-muted">Not provided</span>
        </dd>
        <dt>Locality</dt>
        <dd class="d-flex flex-wrap align-center ga-1">
          <span v-if="sampling.site.locality">{{ sampling.site.locality }}</span>
          <span v-else-if="!country" class="text-muted">Unknown locality</span>
          <CountryChip
            v-if="country && typeof country !== 'string'"
            :country
            size="small"
            variant="tonal"
          />
          <v-chip v-else-if="country" size="small" variant="tonal">{{ country }}</v-chip>
        </dd>
        <dt>Date</dt>
        <dd>
          <v-chip size="small" prepend-icon="mdi-calendar" variant="tonal">{{
            DateWithPrecision.format(sampling.performed_on, undefined, 'Unknown date')
          }}</v-chip>
        </dd>
        <dt>Coordinates</dt>
        <dd class="d-flex flex-wrap ga-1">
          <CoordinatesChip :coordinates="sampling.coordinates" size="small" variant="tonal" />
          <CoordPrecisionChip
            :precision="sampling.coordinates.precision"
            size="small"
            variant="tonal"
          />
        </dd>
        <dt>Altitude</dt>
        <dd v-if="sampling.altitude != null">{{ sampling.altitude }} m</dd>
        <dd v-else class="text-muted">Unknown</dd>
      </dl>
    </v-card-text>
    <slot />
  </v-card>
</template>

<script setup lang="ts">
import { DateWithPrecision, type SamplingInput, type SamplingWithDetails } from '@/api'
import CoordPrecisionChip from '@/components/toolkit/ui/CoordPrecisionChip'
import CountryChip from '@/components/toolkit/ui/CountryChip'
import CoordinatesChip from '@/features/occurrences/components/CoordinatesChip'
import { computed } from 'vue'

defineSlots<{ append?(): unknown; default?(): unknown }>()

const { sampling, existing } = defineProps<{
  sampling: SamplingInput | SamplingWithDetails
  // A newly created sampling also has an ID once the server returns it.
  existing: boolean
}>()

const country = computed(() =>
  'id' in sampling ? sampling.site.country : sampling.site.country_code
)
</script>

<style scoped>
.summary-fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px 16px;
  align-items: baseline;
}

.summary-fields dt {
  font-weight: 500;
}
</style>
