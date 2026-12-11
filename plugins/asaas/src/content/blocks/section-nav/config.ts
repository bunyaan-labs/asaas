import type { Block } from 'payload'
import { buttonField } from '@/core'
import { sectionNavLocales } from './config.locales'

export const SectionNav: Block = {
  slug: 'sectionNav',
  imageURL: 'https://cloud.bunyaan.co.uk/in-page-section-navigation.png',
  labels: {
    singular: sectionNavLocales.singularSectionNav,
    plural: sectionNavLocales.pluralSectionNavs,
  },
  interfaceName: 'SectionNavBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: sectionNavLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'isSticky',
          type: 'checkbox',
          label: sectionNavLocales.labelIsSticky,
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'brandTitle',
          type: 'text',
          localized: true,
          label: sectionNavLocales.labelBrandTitle,
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: sectionNavLocales.labelItems,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'label',
              type: 'text',
              localized: true,
              required: true,
              label: sectionNavLocales.labelItemLabel,
              admin: {
                width: '50%',
              },
            },
            {
              name: 'anchorId',
              type: 'text',
              required: true,
              label: sectionNavLocales.labelAnchorId,
              admin: {
                width: '50%',
              },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: sectionNavLocales.labelCtaButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'ctaButton',
            label: sectionNavLocales.labelCtaButton,
          },
        }),
      ],
    },
  ],
}
