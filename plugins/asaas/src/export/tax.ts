/**
 * Tax & VAT Subsystem Exports
 *
 * Provides comprehensive tax and VAT configuration, calculation,
 * and reporting capabilities for the Asaas platform.
 *
 * @example
 * ```ts
 * import {
 *   getTaxSettings,
 *   isTaxEnabled,
 *   isVatEnabled,
 *   TaxSettings,
 * } from '@bunyaan/asaas/tax'
 * ```
 */

// ─── Types ────────────────────────────────────────────────────────────────────
export type {
  // Settings types
  TaxSettings,
  TaxCalculationMode,
  ShippingTaxBehavior,
  TaxRoundingMode,
  TaxRate,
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
} from '../tax/types'

// ─── Global Configuration ─────────────────────────────────────────────────────
export { TaxSettings as TaxSettingsGlobal, TAX_SETTINGS_SLUG } from '../tax/globals/TaxSettings'
export { taxSettingsLocales } from '../tax/globals/taxSettingsLocales'
export {
  DEFAULT_TAX_SETTINGS,
  DEFAULT_TAX_CLASSES,
  DEFAULT_TAX_RATE,
  mergeWithDefaults,
} from '../tax/globals/taxSettingsDefaults'

// ─── Services ─────────────────────────────────────────────────────────────────
export {
  getTaxSettings,
  clearTaxSettingsCache,
  isTaxEnabled,
  isVatEnabled,
  getDefaultTaxRate,
  getTaxLabel,
} from '../tax/services/getTaxSettings'

export {
  // Main calculation
  calculateTax,
  calculateLineItemTax,
  calculateShippingTax,
  // Rate resolution
  resolveTaxRate,
  // Exemption checking
  checkTaxExemption,
  // Rounding utilities
  roundTax,
  fromSmallestUnit,
  toSmallestUnit,
  // Price utilities
  calculatePriceWithTax,
  calculatePriceWithoutTax,
  extractTaxFromPrice,
  formatTaxAmount,
} from '../tax/services/calculateTax'

// ─── Field Definitions ────────────────────────────────────────────────────────
export {
  allTaxSettingsFields,
  masterControlsFields,
  generalSettingsFields,
  applyVatToFields,
  shippingTaxFields,
  taxIdentificationFields,
  taxRatesFields,
  taxClassesFields,
  taxExemptionsFields,
  displayOptionsFields,
} from '../tax/globals/taxSettingsFields'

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
} from '../tax/fields'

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
} from '../tax/services/orderTax'

// ─── Blocks ───────────────────────────────────────────────────────────────────
export {
  TaxBreakdownBlock,
  TaxBreakdownBlockConfig,
  TaxBreakdown,
  taxBreakdownLocales,
  type TaxBreakdownBlockProps,
  type TaxBreakdownProps,
  type TaxLineItemDisplay,
} from '../tax/blocks'

// ─── Components ───────────────────────────────────────────────────────────────
export { PriceWithTax, type PriceWithTaxProps } from '../tax/components'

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
} from '../tax/services/taxReporting'
