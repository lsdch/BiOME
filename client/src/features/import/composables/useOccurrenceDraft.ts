import type { SamplingWithOccurrencesAndDistance, Taxon } from '@/api'
import { Coordinates } from '@/features/cartography/coordinates'
import { initialSections, type SamplingModel } from '@/models/sampling'
import { computed, reactive, ref, shallowRef, type Ref } from 'vue'
import { useOccurrenceCreation } from './useOccurrenceCreation'
import {
  createEntry,
  prepareSubmission,
  type OccurrenceEntry,
  type Submission
} from '../models/occurrenceDraft'

export function useOccurrenceDraft(sampling: Ref<SamplingModel>) {
  // Keep the new sampling draft intact while the user works with an existing sampling.
  const existingSampling = shallowRef<SamplingWithOccurrencesAndDistance>()
  // Keep removed entries for the lifetime of this form. Only selected taxa reach the submission.
  const drafts = reactive(new Map<string, OccurrenceEntry>())
  const selected = ref<OccurrenceEntry[]>([])
  const taxa = computed({
    get: () => selected.value.map(({ taxon }) => taxon),
    set: (selection: Taxon[] | null) => {
      const unique = new Map((selection ?? []).map((taxon) => [taxon.id, taxon]))
      selected.value = Array.from(unique.values(), (taxon) => {
        const entry = drafts.get(taxon.id) ?? createEntry(taxon)
        entry.taxon = taxon
        drafts.set(taxon.id, entry)
        return entry
      })
    }
  })

  // Keep duplicates in the picker so changing sampling restores their edited drafts.
  const existingTaxonIds = computed(
    () =>
      new Set(
        existingSampling.value?.occurrences?.map(({ identification }) => identification.taxon.id)
      )
  )
  const duplicates = computed(() => taxa.value.filter(({ id }) => existingTaxonIds.value.has(id)))
  const entries = computed(() =>
    selected.value.filter(({ taxon }) => !existingTaxonIds.value.has(taxon.id))
  )

  // Enable prefilled sections once so users can later disable them without losing their edits.
  const samplingSections = ref(initialSections(sampling.value))
  const manualLocation = ref(!!(sampling.value.site.locality || sampling.value.site.country_code))
  const resolvingLocation = ref(false)

  const summary = shallowRef<Submission>()
  const { create, isPending, result } = useOccurrenceCreation()
  const submissionError = ref<string>()
  // Only new samplings depend on the locality and country inferred from the draft coordinates.
  const busy = computed(
    () => isPending.value || (!existingSampling.value && resolvingLocation.value)
  )
  // A new sampling can record a negative result. An existing one needs at least one new occurrence.
  const canSubmit = computed(
    () =>
      !busy.value &&
      (existingSampling.value
        ? entries.value.length > 0
        : Coordinates.isValidCoordinates(sampling.value.coordinates))
  )

  function submitDraft() {
    if (!canSubmit.value) return

    submissionError.value = undefined
    try {
      // The summary and the request share a single snapshot taken before confirmation.
      summary.value = prepareSubmission(
        existingSampling.value
          ? { existingSampling: existingSampling.value }
          : { sampling: sampling.value, sections: samplingSections.value },
        entries.value
      )
    } catch (error) {
      submissionError.value = error instanceof Error ? error.message : 'Invalid draft.'
    }
  }

  async function confirmDraft() {
    const pending = summary.value
    if (!pending || busy.value) return

    submissionError.value = undefined
    try {
      await create(pending)
    } catch (error) {
      submissionError.value =
        typeof error === 'object' && error && 'detail' in error && typeof error.detail === 'string'
          ? error.detail
          : error instanceof Error
            ? error.message
            : 'An error occurred while saving the form. Please try again.'
    } finally {
      summary.value = undefined
    }
  }

  return {
    sampling: reactive({
      model: sampling,
      existing: existingSampling,
      sections: samplingSections,
      manualLocation,
      resolvingLocation
    }),
    occurrences: reactive({ taxa, entries, duplicates }),
    submission: reactive({
      canSubmit,
      busy,
      summary,
      error: submissionError,
      result,
      prepare: submitDraft,
      confirm: confirmDraft
    })
  }
}
