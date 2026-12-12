import type { Block, Field } from 'payload'
import { buttonField } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { heroSplitLocales } from './config.locales'

export const HeroSplit: Block = {
  slug: 'heroSplit',
  imageURL: 'https://cloud.bunyaan.co.uk/spilt-hero-with-mockup.png',
  labels: {
    singular: heroSplitLocales.singularHeroSplit,
    plural: heroSplitLocales.pluralHeroSplits,
  },
  interfaceName: 'HeroSplitBlockProps',
  admin: {
    group: 'Hero',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: heroSplitLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: heroSplitLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: heroSplitLocales.labelTitle,
    },
    {
      name: 'titleHighlight',
      type: 'text',
      localized: true,
      label: heroSplitLocales.labelTitleHighlight,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: heroSplitLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'mockupPosition',
          type: 'select',
          label: heroSplitLocales.labelMockupPosition,
          options: [
            { label: 'End / Right', value: 'end' },
            { label: 'Start / Left', value: 'start' },
          ],
          defaultValue: 'end',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'showTrustProof',
          type: 'checkbox',
          label: heroSplitLocales.labelShowTrustProof,
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
      ],
    },
    editableImageField({
      overrides: {
        name: 'mockupImage',
        label: heroSplitLocales.labelMockupImage,
      },
    }) as Field,
    {
      type: 'row',
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showTrustProof !== false,
      },
      fields: [
        {
          name: 'showRating',
          type: 'checkbox',
          label: heroSplitLocales.labelShowRating,
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'rating',
          type: 'number',
          label: heroSplitLocales.labelRating,
          defaultValue: 5,
          min: 1,
          max: 5,
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'row',
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showTrustProof !== false,
      },
      fields: [
        {
          name: 'ratingScore',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelRatingScore,
          defaultValue: '4.9/5',
          admin: {
            width: '30%',
          },
        },
        {
          name: 'trustCountBadge',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelTrustCountBadge,
          defaultValue: '+10k',
          admin: {
            width: '30%',
          },
        },
        {
          name: 'trustText',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelTrustText,
          defaultValue: 'Trusted by 10,000+ businesses worldwide',
          admin: {
            width: '40%',
          },
        },
      ],
    },
    {
      name: 'trustAvatars',
      type: 'array',
      maxRows: 6,
      label: heroSplitLocales.labelTrustAvatars,
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showTrustProof !== false,
        description: heroSplitLocales.descriptionTrustAvatars,
      },
      fields: [
        editableImageField({
          overrides: {
            name: 'image',
            label: heroSplitLocales.labelTrustAvatarImage,
          },
        }) as Field,
        {
          name: 'alt',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelTrustAvatarAlt,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'floatingStatValue',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelFloatingStatValue,
          defaultValue: '+148%',
          admin: {
            width: '40%',
          },
        },
        {
          name: 'floatingStatLabel',
          type: 'text',
          localized: true,
          label: heroSplitLocales.labelFloatingStatLabel,
          defaultValue: 'Growth this quarter',
          admin: {
            width: '60%',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: heroSplitLocales.labelPrimaryButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'primaryButton',
            label: heroSplitLocales.labelPrimaryButton,
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: heroSplitLocales.labelSecondaryButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'secondaryButton',
            label: heroSplitLocales.labelSecondaryButton,
          },
        }),
      ],
    },
  ],
}
