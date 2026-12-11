import type { CollectionConfig } from 'payload'
import { adminOrEditor } from '@/core'
import { anyone } from '@/core'
import { countryFieldOptions } from '@/core'
import { payloadOfficialLocales } from '@/payload-config/plugins/payloadOfficial.locales'
import { validateTextLength } from '@/core'

export const shippingZoneCountryOptions = [
  ...countryFieldOptions,
  { label: 'Rest of the World (All other countries)', value: '*' },
]

export const ShippingZones: CollectionConfig = {
  slug: 'shipping-zones',
  labels: {
    singular: { en: 'Shipping Zone', ar: 'منطقة شحن' },
    plural: { en: 'Shipping Zones', ar: 'مناطق الشحن' },
  },
  admin: {
    useAsTitle: 'name',
    group: payloadOfficialLocales.groupEcommerce,
    defaultColumns: ['name', 'zoneType', 'enabled', 'updatedAt'],
    description: {
      en: 'Configure local, regional, and international shipping zones and their available delivery methods & rates.',
      ar: 'إعداد مناطق الشحن المحلية والإقليمية والدولية وطرق التوصيل والأسعار المتاحة لكل منطقة.',
    },
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: anyone,
    update: adminOrEditor,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      maxLength: 100,
      validate: validateTextLength(100, 1, 'Zone Name'),
      label: 'Zone Name',
      admin: {
        description:
          'e.g. "Domestic / United States", "Gulf Countries (GCC)", "International / Rest of World"',
      },
    },
    {
      name: 'slug',
      type: 'text',
      index: true,
      maxLength: 100,
      validate: validateTextLength(100, 1, 'Zone Slug'),
      label: 'Slug',
      admin: {
        position: 'sidebar',
        description: 'Unique identifier (e.g., "domestic-us", "gcc-regional", "international").',
      },
      hooks: {
        beforeValidate: [
          ({ value, data }: any) => {
            if (!value && data?.name) {
              return data.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')
            }
            return value
          },
        ],
      },
    },
    {
      name: 'zoneType',
      type: 'select',
      defaultValue: 'local',
      required: true,
      label: 'Zone Classification',
      options: [
        { label: 'Local / Domestic', value: 'local' },
        { label: 'Regional / Neighboring', value: 'regional' },
        { label: 'International', value: 'international' },
        { label: 'Rest of the World (Global Fallback)', value: 'rest_of_world' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'enabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Enable Shipping Zone',
      admin: {
        position: 'sidebar',
        description: 'Disable to temporarily suspend delivery to all countries in this zone.',
      },
    },
    {
      name: 'countries',
      type: 'select',
      hasMany: true,
      label: 'Included Countries',
      options: shippingZoneCountryOptions,
      admin: {
        description:
          'Select the countries covered by this shipping zone. Select "*" or "Rest of the World" for global fallback.',
        condition: (data: any) => data?.zoneType !== 'rest_of_world',
      },
    },
    {
      name: 'methods',
      type: 'array',
      label: 'Delivery Methods & Rates',
      labels: {
        singular: 'Delivery Method',
        plural: 'Delivery Methods',
      },
      admin: {
        description:
          'Define the delivery options customers can choose from when shipping to this zone.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              maxLength: 100,
              validate: validateTextLength(100, 1, 'Method Title'),
              label: 'Method Title',
              admin: {
                width: '50%',
                description:
                  'Customer-facing name (e.g. "Standard Delivery", "Express Courier", "Local Store Pickup").',
              },
            },
            {
              name: 'code',
              type: 'text',
              required: true,
              label: 'Identifier Code',
              admin: {
                width: '30%',
                description: 'Internal key (e.g. "standard", "express", "pickup").',
              },
              hooks: {
                beforeValidate: [
                  ({ value, data, siblingData }: any) => {
                    if (!value && siblingData?.title) {
                      return siblingData.title
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_+|_+$/g, '')
                    }
                    return value
                  },
                ],
              },
            },
            {
              name: 'enabled',
              type: 'checkbox',
              defaultValue: true,
              label: 'Active',
              admin: {
                width: '20%',
                style: { alignSelf: 'center' },
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'estimatedDays',
              type: 'text',
              label: 'Estimated Delivery Time',
              admin: {
                width: '50%',
                description: 'e.g. "2-4 business days", "Next business day", "1-2 hours".',
              },
            },
            {
              name: 'pricingType',
              type: 'select',
              defaultValue: 'flat',
              required: true,
              label: 'Pricing Type',
              options: [
                { label: 'Flat Rate', value: 'flat' },
                { label: 'Free over Minimum Order Amount', value: 'free_over_amount' },
                { label: 'Always Free (e.g. Free Shipping / Store Pickup)', value: 'free' },
              ],
              admin: {
                width: '50%',
              },
            },
          ],
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Customer Description (Optional)',
          admin: {
            description: 'Optional details shown below the method during checkout.',
          },
        },
        // Currency pricing fields
        {
          type: 'group',
          name: 'rates',
          label: 'Delivery Rates by Currency',
          admin: {
            condition: (_: any, siblingData: any) => siblingData?.pricingType !== 'free',
            description:
              'Enter delivery cost in smallest currency units (cents, pence, halalas, fils). Each currency must be configured separately.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'rateUSD',
                  type: 'number',
                  label: 'USD Rate (cents)',
                  defaultValue: 500,
                  admin: {
                    width: '20%',
                    description: 'e.g., 500 = $5.00',
                  },
                },
                {
                  name: 'rateEUR',
                  type: 'number',
                  label: 'EUR Rate (cents)',
                  defaultValue: 500,
                  admin: {
                    width: '20%',
                    description: 'e.g., 500 = €5.00',
                  },
                },
                {
                  name: 'rateGBP',
                  type: 'number',
                  label: 'GBP Rate (pence)',
                  defaultValue: 400,
                  admin: {
                    width: '20%',
                    description: 'e.g., 400 = £4.00',
                  },
                },
                {
                  name: 'rateSAR',
                  type: 'number',
                  label: 'SAR Rate (halalas)',
                  defaultValue: 2000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 2000 = 20.00 SAR',
                  },
                },
                {
                  name: 'rateAED',
                  type: 'number',
                  label: 'AED Rate (fils)',
                  defaultValue: 2000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 2000 = 20.00 AED',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'rateKWD',
                  type: 'number',
                  label: 'KWD Rate (fils)',
                  defaultValue: 1500,
                  admin: {
                    width: '20%',
                    description: 'e.g., 1500 = 1.500 KWD',
                  },
                },
                {
                  name: 'rateQAR',
                  type: 'number',
                  label: 'QAR Rate (dirhams)',
                  defaultValue: 2000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 2000 = 20.00 QAR',
                  },
                },
                {
                  name: 'rateEGP',
                  type: 'number',
                  label: 'EGP Rate (piastres)',
                  defaultValue: 15000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 15000 = 150.00 EGP',
                  },
                },
                {
                  name: 'rateCAD',
                  type: 'number',
                  label: 'CAD Rate (cents)',
                  defaultValue: 700,
                  admin: {
                    width: '20%',
                    description: 'e.g., 700 = CA$7.00',
                  },
                },
                {
                  name: 'rateAUD',
                  type: 'number',
                  label: 'AUD Rate (cents)',
                  defaultValue: 800,
                  admin: {
                    width: '20%',
                    description: 'e.g., 800 = A$8.00',
                  },
                },
              ],
            },
          ],
        },
        // Free threshold fields
        {
          type: 'group',
          name: 'freeThresholds',
          label: 'Free Delivery Thresholds by Currency',
          admin: {
            condition: (_: any, siblingData: any) =>
              siblingData?.pricingType === 'free_over_amount',
            description:
              'Enter minimum order amount in smallest currency units. Orders at or above this amount get free delivery. Each currency must be configured separately.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'freeAboveUSD',
                  type: 'number',
                  label: 'USD Threshold (cents)',
                  defaultValue: 5000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 5000 = $50.00',
                  },
                },
                {
                  name: 'freeAboveEUR',
                  type: 'number',
                  label: 'EUR Threshold (cents)',
                  defaultValue: 5000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 5000 = €50.00',
                  },
                },
                {
                  name: 'freeAboveGBP',
                  type: 'number',
                  label: 'GBP Threshold (pence)',
                  defaultValue: 4000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 4000 = £40.00',
                  },
                },
                {
                  name: 'freeAboveSAR',
                  type: 'number',
                  label: 'SAR Threshold (halalas)',
                  defaultValue: 20000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 20000 = 200.00 SAR',
                  },
                },
                {
                  name: 'freeAboveAED',
                  type: 'number',
                  label: 'AED Threshold (fils)',
                  defaultValue: 20000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 20000 = 200.00 AED',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'freeAboveKWD',
                  type: 'number',
                  label: 'KWD Threshold (fils)',
                  defaultValue: 15000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 15000 = 15.000 KWD',
                  },
                },
                {
                  name: 'freeAboveQAR',
                  type: 'number',
                  label: 'QAR Threshold (dirhams)',
                  defaultValue: 20000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 20000 = 200.00 QAR',
                  },
                },
                {
                  name: 'freeAboveEGP',
                  type: 'number',
                  label: 'EGP Threshold (piastres)',
                  defaultValue: 100000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 100000 = 1000.00 EGP',
                  },
                },
                {
                  name: 'freeAboveCAD',
                  type: 'number',
                  label: 'CAD Threshold (cents)',
                  defaultValue: 7000,
                  admin: {
                    width: '20%',
                    description: 'e.g., 7000 = CA$70.00',
                  },
                },
                {
                  name: 'freeAboveAUD',
                  type: 'number',
                  label: 'AUD Threshold (cents)',
                  defaultValue: 7500,
                  admin: {
                    width: '20%',
                    description: 'e.g., 7500 = A$75.00',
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

export default ShippingZones
