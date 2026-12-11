/**
 * Tax & VAT Module
 *
 * Comprehensive tax and VAT system for Asaas.
 * Supports multiple tax configurations (VAT, GST, Sales Tax, etc.)
 *
 * @example
 * ```ts
 * import { getTaxSettings, isTaxEnabled, getEnabledTaxes } from '@bunyaan/asaas/tax'
 *
 * // Check if tax is enabled
 * const taxEnabled = await isTaxEnabled(payload)
 *
 * // Get full tax settings
 * const settings = await getTaxSettings(payload)
 *
 * // Get enabled taxes
 * const taxes = await getEnabledTaxes(payload)
 * ```
 */

// ─── Types ────────────────────────────────────────────────────────────────────
export type {
  // Settings types
  TaxSettings,
  TaxConfig,
  TaxCalculationMode,
  ShippingTaxBehavior,
  TaxRoundingMode,
  TaxRate,
  TaxRegionalRate,
  TaxClass,
  // Calculation types
  TaxAddress,
  TaxableItem,
  TaxCustomer,
  TaxCalculationContext,
  TaxLineItem,
  TaxCalculationResult,
  // Report types
  TaxReportGroupBy,
  TaxReportRequest,
  TaxReportByRate,
  TaxReportByPeriod,
  TaxReportData,
  // Order types
  OrderTaxData,
  // Plugin extensibility types
  TaxPluginOptions,
  TaxCalculatorFunction,
  TaxRateResolverFunction,
  TaxExemptionCheckerFunction,
  BeforeCalculateTaxHook,
  AfterCalculateTaxHook,
} from './types'

// ─── Global Configuration ─────────────────────────────────────────────────────
export { TaxSettings as TaxSettingsGlobal, TAX_SETTINGS_SLUG } from './globals/TaxSettings'
export { taxSettingsLocales } from './globals/taxSettingsLocales'
export {
  DEFAULT_TAX_SETTINGS,
  DEFAULT_TAX_CLASSES,
  DEFAULT_VAT_CONFIG,
  mergeWithDefaults,
  createDefaultTaxConfig,
} from './globals/taxSettingsDefaults'

// ─── Services ─────────────────────────────────────────────────────────────────
export {
  getTaxSettings,
  clearTaxSettingsCache,
  isTaxEnabled,
  getEnabledTaxes,
  getTaxBySlug,
  getTaxesForProductType,
  getShippingTaxes,
} from './services/getTaxSettings'

export {
  // Main calculation
  calculateTax,
  calculateLineItemTax,
  calculateShippingTax,
  // Rate resolution
  resolveTaxRateForTax,
  // Exemption checking
  checkTaxExemption,
  checkTaxExemptionForTax,
  // Rounding utilities
  roundTax,
  fromSmallestUnit,
  toSmallestUnit,
  // Price utilities
  calculatePriceWithTax,
  calculatePriceWithoutTax,
  extractTaxFromPrice,
  formatTaxAmount,
  getTotalTaxRateForItem,
} from './services/calculateTax'

// ─── Actions ──────────────────────────────────────────────────────────────────
export {
  getCheckoutTaxesAction,
  getAllTaxesAction,
  type CheckoutTaxesInput,
  type CheckoutTaxesResult,
} from './actions/getCheckoutTaxes.action'

// ─── Field Definitions ────────────────────────────────────────────────────────
export {
  allTaxSettingsFields,
  masterControlsFields,
  taxesArrayField,
  taxItemFields,
  taxIdentificationFields,
  displayOptionsFields,
} from './globals/taxSettingsFields'

// ─── Collection Tax Fields ────────────────────────────────────────────────────
export {
  // Product tax fields
  taxStatusField,
  taxClassField,
  productTypeField,
  customTaxRateField,
  createProductTaxFields,
  createMinimalProductTaxFields,
  createTaxExemptField,
  type ProductTaxFieldsOptions,
  // Service tax fields
  serviceTaxStatusField,
  serviceTaxClassField,
  serviceTypeField,
  reverseChargeField,
  placeOfSupplyField,
  serviceCustomTaxRateField,
  createServiceTaxFields,
  createMinimalServiceTaxFields,
  createB2BServiceTaxFields,
  type ServiceTaxFieldsOptions,
  // Order tax fields
  taxBreakdownLineFields,
  taxBreakdownField,
  taxSummaryFields,
  businessTaxIdFields,
  customerExemptionFields,
  createOrderTaxFields,
  createMinimalOrderTaxFields,
  createTotalTaxField,
  type OrderTaxFieldsOptions,
} from './fields'

// ─── Order Tax Services ───────────────────────────────────────────────────────
export {
  // Main functions
  calculateOrderTax,
  prepareOrderTaxData,
  // Conversion utilities
  convertOrderItemsToTaxable,
  convertToTaxCustomer,
  convertToTaxAddress,
  // Hooks
  createOrderTaxHook,
  createOrderTaxDisplayHook,
  // Types
  type PrepareOrderTaxInput,
  type OrderTaxSnapshot,
} from './services/orderTax'

// ─── Blocks ───────────────────────────────────────────────────────────────────
export {
  TaxBreakdownBlock,
  TaxBreakdownBlockConfig,
  TaxBreakdown,
  taxBreakdownLocales,
  type TaxBreakdownBlockProps,
  type TaxBreakdownProps,
  type TaxLineItemDisplay,
} from './blocks'

// ─── Components ───────────────────────────────────────────────────────────────
export { PriceWithTax, type PriceWithTaxProps } from './components'

// ─── Tax Reporting ────────────────────────────────────────────────────────────
export {
  // Report generation
  generateTaxReport,
  formatTaxReportForExport,
  // VAT return helpers
  generateVATReturnBoxes,
  calculateTaxLiability,
  // Date range helpers
  getReportDateRange,
  getUKVATQuarter,
  // Types
  type TaxReportOptions,
  type TaxReportOrderDoc,
  type TaxReportExportFormat,
  type VATReturnBox,
  type TaxLiabilitySummary,
  type TaxReportPeriodPreset,
} from './services/taxReporting'
