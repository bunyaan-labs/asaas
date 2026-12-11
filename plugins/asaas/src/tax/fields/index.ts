/**
 * Tax Fields Module
 *
 * Reusable field definitions for adding tax configuration to collections.
 */

// ─── Product Tax Fields ───────────────────────────────────────────────────────
export {
  // Field definitions
  taxStatusField,
  taxClassField,
  productTypeField,
  customTaxRateField,
  // Factory functions
  createProductTaxFields,
  createMinimalProductTaxFields,
  createTaxExemptField,
  // Types
  type ProductTaxFieldsOptions,
} from './productTaxFields'

// ─── Service Tax Fields ───────────────────────────────────────────────────────
export {
  // Field definitions
  serviceTaxStatusField,
  serviceTaxClassField,
  serviceTypeField,
  reverseChargeField,
  placeOfSupplyField,
  serviceCustomTaxRateField,
  // Factory functions
  createServiceTaxFields,
  createMinimalServiceTaxFields,
  createB2BServiceTaxFields,
  // Types
  type ServiceTaxFieldsOptions,
} from './serviceTaxFields'

// ─── Order Tax Fields ─────────────────────────────────────────────────────────
export {
  // Field definitions
  taxBreakdownLineFields,
  taxBreakdownField,
  taxSummaryFields,
  businessTaxIdFields,
  customerExemptionFields,
  // Factory functions
  createOrderTaxFields,
  createMinimalOrderTaxFields,
  createTotalTaxField,
  // Types
  type OrderTaxFieldsOptions,
} from './orderTaxFields'
