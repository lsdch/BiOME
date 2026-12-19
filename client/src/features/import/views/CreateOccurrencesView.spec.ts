import { OccurrencesService, SamplingsService } from '@/api'
import { listDatasetsQueryKey } from '@/api/gen/@tanstack/vue-query.gen'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { createVuetify } from 'vuetify'
import { VTabsWindow, VTabsWindowItem } from 'vuetify/components/VTabs'
import CreateOccurrencesView from './CreateOccurrencesView.vue'

vi.mock('@/features/occurrences/components/CoordinatesChip', () => ({
  default: { name: 'CoordinatesChip', props: ['coordinates'], render: () => null }
}))

vi.mock('@/features/taxonomy/components/IdentificationChip', () => ({
  default: { name: 'IdentificationChip', props: ['identification'], render: () => null }
}))

const { samplings } = vi.hoisted(() => ({
  samplings: [
    { id: 'farther', site: { name: 'Other station' }, h3_cell: 'cell', distance_meters: 20 },
    {
      id: 'nearest',
      site: { name: 'Nearby station' },
      h3_cell: 'cell',
      distance_meters: 10,
      performed_on: { precision: 'year', date: new Date(2019, 0, 1) },
      occurrences: [
        { id: 'occ-1', identification: { taxon: { id: 'taxon-otter', name: 'Lutra lutra' } } },
        { id: 'occ-2', identification: { taxon: { id: 'taxon-otter', name: 'Lutra lutra' } } }
      ]
    },
    { id: 'outside', site: { name: 'Outside cluster' }, h3_cell: 'other', distance_meters: 30 },
    ...[40, 50, 60].map((distance) => ({
      id: String(distance),
      site: { name: `Station ${distance}` },
      h3_cell: 'cell',
      distance_meters: distance
    }))
  ].map((sampling) => ({
    ...sampling,
    coordinates: { latitude: 48, longitude: 2, precision: 0 },
    altitude: 0
  }))
}))

vi.mock('@/features/cartography/components/NearbyStationsMap.vue', async () => {
  const { defineComponent } = await import('vue')
  return {
    default: defineComponent({
      name: 'NearbyStationsMap',
      props: ['item', 'proximityRadius', 'markerOptions', 'highlightedCells'],
      emits: ['update:selection', 'update:item'],
      setup(_, { emit, expose }) {
        expose({
          selectCell: (h3_index?: string) =>
            emit(
              'update:selection',
              h3_index
                ? {
                    type: 'marker',
                    source: 'programmatic',
                    info: { object: { h3_index, samplings_count: 5 } },
                    params: {},
                    resolution: 12
                  }
                : undefined
            )
        })
        return () => null
      }
    })
  }
})

vi.mock('@/features/cartography/composables/useNearbySamplings', async () => {
  const { computed, ref } = await import('vue')
  return {
    useNearbySamplings() {
      const proximityRadius = ref(1_000)
      return {
        proximityRadius,
        nearbyOccurrences: ref(samplings),
        nearbyCells: ref([{ h3_index: 'cell' }]),
        nearbySamplingCells: computed(() => new Set(samplings.map(({ h3_cell }) => h3_cell))),
        nearbySelectionLoading: ref(false),
        showProximityProgress: ref(false),
        nearbySamplings: computed(() =>
          samplings.filter(({ distance_meters }) => distance_meters <= proximityRadius.value)
        ),
        samplingsInCell(cell: string) {
          const members = samplings.filter(({ h3_cell }) => h3_cell === cell)
          const position = members[0]
          return position ? [...members, { ...position, id: 'outside-radius' }] : members
        }
      }
    }
  }
})

vi.mock('@/features/cartography/components/popups/MultiSamplingsPopup.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'MultiSamplingsPopup',
      props: ['sampling'],
      setup(props, { slots }) {
        return () =>
          h('div', props.sampling ? slots['prepend-item']?.() : slots['cluster-samplings']?.())
      }
    })
  }
})

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.restoreAllMocks()
})

function mountView() {
  const createOccurrences = vi
    .spyOn(OccurrencesService, 'createOccurrences')
    .mockRejectedValue({ detail: 'Creation rejected' })
  const createAtSampling = vi
    .spyOn(OccurrencesService, 'createOccurrencesAtSampling')
    .mockRejectedValue({ detail: 'Creation rejected' })
  const createdSampling = {
    id: 'created-sampling',
    h3_cell: 'cell',
    site: {},
    coordinates: { latitude: 48, longitude: 2 }
  }
  const createSampling = vi.spyOn(SamplingsService, 'createSampling').mockResolvedValue({
    data: createdSampling,
    request: new Request('http://localhost/samplings'),
    response: new Response()
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(listDatasetsQueryKey(), [
    { id: 'river-surveys', label: 'River surveys' }
  ])
  const draft = {
    site: { name: 'Draft station' },
    coordinates: { latitude: 40, longitude: 3, precision: 20 },
    performed_on: { precision: 'year' as const, date: { year: 2020 } },
    methods: ['draft protocol']
  }
  const wrapper = shallowMount(CreateOccurrencesView, {
    props: { sampling: draft },
    global: {
      plugins: [
        createVuetify({ components: { VTabsWindow, VTabsWindowItem } }),
        [VueQueryPlugin, { queryClient }]
      ],
      renderStubDefaultSlot: true,
      stubs: {
        SamplingSummaryCard: false,
        OccurrenceCreationSummary: false,
        OccurrenceForm: false,
        SamplingCandidatesCard: false,
        SamplingCard: false,
        SamplingCoreFields: false,
        SamplingMetadataForm: false,
        NearbyStationsMap: false,
        MultiSamplingsPopup: false,
        VMenu: defineComponent({
          name: 'VMenu',
          setup(_, { slots }) {
            const open = ref(false)
            return () =>
              h('div', [
                slots.activator?.({ props: { onClick: () => (open.value = !open.value) } }),
                open.value
                  ? h('div', { onClick: () => (open.value = false) }, slots.default?.())
                  : undefined
              ])
          }
        }),
        VListItem: defineComponent({
          name: 'VListItem',
          props: ['title'],
          emits: ['click'],
          setup(props, { emit, slots }) {
            return () =>
              props.title
                ? h('button', { onClick: () => emit('click') }, props.title)
                : h('div', [slots.prepend?.(), slots.default?.()])
          }
        }),
        VCard: defineComponent({
          name: 'VCard',
          setup(_, { slots }) {
            return () => h('div', [slots.append?.(), slots.default?.()])
          }
        }),
        VTabsWindow: false,
        VTabsWindowItem: false,
        VWindow: false,
        VWindowItem: false
      },
      components: {
        VAlert: { name: 'VAlert', props: ['text', 'type'], emits: ['click:close'] },
        VTabs: { props: ['modelValue'], emits: ['update:modelValue'] },
        VTab: { props: ['value', 'text'] },
        VAutocomplete: {
          name: 'VAutocomplete',
          props: ['items', 'modelValue'],
          emits: ['update:modelValue']
        },
        VChip: { name: 'VChip', emits: ['click:close'] },
        VBtn: { props: ['text', 'disabled', 'icon'], emits: ['click'] },
        VCheckbox: {
          name: 'VCheckbox',
          props: ['label', 'modelValue'],
          emits: ['update:modelValue']
        },
        VTextField: { name: 'VTextField', props: ['modelValue'], emits: ['update:modelValue'] },
        VTextarea: {
          name: 'VTextarea',
          props: ['label', 'modelValue'],
          emits: ['update:modelValue']
        },
        VCardText: {},
        VContainer: {},
        VRow: {},
        VCol: {}
      }
    }
  })
  const button = (text: string) =>
    wrapper.findAllComponents({ name: 'VBtn' }).find((btn) => btn.props('text') === text)!
  const submit = button('Submit')
  const summary = wrapper.getComponent({ name: 'OccurrenceCreationSummary' })
  const summaryDialog = summary.getComponent({ name: 'CardDialog' })
  const submittedDraft = () => summary.props('modelValue')?.draft
  const taxaPicker = wrapper.findAllComponents({ name: 'TaxonPicker' })[0]!
  const otter = { id: 'taxon-otter', name: 'Lutra lutra' }
  const beaver = { id: 'taxon-beaver', name: 'Castor fiber' }
  const autocomplete = wrapper.getComponent({ name: 'VAutocomplete' })
  const samplingCard = () => wrapper.findComponent({ name: 'SamplingCard' })
  const metadataForm = () => wrapper.findComponent({ name: 'SamplingMetadataForm' })
  const map = wrapper.getComponent({ name: 'NearbyStationsMap' })
  const existingSamplingButton = button('Add occurrences to selected sampling')

  async function addOtter() {
    taxaPicker.vm.$emit('update:modelValue', [otter])
    await wrapper.vm.$nextTick()
    const otterForm = wrapper.getComponent({ name: 'OccurrenceForm' })
    expect(otterForm.props('lockedTaxon')).toBe(true)
    const otterDraft = {
      ...otterForm.props('modelValue'),
      identification: {
        ...otterForm.props('modelValue').identification,
        confer: true,
        addendum: 'form A'
      },
      comments: 'Otter tracks',
      quantity: { exact: 3 },
      content_description: 'Three specimens',
      published_in: ['article'],
      datasets: ['river-surveys']
    }
    otterForm.vm.$emit('update:modelValue', otterDraft)
    await wrapper.vm.$nextTick()
    const occurrenceCards = otterForm
      .findAllComponents({ name: 'TogglableFormCard' })
      .filter((card) => card.props('title') !== 'Collections')
    expect(occurrenceCards).toHaveLength(3)
    for (const card of occurrenceCards) card.vm.$emit('update:modelValue', true)

    await wrapper.vm.$nextTick()
  }
  return {
    wrapper,
    button,
    submit,
    summary,
    summaryDialog,
    submittedDraft,
    draft,
    map,
    taxaPicker,
    otter,
    beaver,
    addOtter,
    autocomplete,
    existingSamplingButton,
    samplingCard,
    metadataForm,
    createOccurrences,
    createAtSampling,
    createSampling,
    createdSampling
  }
}

it('opens and dismisses a negative sampling summary and reports invalid dates', async () => {
  const { wrapper, submit, summary, summaryDialog, submittedDraft, draft, createSampling } =
    mountView()
  expect(wrapper.findAllComponents({ name: 'OccurrenceForm' })).toHaveLength(0)
  const locationField = wrapper.getComponent({ name: 'SiteFormLocationField' })
  locationField.vm.$emit('resolving', true)
  await wrapper.vm.$nextTick()
  expect(submit.props('disabled')).toBe(true)
  locationField.vm.$emit('resolving', false)
  await wrapper.vm.$nextTick()
  expect(submit.props('disabled')).toBe(false)
  expect(summaryDialog.props('modelValue')).toBe(false)
  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(submittedDraft()).toEqual({ sampling: draft, occurrences: [] })
  expect(summaryDialog.props('modelValue')).toBe(true)
  expect(summary.text()).toContain('New sampling')
  expect(summary.text()).toContain('Draft station')
  expect(summary.text()).toContain('2020')
  expect(summary.getComponent({ name: 'CoordinatesChip' }).props('coordinates')).toEqual(
    draft.coordinates
  )
  expect(summary.text()).toContain('No taxa recorded')
  expect(summary.findAll('li')).toHaveLength(0)
  summaryDialog.vm.$emit('update:modelValue', false)
  await wrapper.vm.$nextTick()
  expect(summaryDialog.props('modelValue')).toBe(false)

  expect(submittedDraft()).toBeUndefined()
  summary.vm.$emit('confirm')
  expect(createSampling).not.toHaveBeenCalled()

  draft.performed_on.date.year = 0
  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(summaryDialog.props('modelValue')).toBe(false)
  expect(wrapper.getComponent({ name: 'VAlert' }).props('text')).toContain('valid date')
})

it('passes active sections to the creation request and displays server errors', async () => {
  const { wrapper, addOtter, submit, summary, summaryDialog, submittedDraft, createOccurrences } =
    mountView()
  await addOtter()
  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(submittedDraft().occurrences[0].comments).toBe('Otter tracks')
  expect(createOccurrences).not.toHaveBeenCalled()
  summary.vm.$emit('confirm')
  await flushPromises()
  expect(createOccurrences.mock.calls[0]?.[0].body).toMatchObject({
    sampling: { site: { name: 'Draft station' } },
    occurrences: [
      {
        identification: { addendum: 'form A' },
        datasets: ['river-surveys'],
        quantity: { exact: 3 },
        content_description: 'Three specimens',
        published_in: ['article']
      }
    ]
  })
  const creationAlert = () => wrapper.findComponent({ name: 'VAlert' })
  expect(creationAlert().props('text')).toBe('Creation rejected')
  expect(summaryDialog.props('modelValue')).toBe(false)
  creationAlert().vm.$emit('click:close')
  await wrapper.vm.$nextTick()
  expect(creationAlert().exists()).toBe(false)
})

it('synchronizes the map radius, cluster navigation and position menu', async () => {
  const { wrapper, draft, autocomplete, samplingCard, metadataForm, map, button } = mountView()
  expect(samplingCard().exists()).toBe(false)
  expect(wrapper.getComponent({ name: 'SamplingCoreFields' }).props('sampling')).toEqual(draft)
  expect(metadataForm().props('sampling')).toEqual(draft)
  const popup = () => wrapper.findComponent({ name: 'MultiSamplingsPopup' })
  await wrapper.vm.$nextTick()
  const listItem = (title: string) =>
    popup()
      .findAllComponents({ name: 'VListItem' })
      .find((item) => item.props('title') === title)
  const sortedSamplings = [samplings[1], samplings[0], ...samplings.slice(2)]
  const slider = wrapper.getComponent({ name: 'ProximityRadiusSlider' })
  const dialog = wrapper.getComponent({ name: 'NearbyOccurrencesDialog' })
  expect(dialog.props('samplings')).toEqual(sortedSamplings)
  expect(dialog.props('disabled')).toBe(false)
  slider.vm.$emit('update:modelValue', 1)
  await wrapper.vm.$nextTick()
  expect(map.props('proximityRadius')).toBe(1)
  expect(dialog.props('modelValue')).toBe(1)
  expect(dialog.props('disabled')).toBe(true)
  expect(autocomplete.props('items')).toEqual([])

  dialog.vm.$emit('update:modelValue', 1_000)
  await wrapper.vm.$nextTick()
  expect(map.props('proximityRadius')).toBe(1_000)
  expect(slider.props('modelValue')).toBe(1_000)
  expect(dialog.props('disabled')).toBe(false)
  expect(autocomplete.props('items')).toEqual(sortedSamplings)

  const positionButton = button('Use sampling position')
  const positionMenu = wrapper.getComponent({ name: 'VMenu' })
  const lastDraftUpdate = () => wrapper.emitted('update:sampling')?.at(-1)?.[0]
  expect(positionButton.props('disabled')).toBe(true)

  const cluster = {
    type: 'marker',
    info: { object: { h3_index: 'cell', samplings_count: 5 } },
    params: {},
    resolution: 12
  }
  map.vm.$emit('update:selection', cluster)
  await wrapper.vm.$nextTick()
  expect(autocomplete.props('modelValue')).toBeNull()
  expect(popup().exists()).toBe(true)
  expect(popup().props('sampling')).toBeUndefined()

  expect(autocomplete.props('items')).toEqual(
    sortedSamplings.filter(({ h3_cell }) => h3_cell === 'cell')
  )
  expect(listItem('Station 60')).toBeUndefined()
  listItem('View all 5 nearby samplings')?.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(listItem('Station 60')).toBeDefined()
  listItem('Station 60')?.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(autocomplete.props('modelValue')).toBe('60')
  expect(popup().props('sampling')).toEqual(samplings[5])

  listItem('Back to cluster samplings')?.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(autocomplete.props('modelValue')).toBeNull()
  expect(listItem('Station 60')).toBeUndefined()

  wrapper.getComponent({ name: 'VChip' }).vm.$emit('click:close')
  await wrapper.vm.$nextTick()
  expect(autocomplete.props('items')).toEqual(sortedSamplings)
  expect(popup().exists()).toBe(false)

  autocomplete.vm.$emit('update:modelValue', 'nearest')
  await wrapper.vm.$nextTick()
  expect(popup().props('sampling')).toEqual(samplings[1])

  positionButton.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(lastDraftUpdate()).toEqual({
    ...draft,
    site: { name: 'Nearby station' },
    coordinates: { latitude: 48, longitude: 2, precision: 0 },
    altitude: 0
  })
  expect(metadataForm().props('sampling')).toEqual(lastDraftUpdate())
  expect(positionMenu.findAllComponents({ name: 'VListItem' })).toHaveLength(0)
  map.vm.$emit('update:selection', cluster)
  await wrapper.vm.$nextTick()
  positionButton.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(wrapper.emitted('update:sampling')).toHaveLength(1)
  const positionRows = positionMenu.findAllComponents({ name: 'VListItem' })
  expect(positionRows).toHaveLength(5)
  await positionRows.find((row) => row.props('title') === 'Other station')!.trigger('click')
  await wrapper.vm.$nextTick()
  expect(lastDraftUpdate()).toMatchObject({ site: { name: 'Other station' } })
  expect(positionMenu.findAllComponents({ name: 'VListItem' })).toHaveLength(0)
})

it('locks the map for an existing sampling and restores the draft on deselection', async () => {
  const { wrapper, map, autocomplete, existingSamplingButton, samplingCard, metadataForm, submit } =
    mountView()
  expect(existingSamplingButton.props('disabled')).toBe(true)
  autocomplete.vm.$emit('update:modelValue', 'nearest')
  await wrapper.vm.$nextTick()
  expect(existingSamplingButton.props('disabled')).toBe(false)
  const draftItem = map.props('item')
  const draftCoordinates = { latitude: 47, longitude: 1, precision: 15 }
  draftItem.coordinates = { ...draftCoordinates }
  expect(map.props('markerOptions').draggable).toBe(true)
  existingSamplingButton.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(map.props('item').coordinates).toEqual(samplings[1].coordinates)
  expect(map.props('item').coordinates).not.toBe(samplings[1].coordinates)
  expect(map.props('markerOptions').draggable).toBe(false)
  expect(map.props('proximityRadius')).toBe(0)
  map.vm.$emit('update:item', { site: {}, coordinates: { latitude: 49, longitude: 4 } })
  await wrapper.vm.$nextTick()
  expect(map.props('item').coordinates).toEqual(samplings[1].coordinates)
  expect(draftItem.coordinates).toEqual(draftCoordinates)
  expect(wrapper.findComponent({ name: 'SamplingCoreFields' }).exists()).toBe(false)
  expect(samplingCard().props('existingSampling')).toEqual(samplings[1])
  expect(metadataForm().exists()).toBe(false)
  const dropSamplingButton = wrapper
    .findAllComponents({ name: 'VBtn' })
    .find((button) => button.props('icon') === 'mdi-arrow-u-left-top')!
  dropSamplingButton.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(map.props('item')).toBe(draftItem)
  expect(map.props('item').coordinates).toEqual(draftCoordinates)
  expect(map.props('markerOptions').draggable).toBe(true)
  expect(map.props('proximityRadius')).toBe(1_000)
  expect(wrapper.findComponent({ name: 'VTabs' }).exists()).toBe(false)
  expect(wrapper.findComponent({ name: 'SamplingCoreFields' }).exists()).toBe(true)
  expect(samplingCard().exists()).toBe(false)
  expect(metadataForm().exists()).toBe(true)
  expect(submit.props('disabled')).toBe(false)
})

it('highlights cells only while a matching taxon is selected', async () => {
  const { wrapper, map, taxaPicker, otter, beaver } = mountView()
  expect(map.props('highlightedCells')).toEqual(new Set())
  taxaPicker.vm.$emit('update:modelValue', [beaver, otter])
  await wrapper.vm.$nextTick()
  expect(map.props('highlightedCells')).toEqual(new Set(['cell']))
  taxaPicker.vm.$emit('update:modelValue', [beaver])
  await wrapper.vm.$nextTick()
  expect(map.props('highlightedCells')).toEqual(new Set())
})

it('warns about recorded taxa and submits only new taxa alongside saved tabs', async () => {
  const {
    wrapper,
    addOtter,
    taxaPicker,
    otter,
    beaver,
    autocomplete,
    existingSamplingButton,
    submit,
    summary,
    summaryDialog,
    submittedDraft,
    createAtSampling
  } = mountView()
  await addOtter()
  taxaPicker.vm.$emit('update:modelValue', [beaver, otter])
  await wrapper.vm.$nextTick()
  autocomplete.vm.$emit('update:modelValue', 'nearest')
  await wrapper.vm.$nextTick()
  existingSamplingButton.vm.$emit('click')
  await wrapper.vm.$nextTick()
  const tabs = wrapper.getComponent({ name: 'VTabs' })
  expect(tabs.findAllComponents({ name: 'VTab' }).map((tab) => tab.props('value'))).toEqual([
    'occ-1',
    'occ-2',
    'new-taxon-beaver'
  ])
  expect(tabs.props('modelValue')).toBe('new-taxon-beaver')
  const duplicateAlert = () =>
    wrapper.findAllComponents({ name: 'VAlert' }).find((alert) => alert.props('type') === 'warning')
  expect(duplicateAlert()?.props('text')).toBe('The following taxa will be skipped: Lutra lutra.')
  expect(wrapper.getComponent({ name: 'OccurrenceForm' }).props('taxon')).toEqual(beaver)
  expect(submit.props('disabled')).toBe(false)
  expect(wrapper.findComponent({ name: 'ExistingOccurrenceDetails' }).exists()).toBe(false)
  tabs.vm.$emit('update:modelValue', 'occ-2')
  await wrapper.vm.$nextTick()
  const details = wrapper.getComponent({ name: 'ExistingOccurrenceDetails' })
  expect(details.props('id')).toBe('occ-2')
  expect(
    details.element.closest('.v-window-item')?.classList.contains('v-window-item--active')
  ).toBe(true)

  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(submittedDraft()).toEqual({
    samplingId: 'nearest',
    occurrences: [
      expect.objectContaining({ identification: expect.objectContaining({ taxon_id: beaver.id }) })
    ]
  })
  await wrapper.vm.$nextTick()
  expect(summaryDialog.props('modelValue')).toBe(true)
  expect(summary.text()).toContain('Existing sampling')
  expect(summary.text()).toContain('Nearby station')
  expect(summary.text()).toContain('2019')
  expect(summary.getComponent({ name: 'CoordinatesChip' }).props('coordinates')).toEqual(
    samplings[1].coordinates
  )
  expect(
    summary
      .findAllComponents({ name: 'IdentificationChip' })
      .map((chip) => chip.props('identification'))
  ).toEqual([{ taxon: beaver, confer: false }])
  summary.vm.$emit('confirm')
  await flushPromises()
  expect(createAtSampling).toHaveBeenCalledWith(
    expect.objectContaining({
      path: { id: 'nearest' },
      body: [
        expect.objectContaining({
          identification: expect.objectContaining({ taxon_id: beaver.id })
        })
      ]
    })
  )

  taxaPicker.vm.$emit('update:modelValue', [otter])
  await wrapper.vm.$nextTick()
  expect(tabs.props('modelValue')).toBe('occ-2')
  expect(submit.props('disabled')).toBe(true)
  expect(duplicateAlert()).toBeDefined()
  taxaPicker.vm.$emit('update:modelValue', null)
  await wrapper.vm.$nextTick()
  expect(duplicateAlert()).toBeUndefined()
  expect(wrapper.findAllComponents({ name: 'OccurrenceForm' })).toHaveLength(0)
  expect(submit.props('disabled')).toBe(true)
  expect(tabs.findAllComponents({ name: 'VTab' }).map((tab) => tab.props('value'))).toEqual([
    'occ-1',
    'occ-2'
  ])
})

it('passes sampling metadata through the dialog to the creation result', async () => {
  const { wrapper, map, submit, summary, submittedDraft, createSampling, createdSampling } =
    mountView()
  const coreFields = wrapper.getComponent({ name: 'SamplingCoreFields' })
  expect(coreFields.props('sampling')).toBe(map.props('item'))
  const performedOn = { precision: 'month', date: { year: 2026, month: 12 } }
  coreFields
    .getComponent({ name: 'DateWithPrecisionField' })
    .vm.$emit('update:modelValue', performedOn)
  const metadata = wrapper.getComponent({ name: 'SamplingMetadataForm' })
  expect(metadata.props('sampling')).toBe(map.props('item'))
  const samplingCards = metadata.findAllComponents({ name: 'TogglableFormCard' })
  expect(samplingCards.map((card) => card.props('modelValue'))).toEqual([true, false])
  samplingCards[1]!.vm.$emit('update:modelValue', true)
  metadata.getComponent({ name: 'VTextarea' }).vm.$emit('update:modelValue', 'Sampled after rain')
  metadata.getComponent({ name: 'TaxonPicker' }).vm.$emit('update:modelValue', ['target-id'])
  metadata.getComponent({ name: 'FixativePicker' }).vm.$emit('update:modelValue', ['ethanol'])
  metadata.getComponent({ name: 'HabitatPicker' }).vm.$emit('update:modelValue', ['habitat-id'])
  metadata.getComponent({ name: 'SamplingMethodPicker' }).vm.$emit('update:modelValue', ['trap'])
  metadata.getComponent({ name: 'HoursMinutesInput' }).vm.$emit('update:modelValue', 90)
  metadata.props('sampling').performed_by = ['Observer']
  metadata.getComponent({ name: 'AccessPointsPicker' }).vm.$emit('update:modelValue', ['bank'])
  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(submittedDraft()).toEqual({
    sampling: expect.objectContaining({
      performed_on: performedOn,
      comments: 'Sampled after rain',
      target_taxa: ['target-id'],
      fixatives: ['ethanol'],
      habitats: ['habitat-id'],
      access_points: ['bank'],
      performed_by: ['Observer'],
      methods: ['trap'],
      duration: 90
    }),
    occurrences: []
  })

  metadata.getComponent({ name: 'HoursMinutesInput' }).vm.$emit('update:modelValue', null)
  expect(map.props('item').duration).toBeUndefined()
  const siteName = metadata.getComponent({ name: 'VTextField' })
  expect(siteName.props('modelValue')).toBe('Draft station')
  siteName.vm.$emit('update:modelValue', undefined)
  submit.vm.$emit('click')
  await wrapper.vm.$nextTick()
  expect(summary.findAll('.text-muted').map((field) => field.text())).toContain('Not provided')
  expect(createSampling).not.toHaveBeenCalled()
  summary.vm.$emit('confirm')
  await flushPromises()
  expect(createSampling).toHaveBeenCalledWith(
    expect.objectContaining({ body: expect.objectContaining({ habitats: ['habitat-id'] }) })
  )
  const result = wrapper.getComponent({ name: 'OccurrenceCreationResult' })
  expect(result.props('sampling')).toEqual(createdSampling)
  expect(result.props('occurrences')).toEqual([])
  expect(result.props('isExistingSampling')).toBe(false)
  expect(wrapper.findComponent({ name: 'SamplingMetadataForm' }).exists()).toBe(false)
})
