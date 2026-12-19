import { expect, it } from 'vitest'
import { initialModel, toInput } from './date_with_precision'

it('omits unknown and untouched dates', () => {
  expect(toInput(undefined)).toBeUndefined()
  expect(toInput(initialModel())).toBeUndefined()
})

it('ignores hidden date parts before validating the selected precision', () => {
  const date = { year: 2024, month: 2, day: 31 }
  expect(toInput({ date, precision: 'year' })).toEqual({ date: { year: 2024 }, precision: 'year' })
  expect(toInput({ date, precision: 'month' })).toEqual({
    date: { year: 2024, month: 2 },
    precision: 'month'
  })
  expect(() => toInput({ date, precision: 'day' })).toThrow('valid date')
  expect(date.day).toBe(31)
})

it('requires a complete date at day precision and accepts leap days', () => {
  expect(() => toInput({ date: { year: 2024, month: 2 }, precision: 'day' })).toThrow('valid date')
  const leapDay = { date: { year: 2024, month: 2, day: 29 }, precision: 'day' as const }
  expect(toInput(leapDay)).toEqual(leapDay)
})
