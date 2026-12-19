import type { QuantityInput } from '@/api'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { expect, it } from 'vitest'
import QuantityPicker from './QuantityPicker.vue'

function mountPicker(modelValue: QuantityInput = {}) {
  const wrapper = shallowMount(QuantityPicker, {
    props: {
      modelValue,
      'onUpdate:modelValue': (value: QuantityInput) => {
        void wrapper.setProps({ modelValue: value })
      }
    },
    global: {
      components: {
        VChipGroup: { props: ['modelValue'], emits: ['update:modelValue'] },
        VNumberInput: { props: ['modelValue'], emits: ['update:modelValue'] },
        VChip: {}
      }
    }
  })
  const group = wrapper.getComponent({ name: 'VChipGroup' })
  return {
    value: () => wrapper.props('modelValue'),
    mode: () => group.props('modelValue'),
    async select(mode: string) {
      group.vm.$emit('update:modelValue', mode)
      await nextTick()
    },
    async enter(index: number, value: number) {
      wrapper
        .findAllComponents({ name: 'VNumberInput' })
        [index]!.vm.$emit('update:modelValue', value)
      await nextTick()
    }
  }
}

it('copies a preset before editing its bounds', async () => {
  const picker = mountPicker()
  await picker.select('Few')
  const preset = picker.value()
  await picker.select('Custom')
  expect(picker.value()).not.toBe(preset)
  expect(picker.value()).toEqual({ lower: 2, upper: 5 })
  await picker.enter(0, 3)
  await picker.enter(1, 8)
  expect(picker.value()).toEqual({ lower: 3, upper: 8 })
  await picker.select('Few')
  expect(picker.value()).toEqual({ lower: 2, upper: 5 })
  expect(picker.value()).not.toBe(preset)
})

it('keeps exact quantities, ranges and unknown quantities mutually exclusive', async () => {
  const picker = mountPicker({ exact: 7 })
  expect(picker.mode()).toBe('Exact')
  await picker.select('Custom')
  expect(picker.value()).toStrictEqual({})
  await picker.enter(0, 4)
  await picker.enter(1, 9)
  expect(picker.value()).toStrictEqual({ lower: 4, upper: 9 })
  await picker.select('Exact')
  await picker.enter(0, 6)
  expect(picker.value()).toStrictEqual({ exact: 6 })
  await picker.select('Unknown')
  expect(picker.value()).toStrictEqual({})
  await picker.select('One')
  expect(picker.value()).toStrictEqual({ exact: 1 })
  await picker.select('Custom')
  expect(picker.value()).toStrictEqual({})
})
