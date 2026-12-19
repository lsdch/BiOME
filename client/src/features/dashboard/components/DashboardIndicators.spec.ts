import DashboardIndicators from './DashboardIndicators.vue'
import { getDashboardSummaryQueryKey } from '@/api/gen/@tanstack/vue-query.gen'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createVuetify } from 'vuetify'
import { VCard, VIcon } from 'vuetify/components'

it('shows all five totals, including zeros, and links to the corresponding views', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(getDashboardSummaryQueryKey(), {
    occurrences_count: 12345,
    samplings_count: 7,
    taxa_count: 3,
    datasets_count: 0,
    countries_count: 2
  })
  const destinations = ['occurrences', 'taxonomy', 'occurrence-datasets', 'mapping']
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['', ...destinations].map((name) => ({ path: '/' + name, name, component: {} }))
  })
  await router.push('/')
  const wrapper = mount(DashboardIndicators, {
    global: {
      plugins: [
        router,
        createVuetify({ components: { VCard, VIcon } }),
        [VueQueryPlugin, { queryClient }]
      ]
    }
  })
  expect(wrapper.findAll('.total').map((el) => el.text())).toEqual([
    (12345).toLocaleString(),
    '7',
    '3',
    '0',
    '2'
  ])
  expect(wrapper.findAll('a').map((el) => el.attributes('href'))).toEqual(
    destinations.map((name) => '/' + name)
  )
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('showSamplings')).toHaveLength(1)
  wrapper.unmount()
  queryClient.clear()
})
