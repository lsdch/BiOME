import {
  type OccurrenceInput,
  type OccurrenceWithMetadata,
  type SamplingInput,
  type Taxon,
  type SamplingWithDetails
} from '@/api'
import * as Occurrence from '@/models/occurrence'
import * as Sampling from '@/models/sampling'

export type OccurrenceEntry = {
  taxon: Taxon
  model: Occurrence.OccurrenceModel
  sections: Occurrence.OccurrenceSections
}

export function createEntry(taxon: Taxon): OccurrenceEntry {
  return {
    taxon,
    model: Occurrence.initialModel(taxon.id),
    sections: { content: false, references: false, datasets: false }
  }
}

export type CreationResult = {
  sampling: SamplingWithDetails
  occurrences: OccurrenceWithMetadata[]
  isExistingSampling: boolean
}

// Keep display data alongside the request so the summary can resolve IDs without
// reading the live form or sending full taxon and sampling objects to the API.
export type Submission = { taxa: Taxon[] } & (
  | {
      draft: { sampling: SamplingInput; occurrences: OccurrenceInput[] }
      existingSampling?: undefined
    }
  | {
      draft: { samplingId: string; occurrences: OccurrenceInput[] }
      existingSampling: SamplingWithDetails
    }
)

// Vue proxies can occur at any depth in the form, including inside arrays.
function snapshot<T>(value: T): T {
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (Array.isArray(value)) return value.map(snapshot) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, snapshot(item)])
    ) as T
  }
  return value
}

export function prepareSubmission(
  source:
    | { sampling: Sampling.SamplingModel; sections: Sampling.SamplingSections }
    | { existingSampling: SamplingWithDetails },
  entries: OccurrenceEntry[]
): Submission {
  const taxa = entries.map(({ taxon }) => taxon)
  const occurrences = entries.map(({ model, sections }) => Occurrence.toInput(model, sections))

  if ('existingSampling' in source) {
    const { existingSampling } = source
    return snapshot({
      draft: { samplingId: existingSampling.id, occurrences },
      existingSampling,
      taxa
    })
  }
  return snapshot({
    draft: { sampling: Sampling.toInput(source.sampling, source.sections), occurrences },
    taxa
  })
}
