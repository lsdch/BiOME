<template>
  <v-card
    class="site-location small-card-title"
    prepend-icon="mdi-town-hall"
    :variant
    :subtitle="
      user_defined_locality
        ? 'User defined'
        : Coordinates.isValidCoordinates(coordinates)
          ? 'Inferred from coordinates'
          : 'Waiting for coordinates'
    "
  >
    <template #title>
      <v-card-title>
        <template v-if="user_defined_locality || !Coordinates.isValidCoordinates(coordinates)">
          Location
        </template>
        <template v-else>
          {{ locality || 'Unknown locality' }}
          <CountryChip v-if="countryFromCoords" :country="countryFromCoords" size="small" />
          <v-chip v-else text="Unknown" size="small" />
        </template>
      </v-card-title>
    </template>
    <template #append>
      <div :class="['d-flex ga-2', { 'flex-column align-end': $vuetify.display.smAndDown }]">
        <v-switch
          v-if="status?.available"
          v-model="user_defined_locality"
          :true-value="false"
          :false-value="true"
          density="compact"
          color="primary"
          hide-details
          label="Auto"
        />
        <div class="d-flex ga-2">
          <v-btn
            v-if="status?.available"
            icon="mdi-restore"
            title="Auto-fill from coordinates"
            variant="tonal"
            color=""
            size="small"
            :disabled="!Coordinates.isValidCoordinates(coordinates)"
            @click="refetch()"
          />
          <GeoapifyStatusButton />
        </div>
      </div>
    </template>
    <v-card-text v-if="user_defined_locality || Coordinates.isValidCoordinates(coordinates)">
      <v-progress-linear v-if="resolving" indeterminate color="primary" />
      <template v-if="!status?.available || user_defined_locality">
        <div class="text-caption mb-3"></div>
        <v-row>
          <v-col cols="12" sm="6">
            <v-text-field
              label="Locality"
              v-model.trim="locality"
              @update:model-value="user_defined_locality = true"
              persistent-placeholder
              :hint="
                user_defined_locality
                  ? 'User defined locality'
                  : 'Inferred from coordinates using Geoapify'
              "
              persistent-hint
              v-bind="schema('locality')"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <CountryPicker
              :model-value="country_code ?? undefined"
              @update:model-value="setManualCountry"
              item-value="code"
              v-bind="schema('country_code')"
              clearable
            />
          </v-col>
        </v-row>
      </template>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import { $SiteInput, Geoapify } from '@/api'
import { coordinatesToCountryOptions } from '@/api/gen/@tanstack/vue-query.gen'
import CountryPicker from '@/components/toolkit/forms/CountryPicker.vue'
import GeoapifyStatusButton from '@/components/toolkit/services/geoapify/GeoapifyStatusButton.vue'
import CountryChip from '@/components/toolkit/ui/CountryChip'
import { useSchemaBinding } from '@/composables/schema'
import { Coordinates } from '@/features/cartography/coordinates'
import { useGeoapify } from '@/stores/geoapify'
import { useQuery } from '@tanstack/vue-query'
import { storeToRefs } from 'pinia'
import { computed, watch } from 'vue'

const locality = defineModel<string | null | undefined>('locality', { required: true })
const country_code = defineModel<string | null | undefined>('country_code', { required: true })
const user_defined_locality = defineModel<boolean | undefined>('user_defined_locality')
const emit = defineEmits<{ resolving: [value: boolean] }>()

const { variant, coordinates } = defineProps<{
  variant?: 'outlined' | 'flat' | 'tonal' | 'text'
  coordinates: Partial<Coordinates>
}>()

const geoapify = useGeoapify()
const { status, statusPending } = storeToRefs(geoapify)
const automatic = computed(
  () => !user_defined_locality.value && Coordinates.isValidCoordinates(coordinates)
)

const {
  data: reverseGeocodeResult,
  isFetching: reverseGeocodeIsPending,
  refetch: refetchReverseGeoCode
} = geoapify.reverseGeocodeQuery(
  // Copying a position replaces the entire coordinates object. Keep the query key in sync.
  computed(() => coordinates),
  {
    staleTime: Infinity,
    enabled: automatic
  }
)

const {
  data: countryFromCoords,
  isFetching: countryIsPending,
  refetch: refetchCountry
} = useQuery(
  computed(() => ({
    enabled: automatic.value,
    staleTime: Infinity,
    ...coordinatesToCountryOptions({
      query: {
        latitude: coordinates.latitude,
        longitude: coordinates.longitude
      }
    })
  }))
)

function setManualCountry(code: string | null) {
  user_defined_locality.value = true
  country_code.value = code ?? undefined
}

const { schema } = useSchemaBinding($SiteInput)

const resolving = computed(
  () =>
    automatic.value &&
    (statusPending.value || reverseGeocodeIsPending.value || countryIsPending.value)
)
watch(resolving, (value) => emit('resolving', value), { immediate: true })

// Watch query data directly so returning to a cached position also updates the form.
// A late response must never overwrite a manual edit.
watch(
  [automatic, reverseGeocodeResult, countryFromCoords, user_defined_locality],
  ([enabled, result, country, manual]) => {
    if (manual) return
    locality.value =
      enabled && result ? (Geoapify.Result.toLocality(result) ?? undefined) : undefined
    country_code.value = enabled ? country?.code : undefined
  },
  { immediate: true }
)

function refetch() {
  user_defined_locality.value = false
  refetchReverseGeoCode()
  refetchCountry()
}
</script>

<script lang="ts">
/**
 * Handles automatic locality and country detection based on coordinates,
 * or switch to manual input mode.
 */
export default {}
</script>

<style scoped lang="scss">
.site-location {
  .v-card-item__content {
    align-self: start;
  }
}
</style>
