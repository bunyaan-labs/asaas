← [Back to Documentation](../README.md)

---

# Tax & VAT System

A comprehensive, flexible tax and VAT system for the Asaas plugin. Supports multiple tax jurisdictions, tax classes, exemptions, and compliance reporting.

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
  - [Global Tax Settings](#global-tax-settings)
  - [Tax Rates](#tax-rates)
  - [Tax Classes](#tax-classes)
  - [Exemptions](#exemptions)
- [Tax Calculation](#tax-calculation)
  - [Basic Usage](#basic-usage)
  - [Price Utilities](#price-utilities)
  - [Custom Calculators](#custom-calculators)
- [Collection Integration](#collection-integration)
  - [Product Tax Fields](#product-tax-fields)
  - [Service Tax Fields](#service-tax-fields)
  - [Order Tax Fields](#order-tax-fields)
- [UI Components](#ui-components)
  - [TaxBreakdown Block](#taxbreakdown-block)
  - [PriceWithTax Component](#pricewithtax-component)
- [Tax Reporting](#tax-reporting)
  - [Generating Reports](#generating-reports)
  - [Export Formats](#export-formats)
  - [VAT Return Helpers](#vat-return-helpers)
- [API Reference](#api-reference)

---

## Overview

The Tax & VAT system provides:

- **Global Configuration**: Admin-configurable tax settings via Payload CMS
- **Multiple Tax Rates**: Support for regional rates with country/state/postal code matching
- **Tax Classes**: Categorize products/services (Standard, Reduced, Zero-rated)
- **Exemptions**: Role-based and customer-specific tax exemptions
- **Calculation Engine**: Accurate tax calculation with HMRC-compliant rounding
- **Display Components**: Ready-to-use UI blocks for cart/checkout/order views
- **Reporting**: Generate tax reports for VAT/GST returns

## Quick Start

### 1. Enable Tax in Admin

Navigate to **Tax Settings** in the Payload admin panel and enable the tax feature:

```
Settings → Tax Settings → Enable Tax System ✓
```

### 2. Configure Default Rate

Set your default tax rate (e.g., 20% for UK VAT):

```
Tax Settings → General → Default Tax Rate: 20
Tax Settings → General → Tax Label: VAT
```

### 3. Use Tax Calculation

```typescript
import { calculateTax, getTaxSettings } from '@bunyaan/asaas/tax'

// Get tax settings
const settings = await getTaxSettings(payload)

// Calculate tax for items
const result = await calculateTax({
  items: [
    { id: '1', name: 'Product', quantity: 1, unitPrice: 1000, totalPrice: 1000 }
  ],
  currency: 'GBP',
  settings,
  payload,
})

console.log(result.totalTaxAmount) // 200 (20% of £10.00 in pence)
```

---

## Configuration

### Global Tax Settings

The tax system is configured through a Payload global called `tax-settings`. Key settings include:

| Setting | Type | Description |
|---------|------|-------------|
| `taxEnabled` | boolean | Master switch for all tax features |
| `vatEnabled` | boolean | Enable VAT specifically |
| `taxCalculationMode` | `'inclusive'` \| `'exclusive'` | Whether prices include or exclude tax |
| `defaultTaxRate` | number | Default tax percentage (e.g., 20) |
| `taxLabel` | string | Display label (e.g., "VAT", "GST", "Sales Tax") |
| `taxShipping` | boolean | Apply tax to shipping costs |
| `roundPerLine` | boolean | Round tax per line item (HMRC compliant) |

#### Accessing Settings Programmatically

```typescript
import { getTaxSettings, isTaxEnabled, isVatEnabled } from '@bunyaan/asaas/tax'

// Check if tax is enabled
const enabled = await isTaxEnabled(payload)

// Get full settings
const settings = await getTaxSettings(payload)
console.log(settings.defaultTaxRate) // 20
console.log(settings.taxLabel) // "VAT"
```

### Tax Rates

Configure multiple tax rates for different regions:

```typescript
// Example regional rates
const taxRates = [
  {
    name: 'UK Standard',
    rate: 20,
    country: 'GB',
    isDefault: true,
    appliesToProducts: true,
    appliesToServices: true,
    appliesToShipping: true,
    priority: 1,
    compound: false,
  },
  {
    name: 'UK Reduced',
    rate: 5,
    country: 'GB',
    taxClass: 'reduced',
    priority: 2,
    compound: false,
  },
  {
    name: 'EU Standard',
    rate: 21,
    country: 'DE',
    priority: 1,
    compound: false,
  },
]
```

#### Rate Resolution Priority

1. **Region match**: Country → State/Region → Postal Code
2. **Tax class**: Specific class rate overrides default
3. **Priority**: Higher priority rates take precedence
4. **Default**: Falls back to `defaultTaxRate`

### Tax Classes

Tax classes categorize products/services for different rates:

| Class | Description | Typical Rate |
|-------|-------------|--------------|
| `standard` | Default for most goods | 20% |
| `reduced` | Essential items (e.g., children's car seats) | 5% |
| `zero` | Zero-rated (e.g., books, newspapers) | 0% |

```typescript
import { DEFAULT_TAX_CLASSES } from '@bunyaan/asaas/tax'

// Default classes
console.log(DEFAULT_TAX_CLASSES)
// [
//   { slug: 'standard', name: 'Standard Rate', rate: 20 },
//   { slug: 'reduced', name: 'Reduced Rate', rate: 5 },
//   { slug: 'zero', name: 'Zero Rate', rate: 0 },
// ]
```

### Exemptions

Configure tax exemptions for specific customers or roles:

```typescript
// In Tax Settings
{
  enableTaxExemptions: true,
  taxExemptionRoles: ['charity', 'wholesale', 'government'],
}
```

#### Checking Exemptions

```typescript
import { checkTaxExemption } from '@bunyaan/asaas/tax'

const exemption = checkTaxExemption({
  items: [...],
  customer: { id: 'cust-1', taxExempt: true, roles: ['charity'] },
  settings,
  payload,
})

if (exemption.exempt) {
  console.log('Customer is exempt:', exemption.reason)
}
```

---

## Tax Calculation

### Basic Usage

```typescript
import { calculateTax } from '@bunyaan/asaas/tax'

const result = await calculateTax({
  items: [
    {
      id: 'item-1',
      name: 'Widget',
      quantity: 2,
      unitPrice: 1500, // £15.00 in pence
      totalPrice: 3000,
      taxClass: 'standard',
    },
    {
      id: 'item-2',
      name: 'Book',
      quantity: 1,
      unitPrice: 1000,
      totalPrice: 1000,
      taxClass: 'zero', // Zero-rated
    },
  ],
  shippingCost: 500, // £5.00
  currency: 'GBP',
  shippingAddress: { country: 'GB', postalCode: 'SW1A 1AA' },
  customer: { id: 'cust-1', email: 'john@example.com' },
  settings,
  payload,
})

console.log(result)
// {
//   taxLines: [
//     { name: 'VAT (20%)', rate: 20, taxableAmount: 3500, taxAmount: 700 }
//   ],
//   totalTaxAmount: 700,
//   taxInclusive: false,
//   shippingTaxAmount: 100,
// }
```

### Price Utilities

Convert between tax-inclusive and tax-exclusive prices:

```typescript
import {
  calculatePriceWithTax,
  calculatePriceWithoutTax,
  extractTaxFromPrice,
  formatTaxAmount,
} from '@bunyaan/asaas/tax'

// Add tax to a price
const priceWithTax = calculatePriceWithTax(1000, 20) // 1200

// Remove tax from a price
const priceWithoutTax = calculatePriceWithoutTax(1200, 20) // 1000

// Extract tax amount from inclusive price
const taxAmount = extractTaxFromPrice(1200, 20) // 200

// Format for display
const formatted = formatTaxAmount(200, 'GBP', 'en-GB') // "£2.00"
```

### Rounding Modes

The system supports HMRC-compliant rounding:

```typescript
import { roundTax } from '@bunyaan/asaas/tax'

// Half-up (standard)
roundTax(10.5, 'half-up') // 11

// Half-even (banker's rounding)
roundTax(10.5, 'half-even') // 10
roundTax(11.5, 'half-even') // 12

// Always up (ceiling)
roundTax(10.1, 'up') // 11

// Always down (floor)
roundTax(10.9, 'down') // 10
```

### Custom Calculators

Override the default calculation logic:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      tax: {
        taxCalculator: async (context) => {
          // Custom tax calculation logic
          // e.g., call external tax API (Avalara, TaxJar)
          const externalResult = await callTaxAPI(context)
          return {
            taxLines: externalResult.lines,
            totalTaxAmount: externalResult.total,
            taxInclusive: false,
          }
        },
      },
    }),
  ],
})
```

---

## Collection Integration

### Product Tax Fields

Add tax fields to your products collection:

```typescript
import { createProductTaxFields } from '@bunyaan/asaas/tax'

const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    // ... other fields
    ...createProductTaxFields(),
  ],
}
```

#### Options

```typescript
createProductTaxFields({
  wrapInGroup: true,           // Wrap in collapsible group
  groupLabel: 'Tax Settings',  // Custom group label
  includeProductType: true,    // Include physical/digital selector
  includeCustomRate: false,    // Allow custom rate per product
  additionalTaxClasses: [      // Extra tax classes
    { slug: 'luxury', name: 'Luxury Rate', rate: 25 }
  ],
})
```

#### Minimal Version

```typescript
// Just tax status and class fields
const fields = createMinimalProductTaxFields()
```

### Service Tax Fields

For service-based businesses with B2B considerations:

```typescript
import { createServiceTaxFields } from '@bunyaan/asaas/tax'

const Services: CollectionConfig = {
  slug: 'services',
  fields: [
    ...createServiceTaxFields({
      includeB2B: true,           // B2B fields (reverse charge, place of supply)
      includeServiceType: true,   // Professional/consulting/digital etc.
    }),
  ],
}
```

#### B2B Service Fields

```typescript
createB2BServiceTaxFields()
// Includes:
// - reverseChargeField (VAT reverse charge for B2B EU sales)
// - placeOfSupplyField (where service is deemed supplied)
// - customerTaxIdField (customer's VAT number)
```

### Order Tax Fields

Capture tax snapshot on orders:

```typescript
import { createOrderTaxFields } from '@bunyaan/asaas/tax'

const Orders: CollectionConfig = {
  slug: 'orders',
  fields: [
    ...createOrderTaxFields({
      includeBreakdown: true,     // Full tax line breakdown
      includeBusinessTaxId: true, // Store your VAT number
      includeExemptionInfo: true, // Track exemptions
      position: 'sidebar',        // Admin UI position
    }),
  ],
}
```

#### Order Tax Hook

Automatically calculate and store tax on order creation:

```typescript
import { createOrderTaxHook } from '@bunyaan/asaas/tax'

const Orders: CollectionConfig = {
  slug: 'orders',
  hooks: {
    beforeChange: [
      createOrderTaxHook({
        getItems: (data) => data.items,
        getShippingCost: (data) => data.shippingCost,
        getCurrency: (data) => data.currency ?? 'GBP',
        getShippingAddress: (data) => data.shippingAddress,
        getCustomer: (data, req) => req.user,
      }),
    ],
  },
}
```

---

## UI Components

### TaxBreakdown Block

A Payload block for displaying tax information in page layouts:

```typescript
// In your page builder
import { TaxBreakdownBlock } from '@bunyaan/asaas/tax'
```

#### Block Configuration

| Field | Type | Description |
|-------|------|-------------|
| `title` | text | Section title (e.g., "Tax Summary") |
| `showTaxId` | checkbox | Display business tax ID |
| `showInclusiveLabel` | checkbox | Show "Prices include VAT" label |
| `style` | select | `'compact'` or `'detailed'` |

#### Usage in Components

```tsx
import { TaxBreakdownBlock } from '@bunyaan/asaas/tax'

<TaxBreakdownBlock
  title="Tax Summary"
  style="detailed"
  showTaxId={true}
  taxData={{
    taxLines: [
      { name: 'VAT (20%)', rate: 20, taxableAmount: 10000, taxAmount: 2000 }
    ],
    totalTaxAmount: 2000,
    subtotal: 10000,
    total: 12000,
    taxInclusive: false,
  }}
  currency="GBP"
/>
```

### PriceWithTax Component

Display prices with tax information:

```tsx
import { PriceWithTax } from '@bunyaan/asaas/tax'

// Basic usage
<PriceWithTax price={1000} currency="GBP" />

// With tax info
<PriceWithTax
  price={1200}
  currency="GBP"
  taxRate={20}
  taxInclusive={true}
  showTaxLabel={true}
  taxLabel="VAT"
  size="lg"
/>

// With discount
<PriceWithTax
  price={800}
  originalPrice={1000}
  currency="GBP"
  taxRate={20}
  size="xl"
/>
```

#### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `price` | number | required | Price in smallest unit |
| `currency` | string | `'GBP'` | Currency code |
| `taxRate` | number | - | Tax percentage |
| `taxInclusive` | boolean | `true` | Prices include tax |
| `showTaxLabel` | boolean | `false` | Show "incl. VAT" label |
| `taxLabel` | string | `'VAT'` | Tax label text |
| `size` | `'sm'` \| `'md'` \| `'lg'` \| `'xl'` | `'md'` | Size variant |
| `originalPrice` | number | - | Show strike-through for discounts |

---

## Tax Reporting

### Generating Reports

```typescript
import { generateTaxReport, getReportDateRange } from '@bunyaan/asaas/tax'

// Get date range for last quarter
const { startDate, endDate } = getReportDateRange('last-quarter')

// Generate report
const report = await generateTaxReport(payload, {
  startDate,
  endDate,
  groupBy: 'month',
  includeExempt: true,
  ordersCollection: 'orders',
  currency: 'GBP',
})

console.log(report.summary)
// {
//   totalSales: 150000,
//   totalTaxableAmount: 125000,
//   totalTaxCollected: 25000,
//   totalExemptSales: 25000,
//   currency: 'GBP',
// }
```

### Report Structure

```typescript
interface TaxReportData {
  period: { start: string; end: string }
  summary: {
    totalSales: number
    totalTaxableAmount: number
    totalTaxCollected: number
    totalExemptSales: number
    currency: string
  }
  byTaxRate: Array<{
    rateName: string
    rate: number
    taxableAmount: number
    taxCollected: number
    orderCount: number
  }>
  byPeriod: Array<{
    period: string // e.g., '2024-01'
    sales: number
    taxableAmount: number
    taxCollected: number
  }>
  businessInfo: {
    taxIdLabel?: string
    taxId?: string
  }
  generatedAt: string
}
```

### Export Formats

```typescript
import { formatTaxReportForExport } from '@bunyaan/asaas/tax'

// Export as JSON
const json = formatTaxReportForExport(report, 'json')

// Export as CSV
const csv = formatTaxReportForExport(report, 'csv')
```

#### CSV Output Example

```csv
TAX REPORT
Period: 2024-01-01 to 2024-03-31
Generated: 2024-04-01T10:00:00Z
VAT Number: GB123456789

SUMMARY
Total Sales,1500.00
Total Taxable Amount,1250.00
Total Tax Collected,250.00
Total Exempt Sales,250.00

TAX BY RATE
Rate Name,Rate %,Taxable Amount,Tax Collected,Order Count
"VAT (20%)",20,1000.00,200.00,15
"VAT (5%)",5,250.00,12.50,3

TAX BY PERIOD
Period,Sales,Taxable Amount,Tax Collected
2024-01,500.00,420.00,84.00
2024-02,600.00,500.00,100.00
2024-03,400.00,330.00,66.00
```

### VAT Return Helpers

For UK MTD VAT returns:

```typescript
import { generateVATReturnBoxes, getUKVATQuarter } from '@bunyaan/asaas/tax'

// Get Q1 2024 dates
const { startDate, endDate } = getUKVATQuarter(2024, 1)

// Generate report
const report = await generateTaxReport(payload, { startDate, endDate, groupBy: 'month' })

// Generate VAT return boxes
const boxes = generateVATReturnBoxes(report)

// boxes[0] = { box: 1, description: 'VAT due on sales...', amount: 25000 }
// boxes[5] = { box: 6, description: 'Total value of sales...', amount: 125000 }
```

### Date Range Presets

```typescript
import { getReportDateRange } from '@bunyaan/asaas/tax'

getReportDateRange('this-month')    // Current month
getReportDateRange('last-month')    // Previous month
getReportDateRange('this-quarter')  // Current quarter
getReportDateRange('last-quarter')  // Previous quarter
getReportDateRange('this-year')     // Current year
getReportDateRange('last-year')     // Previous year
```

---

## API Reference

### Services

| Function | Description |
|----------|-------------|
| `getTaxSettings(payload)` | Get cached tax settings |
| `isTaxEnabled(payload)` | Check if tax is enabled |
| `isVatEnabled(payload)` | Check if VAT is enabled |
| `calculateTax(context)` | Calculate tax for items |
| `calculateLineItemTax(item, rate, settings)` | Calculate tax for single item |
| `resolveTaxRate(item, address, settings, payload)` | Resolve applicable tax rate |
| `checkTaxExemption(context)` | Check if customer/item is exempt |
| `generateTaxReport(payload, options)` | Generate tax report |
| `formatTaxReportForExport(report, format)` | Export report as CSV/JSON |

### Field Factories

| Function | Description |
|----------|-------------|
| `createProductTaxFields(options?)` | Tax fields for products |
| `createMinimalProductTaxFields()` | Minimal product tax fields |
| `createServiceTaxFields(options?)` | Tax fields for services |
| `createB2BServiceTaxFields()` | B2B-specific service fields |
| `createOrderTaxFields(options?)` | Tax fields for orders |
| `createMinimalOrderTaxFields()` | Minimal order tax fields |

### Hooks

| Function | Description |
|----------|-------------|
| `createOrderTaxHook(options)` | beforeChange hook for orders |
| `createOrderTaxDisplayHook(options)` | afterRead hook for display |

### Price Utilities

| Function | Description |
|----------|-------------|
| `calculatePriceWithTax(price, rate)` | Add tax to price |
| `calculatePriceWithoutTax(price, rate)` | Remove tax from price |
| `extractTaxFromPrice(price, rate)` | Extract tax amount |
| `formatTaxAmount(amount, currency, locale)` | Format for display |
| `roundTax(amount, mode, precision?)` | Round with mode |
| `toSmallestUnit(amount, currency)` | Convert to pence/cents |
| `fromSmallestUnit(amount, currency)` | Convert from pence/cents |

### Types

```typescript
// Core types
type TaxCalculationMode = 'inclusive' | 'exclusive'
type TaxRoundingMode = 'up' | 'down' | 'half-up' | 'half-even'
type ShippingTaxBehavior = 'default' | 'custom' | 'highest_product_rate'

// Settings
interface TaxSettings { ... }
interface TaxRate { ... }
interface TaxClass { ... }

// Calculation
interface TaxableItem { ... }
interface TaxCustomer { ... }
interface TaxAddress { ... }
interface TaxCalculationContext { ... }
interface TaxCalculationResult { ... }
interface TaxLineItem { ... }

// Reporting
interface TaxReportData { ... }
interface TaxReportRequest { ... }
type TaxReportPeriodPreset = 'this-month' | 'last-month' | ...
```

---

## Hiding Tax Blocks

If your application doesn't need tax features, you can hide the blocks:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      blocks: {
        shouldHideBlock: (slug) => slug === 'taxBreakdown',
      },
    }),
  ],
})
```

---

## Best Practices

1. **Enable per-line rounding** for HMRC compliance in the UK
2. **Store tax snapshots** on orders for historical accuracy
3. **Use tax classes** to categorize products correctly
4. **Test with edge cases**: zero-rated items, exempt customers, mixed baskets
5. **Generate reports regularly** for VAT/GST returns
6. **Keep business tax ID** updated in settings

---

## Troubleshooting

### Tax not calculating

1. Check `taxEnabled` is true in Tax Settings
2. Verify items have valid `totalPrice` values
3. Check tax class exists if specified

### Wrong rate applied

1. Check regional rate priorities
2. Verify tax class matches product settings
3. Check shipping address is provided for regional rates

### Exempt customers being taxed

1. Enable `enableTaxExemptions` in settings
2. Add customer's role to `taxExemptionRoles`
3. Set `taxExempt: true` on customer record

---

## Related Guides

- [Creating Custom Blocks](./creating-custom-blocks.md)
- [Hiding and Extending Blocks](./hiding-and-extending-blocks.md)

---

← [Back to Documentation](../README.md)
