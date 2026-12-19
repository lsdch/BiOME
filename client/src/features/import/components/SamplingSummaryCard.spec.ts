import { shallowMount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import SamplingSummaryCard from './SamplingSummaryCard.vue'

vi.mock('@/features/occurrences/components/CoordinatesChip', () => ({
  default: { name: 'CoordinatesChip', render: () => null }
}))

it('shows the same month and altitude before and after the sampling is saved', async () => {
  const coordinates = { latitude: 48, longitude: 2, precision: 0 }
  const wrapper = shallowMount(SamplingSummaryCard, {
    props: {
      existing: false,
      sampling: {
        site: { country_code: 'FRA' },
        coordinates,
        altitude: 0,
        performed_on: { date: { year: 2024, month: 2 }, precision: 'month' }
      }
    },
    global: {
      renderStubDefaultSlot: true,
      components: { VCard: {}, VChip: {}, VCardText: {} },
      stubs: {
        VCard: { template: '<div><slot name="append" /><slot /></div>' },
        CountryChip: {
          name: 'CountryChip',
          props: ['country'],
          template: '<span>{{ country.code }}</span>'
        }
      }
    }
  })
  function checkSummary() {
    expect(wrapper.text()).toContain('New sampling')
    expect(wrapper.text()).toContain('Not provided')
    expect(wrapper.text()).toContain('FRA')
    expect(wrapper.text()).toContain('Feb 2024')
    expect(wrapper.text()).toContain('0 m')
  }
  checkSummary()
  const country = {
    code: 'FRA',
    name: 'France',
    continent: 'Europe',
    subcontinent: 'Western Europe'
  }
  await wrapper.setProps({
    sampling: {
      id: 'sampling-id',
      h3_cell: 'cell',
      site: { country },
      coordinates,
      altitude: 0,
      performed_on: { date: new Date(2024, 1, 1), precision: 'month' }
    }
  })
  checkSummary()
  expect(wrapper.getComponent({ name: 'CountryChip' }).props('country')).toEqual(country)
  wrapper.unmount()
})
