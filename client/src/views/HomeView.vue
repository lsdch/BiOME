<template>
  <v-container fluid>
    <v-card v-if="instance" :title="instance.subtitle" :subtitle="instance.description"> </v-card>
  </v-container>
  <v-sheet min-height="100%" class="d-flex flex-column justify-space-between bg-main">
    <DashBoard />
  </v-sheet>
  <v-footer border="t-sm">
    <v-container fluid>
      <v-row class="justify-space-between align-center">
        <div></div>
        <div>
          <v-btn variant="text"> About </v-btn>
          <v-btn variant="text" :to="{ name: 'api-docs' }"> API Docs </v-btn>
        </div>
        <div class="d-flex align-center gap-2">
          <v-btn
            variant="text"
            class="font-monospace text-caption"
            :height="50"
            color=""
            rounded="md"
            active-color="primary"
            target="_blank"
            href="https://github.com/lsdch/biome"
          >
            <div class="d-flex flex-column align-end">
              <div class="d-flex align-center">
                <v-icon size="x-large">mdi-github</v-icon>
                <img
                  src="@/../../biome_logo.svg"
                  alt="BiOME Logo"
                  height="24"
                  class="py-1"
                  style="filter: brightness(0) invert(1)"
                />
              </div>
              <span v-if="version" class="text-muted">{{ version }}</span>
            </div>
          </v-btn>
        </div>
      </v-row>
    </v-container>
  </v-footer>
</template>

<script setup lang="ts">
import { useInstanceSettings } from '@/features/settings/components'
import DashBoard from '@/features/dashboard/views/DashBoard.vue'
import { useQuery } from '@tanstack/vue-query'

const { instance } = useInstanceSettings()
const { data: version } = useQuery({
  queryKey: ['instance-version'],
  async queryFn({ signal }) {
    const response = await fetch('/api/v1/openapi.json', { signal })
    if (!response.ok) {
      throw new Error(`Unable to load the instance version (HTTP ${response.status})`)
    }

    const spec: { info?: { version?: unknown } } | null = await response.json()
    const version = spec?.info?.version
    if (typeof version !== 'string' || !version.trim()) return null

    const label = version.trim()
    return label.startsWith('v') ? label : `v${label}`
  },
  staleTime: 5 * 60 * 1000,
  retry: false
})
</script>

<style scoped lang="less"></style>
