import { shallowMount } from '@vue/test-utils'
import { latLngToCell } from 'h3-js'
import { expect, it, vi } from 'vitest'
import NearbyStationsMap from './NearbyStationsMap.vue'

vi.mock('./DeckGlMap.vue', () => ({
  default: {
    name: 'DeckGlMap',
    props: ['markerLayers'],
    template: '<div><slot name="legend" /></div>'
  }
}))
vi.mock('./popups/MultiSamplingsPopup.vue', () => ({ default: {} }))

it('changes marker colors without duplicating markers or changing cluster counts', async () => {
  const single = latLngToCell(48, 2, 12)
  const cluster = latLngToCell(48.001, 2, 12)
  const wrapper = shallowMount(NearbyStationsMap, {
    global: { stubs: { DeckGlMap: false, VListItem: true, VDivider: true } },
    props: {
      proximityRadius: 1000,
      nearbySamplingCells: new Set<string>(),
      highlightedCells: new Set([cluster]),
      nearbyCells: [single, cluster].map((h3_index, index) => ({
        h3_index,
        distance_meters: 100,
        samplings_count: index + 1,
        occurrences_count: index + 1,
        occurring_taxa: 1,
        family_richness: 1,
        genus_richness: 1,
        species_richness: 1
      }))
    }
  })
  const layers = () => wrapper.getComponent({ name: 'DeckGlMap' }).props('markerLayers')
  const [regular, highlighted] = layers()
  expect(wrapper.text()).toContain('No matching taxon')
  expect(wrapper.text()).toContain('At least one selected taxon')
  expect(regular.config.fillColor).not.toEqual(highlighted.config.fillColor)
  expect(regular.data).toMatchObject([{ h3_index: single }])
  expect(highlighted.data).toMatchObject([{ h3_index: cluster }])
  expect(highlighted.getText(highlighted.data[0])).toBe('2')
  await wrapper.setProps({ highlightedCells: new Set([single]) })
  expect(layers()[0].data).toMatchObject([{ h3_index: cluster }])
  expect(layers()[1].data).toMatchObject([{ h3_index: single }])
  await wrapper.setProps({ proximityRadius: 0 })
  expect(wrapper.text()).toBe('')
  await wrapper.setProps({ proximityRadius: 1000, highlightedCells: undefined })
  expect(wrapper.text()).toBe('')
  wrapper.unmount()
})
