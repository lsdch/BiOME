<template>
  <v-card
    title="Dashboard message"
    subtitle="Edit the main dashboard message in Markdown"
    class="dashboard-settings d-flex flex-column"
  >
    <template v-if="hasChanges" #append>
      <div class="d-flex ga-2">
        <v-btn :disabled="isSaving" variant="text" @click="resetDraft">Reset</v-btn>
        <v-btn color="primary" variant="flat" :loading="isSaving" @click="saveMessage">
          Save
        </v-btn>
      </div>
    </template>
    <v-card-text class="editor-area d-flex flex-column">
      <CenteredSpinner v-if="isPending" text="Loading dashboard message..." />
      <v-alert v-else-if="data === undefined" class="flex-0-0" type="error" variant="tonal">
        Unable to load the dashboard message.
        <template #append>
          <v-btn variant="text" :loading="isFetching" @click="refetch()">Retry</v-btn>
        </template>
      </v-alert>
      <template v-else>
        <MdEditor
          id="dashboard-message-editor"
          class="dashboard-markdown message-editor"
          :model-value="message"
          :theme="theme.current.value.dark ? 'dark' : 'light'"
          :read-only="isSaving"
          :toolbars-exclude="['image', 'save']"
          language="en-US"
          @update:model-value="draft = $event"
        />
        <v-alert v-if="saveError" class="mt-4 flex-0-0" type="error" variant="tonal">
          Unable to save the dashboard message.
        </v-alert>
      </template>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import {
  getDashboardMessageOptions,
  getDashboardMessageQueryKey,
  setDashboardMessageMutation
} from '@/api/gen/@tanstack/vue-query.gen'
import CenteredSpinner from '@/components/toolkit/ui/CenteredSpinner'
import { useFeedback } from '@/stores/feedback'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { MdEditor } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import { computed, ref } from 'vue'
import { useTheme } from 'vuetify'

const theme = useTheme()
const queryClient = useQueryClient()
const { feedback } = useFeedback()
const { data, isPending, isFetching, refetch } = useQuery(getDashboardMessageOptions())
const draft = ref<string>()
const savedMessage = computed(() => data.value ?? '')
const message = computed(() => draft.value ?? savedMessage.value)
const hasChanges = computed(() => message.value !== savedMessage.value)

const {
  mutate,
  isPending: isSaving,
  isError: saveError,
  reset: resetMutation
} = useMutation({
  ...setDashboardMessageMutation(),
  async onSuccess(_, { body }) {
    const queryKey = getDashboardMessageQueryKey()
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, body)
    draft.value = undefined
    feedback({ message: 'Dashboard message saved', type: 'success' })
  }
})

function resetDraft() {
  draft.value = undefined
  resetMutation()
}

function saveMessage() {
  if (hasChanges.value && !isSaving.value) {
    mutate({ body: message.value })
  }
}
</script>

<style scoped>
.dashboard-settings {
  height: calc(100dvh - var(--v-layout-top, 0px) - var(--v-layout-bottom, 0px));
}

.editor-area,
.message-editor {
  flex: 1 1 0;
  min-height: 0;
}
</style>
