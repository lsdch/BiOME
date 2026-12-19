<template>
  <v-card
    title="Sampling"
    variant="elevated"
    class="small-card-title"
    prepend-icon="mdi-package-down"
    :subtitle="DateWithPrecision.format(item.performed_on, undefined, 'Date unspecified')"
  >
    <!-- <template v-if="isGranted('Maintainer') || (isGranted('Maintainer') && isOwner(item))" #append>
      <v-btn icon="mdi-pencil" variant="tonal" size="small" @click="emit('edit')" />
    </template> -->
    <template #append v-if="item.site.country">
      <div class="d-flex align-center ga-1">
        <CoordinatesChip :coordinates="item.coordinates" label />
        <CoordPrecisionChip :precision="item.coordinates.precision" label />
      </div>
    </template>
    <v-divider />
    <v-list-item
      prepend-icon="mdi-map-marker-outline"
      :title="item.site.name || item.site.code"
      :subtitle="item.site.locality"
    >
      <template #title>
        {{ item.site.name || item.site.code }}
      </template>
      <template #append v-if="item.site.country">
        <CountryChip :country="item.site.country" size="small" />
      </template>
    </v-list-item>
    <ItemLocationMap :item="item" :height="500" :exclude-ids="[item.id]" />
    <v-divider />
    <v-list>
      <v-list-group value="Details" prepend-icon="mdi-text-box">
        <template #activator="{ props }">
          <v-list-item v-bind="props" title="Details" lines="two" />
        </template>
        <SamplingListItems :sampling="item" />
      </v-list-group>
    </v-list>
  </v-card>
</template>

<script setup lang="ts">
import { DateWithPrecision, SamplingWithDetails } from '@/api/adapters'
import CoordPrecisionChip from '@/components/toolkit/ui/CoordPrecisionChip'
import CountryChip from '@/components/toolkit/ui/CountryChip'
import ItemLocationMap from '@/features/cartography/components/ItemLocationMap.vue'
import SamplingListItems from '@/features/occurrences/components/sampling/SamplingListItems.vue'
import CoordinatesChip from './CoordinatesChip'

const { item } = defineProps<{
  item: { id: string } & SamplingWithDetails
}>()
const emit = defineEmits<{
  edit: []
}>()
</script>

<style lang="scss"></style>
