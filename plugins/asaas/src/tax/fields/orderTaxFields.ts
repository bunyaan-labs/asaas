/**
 * Order Tax Fields
 *
 * Field definitions for storing tax information on orders.
 * These fields capture the tax calculation snapshot at the time of purchase
 * for historical accuracy and reporting.
 *
 * @example
 * ```ts
 * // In your orders collection override
 * import { createOrderTaxFields } from '@bunyaan/asaas/tax'
 *
 * const fields = [
 *   ...defaultFields,
 *   ...createOrderTaxFields(),
 * ]
 * ```
 */

import type { Field, GroupField, ArrayField } from 'payload'

// ─────────────────────────────────────────────────────────────────────────────
// Localized Labels
// ─────────────────────────────────────────────────────────────────────────────

const labels = {
  // Group
  taxDataGroup: { en: 'Tax Information', ar: 'معلومات الضريبة' },
  taxDataDescription: {
    en: 'Tax calculation details for this order',
    ar: 'تفاصيل حساب الضريبة لهذا الطلب',
  },

  // Tax Summary
  taxEnabled: { en: 'Tax Applied', ar: 'تم تطبيق الضريبة' },
  taxCalculationMode: { en: 'Calculation Mode', ar: 'وضع الحساب' },
  taxCalculationModeInclusive: { en: 'Inclusive (prices include tax)', ar: 'شامل (الأسعار تشمل الضريبة)' },
  taxCalculationModeExclusive: { en: 'Exclusive (tax added)', ar: 'منفصل (الضريبة مضافة)' },

  // Tax Breakdown
  taxBreakdown: { en: 'Tax Breakdown', ar: 'تفاصيل الضريبة' },
  taxLineName: { en: 'Tax Name', ar: 'اسم الضريبة' },
  taxLineRate: { en: 'Rate (%)', ar: 'المعدل (%)' },
  taxLineTaxableAmount: { en: 'Taxable Amount', ar: 'المبلغ الخاضع للضريبة' },
  taxLineTaxAmount: { en: 'Tax Amount', ar: 'مبلغ الضريبة' },
  taxLineIsShipping: { en: 'Shipping Tax', ar: 'ضريبة الشحن' },

  // Totals
  totalTaxAmount: { en: 'Total Tax', ar: 'إجمالي الضريبة' },
  shippingTaxAmount: { en: 'Shipping Tax', ar: 'ضريبة الشحن' },
  effectiveRate: { en: 'Effective Rate (%)', ar: 'المعدل الفعلي (%)' },

  // Business Info
  businessTaxId: { en: 'Business Tax ID', ar: 'الرقم الضريبي للمنشأة' },
  taxIdLabel: { en: 'Tax ID Type', ar: 'نوع الرقم الضريبي' },

  // Customer Exemption
  customerExempt: { en: 'Customer Tax Exempt', ar: 'العميل معفى من الضريبة' },
  exemptionReason: { en: 'Exemption Reason', ar: 'سبب الإعفاء' },
}

// ─────────────────────────────────────────────────────────────────────────────
// Field Definitions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tax breakdown line item fields (array element).
 */
export const taxBreakdownLineFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'name',
        type: 'text',
        label: labels.taxLineName,
        required: true,
        admin: { width: '40%' },
      },
      {
        name: 'rate',
        type: 'number',
        label: labels.taxLineRate,
        required: true,
        min: 0,
        max: 100,
        admin: { width: '20%', step: 0.01 },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'taxableAmount',
        type: 'number',
        label: labels.taxLineTaxableAmount,
        required: true,
        admin: { width: '30%', readOnly: true },
      },
      {
        name: 'taxAmount',
        type: 'number',
        label: labels.taxLineTaxAmount,
        required: true,
        admin: { width: '30%', readOnly: true },
      },
      {
        name: 'isShipping',
        type: 'checkbox',
        label: labels.taxLineIsShipping,
        defaultValue: false,
        admin: { width: '20%', readOnly: true },
      },
    ],
  },
]

/**
 * Tax breakdown array field.
 */
export const taxBreakdownField: ArrayField = {
  name: 'taxBreakdown',
  type: 'array',
  label: labels.taxBreakdown,
  labels: {
    singular: { en: 'Tax Line', ar: 'سطر ضريبة' },
    plural: { en: 'Tax Lines', ar: 'سطور الضريبة' },
  },
  admin: {
    readOnly: true,
    initCollapsed: true,
  },
  fields: taxBreakdownLineFields,
}

/**
 * Tax summary fields.
 */
export const taxSummaryFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'taxEnabled',
        type: 'checkbox',
        label: labels.taxEnabled,
        defaultValue: false,
        admin: { width: '25%', readOnly: true },
      },
      {
        name: 'taxCalculationMode',
        type: 'select',
        label: labels.taxCalculationMode,
        options: [
          { label: labels.taxCalculationModeInclusive, value: 'inclusive' },
          { label: labels.taxCalculationModeExclusive, value: 'exclusive' },
        ],
        admin: { width: '35%', readOnly: true },
      },
      {
        name: 'effectiveRate',
        type: 'number',
        label: labels.effectiveRate,
        min: 0,
        admin: { width: '20%', readOnly: true, step: 0.01 },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'totalTaxAmount',
        type: 'number',
        label: labels.totalTaxAmount,
        admin: { width: '33%', readOnly: true },
      },
      {
        name: 'shippingTaxAmount',
        type: 'number',
        label: labels.shippingTaxAmount,
        admin: { width: '33%', readOnly: true },
      },
    ],
  },
]

/**
 * Business tax ID fields (snapshot at time of order).
 */
export const businessTaxIdFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'businessTaxId',
        type: 'text',
        label: labels.businessTaxId,
        admin: { width: '50%', readOnly: true },
      },
      {
        name: 'taxIdLabel',
        type: 'text',
        label: labels.taxIdLabel,
        admin: { width: '50%', readOnly: true },
      },
    ],
  },
]

/**
 * Customer exemption fields.
 */
export const customerExemptionFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'customerExempt',
        type: 'checkbox',
        label: labels.customerExempt,
        defaultValue: false,
        admin: { width: '30%', readOnly: true },
      },
      {
        name: 'exemptionReason',
        type: 'text',
        label: labels.exemptionReason,
        admin: {
          width: '70%',
          readOnly: true,
          condition: (data, siblingData) => siblingData?.customerExempt === true,
        },
      },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Options Types
// ─────────────────────────────────────────────────────────────────────────────

export interface OrderTaxFieldsOptions {
  /**
   * Include tax breakdown array.
   * @default true
   */
  includeBreakdown?: boolean

  /**
   * Include business tax ID snapshot.
   * @default true
   */
  includeBusinessTaxId?: boolean

  /**
   * Include customer exemption info.
   * @default true
   */
  includeExemptionInfo?: boolean

  /**
   * Wrap fields in a collapsible group.
   * @default true
   */
  wrapInGroup?: boolean

  /**
   * Custom group label.
   */
  groupLabel?: string | { en: string; ar?: string }

  /**
   * Position in admin UI.
   * @default 'sidebar'
   */
  position?: 'sidebar' | 'main'
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create tax fields for an order collection.
 *
 * @param options - Configuration options
 * @returns Array of Payload fields
 *
 * @example
 * ```ts
 * // Basic usage - all fields in a sidebar group
 * const fields = createOrderTaxFields()
 *
 * // Custom configuration
 * const fields = createOrderTaxFields({
 *   includeBreakdown: true,
 *   includeBusinessTaxId: true,
 *   includeExemptionInfo: false,
 *   position: 'main',
 * })
 *
 * // Without group wrapper
 * const fields = createOrderTaxFields({ wrapInGroup: false })
 * ```
 */
export function createOrderTaxFields(options?: OrderTaxFieldsOptions): Field[] {
  const {
    includeBreakdown = true,
    includeBusinessTaxId = true,
    includeExemptionInfo = true,
    wrapInGroup = true,
    groupLabel,
    position = 'sidebar',
  } = options ?? {}

  const fields: Field[] = [
    // Tax summary always included
    ...taxSummaryFields,
  ]

  // Tax breakdown
  if (includeBreakdown) {
    fields.push({ ...taxBreakdownField })
  }

  // Business tax ID snapshot
  if (includeBusinessTaxId) {
    fields.push(...businessTaxIdFields)
  }

  // Customer exemption
  if (includeExemptionInfo) {
    fields.push(...customerExemptionFields)
  }

  // Return fields without wrapper
  if (!wrapInGroup) {
    return fields
  }

  // Wrap in a collapsible group
  const groupField: GroupField = {
    name: 'taxData',
    type: 'group',
    label: groupLabel ?? labels.taxDataGroup,
    admin: {
      description: labels.taxDataDescription,
      position,
    },
    fields,
  }

  return [groupField]
}

/**
 * Create minimal tax fields (just totals, no breakdown).
 * Useful for order summaries or simple displays.
 */
export function createMinimalOrderTaxFields(
  options?: Pick<OrderTaxFieldsOptions, 'wrapInGroup' | 'groupLabel' | 'position'>,
): Field[] {
  return createOrderTaxFields({
    includeBreakdown: false,
    includeBusinessTaxId: false,
    includeExemptionInfo: false,
    ...options,
  })
}

/**
 * Create a simple read-only field showing total tax.
 * Useful for order list views or quick summaries.
 */
export function createTotalTaxField(): Field {
  return {
    name: 'totalTax',
    type: 'number',
    label: labels.totalTaxAmount,
    admin: {
      readOnly: true,
      position: 'sidebar',
    },
  }
}
