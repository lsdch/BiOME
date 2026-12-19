import { shallowMount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import OccurrenceCreationResult from './OccurrenceCreationResult.vue'

vi.mock('@/features/occurrences/components/CoordinatesChip', () => ({
  default: { name: 'CoordinatesChip', render: () => null }
}))

vi.mock('@/features/taxonomy/components/IdentificationChip', () => ({
  default: { name: 'IdentificationChip', props: ['identification'], render: () => null }
}))

it('shows the sampling status and links a created occurrence with its identification', async () => {
  const identification = {
    taxon: {
      id: 'taxon-id',
      name: 'Lutra lutra',
      rank: 'species',
      status: 'accepted',
      gbif_id: 5219170
    } as const,
    confer: true,
    addendum: 'form A'
  }
  const wrapper = shallowMount(OccurrenceCreationResult, {
    props: {
      isExistingSampling: false,
      sampling: {
        id: 'sampling-id',
        h3_cell: 'cell',
        site: { name: 'River station' },
        coordinates: { latitude: 48, longitude: 2 }
      },
      occurrences: [{ id: 'occurrence-id', code: 'BL-001', identification }]
    },
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        SamplingSummaryCard: false,
        RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' },
        VCard: { template: '<div><slot name="append" /><slot /></div>' },
        VListItem: { template: '<div><slot /><slot name="append" /></div>' }
      },
      components: {
        VCard: {},
        VCardText: {},
        VChip: {},
        VDivider: {},
        VList: {},
        VListItem: {},
        VListSubheader: {}
      }
    }
  })
  const link = wrapper.getComponent({ name: 'RouterLink' })
  expect(link.text()).toBe('BL-001')
  expect(link.props('to')).toEqual({
    name: 'occurrence-item',
    params: { id: 'occurrence-id', code: 'BL-001' }
  })
  expect(wrapper.getComponent({ name: 'IdentificationChip' }).props('identification')).toEqual(
    identification
  )
  expect(wrapper.text()).toContain('New sampling')
  await wrapper.setProps({ isExistingSampling: true })
  expect(wrapper.text()).toContain('Existing sampling')
  wrapper.unmount()
})
