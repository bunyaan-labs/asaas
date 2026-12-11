/**
 * Tax Settings Service
 *
 * Provides access to tax settings with caching for performance.
 */

import type { Payload } from 'payload'
import type { TaxSettings, TaxConfig } from '../types'
import { TAX_SETTINGS_SLUG } from '../globals/TaxSettings'
import { DEFAULT_TAX_SETTINGS, mergeWithDefaults } from '../globals/taxSettingsDefaults'

// In-memory cache for tax settings
let taxSettingsCache: TaxSettings | null = null
let taxSettingsCacheTime = 0
const CACHE_TTL_MS = 60_000 // 1 minute cache

/**
 * Clear the tax settings cache.
 * Call this after updating tax settings to ensure fresh data.
 */
export function clearTaxSettingsCache(): void {
  taxSettingsCache = null
  taxSettingsCacheTime = 0
}

/**
 * Get tax settings from the database with caching.
 *
 * @param payload - Payload instance
 * @param options - Options for fetching settings
 * @returns Tax settings object
 *
 * @example
 * ```ts
 * const settings = await getTaxSettings(payload)
 * if (settings.taxEnabled && settings.taxes?.length) {
 *   // Apply tax calculations
 * }
 * ```
 */
export async function getTaxSettings(
  payload: Payload,
  options?: {
    /** Bypass cache and fetch fresh data */
    bypassCache?: boolean
    /** Custom defaults to merge with */
    customDefaults?: Partial<TaxSettings>
  },
): Promise<TaxSettings> {
  const { bypassCache = false, customDefaults } = options ?? {}

  // Check cache validity
  const now = Date.now()
  if (!bypassCache && taxSettingsCache && now - taxSettingsCacheTime < CACHE_TTL_MS) {
    return customDefaults
      ? mergeWithDefaults({ ...taxSettingsCache, ...customDefaults })
      : taxSettingsCache
  }

  try {
    // Use any cast because payload-types may not include this global yet
    // This will be properly typed after running `pnpm generate:types`
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = (await (payload as any).findGlobal({
      slug: TAX_SETTINGS_SLUG,
      depth: 0,
    })) as Record<string, any> | null

    if (!raw) {
      // Global doesn't exist yet, return defaults
      const defaults = mergeWithDefaults(customDefaults)
      taxSettingsCache = defaults
      taxSettingsCacheTime = now
      return defaults
    }

    // Map raw data to TaxSettings type
    const settings: TaxSettings = {
      // Master Controls
      taxEnabled: raw.taxEnabled ?? DEFAULT_TAX_SETTINGS.taxEnabled,

      // Taxes array
      taxes: Array.isArray(raw.taxes)
        ? raw.taxes.map((tax: Record<string, unknown>) => mapTaxConfig(tax))
        : DEFAULT_TAX_SETTINGS.taxes,

      // Tax Identification
      businessTaxId: raw.businessTaxId ?? null,
      taxIdLabel: raw.taxIdLabel ?? DEFAULT_TAX_SETTINGS.taxIdLabel,
      displayTaxIdOnInvoices:
        raw.displayTaxIdOnInvoices ?? DEFAULT_TAX_SETTINGS.displayTaxIdOnInvoices,

      // Display Options
      showTaxBreakdown: raw.showTaxBreakdown ?? DEFAULT_TAX_SETTINGS.showTaxBreakdown,
      roundPerLine: raw.roundPerLine ?? DEFAULT_TAX_SETTINGS.roundPerLine,
      taxRoundingMode: raw.taxRoundingMode ?? DEFAULT_TAX_SETTINGS.taxRoundingMode,
      taxRoundingPrecision:
        typeof raw.taxRoundingPrecision === 'number'
          ? raw.taxRoundingPrecision
          : DEFAULT_TAX_SETTINGS.taxRoundingPrecision,
    }

    // Apply custom defaults if provided
    const finalSettings = customDefaults ? { ...settings, ...customDefaults } : settings

    // Update cache
    taxSettingsCache = finalSettings
    taxSettingsCacheTime = now

    return finalSettings
  } catch (error) {
    // On error, return defaults but don't cache the error state
    console.error('[getTaxSettings] Error fetching tax settings:', error)
    return mergeWithDefaults(customDefaults)
  }
}

/**
 * Map raw tax config data to TaxConfig type.
 */
function mapTaxConfig(raw: Record<string, unknown>): TaxConfig {
  return {
    id: raw.id as string | undefined,
    name: (raw.name as string) || 'Tax',
    slug: (raw.slug as string) || 'tax',
    enabled: raw.enabled !== false,
    calculationMode: (raw.calculationMode as 'inclusive' | 'exclusive') || 'inclusive',
    rate: typeof raw.rate === 'number' ? raw.rate : 0,

    // Application rules
    applyToPhysicalProducts: raw.applyToPhysicalProducts !== false,
    applyToDigitalProducts: raw.applyToDigitalProducts !== false,
    applyToServices: raw.applyToServices !== false,
    applyToShipping: raw.applyToShipping !== false,

    // Shipping tax
    shippingTaxBehavior:
      (raw.shippingTaxBehavior as 'tax_rate' | 'custom' | 'highest_product_rate') || 'tax_rate',
    customShippingRate: typeof raw.customShippingRate === 'number' ? raw.customShippingRate : null,

    // Regional rates
    enableRegionalRates: raw.enableRegionalRates === true,
    regionalRates: Array.isArray(raw.regionalRates)
      ? raw.regionalRates.map((r: Record<string, unknown>) => ({
          id: r.id as string | undefined,
          name: (r.name as string) || 'Rate',
          rate: typeof r.rate === 'number' ? r.rate : 0,
          country: (r.country as string) || null,
          region: (r.region as string) || null,
          postalCodePattern: (r.postalCodePattern as string) || null,
          priority: typeof r.priority === 'number' ? r.priority : 1,
          compound: r.compound === true,
          isDefault: r.isDefault === true,
        }))
      : [],

    // Tax classes
    enableTaxClasses: raw.enableTaxClasses === true,
    taxClasses: Array.isArray(raw.taxClasses)
      ? raw.taxClasses.map((c: Record<string, unknown>) => ({
          id: c.id as string | undefined,
          slug: (c.slug as string) || 'class',
          name: (c.name as string) || 'Class',
          description: (c.description as string) || null,
          rate: typeof c.rate === 'number' ? c.rate : 0,
          isDefault: c.isDefault === true,
        }))
      : [],

    // Exemptions
    enableExemptions: raw.enableExemptions === true,
    exemptionRoles: Array.isArray(raw.exemptionRoles) ? raw.exemptionRoles : [],
  }
}

/**
 * Check if tax is enabled.
 * Convenience function for quick checks.
 */
export async function isTaxEnabled(payload: Payload): Promise<boolean> {
  const settings = await getTaxSettings(payload)
  return settings.taxEnabled === true
}

/**
 * Get enabled taxes.
 * Returns only taxes that are enabled.
 */
export async function getEnabledTaxes(payload: Payload): Promise<TaxConfig[]> {
  const settings = await getTaxSettings(payload)
  if (!settings.taxEnabled || !settings.taxes) return []
  return settings.taxes.filter((tax) => tax.enabled)
}

/**
 * Get a specific tax by slug.
 */
export async function getTaxBySlug(payload: Payload, slug: string): Promise<TaxConfig | null> {
  const settings = await getTaxSettings(payload)
  if (!settings.taxEnabled || !settings.taxes) return null
  return settings.taxes.find((tax) => tax.slug === slug) ?? null
}

/**
 * Get taxes that apply to a specific product type.
 */
export async function getTaxesForProductType(
  payload: Payload,
  productType: 'physical' | 'digital' | 'service',
): Promise<TaxConfig[]> {
  const taxes = await getEnabledTaxes(payload)
  return taxes.filter((tax) => {
    switch (productType) {
      case 'physical':
        return tax.applyToPhysicalProducts
      case 'digital':
        return tax.applyToDigitalProducts
      case 'service':
        return tax.applyToServices
      default:
        return false
    }
  })
}

/**
 * Get taxes that apply to shipping.
 */
export async function getShippingTaxes(payload: Payload): Promise<TaxConfig[]> {
  const taxes = await getEnabledTaxes(payload)
  return taxes.filter((tax) => tax.applyToShipping)
}
