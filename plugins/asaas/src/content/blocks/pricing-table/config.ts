import type { Block } from 'payload'
import { buttonField } from '@/core'
import { pricingTableLocales } from './config.locales'

export const PricingTable: Block = {
  slug: 'pricingTable',
  imageURL: 'https://cloud.bunyaan.co.uk/pricing-table.png',
  labels: {
    singular: pricingTableLocales.singularPricingTable,
    plural: pricingTableLocales.pluralPricingTables,
  },
  interfaceName: 'PricingTableBlockProps',
  admin: {
    group: 'Marketing',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: pricingTableLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: pricingTableLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: pricingTableLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: pricingTableLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'billingToggleEnabled',
          type: 'checkbox',
          label: pricingTableLocales.labelBillingToggleEnabled,
          defaultValue: true,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'annualDiscountBadge',
          type: 'text',
          localized: true,
          label: pricingTableLocales.labelAnnualDiscountBadge,
          defaultValue: 'Save 20%',
          admin: {
            width: '50%',
            condition: (_: any, siblingData: any) => siblingData?.billingToggleEnabled !== false,
          },
        },
      ],
    },
    {
      name: 'tiers',
      type: 'array',
      label: pricingTableLocales.labelTiers,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              localized: true,
              required: true,
              label: pricingTableLocales.labelTierName,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'badge',
              type: 'text',
              localized: true,
              label: pricingTableLocales.labelTierBadge,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'isPopular',
              type: 'checkbox',
              label: pricingTableLocales.labelIsPopular,
              defaultValue: false,
              admin: {
                width: '20%',
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'monthlyPrice',
              type: 'text',
              localized: true,
              required: true,
              label: pricingTableLocales.labelMonthlyPrice,
              defaultValue: '$29',
              admin: {
                width: '35%',
              },
            },
            {
              name: 'annualPrice',
              type: 'text',
              localized: true,
              label: pricingTableLocales.labelAnnualPrice,
              defaultValue: '$24',
              admin: {
                width: '35%',
              },
            },
            {
              name: 'period',
              type: 'text',
              localized: true,
              label: pricingTableLocales.labelPeriod,
              defaultValue: '/ month',
              admin: {
                width: '30%',
              },
            },
          ],
        },
        {
          name: 'description',
          type: 'textarea',
          localized: true,
          label: pricingTableLocales.labelTierDescription,
        },
        {
          type: 'collapsible',
          label: pricingTableLocales.labelTierButton,
          fields: [
            buttonField({
              required: false,
              overrides: {
                name: 'button',
                label: pricingTableLocales.labelTierButton,
              },
            }),
          ],
        },
        {
          name: 'features',
          type: 'array',
          label: pricingTableLocales.labelFeatures,
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'text',
                  type: 'text',
                  localized: true,
                  required: true,
                  label: pricingTableLocales.labelFeatureText,
                  admin: {
                    width: '75%',
                  },
                },
                {
                  name: 'included',
                  type: 'checkbox',
                  label: pricingTableLocales.labelIncluded,
                  defaultValue: true,
                  admin: {
                    width: '25%',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
