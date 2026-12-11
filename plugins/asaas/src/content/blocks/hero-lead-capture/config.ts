import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { heroLeadCaptureLocales } from './config.locales'

export const HeroLeadCapture: Block = {
  slug: 'heroLeadCapture',
  imageURL: 'https://cloud.bunyaan.co.uk/centered-lead-capture-hero.png',
  labels: {
    singular: heroLeadCaptureLocales.singularHeroLeadCapture,
    plural: heroLeadCaptureLocales.pluralHeroLeadCaptures,
  },
  interfaceName: 'HeroLeadCaptureBlockProps',
  admin: {
    group: 'Hero',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: heroLeadCaptureLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: heroLeadCaptureLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: heroLeadCaptureLocales.labelTitle,
    },
    {
      name: 'titleHighlight',
      type: 'text',
      localized: true,
      label: heroLeadCaptureLocales.labelTitleHighlight,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: heroLeadCaptureLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'inputPlaceholder',
          type: 'text',
          localized: true,
          label: heroLeadCaptureLocales.labelInputPlaceholder,
          defaultValue: 'Enter your business email...',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'buttonLabel',
          type: 'text',
          localized: true,
          label: heroLeadCaptureLocales.labelButtonLabel,
          defaultValue: 'Get Started Free',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      name: 'footnote',
      type: 'text',
      localized: true,
      label: heroLeadCaptureLocales.labelFootnote,
      defaultValue: 'Free 14-day trial • No credit card required • Instant setup',
    },
    {
      name: 'showLogos',
      type: 'checkbox',
      label: heroLeadCaptureLocales.labelShowLogos,
      defaultValue: true,
    },
    {
      name: 'logosTitle',
      type: 'text',
      localized: true,
      label: heroLeadCaptureLocales.labelLogosTitle,
      defaultValue: 'Trusted by innovative teams worldwide',
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showLogos !== false,
      },
    },
    {
      name: 'logos',
      type: 'array',
      label: heroLeadCaptureLocales.labelLogos,
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showLogos !== false,
      },
      fields: [
        editableImageField({
          overrides: {
            name: 'image',
            label: heroLeadCaptureLocales.labelLogoImage,
          },
        }) as Field,
      ],
    },
  ],
}
