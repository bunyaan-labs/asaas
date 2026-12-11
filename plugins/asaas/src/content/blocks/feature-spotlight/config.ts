import type { Block, Field } from 'payload'
import { buttonField } from '@/core'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { featureSpotlightLocales } from './config.locales'

export const FeatureSpotlight: Block = {
  slug: 'featureSpotlight',
  imageURL: 'https://cloud.bunyaan.co.uk/feature-spotlight.png',
  interfaceName: 'FeatureSpotlightBlockProps',
  labels: {
    singular: featureSpotlightLocales.singularFeatureSpotlight,
    plural: featureSpotlightLocales.pluralFeatureSpotlights,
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
          label: featureSpotlightLocales.labelSurfaceVariant,
          defaultValue: 'default',
          options: [
            { label: 'Theme Default', value: 'default' },
            { label: 'Theme Surface', value: 'surface' },
            { label: 'High-Contrast Dark Showcase', value: 'contrast' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'mediaPosition',
          type: 'select',
          label: featureSpotlightLocales.labelMediaPosition,
          defaultValue: 'end',
          options: [
            { label: 'End (Right in LTR / Left in RTL)', value: 'end' },
            { label: 'Start (Left in LTR / Right in RTL)', value: 'start' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: featureSpotlightLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: featureSpotlightLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: featureSpotlightLocales.labelTitle,
    },
    {
      name: 'titleHighlight',
      type: 'text',
      localized: true,
      label: featureSpotlightLocales.labelTitleHighlight,
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: featureSpotlightLocales.labelDescription,
    },
    {
      name: 'highlights',
      type: 'array',
      maxRows: 8,
      label: featureSpotlightLocales.labelHighlights,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: featureSpotlightLocales.labelHighlightIcon,
              defaultValue: 'check',
              options: [
                { label: 'Check', value: 'check' },
                { label: 'Sparkles / AI', value: 'sparkles' },
                { label: 'Bot', value: 'bot' },
                { label: 'Shield', value: 'shield' },
                { label: 'Zap / Speed', value: 'zap' },
                { label: 'Layers / Blocks', value: 'layers' },
                { label: 'Code', value: 'code' },
                { label: 'Globe / Languages', value: 'globe' },
              ],
              admin: { width: '30%' },
            },
            {
              name: 'text',
              type: 'text',
              required: true,
              localized: true,
              label: featureSpotlightLocales.labelHighlightText,
              admin: { width: '70%' },
            },
          ],
        },
      ],
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'media',
        label: featureSpotlightLocales.labelMedia,
      },
    }) as Field,
    {
      name: 'mediaCaption',
      type: 'text',
      localized: true,
      label: featureSpotlightLocales.labelMediaCaption,
    },
    buttonField({
      required: false,
      overrides: {
        name: 'primaryButton',
        label: featureSpotlightLocales.labelPrimaryButton,
      },
    }),
    buttonField({
      required: false,
      overrides: {
        name: 'secondaryButton',
        label: featureSpotlightLocales.labelSecondaryButton,
      },
    }),
  ],
}
