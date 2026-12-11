import type { Block } from 'payload'
import { comparisonTableLocales } from './config.locales'

export const ComparisonTable: Block = {
  slug: 'comparisonTable',
  imageURL: 'https://cloud.bunyaan.co.uk/featrue-comparison-table.png',
  labels: {
    singular: comparisonTableLocales.singularComparisonTable,
    plural: comparisonTableLocales.pluralComparisonTables,
  },
  interfaceName: 'ComparisonTableBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: comparisonTableLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: comparisonTableLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: comparisonTableLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: comparisonTableLocales.labelSubtitle,
    },
    {
      name: 'columnHeaders',
      type: 'array',
      label: comparisonTableLocales.labelColumnHeaders,
      minRows: 2,
      maxRows: 4,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              localized: true,
              required: true,
              label: comparisonTableLocales.labelColumnTitle,
              admin: {
                width: '40%',
              },
            },
            {
              name: 'badge',
              type: 'text',
              localized: true,
              label: comparisonTableLocales.labelColumnBadge,
              admin: {
                width: '35%',
              },
            },
            {
              name: 'isHighlight',
              type: 'checkbox',
              label: comparisonTableLocales.labelIsHighlight,
              defaultValue: false,
              admin: {
                width: '25%',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'categories',
      type: 'array',
      label: comparisonTableLocales.labelCategories,
      minRows: 1,
      fields: [
        {
          name: 'categoryName',
          type: 'text',
          localized: true,
          required: true,
          label: comparisonTableLocales.labelCategoryName,
        },
        {
          name: 'features',
          type: 'array',
          label: comparisonTableLocales.labelFeatures,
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
                  label: comparisonTableLocales.labelFeatureName,
                  admin: {
                    width: '60%',
                  },
                },
                {
                  name: 'tooltip',
                  type: 'text',
                  localized: true,
                  label: comparisonTableLocales.labelTooltip,
                  admin: {
                    width: '40%',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'col1Type',
                  type: 'select',
                  label: 'Column 1 Type',
                  options: [
                    { label: 'Checkmark (Yes)', value: 'check' },
                    { label: 'Cross (No)', value: 'cross' },
                    { label: 'Custom Text', value: 'text' },
                  ],
                  defaultValue: 'check',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col1Value',
                  type: 'text',
                  localized: true,
                  label: 'Column 1 Value',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col2Type',
                  type: 'select',
                  label: 'Column 2 Type',
                  options: [
                    { label: 'Checkmark (Yes)', value: 'check' },
                    { label: 'Cross (No)', value: 'cross' },
                    { label: 'Custom Text', value: 'text' },
                  ],
                  defaultValue: 'cross',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col2Value',
                  type: 'text',
                  localized: true,
                  label: 'Column 2 Value',
                  admin: {
                    width: '25%',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'col3Type',
                  type: 'select',
                  label: 'Column 3 Type',
                  options: [
                    { label: 'Checkmark (Yes)', value: 'check' },
                    { label: 'Cross (No)', value: 'cross' },
                    { label: 'Custom Text', value: 'text' },
                  ],
                  defaultValue: 'text',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col3Value',
                  type: 'text',
                  localized: true,
                  label: 'Column 3 Value',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col4Type',
                  type: 'select',
                  label: 'Column 4 Type',
                  options: [
                    { label: 'Checkmark (Yes)', value: 'check' },
                    { label: 'Cross (No)', value: 'cross' },
                    { label: 'Custom Text', value: 'text' },
                  ],
                  defaultValue: 'text',
                  admin: {
                    width: '25%',
                  },
                },
                {
                  name: 'col4Value',
                  type: 'text',
                  localized: true,
                  label: 'Column 4 Value',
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
