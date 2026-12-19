<template>
  <div class="d-flex flex-column ga-4">
    <v-card v-if="item.comments" :variant :border>
      <v-card-text class="d-flex justify-space-between">
        {{ item.comments }}
        <span class="text-muted text-caption">Comments</span>
      </v-card-text>
    </v-card>
    <v-card
      title="Identification"
      class="small-card-title"
      prepend-icon="mdi-microscope"
      :variant
      :border
      :subtitle="DateWithPrecision.format(item.identification.identified_on)"
    >
      <v-card-text>
        <div class="d-flex align-center justify-space-between ga-1">
          <IdentificationChip :identification="item.identification" class="my-1" />
          <span v-if="item.identification.identified_by" class="text-no-wrap">
            by
            <v-chip
              v-for="person in item.identification.identified_by"
              :key="person"
              :text="person"
            />
          </span>
          <span class="text-muted" v-else>Curator unspecified</span>
        </div>
        <div v-if="item.identification.verbatim" class="d-flex align-center ga-2 mt-3 text-muted">
          Verbatim&nbsp;:
          <span class="font-monospace">{{ item.identification.verbatim }}</span>
          <InlineHelp
            text="Verbatim name from the source. For traceability purpose only. This is always superseded by the identification above."
          />
        </div>
      </v-card-text>
    </v-card>
    <v-card
      title="Content"
      class="small-card-title"
      prepend-icon="mdi-hexagon-multiple"
      :variant
      :border
    >
      <v-list>
        <v-list-item>
          <template #title>
            <QuantityChip v-if="item.quantity" :quantity="item.quantity" />
            <span v-else class="text-muted text-caption">NA</span>
          </template>
          <template #append>
            <span class="text-muted text-caption">Quantity</span>
          </template>
        </v-list-item>
        <v-card-text v-if="item.content_description">
          <v-card :elevation="-5" :variant="variant ?? 'tonal'" :border>
            <v-card-text>
              {{ item.content_description }}
            </v-card-text>
          </v-card>
        </v-card-text>
      </v-list>
    </v-card>
    <v-card
      class="small-card-title"
      title="References"
      prepend-icon="mdi-newspaper-variant"
      :variant
      :border
    >
      <v-divider />
      <v-list>
        <v-list-item>
          <span v-if="!item.references" class="text-muted text-caption"> NA </span>
          <div v-else class="d-flex ga-2">
            <PublicationChip v-for="publication in item.references" :publication />
          </div>
          <template #append>
            <span class="text-muted text-caption">Publication(s)</span>
          </template>
        </v-list-item>
        <v-divider></v-divider>
        <v-list-item>
          <div class="d-flex ga-2">
            <v-chip v-for="source in item.sources" :text="source" />
          </div>
          <span v-if="!item.sources" class="text-muted text-caption"> NA </span>
          <template #append>
            <span class="text-muted text-caption">Data source(s)</span>
          </template>
        </v-list-item>
        <v-divider></v-divider>
        <v-list-item>
          <v-list class="mr-2">
            <v-list-item
              v-for="col in item.collections"
              class="text-wrap text-caption rounded-sm"
              link
            >
              {{ col.name }}
              <v-chip v-for="voucher in col.vouchers" size="small" prepend-icon="mdi-pound">
                {{ voucher }}
              </v-chip>
            </v-list-item>
          </v-list>
          <span v-if="!item.collections?.length" class="text-muted text-caption"> NA </span>
          <template #append>
            <span class="text-muted text-caption">Collection(s)</span>
          </template>
        </v-list-item>
      </v-list>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { DateWithPrecision, type OccurrenceWithDetails } from '@/api'
import InlineHelp from '@/components/toolkit/ui/InlineHelp.vue'
import PublicationChip from '@/features/registries/components/PublicationChip.tsx'
import IdentificationChip from '@/features/taxonomy/components/IdentificationChip'
import type { VCard } from 'vuetify/components'
import QuantityChip from './QuantityChip'

defineProps<{
  item: OccurrenceWithDetails
  variant?: VCard['$props']['variant']
  border?: VCard['$props']['border']
}>()
</script>
