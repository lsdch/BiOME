<template>
  <v-card
    title="Sampling details"
    subtitle="Metadata on the sampling position and protocol. All optional, but recommended when the information is available."
    prepend-icon="mdi-package-variant"
  >
    <v-divider />
    <v-card-text fluid class="d-flex flex-column ga-8">
      <v-text-field
        v-model="sampling.site.name"
        label="Site name"
        hint="A label for the sampling site, such as the commonly used locality name, or a descriptive name for the site ; e.g., 'Forest of the Giants' or 'Survey project site A1'."
        persistent-hint
      ></v-text-field>
      <SiteFormLocationField
        v-model:user_defined_locality="manualLocation"
        @resolving="emit('resolving', $event)"
        v-model:country_code="sampling.site.country_code"
        v-model:locality="sampling.site.locality"
        :coordinates="sampling.coordinates"
        variant="outlined"
        class="border-md"
      />

      <TaxonPicker
        v-model="sampling.target_taxa"
        label="Target taxa"
        item-value="id"
        multiple
        chips
        closable-chips
        clearable
        hint="Use kingdom level taxa to indicate broad community sampling, e.g. Animalia."
        persistent-hint
      />
      <TogglableFormCard
        v-model="sections.protocol"
        title="Protocol"
        subtitle="Details about the sampling protocol"
      >
        <v-container fluid>
          <v-row>
            <v-col cols="12" sm="6">
              <FixativePicker
                label="Fixatives"
                v-model="sampling.fixatives"
                multiple
                chips
                closable-chips
                clearable
                hint="Preservatives used to store the samples, e.g. ethanol, formalin, etc."
                persistent-hint
              />
            </v-col>
            <v-col cols="12" sm="6">
              <SamplingMethodPicker
                label="Sampling methods"
                v-model="sampling.methods"
                multiple
                chips
                closable-chips
                clearable
                hint="Methods used to collect the samples, e.g. trapping, sweeping, etc."
                persistent-hint
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <v-combobox
                label="Performed by"
                v-model.trim="sampling.performed_by"
                multiple
                chips
                closable-chips
                hint="Names of people involved in the sampling event"
                persistent-hint
              />
            </v-col>
            <v-col cols="12" md="6">
              <HoursMinutesInput
                label="Sampling duration"
                :model-value="sampling.duration"
                @update:model-value="(value) => (sampling.duration = value ?? undefined)"
                clearable
              />
            </v-col>
          </v-row>
        </v-container>
      </TogglableFormCard>

      <TogglableFormCard
        v-model="sections.habitat"
        title="Habitat and access points"
        subtitle="Environmental context of the sampling site"
      >
        <v-card-text>
          <div class="d-flex align-center ga-3">
            <HabitatPicker v-model="sampling.habitats" item-value="id" multiple />

            <AccessPointsPicker
              v-model="sampling.access_points"
              label="Access points"
              hint="Pick existing terms already in use, or enter new terms"
              persistent-hint
              clearable
            />
          </div>
        </v-card-text>
      </TogglableFormCard>

      <v-textarea
        v-model="sampling.comments"
        label="Sampling comments"
        placeholder="Any additional notes about the sampling process, such as unusual conditions, observations, or other relevant information."
        persistent-placeholder
      />
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import TogglableFormCard from '@/components/forms/occurrence/TogglableFormCard.vue'
import SiteFormLocationField from '@/components/forms/SiteFormLocationField.vue'
import HoursMinutesInput from '@/components/toolkit/forms/HoursMinutesInput.vue'
import AccessPointsPicker from '@/features/occurrences/components/sampling/AccessPointsPicker.vue'
import FixativePicker from '@/features/registries/components/FixativePicker.vue'
import HabitatPicker from '@/features/registries/components/HabitatPicker.vue'
import SamplingMethodPicker from '@/features/registries/components/SamplingMethodPicker.vue'
import TaxonPicker from '@/features/taxonomy/components/TaxonPicker.vue'
import type { SamplingModel, SamplingSections } from '@/models/sampling'

// The parent keeps these switches and the location mode across unmounts while
// the user inspects an existing sampling.
const sections = defineModel<SamplingSections>('sections', { required: true })
const sampling = defineModel<SamplingModel>('sampling', { required: true })
const manualLocation = defineModel<boolean>('manualLocation', { default: false })
const emit = defineEmits<{ resolving: [value: boolean] }>()
</script>
