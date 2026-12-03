<template>
  <v-alert v-if="error" type="error" variant="tonal">
    Failed to retrieve habitat resolutions.
    <v-btn text="Retry" variant="text" @click="refetch()" />
  </v-alert>
  <v-alert v-if="habitatsError" type="error" variant="tonal">
    Failed to retrieve habitats.
    <v-btn text="Retry" variant="text" @click="refetchHabitats()" />
  </v-alert>
  <v-data-table
    :items="resolutions ?? []"
    :headers="headers"
    :loading="isPending"
    item-value="input_text"
    :items-per-page="25"
  >
    <template #item.status="{ item }">
      <v-icon
        :color="statusIcons[resolutionFor(item).status].color"
        v-tooltip="statusIcons[resolutionFor(item).status].label"
      >
        {{ statusIcons[resolutionFor(item).status].icon }}
      </v-icon>
      <!-- <v-chip size="small">{{ statusLabels[resolutionFor(item).status] }}</v-chip> -->
    </template>
    <template #item.habitats="{ item }">
      <v-select
        v-if="resolutionFor(item).status !== 'discard'"
        :menu="openMenu === rowKey(item)"
        :model-value="habitatSelection(item)"
        :items="existingHabitatOptions"
        :loading="habitatsPending"
        :disabled="habitatsPending || !!habitatsError"
        :aria-label="'Existing habitats for ' + item.input_text"
        item-title="name"
        :item-value="habitatOptionValue"
        hide-details
        density="compact"
        multiple
        return-object
        chips
        closable-chips
        @update:menu="updateMenu(item, $event)"
        @update:model-value="updateHabitatSelection(item, $event)"
      >
        <template #prepend-item>
          <v-list-item
            :title="
              resolutionFor(item).create_habitats?.length
                ? 'Edit requested terms'
                : 'Request new terms'
            "
            prepend-icon="mdi-plus"
            :disabled="saving || savingRows.has(rowKey(item))"
            @click="openCreation(item)"
          />
          <v-divider />
        </template>
        <template #chip="{ item: option, props }">
          <v-chip v-if="option.kind === 'creation'" v-bind="props">
            <template #prepend>
              <v-icon icon="mdi-plus" color="success" />
            </template>
            {{ option.name }}
          </v-chip>
          <v-chip v-else v-bind="props" />
        </template>
      </v-select>
    </template>
    <template #item.include="{ item }">
      <v-switch
        :model-value="resolutionFor(item).status !== 'discard'"
        :aria-label="'Include habitat term ' + item.input_text"
        color="primary"
        density="compact"
        hide-details
        @update:model-value="setIncluded(item, $event === true)"
      />
      <v-progress-linear
        v-if="savingRows.has(rowKey(item))"
        aria-label="Saving habitat resolution"
        indeterminate
      />
      <v-alert v-if="failedRows.has(rowKey(item))" type="error" variant="tonal" density="compact">
        Failed to save habitat resolution.
        <v-btn text="Retry" variant="text" size="small" @click="saveRow(item)" />
      </v-alert>
    </template>
  </v-data-table>
  <v-dialog v-model="dialog" max-width="750" :persistent="saving">
    <v-card title="Request new habitats">
      <v-form ref="form" :disabled="saving" @submit.prevent="saveCreation">
        <v-card-text>
          <p class="mb-4 text-pre-wrap">{{ editing?.input_text }}</p>
          <v-alert type="info" variant="tonal" class="mb-4">
            New habitats will be created when the batch is materialized.
          </v-alert>
          <v-card
            v-for="(habitat, index) in creations"
            :key="index"
            variant="outlined"
            class="mb-3"
          >
            <v-card-text>
              <v-text-field
                v-model="habitat.name"
                label="Habitat name"
                :rules="[
                  (value: string) => !!value?.trim() || 'A habitat name is required',
                  (value: string) =>
                    creations.filter(
                      (entry) => entry.name.trim().toLowerCase() === value.trim().toLowerCase()
                    ).length === 1 || 'Names must be unique'
                ]"
              />
              <v-text-field v-model="habitat.facet" label="Facet (optional)" />
              <v-textarea
                v-model="habitat.description"
                label="Description (optional)"
                auto-grow
                :rows="2"
                :counter="4000"
                :rules="[
                  (value: string) =>
                    !value || [...value].length <= 4000 || 'Maximum 4000 characters'
                ]"
              />
              <v-btn
                text="Remove"
                variant="text"
                :disabled="creations.length === 1"
                @click="creations.splice(index, 1)"
              />
            </v-card-text>
          </v-card>
          <v-btn
            text="Add habitat"
            prepend-icon="mdi-plus"
            variant="text"
            @click="creations.push({ name: '' })"
          />
          <v-alert v-if="saveError" type="error" variant="tonal" class="mt-4">
            {{ saveError }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn text="Cancel" :disabled="saving" @click="dialog = false" />
          <v-btn text="Request terms" type="submit" color="primary" :loading="saving" />
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type {
  HabitatInput,
  SamplingHabitatResolution,
  SamplingHabitatResolutionInput,
  VocabResolutionStatus
} from '@/api'
import {
  getHabitatsResolutionOptions,
  getHabitatsResolutionQueryKey,
  listHabitatsOptions,
  resolveHabitatsMutation
} from '@/api/gen/@tanstack/vue-query.gen'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, reactive, ref, shallowReactive, watch } from 'vue'
import { VForm } from 'vuetify/components'

const { import_id } = defineProps<{ import_id: UUID }>()
const {
  data: resolutions,
  error,
  isPending,
  refetch
} = useQuery(computed(() => getHabitatsResolutionOptions({ path: { id: import_id } })))
const {
  data: habitats,
  error: habitatsError,
  isPending: habitatsPending,
  refetch: refetchHabitats
} = useQuery(listHabitatsOptions())
const queryClient = useQueryClient()
const { mutateAsync } = useMutation({
  ...resolveHabitatsMutation(),
  onSuccess: (_, { path }) =>
    queryClient.invalidateQueries({ queryKey: getHabitatsResolutionQueryKey({ path }) })
})
const headers = [
  { key: 'input_text', title: 'Input Text' },
  { key: 'status', title: 'Status' },
  { key: 'habitats', title: 'Resolved Habitats', sortable: false },
  { key: 'include', title: 'Include', sortable: false }
]

const statusIcons: Record<VocabResolutionStatus, { icon: string; label: string; color: string }> = {
  pending: { icon: 'mdi-clock-outline', label: 'Pending', color: 'grey' },
  auto_resolved: { icon: 'mdi-cogs', label: 'Auto-resolved', color: 'blue' },
  selected: { icon: 'mdi-check-outline', label: 'Selected', color: 'green' },
  request_creation: {
    icon: 'mdi-plus-circle-outline',
    label: 'Creation requested',
    color: 'orange'
  },
  discard: { icon: 'mdi-cancel', label: 'Ignored', color: 'red' }
}

type ExistingHabitatOption = {
  kind: 'existing'
  id: string
  name: string
  props?: { subtitle?: string }
}
type HabitatOption =
  ExistingHabitatOption | { kind: 'creation'; index: number; name: string; habitat: HabitatInput }

const existingHabitatsById = computed(
  () =>
    new Map(
      (habitats.value ?? []).map(({ id, name, facet }) => [
        id,
        { kind: 'existing', id, name, props: { subtitle: facet || undefined } } as const
      ])
    )
)
const existingHabitatOptions = computed<HabitatOption[]>(() => [
  ...existingHabitatsById.value.values()
])

const pendingRows = shallowReactive(new Map<string, SamplingHabitatResolutionInput>())
const savingRows = reactive(new Set<string>())
const failedRows = reactive(new Set<string>())
const saving = ref(false)
const openMenu = ref<string>()
const dialog = ref(false)
const form = ref<InstanceType<typeof VForm>>()
const editing = ref<SamplingHabitatResolution>()
const creations = ref<HabitatInput[]>([])
const saveError = ref('')

watch(
  () => import_id,
  () => {
    openMenu.value = undefined
    dialog.value = false
    editing.value = undefined
  }
)

function rowKey(item: SamplingHabitatResolution) {
  return JSON.stringify([item.import_id, item.input_text])
}

function resolutionFor(item: SamplingHabitatResolution) {
  return pendingRows.get(rowKey(item)) ?? item
}

function updateMenu(item: SamplingHabitatResolution, open: boolean) {
  const key = rowKey(item)
  if (open) openMenu.value = key
  else if (openMenu.value === key) openMenu.value = undefined
}

function habitatOptionValue(option: HabitatOption) {
  return option.kind === 'existing' ? option.id : option.index
}

function habitatSelection(item: SamplingHabitatResolution): HabitatOption[] {
  const { habitat_ids, create_habitats } = resolutionFor(item)
  return [
    ...(habitat_ids ?? []).map(
      (id): ExistingHabitatOption =>
        existingHabitatsById.value.get(id) ?? { kind: 'existing', id, name: id }
    ),
    ...(create_habitats ?? []).map((habitat, index): HabitatOption => ({
      kind: 'creation',
      index,
      name: habitat.name,
      habitat
    }))
  ]
}

function updateHabitatSelection(item: SamplingHabitatResolution, options: HabitatOption[]) {
  return updateHabitats(
    item,
    options.filter((option) => option.kind === 'existing').map((option) => option.id),
    options.filter((option) => option.kind === 'creation').map((option) => option.habitat)
  )
}

function updateHabitats(
  item: SamplingHabitatResolution,
  habitatIds: string[],
  createHabitats: HabitatInput[]
) {
  const status = createHabitats.length
    ? 'request_creation'
    : habitatIds.length
      ? 'selected'
      : 'pending'
  pendingRows.set(rowKey(item), {
    input_text: item.input_text,
    status,
    habitat_ids: habitatIds.length ? [...habitatIds] : undefined,
    create_habitats: createHabitats.length ? createHabitats : undefined
  })
  return saveRow(item)
}

function setIncluded(item: SamplingHabitatResolution, included: boolean) {
  updateMenu(item, false)
  pendingRows.set(rowKey(item), {
    input_text: item.input_text,
    status: included ? 'pending' : 'discard'
  })
  return saveRow(item)
}

function openCreation(item: SamplingHabitatResolution) {
  if (savingRows.has(rowKey(item)) || saving.value) return
  updateMenu(item, false)
  editing.value = item
  const requested = resolutionFor(item).create_habitats
  creations.value = requested?.length
    ? requested.map((habitat) => ({ ...habitat }))
    : [{ name: item.input_text }]
  saveError.value = ''
  form.value?.resetValidation()
  dialog.value = true
}

async function saveRow(item: SamplingHabitatResolution) {
  const key = rowKey(item)
  if (savingRows.has(key)) return

  failedRows.delete(key)
  savingRows.add(key)
  try {
    // Keep one write in flight per row and send the latest queued decision next.
    let decision = pendingRows.get(key)
    while (decision) {
      try {
        await mutateAsync({ path: { id: item.import_id }, body: decision })
        if (pendingRows.get(key) === decision) pendingRows.delete(key)
      } catch {
        if (pendingRows.get(key) === decision) {
          failedRows.add(key)
          break
        }
      }
      decision = pendingRows.get(key)
    }
  } finally {
    savingRows.delete(key)
  }
}

async function saveCreation() {
  const item = editing.value
  if (!item || saving.value || !(await form.value?.validate())?.valid || editing.value !== item)
    return

  const key = rowKey(item)
  if (!dialog.value || saving.value || savingRows.has(key)) return
  saving.value = true
  saveError.value = ''
  try {
    await mutateAsync({
      path: { id: item.import_id },
      body: {
        input_text: item.input_text,
        status: 'request_creation',
        habitat_ids: resolutionFor(item).habitat_ids,
        create_habitats: creations.value.map((habitat) => ({
          name: habitat.name.trim(),
          facet: habitat.facet?.trim() || undefined,
          description: habitat.description || undefined
        }))
      }
    })
    pendingRows.delete(key)
    failedRows.delete(key)
    if (editing.value === item) dialog.value = false
  } catch {
    if (editing.value === item)
      saveError.value = 'Failed to request new habitats. Please try again.'
  } finally {
    saving.value = false
  }
}
</script>
