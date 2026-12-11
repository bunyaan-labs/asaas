import type { Block, Field } from 'payload'
import { link } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { featurecardsgridLocales } from './config.locales'

export const FeatureCardsGrid: Block = {
  slug: 'featureCardsGrid',
  imageURL: '/admin/thumbnails/feature-cards-grid-block.png',
  labels: {
    singular: featurecardsgridLocales.singularFeatureCardsGrid,
    plural: featurecardsgridLocales.pluralFeatureCardsGrids,
  },
  interfaceName: 'FeatureCardsGridBlockProps',
  admin: {
    group: 'Features',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: 'Use Alternate Background Color',
      defaultValue: false,
    },
    {
      name: 'title',
      label: featurecardsgridLocales.labelTitle,
      type: 'text',
      localized: true,
    },
    {
      name: 'subtitle',
      label: featurecardsgridLocales.labelSubtitle,
      type: 'textarea',
      localized: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'columns',
          type: 'select',
          options: [
            { label: '2', value: '2' },
            { label: '3', value: '3' },
            { label: '4', value: '4' },
          ],
          defaultValue: '3',
          admin: {
            width: '33%',
          },
        },
        {
          name: 'variant',
          type: 'select',
          options: [
            { label: 'Elevated', value: 'elevated' },
            { label: 'Bordered', value: 'bordered' },
            { label: 'Glass', value: 'glass' },
          ],
          defaultValue: 'elevated',
          admin: {
            width: '33%',
          },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'title',
          label: featurecardsgridLocales.labelTitle1,
          type: 'text',
          localized: true,
        },
        {
          name: 'description',
          label: featurecardsgridLocales.labelDescription,
          type: 'textarea',
          localized: true,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'badge',
              label: featurecardsgridLocales.labelBadge,
              type: 'text',
              localized: true,

              admin: {
                width: '50%',
              },
            },
            editableImageField({
              relationTo: 'page-media',
              overrides: {
                name: 'image',
                label: featurecardsgridLocales.labelImage,
                admin: {
                  width: '50%',
                },
              },
            }) as Field,
          ],
        },
        link({
          appearances: false,
          overrides: {
            label: featurecardsgridLocales.labelLink,
          },
        }),
      ],
    },
  ],
}
