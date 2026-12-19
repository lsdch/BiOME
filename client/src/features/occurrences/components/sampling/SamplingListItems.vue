<template>
  <v-list-item prepend-icon="mdi-family-tree">
    <template #append>
      <span class="text-caption text-muted">Target</span>
    </template>
    <div class="d-flex align-center ga-1">
      <TaxonChip v-for="taxon in sampling.target_taxa" :taxon />
    </div>
    <v-list-item-subtitle v-if="!sampling.target_taxa?.length" class="font-italic">
      NA
    </v-list-item-subtitle>
  </v-list-item>

  <v-list-item prepend-icon="mdi-update">
    <template #append>
      <span class="text-caption text-muted">Duration</span>
    </template>
    <code v-if="sampling.duration">
      {{ Duration.fromObject({ minutes: sampling.duration }).toFormat("hh'h' mm'm'") }}
    </code>
    <v-list-item-subtitle v-else class="font-italic"> NA </v-list-item-subtitle>
  </v-list-item>

  <v-list-item prepend-icon="mdi-snowflake">
    <template #append>
      <span class="text-caption text-muted">Fixative(s)</span>
    </template>
    <v-chip v-for="f in sampling.fixatives" :text="f.name" size="small" />
    <v-list-item-subtitle v-if="!sampling.fixatives?.length" class="font-italic">
      NA
    </v-list-item-subtitle>
  </v-list-item>

  <v-list-item prepend-icon="mdi-hook">
    <template #append>
      <span class="text-caption text-muted">Methods</span>
    </template>
    <v-chip v-for="m in sampling.methods" :text="m.name" size="small" />
    <v-list-item-subtitle v-if="!sampling.methods?.length" class="font-italic">
      NA
    </v-list-item-subtitle>
  </v-list-item>
  <v-list-item prepend-icon="mdi-image-filter-hdr-outline">
    <v-list-item class="px-0 no-padding">
      <template #append>
        <span class="text-caption text-muted">Habitat</span>
      </template>
      <v-list-item-subtitle v-if="!sampling.habitats?.length" class="font-italic">
        NA
      </v-list-item-subtitle>
      <v-chip
        v-for="h in sampling.habitats"
        class="ma-1"
        :text="h.name"
        :title="h.description"
        size="small"
      />
    </v-list-item>
    <v-list-item class="px-0 no-padding">
      <template #append>
        <span class="text-caption text-muted">Access points</span>
      </template>
      <v-list-item-subtitle v-if="!sampling.access_points?.length" class="font-italic">
        NA
      </v-list-item-subtitle>
      <v-chip v-for="access in sampling.access_points" class="ma-1" :text="access" size="small" />
    </v-list-item>
  </v-list-item>

  <v-list-item prepend-icon="mdi-account-multiple">
    <v-chip
      v-for="person in sampling.performed_by"
      :key="person"
      :text="person"
      size="small"
      class="ma-1"
    />
    <span v-if="!sampling.performed_by" class="text-muted">Unknown</span>
    <template #append>
      <span class="text-muted text-caption">Sampled by</span>
    </template>
  </v-list-item>
  <v-list-item v-if="sampling.comments" prepend-icon="mdi-note-edit-outline">
    <v-card variant="tonal" class="text-muted mr-4">
      <template #text>
        {{ sampling.comments }}
      </template>
    </v-card>
    <template #append>
      <span class="text-caption text-muted">Comments</span>
    </template>
  </v-list-item>
</template>

<script setup lang="ts">
import { SamplingWithDetails } from '@/api'
import TaxonChip from '@/features/taxonomy/components/TaxonChip'
import { Duration } from 'luxon'

const { sampling } = defineProps<{
  sampling: SamplingWithDetails
}>()
</script>

<style scoped lang="scss">
.v-list-item.no-padding {
  padding-inline-start: 0px !important;
}
.v-list-item__prepend > .v-icon ~ .v-list-item__spacer {
  width: 16px !important;
}
</style>
