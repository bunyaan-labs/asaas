/**
 * Tax & VAT System Types
 *
 * Core type definitions for the Asaas Tax & VAT feature.
 * These types are used throughout the tax calculation engine,
 * settings, and extensibility API.
 */

import type { Payload } from 'payload'

// ─────────────────────────────────────────────────────────────────────────────
// Tax Settings Types (Global Configuration)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tax calculation mode determines how prices are displayed and calculated.
 */
export type TaxCalculationMode = 'inclusive' | 'exclusive'

/**
 * Shipping tax behavior options.
 */
export type ShippingTaxBehavior = 'tax_rate' | 'custom' | 'highest_product_rate'

/**
 * Tax rounding mode for calculations.
 * - 'up': Always round up (ceiling)
 * - 'down': Always round down (floor)
 * - 'half-up': Round half up (standard rounding)
 * - 'half-even': Banker's rounding (round half to even)
 */
export type TaxRoundingMode = 'up' | 'down' | 'half-up' | 'half-even'

/**
 * Regional tax rate configuration within a tax.
 * Supports country/region/postal code matching.
 */
export interface TaxRegionalRate {
  id?: string
  /** Display name for the rate (e.g., "UK Standard Rate") */
  name: string
  /** Tax rate percentage (e.g., 20 for 20%) */
  rate: number
  /** ISO 3166-1 alpha-2 country code (e.g., "GB", "US") */
  country?: string | null
  /** State/province/region code (e.g., "CA" for California) */
  region?: string | null
  /** Regex pattern for matching postal codes */
  postalCodePattern?: string | null
  /** Priority for rate selection (higher = more specific) */
  priority: number
  /** Whether this is a compound tax (applied after other taxes) */
  compound: boolean
  /** Whether this is the default rate */
  isDefault: boolean
}

/**
 * Tax class for categorizing products/services within a tax.
 * Different tax classes can have different rates.
 */
export interface TaxClass {
  id?: string
  /** URL-safe identifier (e.g., 'standard', 'reduced', 'zero') */
  slug: string
  /** Display name (e.g., "Standard Rate", "Reduced Rate") */
  name: string
  /** Optional description */
  description?: string | null
  /** Rate for this class (percentage) */
  rate: number
  /** Whether this is the default class */
  isDefault?: boolean
}

/**
 * Individual tax configuration.
 * Represents a single tax type (e.g., VAT, GST, Sales Tax).
 */
export interface TaxConfig {
  id?: string
  /** Tax name (e.g., "VAT", "Sales Tax", "GST") */
  name: string
  /** URL-safe identifier */
  slug: string
  /** Whether this tax is enabled */
  enabled: boolean
  /** How prices are displayed and calculated */
  calculationMode: TaxCalculationMode
  /** Default tax rate percentage */
  rate: number

  // ─── Application Rules ──────────────────────────────────────────
  /** Apply to physical products */
  applyToPhysicalProducts: boolean
  /** Apply to digital products */
  applyToDigitalProducts: boolean
  /** Apply to services */
  applyToServices: boolean
  /** Apply to shipping */
  applyToShipping: boolean

  // ─── Shipping Tax ───────────────────────────────────────────────
  /** How to determine shipping tax rate */
  shippingTaxBehavior: ShippingTaxBehavior
  /** Custom shipping tax rate (when behavior is 'custom') */
  customShippingRate?: number | null

  // ─── Regional Rates ─────────────────────────────────────────────
  /** Enable location-based tax rates */
  enableRegionalRates: boolean
  /** Configured regional rates */
  regionalRates?: TaxRegionalRate[] | null

  // ─── Tax Classes ────────────────────────────────────────────────
  /** Enable tax class categorization */
  enableTaxClasses: boolean
  /** Configured tax classes */
  taxClasses?: TaxClass[] | null

  // ─── Exemptions ─────────────────────────────────────────────────
  /** Enable tax exemption features */
  enableExemptions: boolean
  /** User roles that are exempt */
  exemptionRoles?: string[] | null
}

/**
 * Complete Tax Settings configuration stored in the global.
 */
export interface TaxSettings {
  // ─── Master Controls ────────────────────────────────────────────
  /** Master switch for all tax features */
  taxEnabled: boolean

  // ─── Taxes ──────────────────────────────────────────────────────
  /** Array of tax configurations */
  taxes?: TaxConfig[] | null

  // ─── Tax Identification ─────────────────────────────────────────
  /** Business tax ID (e.g., VAT number) */
  businessTaxId?: string | null
  /** Label for the tax ID (e.g., "VAT Number") */
  taxIdLabel?: string | null
  /** Whether to show tax ID on invoices */
  displayTaxIdOnInvoices: boolean

  // ─── Display Options ────────────────────────────────────────────
  /** Show individual tax lines in breakdown */
  showTaxBreakdown: boolean
  /** Round tax per line item (HMRC compliant) */
  roundPerLine: boolean
  /** Rounding mode for tax calculations */
  taxRoundingMode: TaxRoundingMode
  /** Decimal precision for tax amounts */
  taxRoundingPrecision: number

  /** Whether prices include tax (inclusive) or tax is added on top (exclusive) */
  taxCalculationMode?: 'inclusive' | 'exclusive'
}

/**
 * Legacy TaxRate type for backward compatibility.
 * Maps to TaxRegionalRate in the new structure.
 * @deprecated Use TaxRegionalRate instead
 */
export interface TaxRate extends TaxRegionalRate {
  /** Tax class this rate applies to (null = all classes) */
  taxClass?: string | null
  /** Whether this rate applies to products */
  appliesToProducts: boolean
  /** Whether this rate applies to services */
  appliesToServices: boolean
  /** Whether this rate applies to shipping */
  appliesToShipping: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Calculation Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Address information for tax jurisdiction determination.
 */
export interface TaxAddress {
  country?: string | null
  state?: string | null
  city?: string | null
  postalCode?: string | null
  line1?: string | null
  line2?: string | null
}

/**
 * Item that can have tax calculated.
 */
export interface TaxableItem {
  /** Unique identifier */
  id: string
  /** Item name for display */
  name: string
  /** Quantity purchased */
  quantity: number
  /** Unit price in smallest currency unit (e.g., cents) */
  unitPrice: number
  /** Total price (unitPrice * quantity) in smallest currency unit */
  totalPrice: number
  /** Tax class slug (e.g., 'standard', 'reduced', 'zero') */
  taxClass?: string | null
  /** Whether this item is tax exempt */
  taxExempt?: boolean
  /** Type of product */
  productType?: 'physical' | 'digital' | 'service'
  /** SKU for reference */
  sku?: string | null
}

/**
 * Customer information for tax calculations.
 */
export interface TaxCustomer {
  id: string
  email?: string | null
  /** Whether customer is marked as tax exempt */
  taxExempt?: boolean
  /** Customer's tax exemption number (e.g., VAT number for B2B) */
  taxExemptionNumber?: string | null
  /** User roles for role-based exemptions */
  roles?: string[]
}

/**
 * Context provided to the tax calculation engine.
 */
export interface TaxCalculationContext {
  /** Cart/order items to calculate tax for */
  items: TaxableItem[]
  /** Customer information (if available) */
  customer?: TaxCustomer | null
  /** Shipping address for tax jurisdiction */
  shippingAddress?: TaxAddress | null
  /** Billing address */
  billingAddress?: TaxAddress | null
  /** Shipping cost in smallest currency unit */
  shippingCost?: number
  /** Currency code (e.g., "GBP", "USD") */
  currency: string
  /** Store's tax settings */
  settings: TaxSettings
  /** Payload instance for database queries */
  payload: Payload
}

/**
 * Individual tax line item in the result.
 */
export interface TaxLineItem {
  /** Display name (e.g., "VAT (20%)") */
  name: string
  /** Tax rate percentage */
  rate: number
  /** Amount that was taxed in smallest currency unit */
  taxableAmount: number
  /** Tax amount in smallest currency unit */
  taxAmount: number
  /** Whether this is a compound tax */
  isCompound: boolean
  /** Tax class this applies to */
  taxClass?: string | null
  /** Whether this is for shipping */
  isShipping?: boolean
  /** Tax slug for identification */
  taxSlug?: string
}

/**
 * Result of tax calculation.
 */
export interface TaxCalculationResult {
  /** Individual tax line items */
  taxLines: TaxLineItem[]
  /** Total tax amount in smallest currency unit */
  totalTaxAmount: number
  /** Whether prices already include tax (true if any tax is inclusive) */
  taxInclusive: boolean
  /** Effective combined tax rate (for display) */
  effectiveRate?: number
  /** Tax on shipping specifically */
  shippingTaxAmount?: number
  /** Additional metadata */
  metadata?: Record<string, unknown>
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Report Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Report grouping period.
 */
export type TaxReportGroupBy = 'day' | 'week' | 'month'

/**
 * Request parameters for generating a tax report.
 */
export interface TaxReportRequest {
  /** Start date (ISO format) */
  startDate: string
  /** End date (ISO format) */
  endDate: string
  /** How to group the data */
  groupBy: TaxReportGroupBy
  /** Whether to include exempt transactions */
  includeExempt: boolean
}

/**
 * Tax collected by rate breakdown.
 */
export interface TaxReportByRate {
  /** Rate name */
  rateName: string
  /** Rate percentage */
  rate: number
  /** Total taxable amount */
  taxableAmount: number
  /** Total tax collected */
  taxCollected: number
  /** Number of orders */
  orderCount: number
  /** Tax slug */
  taxSlug?: string
}

/**
 * Tax collected by time period.
 */
export interface TaxReportByPeriod {
  /** Period label (e.g., "2024-01", "2024-W01", "2024-01-15") */
  period: string
  /** Total sales */
  sales: number
  /** Taxable amount */
  taxableAmount: number
  /** Tax collected */
  taxCollected: number
}

/**
 * Complete tax report data.
 */
export interface TaxReportData {
  /** Report period */
  period: {
    start: string
    end: string
  }
  /** Summary totals */
  summary: {
    totalSales: number
    totalTaxableAmount: number
    totalTaxCollected: number
    totalExemptSales: number
    currency: string
  }
  /** Breakdown by tax rate */
  byTaxRate: TaxReportByRate[]
  /** Breakdown by time period */
  byPeriod: TaxReportByPeriod[]
  /** Business identification */
  businessInfo: {
    taxIdLabel?: string | null
    taxId?: string | null
  }
  /** When report was generated */
  generatedAt: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Order Tax Data Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tax data stored with an order.
 */
export interface OrderTaxData {
  /** Whether tax was enabled at time of order */
  taxEnabled: boolean
  /** Tax breakdown lines */
  taxBreakdown: TaxLineItem[]
  /** Total tax amount */
  totalTaxAmount: number
  /** Currency code */
  currency: string
  /** Business tax ID displayed (snapshot) */
  taxIdDisplayed?: string | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Plugin Extensibility Types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Custom tax calculator function signature.
 */
export type TaxCalculatorFunction = (
  context: TaxCalculationContext,
) => Promise<TaxCalculationResult>

/**
 * Custom tax rate resolver function signature.
 */
export type TaxRateResolverFunction = (
  item: TaxableItem,
  address: TaxAddress | undefined | null,
  settings: TaxSettings,
  payload: Payload,
) => Promise<{ rate: number; name: string; taxSlug?: string } | null>

/**
 * Custom tax exemption checker function signature.
 */
export type TaxExemptionCheckerFunction = (
  context: TaxCalculationContext,
) => Promise<{ exempt: boolean; reason?: string }>

/**
 * Hook called before tax calculation.
 */
export type BeforeCalculateTaxHook = (
  context: TaxCalculationContext,
) => Promise<TaxCalculationContext>

/**
 * Hook called after tax calculation.
 */
export type AfterCalculateTaxHook = (
  result: TaxCalculationResult,
  context: TaxCalculationContext,
) => Promise<TaxCalculationResult>

/**
 * Tax plugin options for Asaas plugin configuration.
 */
export interface TaxPluginOptions {
  /**
   * Disable the tax feature entirely.
   * @default false
   */
  disabled?: boolean

  /**
   * Custom tax calculator function.
   * When provided, overrides the default tax calculation logic.
   */
  taxCalculator?: TaxCalculatorFunction

  /**
   * Custom tax rate resolver.
   * Called to determine the tax rate for a specific item.
   */
  taxRateResolver?: TaxRateResolverFunction

  /**
   * Custom tax exemption checker.
   * Determines if a customer or item is tax exempt.
   */
  taxExemptionChecker?: TaxExemptionCheckerFunction

  /**
   * Hook called before tax calculation.
   * Can modify the tax context before calculation.
   */
  beforeCalculateTax?: BeforeCalculateTaxHook

  /**
   * Hook called after tax calculation.
   * Can modify the tax result after calculation.
   */
  afterCalculateTax?: AfterCalculateTaxHook

  /**
   * Additional tax classes beyond the defaults.
   */
  additionalTaxClasses?: TaxClass[]

  /**
   * Default tax settings (overrides admin defaults).
   * Useful for setting sensible defaults per region.
   */
  defaults?: Partial<TaxSettings>

  /**
   * Whether to add tax fields to products collection.
   * @default true
   */
  addProductTaxFields?: boolean

  /**
   * Whether to add tax fields to services collection.
   * @default true
   */
  addServiceTaxFields?: boolean

  /**
   * Custom collection slugs for tax integration.
   */
  collections?: {
    products?: string
    services?: string
    orders?: string
  }
}
