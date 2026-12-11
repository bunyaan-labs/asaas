/**
 * Product Tax Fields
 *
 * Reusable field definitions for adding tax configuration to product collections.
 * These fields integrate with the Tax Settings global to provide product-level
 * tax customization (tax class, exemption status, etc.).
 *
 * @example
 * ```ts
 * // In your products collection
 * import { createProductTaxFields } from '@bunyaan/asaas/tax'
 *
 * const Products: CollectionConfig = {
 *   slug: 'products',
 *   fields: [
 *     // ... other fields
 *     ...createProductTaxFields(),
 *   ],
 * }
 * ```
 */

import type { Field, GroupField, SelectField, CheckboxField } from 'payload'

// ─────────────────────────────────────────────────────────────────────────────
// Localized Labels
// ─────────────────────────────────────────────────────────────────────────────

const labels = {
  // Group
  taxSettingsGroup: { en: 'Tax Settings', ar: 'إعدادات الضريبة' },
  taxSettingsDescription: {
    en: 'Configure tax behavior for this product',
    ar: 'تكوين سلوك الضريبة لهذا المنتج',
  },

  // Tax Status
  taxStatus: { en: 'Tax Status', ar: 'حالة الضريبة' },
  taxStatusDescription: {
    en: 'Whether this product is taxable',
    ar: 'ما إذا كان هذا المنتج خاضعًا للضريبة',
  },
  taxStatusTaxable: { en: 'Taxable', ar: 'خاضع للضريبة' },
  taxStatusExempt: { en: 'Tax Exempt', ar: 'معفى من الضريبة' },
  taxStatusShippingOnly: { en: 'Shipping Only', ar: 'الشحن فقط' },

  // Tax Class
  taxClass: { en: 'Tax Class', ar: 'فئة الضريبة' },
  taxClassDescription: {
    en: 'Tax class determines which rate applies. Leave as default to use standard rate.',
    ar: 'تحدد فئة الضريبة المعدل المطبق. اتركه كافتراضي لاستخدام المعدل القياسي.',
  },
  taxClassDefault: { en: 'Default (Standard Rate)', ar: 'افتراضي (المعدل القياسي)' },
  taxClassReduced: { en: 'Reduced Rate', ar: 'معدل مخفض' },
  taxClassZero: { en: 'Zero Rate', ar: 'معدل صفري' },

  // Product Type
  productType: { en: 'Product Type', ar: 'نوع المنتج' },
  productTypeDescription: {
    en: 'Type affects VAT rules (digital products may have different rates)',
    ar: 'يؤثر النوع على قواعد ضريبة القيمة المضافة (قد يكون للمنتجات الرقمية معدلات مختلفة)',
  },
  productTypePhysical: { en: 'Physical Product', ar: 'منتج مادي' },
  productTypeDigital: { en: 'Digital Product', ar: 'منتج رقمي' },

  // Custom Tax Rate
  customTaxRate: { en: 'Custom Tax Rate', ar: 'معدل ضريبة مخصص' },
  customTaxRateDescription: {
    en: 'Override the default tax rate for this product (optional)',
    ar: 'تجاوز معدل الضريبة الافتراضي لهذا المنتج (اختياري)',
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Field Definitions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tax status field - determines if product is taxable.
 */
export const taxStatusField: SelectField = {
  name: 'taxStatus',
  type: 'select',
  label: labels.taxStatus,
  defaultValue: 'taxable',
  options: [
    { label: labels.taxStatusTaxable, value: 'taxable' },
    { label: labels.taxStatusExempt, value: 'exempt' },
    { label: labels.taxStatusShippingOnly, value: 'shipping-only' },
  ],
  admin: {
    description: labels.taxStatusDescription,
  },
}

/**
 * Tax class field - which tax class/rate applies.
 */
export const taxClassField: SelectField = {
  name: 'taxClass',
  type: 'select',
  label: labels.taxClass,
  defaultValue: 'standard',
  options: [
    { label: labels.taxClassDefault, value: 'standard' },
    { label: labels.taxClassReduced, value: 'reduced' },
    { label: labels.taxClassZero, value: 'zero' },
  ],
  admin: {
    description: labels.taxClassDescription,
    condition: (data) => data?.taxStatus !== 'exempt',
  },
}

/**
 * Product type field for VAT purposes.
 */
export const productTypeField: SelectField = {
  name: 'productType',
  type: 'select',
  label: labels.productType,
  defaultValue: 'physical',
  options: [
    { label: labels.productTypePhysical, value: 'physical' },
    { label: labels.productTypeDigital, value: 'digital' },
  ],
  admin: {
    description: labels.productTypeDescription,
  },
}

/**
 * Custom tax rate override field.
 */
export const customTaxRateField: Field = {
  name: 'customTaxRate',
  type: 'number',
  label: labels.customTaxRate,
  min: 0,
  max: 100,
  admin: {
    step: 0.01,
    description: labels.customTaxRateDescription,
    condition: (data) => data?.taxStatus === 'taxable',
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Options Types
// ─────────────────────────────────────────────────────────────────────────────

export interface ProductTaxFieldsOptions {
  /**
   * Include the tax status field (taxable/exempt/shipping-only).
   * @default true
   */
  includeTaxStatus?: boolean

  /**
   * Include the tax class field.
   * @default true
   */
  includeTaxClass?: boolean

  /**
   * Include the product type field (physical/digital).
   * @default true
   */
  includeProductType?: boolean

  /**
   * Include custom tax rate override field.
   * @default false
   */
  includeCustomRate?: boolean

  /**
   * Custom tax classes to add to the select options.
   * These are merged with the default classes (standard, reduced, zero).
   */
  additionalTaxClasses?: Array<{
    label: string | { en: string; ar?: string }
    value: string
  }>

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
   * Admin condition for showing tax fields.
   * Useful for showing only when tax is enabled globally.
   */
  condition?: (data: Record<string, unknown>, siblingData: Record<string, unknown>) => boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create tax fields for a product collection.
 *
 * @param options - Configuration options
 * @returns Array of Payload fields
 *
 * @example
 * ```ts
 * // Basic usage - all default fields in a group
 * const fields = createProductTaxFields()
 *
 * // Custom configuration
 * const fields = createProductTaxFields({
 *   includeTaxStatus: true,
 *   includeTaxClass: true,
 *   includeProductType: true,
 *   includeCustomRate: true,
 *   additionalTaxClasses: [
 *     { label: 'Luxury Rate', value: 'luxury' },
 *   ],
 * })
 *
 * // Without group wrapper
 * const fields = createProductTaxFields({ wrapInGroup: false })
 * ```
 */
export function createProductTaxFields(options?: ProductTaxFieldsOptions): Field[] {
  const {
    includeTaxStatus = true,
    includeTaxClass = true,
    includeProductType = true,
    includeCustomRate = false,
    additionalTaxClasses = [],
    wrapInGroup = true,
    groupLabel,
    condition,
  } = options ?? {}

  const fields: Field[] = []

  // Tax status
  if (includeTaxStatus) {
    fields.push({ ...taxStatusField })
  }

  // Tax class with custom options
  if (includeTaxClass) {
    const taxClassOptions = [
      { label: labels.taxClassDefault, value: 'standard' },
      { label: labels.taxClassReduced, value: 'reduced' },
      { label: labels.taxClassZero, value: 'zero' },
      ...additionalTaxClasses,
    ]

    fields.push({
      ...taxClassField,
      options: taxClassOptions,
    })
  }

  // Product type
  if (includeProductType) {
    fields.push({ ...productTypeField })
  }

  // Custom rate override
  if (includeCustomRate) {
    fields.push({ ...customTaxRateField })
  }

  // Return fields without wrapper
  if (!wrapInGroup) {
    // When not in a group, apply condition at the group field level instead
    // The individual field conditions still work normally
    return fields
  }

  // Wrap in a collapsible group
  const groupField: GroupField = {
    name: 'tax',
    type: 'group',
    label: groupLabel ?? labels.taxSettingsGroup,
    admin: {
      description: labels.taxSettingsDescription,
      condition,
    },
    fields,
  }

  return [groupField]
}

/**
 * Create minimal tax fields (just tax status and class).
 * Useful for simpler product collections.
 */
export function createMinimalProductTaxFields(
  options?: Pick<ProductTaxFieldsOptions, 'wrapInGroup' | 'groupLabel' | 'condition'>,
): Field[] {
  return createProductTaxFields({
    includeTaxStatus: true,
    includeTaxClass: true,
    includeProductType: false,
    includeCustomRate: false,
    ...options,
  })
}

/**
 * Create a simple tax-exempt checkbox field.
 * Useful when you only need to mark items as exempt.
 */
export function createTaxExemptField(options?: {
  condition?: ProductTaxFieldsOptions['condition']
}): CheckboxField {
  return {
    name: 'taxExempt',
    type: 'checkbox',
    label: { en: 'Tax Exempt', ar: 'معفى من الضريبة' },
    defaultValue: false,
    admin: {
      description: {
        en: 'Check if this item is exempt from tax',
        ar: 'حدد إذا كان هذا العنصر معفى من الضريبة',
      },
      condition: options?.condition,
    },
  }
}
