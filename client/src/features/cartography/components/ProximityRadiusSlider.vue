<template>
  <v-slider
    v-model="stepIndex"
    :label
    hide-details
    :min="0"
    :max="radiusOptions.length - 1"
    :step="1"
    glow
    :color="radius > 0 ? 'primary' : ''"
    :thumb-size="15"
  >
    <template #append>
      <span class="font-monospace text-muted">
        {{ radiusOptions[stepIndex]?.label }}
      </span>
    </template>
  </v-slider>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const { label } = defineProps<{ label?: string }>()
const radius = defineModel<number>({ default: 0 })

const radiusOptions = [
  { value: 0, label: 'Disabled' },
  { value: 100, label: '100m' },
  { value: 1_000, label: '1km' },
  { value: 10_000, label: '10km' },
  { value: 20_000, label: '20km' },
  { value: 50_000, label: '50km' },
  { value: 100_000, label: '100km' }
] as const

const stepIndex = computed({
  get: () =>
    Math.max(
      0,
      radiusOptions.findIndex(({ value }) => value === radius.value)
    ),
  set: (index) => {
    radius.value = radiusOptions[index]?.value ?? 0
  }
})
</script>

<style lang="scss">
.v-input__control > .v-slider__container {
  width: 100%;
  margin-right: 15px;
}
</style>
