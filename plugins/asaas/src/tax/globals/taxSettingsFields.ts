/**
 * Tax Settings Field Definitions
 *
 * All field configurations for the Tax Settings global.
 * Supports multiple taxes with individual configuration per tax.
 */

import type { Field } from 'payload'
import { taxSettingsLocales as t } from './taxSettingsLocales'

// ─────────────────────────────────────────────────────────────────────────────
// Master Controls
// ─────────────────────────────────────────────────────────────────────────────

export const masterControlsFields: Field[] = [
  {
    name: 'taxEnabled',
    type: 'checkbox',
    label: t.labelTaxEnabled,
    defaultValue: false,
    admin: {
      description: t.descriptionTaxEnabled,
    },
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Individual Tax Configuration Fields (used inside taxes array)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fields for each tax in the taxes array.
 */
export const taxItemFields: Field[] = [
  // Basic Info
  {
    type: 'row',
    fields: [
      {
        name: 'name',
        type: 'text',
        label: t.labelTaxName,
        required: true,
        admin: {
          width: '40%',
          placeholder: 'VAT',
        },
      },
      {
        name: 'slug',
        type: 'text',
        label: t.labelTaxSlug,
        required: true,
        admin: {
          width: '30%',
          placeholder: 'vat',
        },
        validate: (value: unknown) => {
          if (!value) return 'Slug is required'
          if (typeof value !== 'string') return 'Slug must be a string'
          if (!/^[a-z0-9-]+$/.test(value)) {
            return 'Slug must be lowercase letters, numbers, and hyphens only'
          }
          return true
        },
      },
      {
        name: 'enabled',
        type: 'checkbox',
        label: t.labelTaxItemEnabled,
        defaultValue: true,
        admin: {
          width: '30%',
        },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'calculationMode',
        type: 'select',
        label: t.labelTaxCalculationMode,
        defaultValue: 'inclusive',
        options: [
          { label: t.optionInclusive, value: 'inclusive' },
          { label: t.optionExclusive, value: 'exclusive' },
        ],
        admin: {
          width: '50%',
          description: t.descriptionTaxCalculationMode,
        },
      },
      {
        name: 'rate',
        type: 'number',
        label: t.labelTaxRate,
        required: true,
        defaultValue: 0,
        min: 0,
        max: 100,
        admin: {
          width: '50%',
          step: 0.01,
          description: t.descriptionTaxRate,
        },
        validate: (value: unknown) => {
          if (value === null || value === undefined) return true
          if (typeof value !== 'number') return 'Tax rate must be a number'
          if (value < 0) return 'Tax rate cannot be negative'
          if (value > 100) return 'Tax rate cannot exceed 100%'
          return true
        },
      },
    ],
  },

  // Apply To Section
  {
    type: 'collapsible',
    label: t.sectionApplyTo,
    admin: {
      initCollapsed: false,
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'applyToPhysicalProducts',
            type: 'checkbox',
            label: t.labelApplyToPhysicalProducts,
            defaultValue: true,
            admin: {
              width: '25%',
            },
          },
          {
            name: 'applyToDigitalProducts',
            type: 'checkbox',
            label: t.labelApplyToDigitalProducts,
            defaultValue: true,
            admin: {
              width: '25%',
            },
          },
          {
            name: 'applyToServices',
            type: 'checkbox',
            label: t.labelApplyToServices,
            defaultValue: true,
            admin: {
              width: '25%',
            },
          },
          {
            name: 'applyToShipping',
            type: 'checkbox',
            label: t.labelApplyToShipping,
            defaultValue: true,
            admin: {
              width: '25%',
            },
          },
        ],
      },
      // Shipping tax behavior (shown when applyToShipping is true)
      {
        name: 'shippingTaxBehavior',
        type: 'radio',
        label: t.labelShippingTaxBehavior,
        defaultValue: 'tax_rate',
        options: [
          { label: t.optionShippingUseTaxRate, value: 'tax_rate' },
          { label: t.optionShippingHighest, value: 'highest_product_rate' },
          { label: t.optionShippingCustom, value: 'custom' },
        ],
        admin: {
          description: t.descriptionShippingTaxBehavior,
          condition: (data, siblingData) => siblingData?.applyToShipping === true,
        },
      },
      {
        name: 'customShippingRate',
        type: 'number',
        label: t.labelCustomShippingRate,
        min: 0,
        max: 100,
        admin: {
          step: 0.01,
          description: t.descriptionCustomShippingRate,
          condition: (data, siblingData) =>
            siblingData?.applyToShipping === true && siblingData?.shippingTaxBehavior === 'custom',
        },
      },
    ],
  },

  // Regional Rates Section (Optional)
  {
    type: 'collapsible',
    label: t.sectionRegionalRates,
    admin: {
      initCollapsed: true,
    },
    fields: [
      {
        name: 'enableRegionalRates',
        type: 'checkbox',
        label: t.labelEnableRegionalRates,
        defaultValue: false,
        admin: {
          description: t.descriptionEnableRegionalRates,
        },
      },
      {
        name: 'regionalRates',
        type: 'array',
        label: t.labelRegionalRates,
        admin: {
          description: t.descriptionRegionalRates,
          condition: (data, siblingData) => siblingData?.enableRegionalRates === true,
          initCollapsed: false,
          components: {
            RowLabel: '@bunyaan/asaas/tax/admin/TaxRateRowLabel#TaxRateRowLabel',
          },
        },
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'name',
                type: 'text',
                label: t.labelRegionalRateName,
                required: true,
                admin: {
                  width: '40%',
                  placeholder: 'UK Standard Rate',
                },
              },
              {
                name: 'rate',
                type: 'number',
                label: t.labelRegionalRateRate,
                required: true,
                min: 0,
                max: 100,
                admin: {
                  width: '20%',
                  step: 0.01,
                },
              },
              {
                name: 'priority',
                type: 'number',
                label: t.labelRegionalRatePriority,
                defaultValue: 1,
                min: 0,
                admin: {
                  width: '20%',
                  description: t.descriptionRegionalRatePriority,
                },
              },
              {
                name: 'isDefault',
                type: 'checkbox',
                label: t.labelRegionalRateIsDefault,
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
                name: 'country',
                type: 'text',
                label: t.labelRegionalRateCountry,
                admin: {
                  width: '33%',
                  placeholder: 'GB',
                  description: t.descriptionRegionalRateCountry,
                },
              },
              {
                name: 'region',
                type: 'text',
                label: t.labelRegionalRateRegion,
                admin: {
                  width: '33%',
                  placeholder: 'CA',
                  description: t.descriptionRegionalRateRegion,
                },
              },
              {
                name: 'postalCodePattern',
                type: 'text',
                label: t.labelRegionalRatePostalCode,
                admin: {
                  width: '33%',
                  placeholder: '^SW1.*',
                  description: t.descriptionRegionalRatePostalCode,
                },
              },
            ],
          },
          {
            name: 'compound',
            type: 'checkbox',
            label: t.labelRegionalRateCompound,
            defaultValue: false,
            admin: {
              description: t.descriptionRegionalRateCompound,
            },
          },
        ],
      },
    ],
  },

  // Tax Classes Section (Optional)
  {
    type: 'collapsible',
    label: t.sectionTaxClasses,
    admin: {
      initCollapsed: true,
    },
    fields: [
      {
        name: 'enableTaxClasses',
        type: 'checkbox',
        label: t.labelEnableTaxClasses,
        defaultValue: false,
        admin: {
          description: t.descriptionEnableTaxClasses,
        },
      },
      {
        name: 'taxClasses',
        type: 'array',
        label: t.labelTaxClasses,
        admin: {
          description: t.descriptionTaxClasses,
          condition: (data, siblingData) => siblingData?.enableTaxClasses === true,
          initCollapsed: false,
          components: {
            RowLabel: '@bunyaan/asaas/tax/admin/TaxClassRowLabel#TaxClassRowLabel',
          },
        },
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'slug',
                type: 'text',
                label: t.labelTaxClassSlug,
                required: true,
                admin: {
                  width: '25%',
                  placeholder: 'reduced',
                },
                validate: (value: unknown) => {
                  if (!value) return 'Slug is required'
                  if (typeof value !== 'string') return 'Slug must be a string'
                  if (!/^[a-z0-9-]+$/.test(value)) {
                    return 'Slug must be lowercase letters, numbers, and hyphens only'
                  }
                  return true
                },
              },
              {
                name: 'name',
                type: 'text',
                label: t.labelTaxClassName,
                required: true,
                admin: {
                  width: '35%',
                  placeholder: 'Reduced Rate',
                },
              },
              {
                name: 'rate',
                type: 'number',
                label: t.labelTaxClassRate,
                required: true,
                min: 0,
                max: 100,
                admin: {
                  width: '20%',
                  step: 0.01,
                },
              },
              {
                name: 'isDefault',
                type: 'checkbox',
                label: t.labelTaxClassIsDefault,
                defaultValue: false,
                admin: {
                  width: '20%',
                },
              },
            ],
          },
          {
            name: 'description',
            type: 'textarea',
            label: t.labelTaxClassDescription,
            admin: {
              rows: 2,
            },
          },
        ],
      },
    ],
  },

  // Tax Exemptions Section (Optional)
  {
    type: 'collapsible',
    label: t.sectionTaxExemptions,
    admin: {
      initCollapsed: true,
    },
    fields: [
      {
        name: 'enableExemptions',
        type: 'checkbox',
        label: t.labelEnableExemptions,
        defaultValue: false,
        admin: {
          description: t.descriptionEnableExemptions,
        },
      },
      {
        name: 'exemptionRoles',
        type: 'select',
        hasMany: true,
        label: t.labelExemptionRoles,
        options: [
          { label: 'Admin', value: 'admin' },
          { label: 'Editor', value: 'editor' },
          { label: 'Wholesale', value: 'wholesale' },
          { label: 'Business', value: 'business' },
          { label: 'Tax Exempt', value: 'tax-exempt' },
        ],
        admin: {
          description: t.descriptionExemptionRoles,
          condition: (data, siblingData) => siblingData?.enableExemptions === true,
        },
      },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Taxes Array
// ─────────────────────────────────────────────────────────────────────────────

export const taxesArrayField: Field[] = [
  {
    name: 'taxes',
    type: 'array',
    label: t.labelTaxes,
    admin: {
      description: t.descriptionTaxes,
      condition: (data) => data?.taxEnabled === true,
      initCollapsed: false,
      components: {
        RowLabel: '@bunyaan/asaas/tax/admin/TaxItemRowLabel#TaxItemRowLabel',
      },
    },
    fields: taxItemFields,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Business Tax Identification
// ─────────────────────────────────────────────────────────────────────────────

export const taxIdentificationFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'taxIdLabel',
        type: 'text',
        label: t.labelTaxIdLabel,
        defaultValue: 'Tax ID',
        admin: {
          width: '50%',
          placeholder: 'Tax ID',
          description: t.descriptionTaxIdLabel,
          condition: (data) => data?.taxEnabled === true,
        },
      },
      {
        name: 'businessTaxId',
        type: 'text',
        label: t.labelBusinessTaxId,
        admin: {
          width: '50%',
          placeholder: 'GB123456789',
          description: t.descriptionBusinessTaxId,
          condition: (data) => data?.taxEnabled === true,
        },
      },
    ],
  },
  {
    name: 'displayTaxIdOnInvoices',
    type: 'checkbox',
    label: t.labelDisplayTaxIdOnInvoices,
    defaultValue: true,
    admin: {
      description: t.descriptionDisplayTaxIdOnInvoices,
      condition: (data) => data?.taxEnabled === true,
    },
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Display & Rounding Options
// ─────────────────────────────────────────────────────────────────────────────

export const displayOptionsFields: Field[] = [
  {
    name: 'showTaxBreakdown',
    type: 'checkbox',
    label: t.labelShowTaxBreakdown,
    defaultValue: true,
    admin: {
      description: t.descriptionShowTaxBreakdown,
      condition: (data) => data?.taxEnabled === true,
    },
  },
  {
    name: 'roundPerLine',
    type: 'checkbox',
    label: t.labelRoundPerLine,
    defaultValue: true,
    admin: {
      description: t.descriptionRoundPerLine,
      condition: (data) => data?.taxEnabled === true,
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'taxRoundingMode',
        type: 'select',
        label: t.labelTaxRoundingMode,
        defaultValue: 'half-up',
        options: [
          { label: t.optionRoundingHalfUp, value: 'half-up' },
          { label: t.optionRoundingHalfEven, value: 'half-even' },
          { label: t.optionRoundingUp, value: 'up' },
          { label: t.optionRoundingDown, value: 'down' },
        ],
        admin: {
          width: '50%',
          description: t.descriptionTaxRoundingMode,
          condition: (data) => data?.taxEnabled === true,
        },
      },
      {
        name: 'taxRoundingPrecision',
        type: 'number',
        label: t.labelTaxRoundingPrecision,
        defaultValue: 2,
        min: 0,
        max: 6,
        admin: {
          width: '50%',
          description: t.descriptionTaxRoundingPrecision,
          condition: (data) => data?.taxEnabled === true,
        },
      },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Combined Fields Export
// ─────────────────────────────────────────────────────────────────────────────

/**
 * All Tax Settings fields organized by section.
 */
export const allTaxSettingsFields: Field[] = [
  // Master Controls Section
  {
    type: 'collapsible',
    label: t.sectionMasterControls,
    admin: {
      initCollapsed: false,
    },
    fields: masterControlsFields,
  },

  // Taxes Array Section
  {
    type: 'collapsible',
    label: t.sectionTaxes,
    admin: {
      initCollapsed: false,
      condition: (data) => data?.taxEnabled === true,
    },
    fields: taxesArrayField,
  },

  // Business Tax Identification Section
  {
    type: 'collapsible',
    label: t.sectionTaxIdentification,
    admin: {
      initCollapsed: true,
      condition: (data) => data?.taxEnabled === true,
    },
    fields: taxIdentificationFields,
  },

  // Display & Rounding Section
  {
    type: 'collapsible',
    label: t.sectionDisplayOptions,
    admin: {
      initCollapsed: true,
      condition: (data) => data?.taxEnabled === true,
    },
    fields: displayOptionsFields,
  },
]
