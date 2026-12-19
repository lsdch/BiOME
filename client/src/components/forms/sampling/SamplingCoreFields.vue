<template>
  <div class="d-flex flex-column ga-3">
    <v-card
      title="Location"
      class="small-card-title border-md"
      flat
      prepend-icon="mdi-crosshairs-gps"
    >
      <v-card-text>
        <CoordinatesInput
          v-model="sampling.coordinates"
          @update-coords="(v) => (sampling.altitude = v)"
        />
        <v-number-input
          v-model.number="sampling.coordinates.precision"
          label="Coordinates precision radius (m)"
          placeholder="Unknown"
          persistent-placeholder
          :min="0"
        />
        <v-number-input
          v-model.number="sampling.altitude"
          label="Altitude (m)"
          placeholder="Unknown"
          persistent-placeholder
        />
      </v-card-text>
    </v-card>
    <v-card title="Date" class="small-card-title border-md" flat prepend-icon="mdi-calendar">
      <template #append>
        <v-checkbox
          label="Unknown"
          hide-details
          density="compact"
          v-model="unknownSamplingDate"
        ></v-checkbox>
      </template>
      <v-card-text>
        <DateWithPrecisionField v-model="sampling.performed_on" v-if="!unknownSamplingDate" />
        <span v-else class="text-subtitle-1 text-warning">
          Providing a sampling date is optional but <b>highly recommended</b>.
        </span>
      </v-card-text>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import CoordinatesInput from '@/components/toolkit/forms/CoordinatesInput.vue'
import DateWithPrecisionField from '@/components/toolkit/forms/DateWithPrecisionField.vue'

import { SamplingCoreModel } from '@/models/sampling'
import { initialModel as initialDate } from '@/models/date_with_precision'
import { computed, reactive } from 'vue'

const sampling = defineModel<SamplingCoreModel>('sampling', {
  default: (): SamplingCoreModel =>
    reactive({
      site: {},
      coordinates: {},
      altitude: undefined,
      performed_on: initialDate()
    })
})

const unknownSamplingDate = computed({
  get: () => sampling.value.performed_on === undefined,
  set: (unknown: boolean) => {
    sampling.value.performed_on = unknown ? undefined : initialDate()
  }
})
</script>

<style scoped lang="scss"></style>
