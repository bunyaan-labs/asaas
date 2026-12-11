/**
 * Tax Settings Default Values
 *
 * Sensible defaults for the Tax Settings global.
 * These can be overridden by admin configuration or plugin options.
 */

import type { TaxClass, TaxConfig, TaxSettings } from '../types'

/**
 * Default tax classes for a tax configuration.
 * Based on common UK/EU VAT structure.
 */
export const DEFAULT_TAX_CLASSES: TaxClass[] = [
  {
    id: 'standard',
    slug: 'standard',
    name: 'Standard Rate',
    description: 'Default tax rate for most goods and services',
    rate: 20,
    isDefault: true,
  },
  {
    id: 'reduced',
    slug: 'reduced',
    name: 'Reduced Rate',
    description: 'Reduced rate for specific items (e.g., energy, child car seats)',
    rate: 5,
    isDefault: false,
  },
  {
    id: 'zero',
    slug: 'zero',
    name: 'Zero Rate',
    description: "Zero-rated items (e.g., most food, books, children's clothing)",
    rate: 0,
    isDefault: false,
  },
]

/**
 * Default VAT tax configuration.
 * Based on UK VAT settings.
 */
export const DEFAULT_VAT_CONFIG: TaxConfig = {
  id: 'vat',
  name: 'VAT',
  slug: 'vat',
  enabled: true,
  calculationMode: 'inclusive',
  rate: 20,

  // Application rules
  applyToPhysicalProducts: true,
  applyToDigitalProducts: true,
  applyToServices: true,
  applyToShipping: true,

  // Shipping tax
  shippingTaxBehavior: 'tax_rate',
  customShippingRate: null,

  // Regional rates (disabled by default)
  enableRegionalRates: false,
  regionalRates: [],

  // Tax classes (disabled by default)
  enableTaxClasses: false,
  taxClasses: DEFAULT_TAX_CLASSES,

  // Exemptions (disabled by default)
  enableExemptions: false,
  exemptionRoles: [],
}

/**
 * Complete default Tax Settings configuration.
 */
export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  // ─── Master Controls ────────────────────────────────────────────
  taxEnabled: false, // Disabled by default - admin must enable

  // ─── Taxes ──────────────────────────────────────────────────────
  taxes: [], // Empty by default - admin creates taxes as needed

  // ─── Tax Identification ─────────────────────────────────────────
  businessTaxId: null,
  taxIdLabel: 'Tax ID',
  displayTaxIdOnInvoices: true,

  // ─── Display Options ────────────────────────────────────────────
  showTaxBreakdown: true,
  roundPerLine: true, // HMRC compliant
  taxRoundingMode: 'half-up',
  taxRoundingPrecision: 2,
}

/**
 * Merge custom defaults with base defaults.
 */
export function mergeWithDefaults(customDefaults?: Partial<TaxSettings>): TaxSettings {
  if (!customDefaults) return { ...DEFAULT_TAX_SETTINGS }

  return {
    ...DEFAULT_TAX_SETTINGS,
    ...customDefaults,
    // Merge arrays properly
    taxes: customDefaults.taxes ?? DEFAULT_TAX_SETTINGS.taxes,
  }
}

/**
 * Create a default tax configuration.
 * Useful when programmatically adding taxes.
 */
export function createDefaultTaxConfig(overrides?: Partial<TaxConfig>): TaxConfig {
  return {
    ...DEFAULT_VAT_CONFIG,
    ...overrides,
    id: overrides?.id ?? `tax-${Date.now()}`,
    slug: overrides?.slug ?? `tax-${Date.now()}`,
  }
}
