<template>
  <div>
    <div class="d-flex justify-space-between align-center ml-2">
      Specimen quantity
      <div class="d-flex ga-1 align-center justify-end">
        <v-chip-group
          selected-class="text-primary"
          column
          mandatory
          :model-value="pick"
          @update:model-value="selectQuantity"
        >
          <v-chip class="justify-end" size="small" filter value="Exact" text="Exact" />
          <v-chip
            v-for="item in predefined"
            size="small"
            filter
            :value="item.key"
            :text="item.label"
          />
          <v-chip class="justify-end" size="small" filter value="Custom" text="Custom range" />
          <v-chip class="justify-end" size="small" filter value="Unknown" text="Unknown" />
        </v-chip-group>
      </div>
    </div>
    <div v-if="['Exact', 'Custom'].includes(pick ?? '')">
      <v-number-input
        v-if="pick === 'Exact'"
        label="Quantity"
        :model-value="model.exact"
        class="required mt-2"
        :rules="[(v) => v || 'Strictly positive quantity required']"
        @update:model-value="(v) => (model = { exact: v ?? undefined })"
      />
      <div v-else-if="pick === 'Custom'" class="d-flex mt-2">
        <v-number-input
          label="Lower bound"
          :model-value="model.lower"
          @update:model-value="(v) => (model = { lower: v ?? undefined, upper: model.upper })"
          class="required rounded-e-0"
          :step="1"
          :min="1"
          :rules="[(v) => !!v || 'Strictly positive value required']"
        />
        <v-number-input
          label="Upper bound"
          :model-value="model.upper"
          @update:model-value="(v) => (model = { lower: model.lower, upper: v ?? undefined })"
          class="required rounded-s-0"
          :step="1"
          :min="(model.lower ?? 0) + 1"
          :rules="[(v) => v > (model.lower ?? 0) || 'Upper bound must be greater than lower bound']"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { QuantityInput } from '@/api'
import { ref } from 'vue'

const model = defineModel<QuantityInput>({ default: () => ({}) })
const predefined = [
  { label: 'One', key: 'One', value: { exact: 1 } },
  { label: 'Few (2-5)', key: 'Few', value: { lower: 2, upper: 5 } },
  { label: 'Several (6-20)', key: 'Several', value: { lower: 6, upper: 20 } },
  { label: 'Many (21-100)', key: 'Many', value: { lower: 21, upper: 100 } },
  { label: 'Numerous (100-1000)', key: 'Numerous', value: { lower: 101, upper: 1000 } }
] as const

type PickMode = 'Exact' | 'Custom' | 'Unknown' | (typeof predefined)[number]['key']

function initialMode({ exact, lower, upper }: QuantityInput): PickMode {
  const preset = predefined.find(
    ({ value }: { value: QuantityInput }) =>
      value.exact === exact && value.lower === lower && value.upper === upper
  )
  if (preset) return preset.key
  if (exact != null) return 'Exact'
  return lower != null || upper != null ? 'Custom' : 'Unknown'
}

// An empty exact input, an empty range and an unknown quantity can all be represented
// by an empty object. Track the selected mode separately while the user edits.
const pick = ref(initialMode(model.value))

// Copy preset values before editing and keep exact counts and range bounds mutually exclusive.
function selectQuantity(mode: PickMode) {
  pick.value = mode
  const preset = predefined.find(({ key }) => key === mode)
  if (preset) {
    model.value = { ...preset.value }
  } else if (mode === 'Custom' && model.value.exact == null) {
    const { lower, upper } = model.value
    model.value = { lower, upper }
  } else {
    model.value = {}
  }
}
</script>

<style scoped lang="scss"></style>
