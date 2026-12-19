<template>
  <div>
    <v-combobox
      class="required"
      label="Collection"
      v-model.trim="model.name"
      :items="collections"
      density="compact"
      v-bind="schema('name')"
      hint="Name of a collection where the sample is preserved"
      clearable
    >
      <template #selection="{ item, index }">
        <div class="d-flex ga-3">
          <v-chip
            v-if="item && !collections?.includes(item)"
            size="small"
            color="success"
            text="New"
          />
          <span>{{ item }}</span>
        </div>
      </template>
    </v-combobox>
    <v-combobox
      label="Vouchers"
      multiple
      v-model.trim="model.vouchers"
      density="compact"
      v-bind="schema('vouchers')"
      clearable
      chips
      closable-chips
      hint="Identifiers of preserved specimens related to the occurrence, e.g. museum catalog numbers"
    ></v-combobox>
  </div>
</template>

<script setup lang="ts">
import { $CollectionInput, CollectionInput } from '@/api'
import { listCollectionNamesOptions } from '@/api/gen/@tanstack/vue-query.gen'
import { useSchemaBinding } from '@/composables/schema'
import { useQuery } from '@tanstack/vue-query'

const { data: collections } = useQuery(listCollectionNamesOptions())

const model = defineModel<CollectionInput>({ required: true })

const { schema } = useSchemaBinding($CollectionInput)
</script>

<style scoped lang="scss"></style>
