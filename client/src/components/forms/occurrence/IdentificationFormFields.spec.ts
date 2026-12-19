import { shallowMount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import type { Taxon } from '@/api'
import type { IdentificationModel } from '@/models/identification'
import IdentificationFormFields from './IdentificationFormFields.vue'

vi.mock('@/features/taxonomy/components/TaxonChip', () => ({
  default: { name: 'TaxonChip', props: ['taxon'], render: () => null }
}))

it('shows a fixed taxon and lets the user toggle a tentative identification', async () => {
  const taxon: Taxon = {
    id: 'taxon-id',
    name: 'Lutra lutra',
    rank: 'species',
    status: 'accepted',
    gbif_id: 5219170
  }
  const identification: IdentificationModel = {
    taxon_id: taxon.id,
    identified_on: { date: {}, precision: 'day' }
  }
  const wrapper = shallowMount(IdentificationFormFields, {
    props: { modelValue: identification, taxon, lockedTaxon: true },
    global: {
      components: {
        VCheckbox: { props: ['label', 'modelValue'], emits: ['update:modelValue'] },
        VCombobox: {},
        VTextField: {}
      }
    }
  })

  expect(wrapper.findComponent({ name: 'TaxonPicker' }).exists()).toBe(false)
  expect(wrapper.getComponent({ name: 'TaxonChip' }).props('taxon')).toEqual(taxon)
  wrapper.getComponent({ name: 'VCheckbox' }).vm.$emit('update:modelValue', true)
  expect(identification.confer).toBe(true)

  await wrapper.setProps({ lockedTaxon: false })
  expect(
    wrapper.findAllComponents({ name: 'VCheckbox' }).map((checkbox) => checkbox.props('label'))
  ).toEqual(['Unknown date'])
  expect(wrapper.findComponent({ name: 'TaxonPicker' }).exists()).toBe(true)
  wrapper.unmount()
})

it('clears and disables the identification date when marked unknown', async () => {
  const identification = reactive<IdentificationModel>({
    identified_on: { date: { year: 2020 }, precision: 'year' }
  })
  const wrapper = shallowMount(IdentificationFormFields, {
    props: { modelValue: identification },
    global: {
      components: {
        VCheckbox: { props: ['modelValue'], emits: ['update:modelValue'] },
        VCombobox: {},
        VTextField: {}
      }
    }
  })
  const checkbox = wrapper.getComponent({ name: 'VCheckbox' })
  const date = wrapper.getComponent({ name: 'DateWithPrecisionField' })

  expect(checkbox.props('modelValue')).toBe(false)
  checkbox.vm.$emit('update:modelValue', true)
  await wrapper.vm.$nextTick()
  expect(identification.identified_on).toBeUndefined()
  expect(date.props('disabled')).toBe(true)

  checkbox.vm.$emit('update:modelValue', false)
  await wrapper.vm.$nextTick()
  expect(identification.identified_on).toEqual({ date: {}, precision: 'day' })
  expect(date.props('disabled')).toBe(false)
  wrapper.unmount()
})
