<template>
  <v-container fluid class="d-flex flex-column ga-8">
    <v-card title="Identification" class="small-card-title border-md" variant="outlined">
      <v-divider></v-divider>
      <v-card-text>
        <IdentificationFormFields
          v-model="model.identification"
          :mode
          :errors
          :taxon
          :locked-taxon="lockedTaxon"
        />
      </v-card-text>
    </v-card>
    <TogglableFormCard
      title="Content"
      subtitle="Quantity and composition of specimens in the sample"
      v-model="sections.content"
    >
      <v-card-text>
        <v-row>
          <v-col>
            <QuantityPicker
              v-model="model.quantity"
              label="Specimen quantity"
              v-bind="schema('quantity')"
            />
          </v-col>
        </v-row>
        <v-row>
          <v-col>
            <v-text-field
              v-model="model.content_description"
              label="Content description"
              placeholder="e.g. 3 males, 5 females"
              hint="Optional description of the content of the sample"
              persistent-hint
              v-bind="schema('content_description')"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </TogglableFormCard>

    <TogglableFormCard
      title="References"
      subtitle="Literature that relates to the occurrence"
      v-model="sections.references"
    >
      <v-card-text>
        <ArticlesPicker
          v-model="model.published_in"
          label="Published in"
          item-value="id"
          multiple
          clearable
          v-bind="schema('published_in')"
        />
      </v-card-text>
    </TogglableFormCard>

    <TogglableFormCard
      title="Collections"
      subtitle="Where preserved material related to the occurrence can be found"
      :model-value="!!model.collections?.length"
    >
      <template #append>
        <v-btn
          text="Add"
          variant="tonal"
          rounded="md"
          prepend-icon="mdi-plus"
          size="small"
          @click="addCollection()"
        ></v-btn>
      </template>
      <div class="d-flex ga-3 flex-column">
        <template v-for="(_, i) in model.collections">
          <v-divider></v-divider>
          <v-card flat>
            <v-card-text>
              <div class="d-flex align-center">
                <CollectionField class="flex-grow-1" v-model="model.collections![i]" />
                <v-btn
                  icon="mdi-close"
                  size="small"
                  color="error"
                  rounded="100"
                  variant="text"
                  @click="model.collections!.splice(i, 1)"
                />
              </div>
            </v-card-text>
          </v-card>
        </template>
      </div>
    </TogglableFormCard>
    <TogglableFormCard
      title="Datasets"
      subtitle="Optionally add the new occurrence to one or more datasets"
      v-model="sections.datasets"
    >
      <v-card-text>
        <DatasetPicker v-model="model.datasets" label="" multiple clearable with-form />
      </v-card-text>
    </TogglableFormCard>

    <v-divider></v-divider>
    <v-row>
      <v-col>
        <v-textarea
          label="Comments"
          v-model.trim="model.comments"
          v-bind="schema('comments')"
          hint="Additional information about the occurrence, e.g. preservation state, associated organisms, etc."
          persistent-hint
        ></v-textarea>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { $OccurrenceInput, type Taxon } from '@/api'
import { initialModel, type OccurrenceModel, type OccurrenceSections } from '@/models/occurrence'
import IdentificationFormFields from '@/components/forms/occurrence/IdentificationFormFields.vue'
import QuantityPicker from '@/components/forms/occurrence/QuantityPicker.vue'
import { useSchemaBinding } from '@/composables/schema'
import DatasetPicker from '@/features/datasets/components/DatasetPicker.vue'
import ArticlesPicker from '@/features/registries/components/ArticlesPicker.vue'
import { FormProps } from '@/lib/mutations'
import { reactiveComputed } from '@vueuse/core'
import CollectionField from './CollectionField.vue'
import TogglableFormCard from './TogglableFormCard.vue'

const model = defineModel<OccurrenceModel>({ default: () => initialModel() })

const {
  mode = 'Create',
  taxon,
  lockedTaxon
} = defineProps<FormProps & { taxon?: Taxon; lockedTaxon?: boolean }>()

const { schema } = reactiveComputed(() => useSchemaBinding($OccurrenceInput))

function addCollection() {
  if (!model.value.collections) {
    model.value.collections = []
  }
  model.value.collections.push({ name: '' })
}

const sections = defineModel<OccurrenceSections>('sections', { required: true })
</script>

<style scoped lang="scss"></style>
