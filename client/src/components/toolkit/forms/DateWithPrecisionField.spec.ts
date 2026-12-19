import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createVuetify } from 'vuetify'
import { VInput } from 'vuetify/components'
import DateWithPrecisionField from './DateWithPrecisionField.vue'

it('shows one hint below both controls while either control has focus', async () => {
  const wrapper = mount(DateWithPrecisionField, {
    attachTo: document.body,
    props: { hint: 'Use the precision available in the source.', maxWidth: 400 },
    global: {
      plugins: [createVuetify({ components: { VInput } })],
      stubs: {
        VSelect: { template: '<input aria-label="Precision" />' },
        CompositeDateField: { template: '<input aria-label="Date" />' }
      }
    }
  })

  try {
    const hint = () => wrapper.find('.v-input__details')
    expect(wrapper.get<HTMLElement>('.v-input').element.style.maxWidth).toBe('400px')
    expect(hint().exists()).toBe(false)

    wrapper.get<HTMLInputElement>('[aria-label="Precision"]').element.focus()
    await nextTick()
    expect(hint().text()).toBe(wrapper.props('hint'))

    const date = wrapper.get<HTMLInputElement>('[aria-label="Date"]').element
    date.focus()
    await nextTick()
    expect(hint().text()).toBe(wrapper.props('hint'))

    date.blur()
    await nextTick()
    expect(hint().exists()).toBe(false)

    await wrapper.setProps({ persistentHint: true })
    expect(hint().text()).toBe(wrapper.props('hint'))
  } finally {
    wrapper.unmount()
  }
})
