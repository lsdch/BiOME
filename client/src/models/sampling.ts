import type { CoordinatesWithPrecision, Sampling, SamplingInput, SiteInput } from '@/api'
import { Coordinates } from '@/features/cartography/coordinates'
import * as Dates from './date_with_precision'

export type SamplingSections = { protocol: boolean; habitat: boolean }

export type SamplingCoreModel = {
  site: SiteInput
  coordinates: Partial<CoordinatesWithPrecision>
  altitude?: number
  performed_on?: Dates.DateWithPrecisionModel
}

export type SamplingMetadataModel = Omit<SamplingInput, keyof SamplingCoreModel | '$schema'>

export type SamplingModel = SamplingCoreModel & SamplingMetadataModel

export function initialModel(): SamplingModel {
  return {
    site: {},
    coordinates: {},
    performed_on: Dates.initialModel()
  }
}

export function fromSampling({
  duration,
  access_points,
  comments,
  performed_on,
  performed_by,
  coordinates,
  site
}: Sampling): SamplingModel {
  return {
    site: site,
    duration,
    access_points,
    performed_on: Dates.fromDateWithPrecision(performed_on),
    coordinates,
    performed_by: performed_by ?? []
  }
}

export function initialSections(sampling: SamplingModel): SamplingSections {
  return {
    protocol: !!(
      sampling.fixatives?.length ||
      sampling.methods?.length ||
      sampling.performed_by?.length ||
      sampling.duration != null
    ),
    habitat: !!(sampling.habitats?.length || sampling.access_points?.length)
  }
}

export function toInput(model: SamplingModel, sections: SamplingSections): SamplingInput {
  const { coordinates, performed_on, ...fields } = model
  if (!sections.protocol) {
    delete fields.fixatives
    delete fields.methods
    delete fields.performed_by
    delete fields.duration
  }
  if (!sections.habitat) {
    delete fields.habitats
    delete fields.access_points
  }
  const { precision } = coordinates
  if (!Coordinates.isValidCoordinates(coordinates)) {
    throw new Error('Enter the sampling coordinates.')
  }
  return {
    ...fields,
    coordinates: {
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      precision: precision ?? undefined
    },
    altitude: fields.altitude ?? undefined,
    performed_on: Dates.toInput(performed_on)
  }
}
