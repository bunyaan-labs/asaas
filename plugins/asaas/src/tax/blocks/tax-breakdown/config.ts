/**
 * Tax Breakdown Block Configuration
 *
 * A block for displaying tax breakdown information in cart/checkout/order views.
 */

import type { Block } from 'payload'
import { taxBreakdownLocales as t } from './config.locales'

export const TaxBreakdownBlock: Block = {
  slug: 'taxBreakdown',
  interfaceName: 'TaxBreakdownBlockProps',
  labels: {
    singular: t.singular,
    plural: t.plural,
  },
  admin: {
    group: 'Tax & VAT',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: t.labelTitle,
      defaultValue: 'Tax Summary',
      localized: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showTaxId',
          type: 'checkbox',
          label: t.labelShowTaxId,
          defaultValue: true,
          admin: { width: '50%' },
        },
        {
          name: 'showInclusiveLabel',
          type: 'checkbox',
          label: t.labelShowInclusiveLabel,
          defaultValue: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'style',
      type: 'select',
      label: t.labelStyle,
      defaultValue: 'compact',
      options: [
        { label: t.labelStyleCompact, value: 'compact' },
        { label: t.labelStyleDetailed, value: 'detailed' },
      ],
    },
  ],
}

export default TaxBreakdownBlock
