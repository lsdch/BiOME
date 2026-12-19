import { DateTime } from 'luxon'
import {
  $CompositeDate,
  $DateWithPrecisionInput,
  $EventDatePrecision,
  CompositeDate,
  DateWithPrecision,
  DateWithPrecisionInput,
  EventDatePrecision
} from '@/api'

export type DateWithPrecisionModel = {
  date: CompositeDate
  precision: EventDatePrecision
}

export const $schema = {
  ...$DateWithPrecisionInput,
  properties: {
    date: $CompositeDate,
    precision: {
      ...$EventDatePrecision,
      enum: [...$EventDatePrecision.enum, 'Unknown'] as const
    }
  }
}

export function initialModel(): DateWithPrecisionModel {
  return {
    date: {},
    precision: 'day'
  }
}

export function fromDateWithPrecision(d?: DateWithPrecision): DateWithPrecisionModel {
  return d
    ? {
        date: CompositeDate.fromDateWithPrecision(d),
        precision: d.precision
      }
    : initialModel()
}

export function toInput(value?: DateWithPrecisionModel): DateWithPrecisionInput | undefined {
  if (!value) return undefined

  const {
    precision,
    date: { year, month, day }
  } = value
  if (year == null && month == null && day == null) return undefined

  // Changing precision hides date parts without clearing them. Exclude hidden values
  // before calendar validation so a stale day cannot invalidate a month or year.
  const date = {
    year,
    month: precision === 'year' ? undefined : month,
    day: precision === 'day' ? day : undefined
  }
  if (
    !date.year ||
    (precision !== 'year' && !date.month) ||
    (precision === 'day' && !date.day) ||
    !DateTime.fromObject(date).isValid
  ) {
    throw new Error('Enter a valid date or mark it as unknown.')
  }
  return { date, precision }
}
