import { temporalOverviewQueryKey } from '@/api/gen/@tanstack/vue-query.gen'
import type { TemporalOverviewItem } from '@/api/gen/types.gen'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { createVuetify } from 'vuetify'
import TemporalOverview from './TemporalOverview.vue'

vi.mock('vue-echarts', () => ({
  default: { name: 'VChart', props: ['option'], template: '<div />' }
}))

function render(items: TemporalOverviewItem[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(temporalOverviewQueryKey(), items)
  const container = { template: '<div><slot /></div>' }
  return mount(TemporalOverview, {
    global: {
      plugins: [createVuetify(), [VueQueryPlugin, { queryClient }]],
      stubs: { VCard: container, VCardText: container, VAlert: container, VBtn: true }
    }
  })
}

it('preserves gaps and negative samplings while separating undated counts', () => {
  const wrapper = render([
    { samplings_count: 2, occurrences_count: 5 },
    { year: 2020, samplings_count: 3, occurrences_count: 9 },
    { year: 2022, samplings_count: 1, occurrences_count: 0 }
  ])
  const option = wrapper.getComponent({ name: 'VChart' }).props('option')
  expect(option.xAxis.data).toEqual(['2020', '2021', '2022'])
  expect(option.series).toMatchObject([
    { name: 'Occurrences', data: [9, 0, 0] },
    { name: 'Samplings', data: [3, 0, 1] }
  ])
  expect(wrapper.text()).toContain('Occurrences 5')
  expect(wrapper.text()).toContain('Samplings 2')
  wrapper.unmount()
})

it('displays totals without a time axis when all dates are unknown', () => {
  const wrapper = render([{ samplings_count: 2, occurrences_count: 0 }])
  expect(wrapper.findComponent({ name: 'VChart' }).exists()).toBe(false)
  expect(wrapper.text()).toContain('No dated samplings')
  expect(wrapper.text()).toContain('Samplings 2')
  wrapper.unmount()
})
