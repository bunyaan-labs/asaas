/**
 * Service Tax Fields
 *
 * Reusable field definitions for adding tax configuration to service collections.
 * Services may have different VAT rules than physical products.
 *
 * @example
 * ```ts
 * // In your services collection
 * import { createServiceTaxFields } from '@bunyaan/asaas/tax'
 *
 * const Services: CollectionConfig = {
 *   slug: 'services',
 *   fields: [
 *     // ... other fields
 *     ...createServiceTaxFields(),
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
    en: 'Configure tax behavior for this service',
    ar: 'تكوين سلوك الضريبة لهذه الخدمة',
  },

  // Tax Status
  taxStatus: { en: 'Tax Status', ar: 'حالة الضريبة' },
  taxStatusDescription: {
    en: 'Whether this service is taxable',
    ar: 'ما إذا كانت هذه الخدمة خاضعة للضريبة',
  },
  taxStatusTaxable: { en: 'Taxable', ar: 'خاضع للضريبة' },
  taxStatusExempt: { en: 'Tax Exempt', ar: 'معفى من الضريبة' },

  // Tax Class
  taxClass: { en: 'Tax Class', ar: 'فئة الضريبة' },
  taxClassDescription: {
    en: 'Tax class determines which rate applies. Leave as default to use standard rate.',
    ar: 'تحدد فئة الضريبة المعدل المطبق. اتركه كافتراضي لاستخدام المعدل القياسي.',
  },
  taxClassDefault: { en: 'Default (Standard Rate)', ar: 'افتراضي (المعدل القياسي)' },
  taxClassReduced: { en: 'Reduced Rate', ar: 'معدل مخفض' },
  taxClassZero: { en: 'Zero Rate', ar: 'معدل صفري' },

  // Service Type
  serviceType: { en: 'Service Type', ar: 'نوع الخدمة' },
  serviceTypeDescription: {
    en: 'Type affects VAT rules (digital services may have different rates)',
    ar: 'يؤثر النوع على قواعد ضريبة القيمة المضافة (قد يكون للخدمات الرقمية معدلات مختلفة)',
  },
  serviceTypeInPerson: { en: 'In-Person Service', ar: 'خدمة شخصية' },
  serviceTypeRemote: { en: 'Remote/Online Service', ar: 'خدمة عن بعد/أونلاين' },

  // VAT Reverse Charge
  reverseCharge: { en: 'B2B Reverse Charge Eligible', ar: 'مؤهل لآلية الاحتساب العكسي' },
  reverseChargeDescription: {
    en: 'Enable for B2B services where VAT reverse charge may apply',
    ar: 'تفعيل للخدمات بين الشركات حيث قد تنطبق آلية الاحتساب العكسي',
  },

  // Custom Tax Rate
  customTaxRate: { en: 'Custom Tax Rate', ar: 'معدل ضريبة مخصص' },
  customTaxRateDescription: {
    en: 'Override the default tax rate for this service (optional)',
    ar: 'تجاوز معدل الضريبة الافتراضي لهذه الخدمة (اختياري)',
  },

  // Place of Supply
  placeOfSupply: { en: 'Place of Supply Rule', ar: 'قاعدة مكان التوريد' },
  placeOfSupplyDescription: {
    en: 'Determines where the service is considered supplied for VAT purposes',
    ar: 'يحدد مكان اعتبار الخدمة موردة لأغراض ضريبة القيمة المضافة',
  },
  placeOfSupplySupplier: { en: "Supplier's Location", ar: 'موقع المورد' },
  placeOfSupplyCustomer: { en: "Customer's Location", ar: 'موقع العميل' },
}

// ─────────────────────────────────────────────────────────────────────────────
// Field Definitions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tax status field - determines if service is taxable.
 */
export const serviceTaxStatusField: SelectField = {
  name: 'taxStatus',
  type: 'select',
  label: labels.taxStatus,
  defaultValue: 'taxable',
  options: [
    { label: labels.taxStatusTaxable, value: 'taxable' },
    { label: labels.taxStatusExempt, value: 'exempt' },
  ],
  admin: {
    description: labels.taxStatusDescription,
  },
}

/**
 * Tax class field - which tax class/rate applies.
 */
export const serviceTaxClassField: SelectField = {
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
 * Service type field for VAT purposes.
 */
export const serviceTypeField: SelectField = {
  name: 'serviceType',
  type: 'select',
  label: labels.serviceType,
  defaultValue: 'in-person',
  options: [
    { label: labels.serviceTypeInPerson, value: 'in-person' },
    { label: labels.serviceTypeRemote, value: 'remote' },
  ],
  admin: {
    description: labels.serviceTypeDescription,
  },
}

/**
 * B2B reverse charge eligibility field.
 */
export const reverseChargeField: CheckboxField = {
  name: 'reverseChargeEligible',
  type: 'checkbox',
  label: labels.reverseCharge,
  defaultValue: false,
  admin: {
    description: labels.reverseChargeDescription,
    condition: (data) => data?.taxStatus === 'taxable',
  },
}

/**
 * Place of supply field for cross-border services.
 */
export const placeOfSupplyField: SelectField = {
  name: 'placeOfSupply',
  type: 'select',
  label: labels.placeOfSupply,
  defaultValue: 'supplier',
  options: [
    { label: labels.placeOfSupplySupplier, value: 'supplier' },
    { label: labels.placeOfSupplyCustomer, value: 'customer' },
  ],
  admin: {
    description: labels.placeOfSupplyDescription,
    condition: (data) => data?.taxStatus === 'taxable' && data?.serviceType === 'remote',
  },
}

/**
 * Custom tax rate override field.
 */
export const serviceCustomTaxRateField: Field = {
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

export interface ServiceTaxFieldsOptions {
  /**
   * Include the tax status field (taxable/exempt).
   * @default true
   */
  includeTaxStatus?: boolean

  /**
   * Include the tax class field.
   * @default true
   */
  includeTaxClass?: boolean

  /**
   * Include the service type field (in-person/remote).
   * @default true
   */
  includeServiceType?: boolean

  /**
   * Include the B2B reverse charge eligibility field.
   * @default false
   */
  includeReverseCharge?: boolean

  /**
   * Include the place of supply field.
   * @default false
   */
  includePlaceOfSupply?: boolean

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
   */
  condition?: (data: Record<string, unknown>, siblingData: Record<string, unknown>) => boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create tax fields for a service collection.
 *
 * @param options - Configuration options
 * @returns Array of Payload fields
 *
 * @example
 * ```ts
 * // Basic usage - all default fields in a group
 * const fields = createServiceTaxFields()
 *
 * // With B2B options for cross-border services
 * const fields = createServiceTaxFields({
 *   includeReverseCharge: true,
 *   includePlaceOfSupply: true,
 * })
 *
 * // Without group wrapper
 * const fields = createServiceTaxFields({ wrapInGroup: false })
 * ```
 */
export function createServiceTaxFields(options?: ServiceTaxFieldsOptions): Field[] {
  const {
    includeTaxStatus = true,
    includeTaxClass = true,
    includeServiceType = true,
    includeReverseCharge = false,
    includePlaceOfSupply = false,
    includeCustomRate = false,
    additionalTaxClasses = [],
    wrapInGroup = true,
    groupLabel,
    condition,
  } = options ?? {}

  const fields: Field[] = []

  // Tax status
  if (includeTaxStatus) {
    fields.push({ ...serviceTaxStatusField })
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
      ...serviceTaxClassField,
      options: taxClassOptions,
    })
  }

  // Service type
  if (includeServiceType) {
    fields.push({ ...serviceTypeField })
  }

  // B2B reverse charge
  if (includeReverseCharge) {
    fields.push({ ...reverseChargeField })
  }

  // Place of supply
  if (includePlaceOfSupply) {
    fields.push({ ...placeOfSupplyField })
  }

  // Custom rate override
  if (includeCustomRate) {
    fields.push({ ...serviceCustomTaxRateField })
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
 * Useful for simpler service collections.
 */
export function createMinimalServiceTaxFields(
  options?: Pick<ServiceTaxFieldsOptions, 'wrapInGroup' | 'groupLabel' | 'condition'>,
): Field[] {
  return createServiceTaxFields({
    includeTaxStatus: true,
    includeTaxClass: true,
    includeServiceType: false,
    includeReverseCharge: false,
    includePlaceOfSupply: false,
    includeCustomRate: false,
    ...options,
  })
}

/**
 * Create full B2B service tax fields with reverse charge support.
 * Suitable for professional/consulting services sold internationally.
 */
export function createB2BServiceTaxFields(
  options?: Pick<
    ServiceTaxFieldsOptions,
    'wrapInGroup' | 'groupLabel' | 'condition' | 'additionalTaxClasses'
  >,
): Field[] {
  return createServiceTaxFields({
    includeTaxStatus: true,
    includeTaxClass: true,
    includeServiceType: true,
    includeReverseCharge: true,
    includePlaceOfSupply: true,
    includeCustomRate: false,
    ...options,
  })
}
