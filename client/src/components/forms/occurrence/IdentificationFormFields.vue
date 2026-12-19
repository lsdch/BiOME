<template>
  <div class="d-flex align-center ga-3 flex-wrap">
    <div v-if="lockedTaxon" class="d-flex align-center ga-3 flex-wrap">
      <TaxonChip v-if="taxon" :authorship="true" :taxon="taxon" class="mb-5" />
      <v-checkbox v-model="model.confer" label="Tentative identification (cf.)" density="compact" />
    </div>
    <TaxonPicker
      v-else
      v-model="model.taxon_id"
      :min-width="500"
      item-value="id"
      :ranks="TaxonRank.ranksUpTo('family')"
      v-bind="schema('taxon_id')"
    >
      <template #append-inner>
        <v-btn
          :active="model.confer"
          @click="model.confer = !model.confer"
          color=""
          active-color="primary"
          :variant="model.confer ? 'outlined' : 'plain'"
          rounded="sm"
          text="cf."
          size="small"
          class="font-monospace"
          v-tooltip="{
            location: 'top',
            text: 'When active, indicates a tentative identification'
          }"
        />
      </template>
    </TaxonPicker>
    <v-text-field
      v-model="model.addendum"
      label="Addendum"
      class="ml-2 flex-grow-0"
      :min-width="250"
      :density="lockedTaxon ? 'compact' : undefined"
      v-bind="schema('addendum')"
      placeholder="e.g. form A, group B..."
      persistent-placeholder
    />
  </div>
  <v-combobox
    v-model.trim="model.identified_by"
    label="Curator(s)"
    chips
    closable-chips
    clearable
    v-bind="schema('identified_by')"
    hint="Name(s) of people responsible for the identification"
  />
  <div class="d-flex align-start ga-3">
    <DateWithPrecisionField
      v-model="model.identified_on"
      v-bind="schema('identified_on')"
      :disabled="unknownDate"
      class="flex-grow-1"
      :max-width="600"
      hint="Identification date may differ from the collection date, or be the only known date for the occurrence"
      persistent-hint
    />
    <v-checkbox v-model="unknownDate" label="Unknown date" color="warning" density="compact" />
  </div>
</template>

<script setup lang="ts">
import { $IdentificationInput, Taxon, TaxonRank } from '@/api'
import DateWithPrecisionField from '@/components/toolkit/forms/DateWithPrecisionField.vue'
import { useSchemaBinding } from '@/composables/schema'
import TaxonChip from '@/features/taxonomy/components/TaxonChip'
import TaxonPicker from '@/features/taxonomy/components/TaxonPicker.vue'
import { FormProps } from '@/lib/mutations'
import type { IdentificationModel } from '@/models/identification'
import { initialModel as initialDate } from '@/models/date_with_precision'
import { reactiveComputed } from '@vueuse/core'
import { computed } from 'vue'

const model = defineModel<IdentificationModel>({ required: true })
const unknownDate = computed({
  get: () => model.value.identified_on === undefined,
  set: (unknown: boolean) => {
    model.value.identified_on = unknown ? undefined : initialDate()
  }
})

const { taxon, lockedTaxon } = defineProps<FormProps & { taxon?: Taxon; lockedTaxon?: boolean }>()

const { schema } = reactiveComputed(() => useSchemaBinding($IdentificationInput))
</script>

<style scoped lang="scss"></style>
