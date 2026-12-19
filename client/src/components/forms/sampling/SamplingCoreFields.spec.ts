import { shallowMount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { reactive } from 'vue'
import { initialModel } from '@/models/sampling'
import SamplingCoreFields from './SamplingCoreFields.vue'

it('clears the date when marked unknown and restores a fresh date model when enabled', async () => {
  const sampling = reactive(initialModel())
  sampling.performed_on = { precision: 'year', date: { year: 2024 } }
  const wrapper = shallowMount(SamplingCoreFields, {
    props: { sampling },
    global: {
      renderStubDefaultSlot: true,
      components: {
        VCard: {},
        VCardText: {},
        VDivider: {},
        VNumberInput: {},
        VCheckbox: { name: 'VCheckbox', emits: ['update:modelValue'] }
      },
      stubs: { VCard: { template: '<div><slot name="append" /><slot /></div>' } }
    }
  })
  const checkbox = wrapper.getComponent({ name: 'VCheckbox' })
  checkbox.vm.$emit('update:modelValue', true)
  await wrapper.vm.$nextTick()
  expect(sampling.performed_on).toBeUndefined()
  expect(wrapper.findComponent({ name: 'DateWithPrecisionField' }).exists()).toBe(false)
  checkbox.vm.$emit('update:modelValue', false)
  await wrapper.vm.$nextTick()
  expect(sampling.performed_on).toEqual({ date: {}, precision: 'day' })
  expect(wrapper.getComponent({ name: 'DateWithPrecisionField' }).props('modelValue')).toBe(
    sampling.performed_on
  )
  wrapper.unmount()
})
