import type { Block, Field } from 'payload'
import { buttonField } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { imagetextLocales } from './config.locales'

export const ImageText: Block = {
  slug: 'imageText',
  imageURL: '/admin/thumbnails/image-text-block.png',
  labels: {
    singular: imagetextLocales.singularMediaText,
    plural: imagetextLocales.pluralMediaTexts,
  },
  interfaceName: 'ImageTextBlockProps',
  admin: {
    group: 'Features',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'alternateBgColor',
          type: 'checkbox',
          label: 'Use Alternate Background Color',
          defaultValue: false,
        },
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: imagetextLocales.labelTitle,
          defaultValue: 'Contact Us',
          admin: { width: '70%' },
        },
        {
          name: 'imagePosition',
          label: imagetextLocales.labelImagePosition,
          type: 'select',
          options: [
            {
              label: 'Left',
              value: 'left',
            },
            {
              label: 'Right',
              value: 'right',
            },
          ],
          defaultValue: 'left',
          admin: {
            width: '30%',
          },
        },
      ],
    },
    {
      name: 'description',
      localized: true,
      type: 'textarea',
      label: imagetextLocales.labelDescription,
    },
    editableImageField({
      overrides: {
        name: 'image',
        label: imagetextLocales.labelImage,
      },
    }) as Field,
    {
      type: 'collapsible',
      label: imagetextLocales.labelPrimaryButton,

      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'primaryButton',
            label: imagetextLocales.labelPrimaryButton,
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: imagetextLocales.labelSecondaryButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'secondaryButton',
            label: imagetextLocales.labelSecondaryButton,
          },
        }),
      ],
    },
  ],
}
