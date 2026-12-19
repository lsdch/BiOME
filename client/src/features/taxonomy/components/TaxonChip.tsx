import { Taxon } from '@/api'
import { FTaxonStatusIndicator } from '@/features/taxonomy/components/functionals'
import LinkIconGBIF from '@/features/taxonomy/components/LinkIconGBIF'
import { titleCase } from '@/lib/text'
import { withModifiers } from 'vue'
import { VChip } from 'vuetify/components'

export type TaxonChipProps = VChip['$props'] & {
  taxon: Taxon
  short?: boolean
  authorship?: boolean
}

export function TaxonChip({ taxon, short, authorship, ...chipProps }: TaxonChipProps) {
  const shortName = (name: string) => {
    const splitName = name.split(' ')
    if (splitName.length <= 1) return name
    else return `${splitName[0]![0]}. ${splitName.slice(1).join(' ')}`
  }

  const name = short ? shortName(taxon.name) : taxon.name
  const author = authorship ? taxon.authorship : undefined

  return (
    <v-menu location="top start" origin="top start" transition="scale-transition">
      {{
        activator: ({ props }: { props: any }) => (
          <v-chip
            text={name}
            {...{ ...props, ...chipProps }}
            onClick={withModifiers(() => {}, ['stop'])}
          >
            {{
              prepend: () => <FTaxonStatusIndicator status={taxon.status} />,
              default:
                author && chipProps.text == null
                  ? () => (
                      <span>
                        {name} <span class="text-muted">{author}</span>
                      </span>
                    )
                  : undefined
            }}
          </v-chip>
        ),
        default: () => (
          <v-card
            title={taxon.name}
            subtitle={taxon.authorship}
            class="bg-surface-light small-card-title"
            density="compact"
            to={{ name: 'taxonomy', hash: `#${taxon.name}` }}
          >
            {{
              prepend: () =>
                taxon.gbif_id ? (
                  <LinkIconGBIF
                    GBIF_ID={taxon.gbif_id}
                    variant="tonal"
                    size="x-small"
                    onClick={withModifiers(() => {}, ['stop'])}
                  />
                ) : (
                  <FTaxonStatusIndicator status={taxon.status} />
                ),
              default: () => (
                <v-card-text>
                  <div class="d-flex justify-space-between">
                    <v-chip text={titleCase(taxon.status)} class="ma-1" size="small" />
                    <v-chip text={titleCase(taxon.rank)} class="ma-1" size="small" />
                  </div>
                </v-card-text>
              )
            }}
          </v-card>
        )
      }}
    </v-menu>
  )
}

export default TaxonChip
