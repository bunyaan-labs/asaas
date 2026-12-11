import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { testimonialsBlockLocales } from './config.locales'

export const TestimonialsBlock: Block = {
  slug: 'testimonialsBlock',
  imageURL: 'https://cloud.bunyaan.co.uk/testimonials-and-reviews.png',
  labels: {
    singular: testimonialsBlockLocales.singularTestimonialsBlock,
    plural: testimonialsBlockLocales.pluralTestimonialsBlocks,
  },
  interfaceName: 'TestimonialsBlockProps',
  admin: {
    group: 'Marketing',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: testimonialsBlockLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: testimonialsBlockLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: testimonialsBlockLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: testimonialsBlockLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'layout',
          type: 'select',
          label: testimonialsBlockLocales.labelLayout,
          options: [
            { label: 'Grid of Cards', value: 'grid' },
            { label: 'Spotlight Feature', value: 'spotlight' },
          ],
          defaultValue: 'grid',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'columns',
          type: 'select',
          label: testimonialsBlockLocales.labelColumns,
          options: [
            { label: '2 Columns', value: '2' },
            { label: '3 Columns', value: '3' },
          ],
          defaultValue: '3',
          admin: {
            width: '50%',
            condition: (_: any, siblingData: any) => siblingData?.layout !== 'spotlight',
          },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: testimonialsBlockLocales.labelItems,
      admin: {
        description:
          'Optional manual testimonials. If left empty, approved customer testimonials from the collection will be displayed automatically.',
      },
      fields: [
        {
          name: 'quote',
          type: 'textarea',
          localized: true,
          required: true,
          label: testimonialsBlockLocales.labelQuote,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'authorName',
              type: 'text',
              localized: true,
              required: true,
              label: testimonialsBlockLocales.labelAuthorName,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'authorRole',
              type: 'text',
              localized: true,
              label: testimonialsBlockLocales.labelAuthorRole,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'rating',
              type: 'number',
              label: testimonialsBlockLocales.labelRating,
              min: 1,
              max: 5,
              defaultValue: 5,
              admin: {
                width: '20%',
              },
            },
          ],
        },
        editableImageField({
          overrides: {
            name: 'avatar',
            label: testimonialsBlockLocales.labelAvatar,
          },
        }) as Field,
        editableImageField({
          overrides: {
            name: 'companyLogo',
            label: testimonialsBlockLocales.labelCompanyLogo,
          },
        }) as Field,
      ],
    },
  ],
}
