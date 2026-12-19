import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import { VSlider } from 'vuetify/components/VSlider'
import ProximityRadiusSlider from './ProximityRadiusSlider.vue'

it('converts the shared radius in metres to a slider step and back', async () => {
  const wrapper = mount(ProximityRadiusSlider, {
    props: { modelValue: 1_000 },
    global: { plugins: [createVuetify({ components: { VSlider } })] }
  })

  const slider = wrapper.getComponent(VSlider)
  expect(slider.props('modelValue')).toBe(2)
  await wrapper.setProps({ modelValue: 10_000 })
  expect(slider.props('modelValue')).toBe(3)
  slider.vm.$emit('update:modelValue', 1)
  expect(wrapper.emitted('update:modelValue')).toEqual([[100]])
  wrapper.unmount()
})
