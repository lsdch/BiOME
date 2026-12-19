import { LocationService, ServicesService } from '@/api'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import SiteFormLocationField from './SiteFormLocationField.vue'

const delayed = vi.hoisted(() => Promise.withResolvers<void>())

vi.mock('@/api/gen/sdk.gen', () => ({
  ServicesService: {
    getGeoapifyStatus: vi.fn(async () => ({ data: { available: true } })),
    reverseGeocode: vi.fn(async ({ query }) => {
      if (query.longitude === 3) await delayed.promise
      return { data: { city: query.longitude === 2 ? 'Paris' : 'London' } }
    })
  },
  LocationService: {
    coordinatesToCountry: vi.fn(async ({ query }) => ({
      data: { code: query.longitude === 2 ? 'FRA' : 'GBR' }
    }))
  }
}))

it('resolves replaced coordinates and cached positions while respecting manual input', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const paris = { latitude: 48, longitude: 2 }
  const london = { latitude: 51, longitude: 0 }
  const wrapper = shallowMount(SiteFormLocationField, {
    props: {
      coordinates: paris,
      locality: undefined,
      country_code: undefined,
      user_defined_locality: false
    },
    global: {
      plugins: [createPinia(), [VueQueryPlugin, { queryClient }]],
      components: {
        VCard: {},
        VCardText: {},
        VProgressLinear: {},
        VCol: {},
        VRow: {},
        VTextField: {}
      }
    }
  })
  const last = (event: string) => wrapper.emitted(event)?.at(-1)?.[0]
  try {
    await flushPromises()
    expect(last('update:locality')).toBe('Paris')
    expect(last('update:country_code')).toBe('FRA')
    expect(last('resolving')).toBe(false)

    await wrapper.setProps({ coordinates: london, locality: 'Paris', country_code: 'FRA' })
    await flushPromises()
    expect(ServicesService.reverseGeocode).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: london })
    )
    expect(LocationService.coordinatesToCountry).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: london })
    )
    expect(last('update:locality')).toBe('London')
    expect(last('update:country_code')).toBe('GBR')

    await wrapper.setProps({ coordinates: paris, locality: 'London', country_code: 'GBR' })
    await flushPromises()
    expect(last('update:locality')).toBe('Paris')
    expect(last('update:country_code')).toBe('FRA')
    expect(ServicesService.reverseGeocode).toHaveBeenCalledTimes(2)
    expect(LocationService.coordinatesToCountry).toHaveBeenCalledTimes(2)

    await wrapper.setProps({ coordinates: { latitude: 45, longitude: 3 } })
    expect(last('resolving')).toBe(true)
    await wrapper.setProps({ user_defined_locality: true, locality: 'Manual', country_code: 'DEU' })
    const changes = wrapper.emitted('update:locality')?.length ?? 0
    const countries = wrapper.emitted('update:country_code')?.length ?? 0
    delayed.resolve()
    await flushPromises()
    await wrapper.setProps({ coordinates: london })
    expect(last('resolving')).toBe(false)
    expect(wrapper.emitted('update:locality')).toHaveLength(changes)
    expect(wrapper.emitted('update:country_code')).toHaveLength(countries)
  } finally {
    wrapper.unmount()
    queryClient.clear()
  }
})
