# Tax & VAT Module

Comprehensive tax and VAT system for Asaas, supporting multiple jurisdictions, tax classes, exemptions, and compliance reporting.

## Features

- ✅ **Global Configuration** - Admin-configurable tax settings
- ✅ **Multiple Tax Rates** - Regional rates with country/state/postal matching
- ✅ **Tax Classes** - Standard, Reduced, Zero-rated categorization
- ✅ **Exemptions** - Role-based and customer-specific exemptions
- ✅ **Calculation Engine** - HMRC-compliant rounding options
- ✅ **Collection Fields** - Ready-to-use fields for products, services, orders
- ✅ **UI Components** - TaxBreakdown block and PriceWithTax component
- ✅ **Reporting** - VAT/GST reports with CSV/JSON export

## Quick Start

```typescript
import {
  getTaxSettings,
  calculateTax,
  isTaxEnabled,
} from '@bunyaan/asaas/tax'

// Check if tax is enabled
const enabled = await isTaxEnabled(payload)

// Calculate tax
const result = await calculateTax({
  items: [
    { id: '1', name: 'Product', quantity: 1, unitPrice: 1000, totalPrice: 1000 }
  ],
  currency: 'GBP',
  settings: await getTaxSettings(payload),
  payload,
})

console.log(result.totalTaxAmount) // 200 (20% VAT)
```

## Module Structure

```
src/tax/
├── types.ts                 # Type definitions
├── index.ts                 # Public exports
├── README.md                # This file
├── globals/
│   ├── TaxSettings.ts       # Global configuration
│   ├── taxSettingsDefaults.ts
│   ├── taxSettingsFields.ts
│   └── taxSettingsLocales.ts
├── services/
│   ├── getTaxSettings.ts    # Settings retrieval & caching
│   ├── calculateTax.ts      # Tax calculation engine
│   ├── orderTax.ts          # Order tax integration
│   └── taxReporting.ts      # Report generation
├── fields/
│   ├── index.ts
│   ├── productTaxFields.ts  # Product collection fields
│   ├── serviceTaxFields.ts  # Service collection fields
│   └── orderTaxFields.ts    # Order collection fields
├── blocks/
│   ├── index.ts
│   └── tax-breakdown/       # TaxBreakdown Payload block
├── components/
│   ├── index.ts
│   └── PriceWithTax.tsx     # Price display component
└── admin/
    └── taxRateRowLabel.ts   # Admin UI helpers
```

## Exports

### Services

```typescript
// Settings
export { getTaxSettings, isTaxEnabled, isVatEnabled, getDefaultTaxRate, getTaxLabel }

// Calculation
export { calculateTax, calculateLineItemTax, calculateShippingTax, resolveTaxRate }
export { checkTaxExemption, roundTax }

// Price utilities
export { calculatePriceWithTax, calculatePriceWithoutTax, extractTaxFromPrice }
export { formatTaxAmount, toSmallestUnit, fromSmallestUnit }

// Order integration
export { prepareOrderTaxData, createOrderTaxHook, convertOrderItemsToTaxable }

// Reporting
export { generateTaxReport, formatTaxReportForExport, getReportDateRange }
export { generateVATReturnBoxes, calculateTaxLiability, getUKVATQuarter }
```

### Field Factories

```typescript
// Products
export { createProductTaxFields, createMinimalProductTaxFields, createTaxExemptField }

// Services
export { createServiceTaxFields, createMinimalServiceTaxFields, createB2BServiceTaxFields }

// Orders
export { createOrderTaxFields, createMinimalOrderTaxFields, createTotalTaxField }
```

### UI Components

```typescript
// Block
export { TaxBreakdownBlock, TaxBreakdownBlockConfig, TaxBreakdown }

// Component
export { PriceWithTax }
```

### Types

```typescript
export type {
  TaxSettings,
  TaxRate,
  TaxClass,
  TaxCalculationMode,
  TaxRoundingMode,
  TaxableItem,
  TaxCustomer,
  TaxAddress,
  TaxCalculationContext,
  TaxCalculationResult,
  TaxLineItem,
  TaxReportData,
  TaxReportRequest,
}
```

## Documentation

Full documentation: [Tax & VAT Guide](../../../../docs/guides/tax-and-vat.md)

## Tests

```bash
# Run tax module tests
pnpm test src/tax

# Current test count: 80 tests
# - calculateTax.test.ts: 35 tests
# - productTaxFields.test.ts: 11 tests
# - serviceTaxFields.test.ts: 13 tests
# - taxReporting.test.ts: 21 tests
```

## License

Part of the Asaas plugin. See main package license.
