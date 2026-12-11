import type { Block, Field } from 'payload'
import { buttonField } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { ctabannerLocales } from './config.locales'

export const CTABanner: Block = {
  slug: 'ctaBanner',
  imageURL: '/admin/thumbnails/cta-banner-block.png',
  labels: {
    singular: ctabannerLocales.singularCtaBanner,
    plural: ctabannerLocales.pluralCtaBanners,
  },
  interfaceName: 'CTABannerBlockProps',
  admin: {
    group: 'Features',
  },
  fields: [
    { name: 'title', type: 'text', localized: true, label: ctabannerLocales.labelTitle },
    {
      name: 'subtitle',
      type: 'text',
      localized: true,
      label: ctabannerLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'variant',
          type: 'select',
          options: [
            { label: 'Simple', value: 'simple' },
            { label: 'Gradient', value: 'gradient' },
            { label: 'Image', value: 'image' },
          ],
          defaultValue: 'simple',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    editableImageField({
      overrides: {
        name: 'backgroundImage',
        label: ctabannerLocales.labelBackgroundImage,
        admin: {
          condition: (_: any, siblingData: any) => siblingData?.variant === 'image',
        },
      },
    }) as Field,
    {
      type: 'collapsible',
      label: ctabannerLocales.labelPrimaryButton,

      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'primaryButton',
            label: ctabannerLocales.labelPrimaryButton,
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: ctabannerLocales.labelSecondaryButton,

      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'secondaryButton',
            label: ctabannerLocales.labelSecondaryButton,
          },
        }),
      ],
    },
  ],
}
