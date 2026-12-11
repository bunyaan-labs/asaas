import type { Block } from 'payload'
import { statsBlockLocales } from './config.locales'

export const StatsBlock: Block = {
  slug: 'statsBlock',
  imageURL: 'https://cloud.bunyaan.co.uk/stats-and-metrics.png',
  labels: {
    singular: statsBlockLocales.singularStatsBlock,
    plural: statsBlockLocales.pluralStatsBlocks,
  },
  interfaceName: 'StatsBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: statsBlockLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: statsBlockLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: statsBlockLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: statsBlockLocales.labelSubtitle,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'columns',
          type: 'select',
          label: statsBlockLocales.labelColumns,
          options: [
            { label: '2 Columns', value: '2' },
            { label: '3 Columns', value: '3' },
            { label: '4 Columns', value: '4' },
          ],
          defaultValue: '4',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'variant',
          type: 'select',
          label: statsBlockLocales.labelVariant,
          options: [
            { label: 'Cards (Elevated Surface)', value: 'cards' },
            { label: 'Minimal (Clean Dividers)', value: 'minimal' },
            { label: 'Banner (Accent Highlight)', value: 'banner' },
          ],
          defaultValue: 'cards',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      name: 'items',
      type: 'array',
      label: statsBlockLocales.labelItems,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'value',
              type: 'text',
              localized: true,
              required: true,
              label: statsBlockLocales.labelValue,
              admin: {
                width: '50%',
              },
            },
            {
              name: 'label',
              type: 'text',
              localized: true,
              required: true,
              label: statsBlockLocales.labelLabel,
              admin: {
                width: '50%',
              },
            },
          ],
        },
        {
          name: 'description',
          type: 'textarea',
          localized: true,
          label: statsBlockLocales.labelDescription,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'trend',
              type: 'text',
              localized: true,
              label: statsBlockLocales.labelTrend,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'trendType',
              type: 'select',
              label: statsBlockLocales.labelTrendType,
              options: [
                { label: 'Positive (Green/Up)', value: 'positive' },
                { label: 'Neutral (Muted)', value: 'neutral' },
                { label: 'Negative (Red/Down)', value: 'negative' },
              ],
              defaultValue: 'positive',
              admin: {
                width: '30%',
              },
            },
            {
              name: 'icon',
              type: 'select',
              label: statsBlockLocales.labelIcon,
              options: [
                { label: 'Trending Up', value: 'TrendingUp' },
                { label: 'Users / Community', value: 'Users' },
                { label: 'Shield / Security', value: 'ShieldCheck' },
                { label: 'Zap / Speed', value: 'Zap' },
                { label: 'Award / Quality', value: 'Award' },
                { label: 'Clock / 24/7', value: 'Clock' },
                { label: 'Globe / Global', value: 'Globe' },
                { label: 'Dollar / Revenue', value: 'DollarSign' },
              ],
              defaultValue: 'TrendingUp',
              admin: {
                width: '30%',
              },
            },
          ],
        },
      ],
    },
  ],
}
