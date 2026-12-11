import type { Block, Field } from 'payload'
import { buttonField, link } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { showcaseBentoLocales } from './config.locales'

export const ShowcaseBento: Block = {
  slug: 'showcaseBento',
  imageURL: 'https://cloud.bunyaan.co.uk/showcase-bento-and-gallery.png',
  interfaceName: 'ShowcaseBentoBlockProps',
  labels: {
    singular: showcaseBentoLocales.singularShowcaseBento,
    plural: showcaseBentoLocales.pluralShowcaseBentos,
  },
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'surfaceVariant',
          type: 'select',
          label: showcaseBentoLocales.labelSurfaceVariant,
          defaultValue: 'default',
          options: [
            { label: 'Theme Default', value: 'default' },
            { label: 'Theme Surface', value: 'surface' },
            { label: 'High-Contrast Dark Showcase', value: 'contrast' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'layoutMode',
          type: 'select',
          label: showcaseBentoLocales.labelLayoutMode,
          defaultValue: 'bento',
          options: [
            { label: 'Bento Grid (Mixed Wide & Standard)', value: 'bento' },
            { label: '3-Column Visual Gallery', value: 'grid-3' },
            { label: '2-Column Visual Gallery', value: 'grid-2' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: showcaseBentoLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: showcaseBentoLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: showcaseBentoLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: showcaseBentoLocales.labelSubtitle,
    },
    {
      name: 'items',
      type: 'array',
      maxRows: 8,
      label: showcaseBentoLocales.labelItems,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'tag',
              type: 'text',
              localized: true,
              label: showcaseBentoLocales.labelTag,
              admin: { width: '50%' },
            },
            {
              name: 'span',
              type: 'select',
              label: showcaseBentoLocales.labelSpan,
              defaultValue: 'standard',
              options: [
                { label: 'Standard (1 Column)', value: 'standard' },
                { label: 'Wide (2 Columns)', value: 'wide' },
              ],
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'title',
          type: 'text',
          required: true,
          localized: true,
          label: showcaseBentoLocales.labelItemTitle,
        },
        {
          name: 'description',
          type: 'textarea',
          localized: true,
          label: showcaseBentoLocales.labelItemDescription,
        },
        editableImageField({
          relationTo: 'page-media',
          overrides: {
            name: 'image',
            label: showcaseBentoLocales.labelImage,
          },
        }) as Field,
        link({
          appearances: false,
          overrides: {
            label: showcaseBentoLocales.labelLink,
          },
        }),
      ],
    },
    buttonField({
      required: false,
      overrides: {
        name: 'primaryButton',
        label: showcaseBentoLocales.labelPrimaryButton,
      },
    }),
    buttonField({
      required: false,
      overrides: {
        name: 'secondaryButton',
        label: showcaseBentoLocales.labelSecondaryButton,
      },
    }),
  ],
}
