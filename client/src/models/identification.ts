import type { IdentificationInput } from '@/api'
import * as Dates from './date_with_precision'

export type IdentificationModel = Partial<IdentificationInput>

export function initialModel(taxonId?: string): IdentificationModel {
  return { taxon_id: taxonId, identified_on: Dates.initialModel() }
}

export function toInput(model: IdentificationModel): IdentificationInput {
  if (!model.taxon_id) throw new Error('Select a taxon for each occurrence.')
  return {
    ...model,
    taxon_id: model.taxon_id,
    confer: model.confer ?? false,
    identified_on: Dates.toInput(model.identified_on)
  }
}
