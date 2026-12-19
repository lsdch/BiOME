import type { OccurrenceInput } from '@/api'
import * as Identification from './identification'

export type OccurrenceModel = Omit<OccurrenceInput, 'identification'> & {
  identification: Identification.IdentificationModel
}
export type OccurrenceSections = { content: boolean; references: boolean; datasets: boolean }

export function initialModel(taxonId?: string): OccurrenceModel {
  return { identification: Identification.initialModel(taxonId) }
}

export function toInput(model: OccurrenceModel, sections: OccurrenceSections): OccurrenceInput {
  // Omit disabled sections without clearing the values kept for editing.
  const { identification, ...fields } = model
  if (!sections.content) {
    delete fields.quantity
    delete fields.content_description
  }
  if (!sections.references) delete fields.published_in
  if (!sections.datasets) delete fields.datasets
  return { ...fields, identification: Identification.toInput(identification) }
}
