import type { Block, Field } from 'payload'
import { link } from '@/core'
import { buttonField } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { logocardsLocales } from './config.locales'

export const LogoCards: Block = {
  slug: 'logoCards',
  imageURL: '/admin/thumbnails/cards-grid.jpg',
  labels: {
    singular: logocardsLocales.singularLogoCards,
    plural: logocardsLocales.pluralLogoCards,
  },
  interfaceName: 'LogoCardsBlockProps',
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
      label: logocardsLocales.labelTitle,
      type: 'text',
      localized: true,
    },
    buttonField({
      required: false,
      overrides: {
        name: 'primaryButton',
        label: logocardsLocales.labelPrimaryButton,
      },
    }),
    {
      type: 'array',
      name: 'cards',
      minRows: 1,
      fields: [
        {
          type: 'group',
          name: 'card',
          fields: [
            editableImageField({
              overrides: {
                name: 'image',
                label: logocardsLocales.labelImage,
              },
            }) as Field,
            {
              name: 'title',
              type: 'text',
              label: logocardsLocales.labelTitle1,
              localized: true,
            },
            link({
              appearances: false,
              overrides: {
                required: false,
                name: 'link',
              },
            }),
          ],
        },
      ],
    },
  ],
}
