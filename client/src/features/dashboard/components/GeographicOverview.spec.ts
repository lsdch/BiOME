import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { client } from '@/api/gen/client.gen'
import GeographicOverview from './GeographicOverview.vue'

vi.mock('@/features/cartography/components/DeckGlMap.vue', () => ({
  default: {
    name: 'DeckGlMap',
    props: ['hexgrid'],
    methods: { setSelection: vi.fn() },
    template: '<div />'
  }
}))
vi.mock('@/features/cartography/components/popups/MultiSamplingsPopup.vue', () => ({ default: {} }))

const originalConfig = client.getConfig()
afterEach(() => client.setConfig(originalConfig))

it('loads the selected H3 metric and resolution and keeps negative samplings visible', async () => {
  const paths: string[] = []
  client.setConfig({
    baseUrl: 'https://biome.test/api/v1',
    fetch: async (request) => {
      const path = new URL(request instanceof Request ? request.url : String(request)).pathname
      paths.push(path)
      return Response.json([
        {
          h3_index: '822837fffffffff',
          occurrences_count: path.includes('h3-samplings') ? 0 : 1,
          samplings_count: 1
        }
      ])
    }
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(GeographicOverview, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: {
        VCard: { template: '<div><slot /></div>' },
        VChipGroup: { name: 'VChipGroup', template: '<div />' },
        VProgressLinear: true,
        VAlert: true,
        VBtn: true
      }
    }
  })
  await flushPromises()
  const map = wrapper.getComponent({ name: 'DeckGlMap' })
  expect(map.props('hexgrid').markers.minZoomMode).toBe('never')
  map.vm.$emit('update:zoom', 4)
  await flushPromises()
  wrapper.getComponent({ name: 'VChipGroup' }).vm.$emit('update:modelValue', 'samplings')
  await flushPromises()
  expect(paths).toEqual([
    '/api/v1/occurrences/h3/2',
    '/api/v1/occurrences/h3/4',
    '/api/v1/occurrences/h3-samplings/4'
  ])
  expect(queryClient.getQueryCache().getAll()).toHaveLength(3)
  expect(map.props('hexgrid')).toMatchObject({
    resolution: 4,
    colorBinding: { binding: 'samplings' },
    data: [{ samplings_count: 1, occurrences_count: 0 }]
  })
  wrapper.unmount()
  queryClient.clear()
})
