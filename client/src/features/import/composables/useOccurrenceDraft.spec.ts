import type { Taxon } from '@/api'
import { initialModel } from '@/models/sampling'
import { ref } from 'vue'
import { beforeEach, expect, it, vi } from 'vitest'
import { useOccurrenceDraft } from './useOccurrenceDraft'

const create = vi.hoisted(() => vi.fn())
vi.mock('./useOccurrenceCreation', () => ({
  useOccurrenceCreation: () => ({ create, isPending: ref(false), result: ref() })
}))

beforeEach(() => {
  create.mockReset()
})

function setup() {
  const model = ref(initialModel())
  model.value.coordinates = { latitude: 0, longitude: 0, precision: 0 }
  const otter: Taxon = {
    id: 'otter',
    name: 'Lutra lutra',
    gbif_id: 1,
    rank: 'species',
    status: 'accepted'
  }
  const beaver = { ...otter, id: 'beaver', name: 'Castor fiber' }
  return { ...useOccurrenceDraft(model), otter, beaver }
}

it('retains edits across removal, refreshed taxa and reordering without submitting duplicates', () => {
  const { occurrences, submission, otter, beaver } = setup()
  occurrences.taxa = [otter]
  const entry = occurrences.entries[0]!
  entry.model.comments = 'Tracks'
  entry.model.datasets = ['river']
  entry.sections.datasets = true
  occurrences.taxa = [beaver]
  submission.prepare()
  expect(submission.summary?.taxa).toEqual([beaver])
  occurrences.taxa = [{ ...otter, name: 'Updated taxon' }]
  expect(occurrences.entries[0]?.taxon.name).toBe('Updated taxon')
  expect(occurrences.entries[0]?.model).toBe(entry.model)
  occurrences.taxa = [beaver, otter, { ...otter }]
  submission.prepare()
  expect(submission.summary?.draft.occurrences).toMatchObject([
    { identification: { taxon_id: 'beaver' } },
    { identification: { taxon_id: 'otter' }, comments: 'Tracks', datasets: ['river'] }
  ])
})

it('blocks confirmation during location resolution and after dismissal', async () => {
  const { sampling, submission } = setup()
  submission.prepare()
  expect(submission.summary?.draft.occurrences).toEqual([])
  sampling.resolvingLocation = true
  expect(submission.canSubmit).toBe(false)
  await submission.confirm()
  sampling.resolvingLocation = false
  submission.summary = undefined
  await submission.confirm()
  expect(create).not.toHaveBeenCalled()
})

it('ignores the new sampling fields when adding occurrences to an existing sampling', () => {
  const { sampling, submission, occurrences, otter } = setup()
  sampling.model.coordinates = {}
  sampling.resolvingLocation = true
  sampling.existing = {
    id: 'existing',
    site: {},
    h3_cell: 'cell',
    distance_meters: 0,
    coordinates: { latitude: 48, longitude: 2 }
  }
  expect(submission.canSubmit).toBe(false)
  occurrences.taxa = [otter]
  submission.prepare()
  expect(submission.summary?.draft).toMatchObject({ samplingId: 'existing' })
  expect(submission.summary?.draft).not.toHaveProperty('sampling')
})

it('keeps a single independent snapshot for display and confirmation', async () => {
  const { sampling, submission, occurrences, otter } = setup()
  sampling.model.site.name = 'Station'
  occurrences.taxa = [otter]
  const entry = occurrences.entries[0]!
  entry.model.identification.addendum = 'form A'
  entry.model.datasets = ['river']
  entry.sections.datasets = true
  submission.prepare()
  const pending = submission.summary
  sampling.model.site.name = 'Changed'
  entry.model.identification.addendum = 'form B'
  entry.model.datasets.push('later')
  otter.name = 'Changed'
  expect(pending).toMatchObject({
    taxa: [{ name: 'Lutra lutra' }],
    draft: {
      sampling: { site: { name: 'Station' } },
      occurrences: [{ identification: { addendum: 'form A' }, datasets: ['river'] }]
    }
  })
  await submission.confirm()
  expect(create).toHaveBeenCalledWith(pending)
  expect(submission.summary).toBeUndefined()
})

it('omits inactive fields without erasing their values', () => {
  const { sampling, occurrences, submission, otter } = setup()
  Object.assign(sampling.model, {
    methods: ['trap'],
    fixatives: ['ethanol'],
    performed_by: ['Observer'],
    duration: 0,
    habitats: ['h'],
    access_points: ['bank'],
    target_taxa: ['target']
  })
  occurrences.taxa = [otter]
  const entry = occurrences.entries[0]!
  Object.assign(entry.model, {
    quantity: { exact: 3 },
    content_description: 'Samples',
    published_in: ['article'],
    datasets: ['river']
  })
  submission.prepare()
  const draft = submission.summary!.draft
  if (!('sampling' in draft)) throw new Error('Expected a new sampling')
  expect(draft.sampling).toEqual({
    site: {},
    coordinates: sampling.model.coordinates,
    target_taxa: ['target']
  })
  expect(draft.occurrences).toEqual([{ identification: { taxon_id: 'otter', confer: false } }])
  sampling.sections = { protocol: true, habitat: true }
  entry.sections = { content: true, references: true, datasets: true }
  submission.prepare()
  expect(submission.summary?.draft).toMatchObject({
    sampling: { duration: 0, methods: ['trap'], habitats: ['h'] },
    occurrences: [
      {
        quantity: { exact: 3 },
        content_description: 'Samples',
        published_in: ['article'],
        datasets: ['river']
      }
    ]
  })
})

it('excludes recorded taxon IDs and restores edits when the sampling is deselected', () => {
  const { sampling, occurrences, submission, otter } = setup()
  occurrences.taxa = [otter]
  occurrences.entries[0]!.model.comments = 'Tracks'
  sampling.existing = {
    id: 'existing',
    site: {},
    h3_cell: 'cell',
    distance_meters: 0,
    coordinates: { latitude: 48, longitude: 2 },
    occurrences: [{ id: 'saved', code: 'A', identification: { taxon: otter, confer: true } }]
  }
  expect(occurrences.duplicates).toEqual([otter])
  expect(occurrences.entries).toEqual([])
  expect(submission.canSubmit).toBe(false)
  submission.prepare()
  expect(submission.summary).toBeUndefined()

  const homonym = { ...otter, id: 'other' }
  occurrences.taxa = [otter, homonym]
  expect(submission.canSubmit).toBe(true)
  submission.prepare()
  expect(submission.summary?.taxa).toEqual([homonym])

  sampling.existing = undefined
  expect(occurrences.duplicates).toEqual([])
  expect(occurrences.entries[0]?.model.comments).toBe('Tracks')
})
