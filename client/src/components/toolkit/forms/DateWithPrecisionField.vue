<template>
  <v-input
    :max-width="maxWidth"
    :disabled="disabled"
    :focused="focused"
    :hint="hint"
    :persistent-hint="persistentHint"
    hide-details="auto"
    indent-details
  >
    <div class="d-flex align-start w-100" @focusin="focused = true" @focusout="onFocusOut">
      <v-select
        v-model="model.precision"
        label="Precision"
        :items="$EventDatePrecision.enum"
        rounded="e-0"
        :max-width="150"
        :min-width="100"
        v-bind="schema('precision')"
        :disabled="disabled"
        hide-details="auto"
      />
      <CompositeDateField
        v-model="model.date"
        :precision="model.precision"
        :disabled="disabled"
        rounded="s-0"
        class="flex-grow-1"
        v-bind="schema('date')"
        :hint="hint ? '' : schema('date').hint"
        hide-details="auto"
      />
    </div>
  </v-input>
</template>

<script setup lang="ts">
import { $EventDatePrecision } from '@/api'
import { useSchemaBinding } from '@/composables/schema'
import { $schema, DateWithPrecisionModel } from '@/models/date_with_precision'
import { reactive, ref } from 'vue'
import CompositeDateField from './CompositeDateField.vue'

defineProps<{
  disabled?: boolean
  maxWidth?: number | string
  hint?: string
  persistentHint?: boolean
}>()

const focused = ref(false)

// Moving between the precision selector and date inputs keeps the shared hint visible.
function onFocusOut(event: FocusEvent) {
  const field = event.currentTarget as HTMLElement
  focused.value = field.contains(event.relatedTarget as Node | null)
}

const model = defineModel<DateWithPrecisionModel>({
  default: () => reactive({ date: {}, precision: 'day' })
})

const { schema } = useSchemaBinding($schema)
</script>
