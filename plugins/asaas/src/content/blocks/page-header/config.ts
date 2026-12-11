import type { Block } from 'payload'
import { buttonField } from '@/core'
import { pageHeaderLocales } from './config.locales'

export const PageHeader: Block = {
  slug: 'pageHeader',
  imageURL: 'https://cloud.bunyaan.co.uk/page-header-and-breadcrumbs.png',
  labels: {
    singular: pageHeaderLocales.singularPageHeader,
    plural: pageHeaderLocales.pluralPageHeaders,
  },
  interfaceName: 'PageHeaderBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: pageHeaderLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'showBreadcrumbs',
      type: 'checkbox',
      label: pageHeaderLocales.labelShowBreadcrumbs,
      defaultValue: true,
    },
    {
      name: 'breadcrumbs',
      type: 'array',
      label: pageHeaderLocales.labelBreadcrumbs,
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.showBreadcrumbs !== false,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'label',
              type: 'text',
              localized: true,
              required: true,
              label: pageHeaderLocales.labelBreadcrumbLabel,
              admin: {
                width: '50%',
              },
            },
            {
              name: 'url',
              type: 'text',
              label: pageHeaderLocales.labelBreadcrumbUrl,
              admin: {
                width: '50%',
              },
            },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'badge',
          type: 'text',
          localized: true,
          label: pageHeaderLocales.labelBadge,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'alignment',
          type: 'select',
          label: pageHeaderLocales.labelAlignment,
          options: [
            { label: 'Start / Left Aligned', value: 'start' },
            { label: 'Centered', value: 'center' },
          ],
          defaultValue: 'start',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: pageHeaderLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: pageHeaderLocales.labelSubtitle,
    },
    {
      type: 'collapsible',
      label: pageHeaderLocales.labelPrimaryButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'primaryButton',
            label: pageHeaderLocales.labelPrimaryButton,
          },
        }),
      ],
    },
    {
      type: 'collapsible',
      label: pageHeaderLocales.labelSecondaryButton,
      fields: [
        buttonField({
          required: false,
          overrides: {
            name: 'secondaryButton',
            label: pageHeaderLocales.labelSecondaryButton,
          },
        }),
      ],
    },
  ],
}
