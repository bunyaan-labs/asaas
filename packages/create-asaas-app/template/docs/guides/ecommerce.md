[← Back to Feature Guides](../README.md#-feature-guides)

---

# E-commerce

Set up products, cart, and checkout in your Asaas store.

---

## Powered by Payload & Stripe

Asaas e-commerce combines the official [`@payloadcms/plugin-stripe`](https://payloadcms.com/docs/plugins/stripe) for payment processing with Payload's native commerce capabilities.

**Key integrations:**
- **Stripe Plugin**: Secure payment processing, webhooks, customer management
- **Payload E-commerce**: Products, variants, orders, inventory
- **Multi-Gateway Support**: PayPal, Mollie, bank transfer, COD via Asaas extensions

---

## What's Included Out-of-the-Box

Asaas includes a complete e-commerce system ready for production:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Product Catalog** | Products with pricing, images, inventory | Admin → Products |
| **Advanced Variants** | Size, color, material with per-variant pricing/stock | Admin → Variation Types |
| **Shopping Cart** | Persistent cart with drawer UI | Built-in components |
| **Multi-Currency** | Price per currency with auto-conversion | Admin → Currencies |
| **Checkout Flow** | Multi-step checkout with address forms | Built-in pages |
| **Payment Gateways** | Stripe, PayPal, Mollie, bank transfer, COD | Admin → Payment Settings |
| **Order Management** | Order tracking, status updates | Admin → Orders |
| **Inventory Tracking** | Stock levels, low-stock alerts | Per-product settings |
| **Shipping Zones** | Region-based shipping with multiple methods | Admin → Shipping Zones |
| **Tax Calculation** | VAT/Sales tax by region and product class | Admin → Tax Rates |
| **Vouchers & Coupons** | Percentage, fixed, free shipping, BOGO | Admin → Coupons |
| **Refund Management** | Full/partial refunds with restocking | Admin → Orders |

**To configure:** Admin Panel → Globals → Payment Settings, Shipping Settings, Tax Settings

**To extend:** Create custom product fields, add new payment gateways, build custom checkout steps

**To disable:** Set `modules.ecommerce: false` and `modules.payments: false` in `asaasPlugin` config

## Overview

Asaas provides a complete e-commerce system:
- Product catalog with variants
- Shopping cart with drawer
- Multi-currency checkout
- Payment gateway integration
- Order management

## Admin Configuration

### Enable E-commerce

```typescript
// payload.config.ts
asaasPlugin({
  modules: {
    payments: true,
  },
})
```

### Payment Settings

1. Go to `/admin` → **Globals** → **Payment Settings**
2. Configure payment gateways:
   - **Stripe**: API keys, webhook secret
   - **PayPal**: Client ID, secret
   - **Mollie**: API key
   - **Bank Transfer**: Account details
   - **Cash on Delivery**: Enable/disable

## Products

### Creating Products

1. Go to `/admin` → **Collections** → **Products**
2. Click **Create New**
3. Fill in:
   - **Title**: Product name
   - **Description**: Product details
   - **Pricing**: Set prices for each currency
   - **Images**: Upload product photos
   - **Inventory**: Stock quantity (or infinite)
4. Save and publish

### Product Variants

For products with options (size, color):

1. Create **Variation Types** (e.g., Size, Color)
2. Add **Variation Values** (Small, Medium, Large)
3. On the product, enable variants
4. Configure variant combinations with specific prices/stock

### Pricing

Prices are set per currency in smallest units:

| Currency | Field | Example |
|----------|-------|---------|
| USD | `priceInUSD` | 2999 = $29.99 |
| GBP | `priceInGBP` | 1999 = £19.99 |
| EUR | `priceInEUR` | 2499 = €24.99 |

## Cart

### Cart Drawer

The cart drawer is included automatically in `AsaasLayout`. Access it:

```tsx
'use client'
import { useCart } from '@bunyaan/asaas/providers'

function AddToCartButton({ product }) {
  const { addItem, openCart } = useCart()
  
  const handleAdd = () => {
    addItem({
      id: product.id,
      title: product.title,
      price: product.priceInUSD,
      quantity: 1,
    })
    openCart()
  }
  
  return <button onClick={handleAdd}>Add to Cart</button>
}
```

### Cart Context

```tsx
const {
  items,           // Cart items array
  itemCount,       // Total items
  total,           // Cart total (smallest units)
  addItem,         // Add item to cart
  removeItem,      // Remove item
  updateQuantity,  // Change quantity
  clearCart,       // Empty cart
  isOpen,          // Cart drawer state
  openCart,        // Open drawer
  closeCart,       // Close drawer
} = useCart()
```

## Checkout

### Checkout Flow

```
Cart → Checkout Page
        ↓
    Contact Info
        ↓
    Shipping Address
        ↓
    Shipping Method
        ↓
    Payment Method
        ↓
    Order Confirmation
```

### Checkout Hook

```tsx
'use client'
import { useCheckout } from '@bunyaan/asaas/providers'

function CheckoutForm() {
  const {
    step,
    setStep,
    shippingAddress,
    setShippingAddress,
    shippingMethod,
    setShippingMethod,
    paymentMethod,
    setPaymentMethod,
    placeOrder,
    isProcessing,
  } = useCheckout()
  
  // Build multi-step checkout form
}
```

### Guest Checkout

Enable in Auth Settings:

1. Go to Auth Settings
2. Enable **Allow Guest Checkout**

Guests provide email at checkout without creating an account.

## Shipping

### Shipping Zones

1. Go to `/admin` → **Collections** → **Shipping Zones**
2. Create zones:
   - **Name**: e.g., "UK Mainland"
   - **Countries**: Select countries
   - **Methods**: Add shipping methods

### Shipping Methods

| Type | Description |
|------|-------------|
| **Flat Rate** | Fixed price per order |
| **Free Over Threshold** | Free shipping above amount |
| **Weight-Based** | Price per kg |
| **Percentage** | % of order total |

### Shipping in Code

```tsx
import { calculateDeliveryOptions } from '@bunyaan/asaas/ecommerce'

const options = await calculateDeliveryOptions({
  country: 'GB',
  items: cartItems,
  currency: 'GBP',
})
```

## Payment Gateways

Asaas supports multiple payment gateways with zero-configuration defaults.

### Quick Start: Stripe Express (No API Keys)

Asaas works out of the box with **Stripe Express** — no API keys required:

1. Go to `/admin` → **Globals** → **Payment Settings**
2. Click **Connect with Stripe**
3. Complete the Stripe Express onboarding
4. Start accepting payments immediately

> **💚 Supporting Asaas:** Stripe Express mode includes a 0.5% platform fee that supports Asaas development. For 0% fee, use Direct Mode with your own Stripe keys.

### Direct Mode (Your Own Stripe Account)

For full control with 0% platform fee:

```env
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Other Gateways

- **PayPal**: Set `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`
- **Mollie**: Set `MOLLIE_API_KEY` or use Express mode
- **Cash on Delivery**: Enable in Payment Settings
- **Bank Transfer**: Configure account details in Payment Settings

> **📖 Full documentation:** See the [Payments Guide](./payments.md) for detailed configuration of all Stripe modes (Express, Direct, Platform Connect), webhook setup, and troubleshooting.

## Orders

### Order Status

| Status | Meaning |
|--------|---------|
| `pending` | Order placed, awaiting payment |
| `paid` | Payment received |
| `processing` | Being prepared |
| `shipped` | In transit |
| `delivered` | Received by customer |
| `cancelled` | Cancelled |
| `refunded` | Payment refunded |

### Order Notifications

Automatic emails sent for:
- Order confirmation
- Payment received
- Shipping update
- Delivery confirmation

---

## Advanced Product Variations

Asaas extends the standard Payload e-commerce with a powerful variation system.

### Variation Types

Create reusable variation types that can be applied to any product:

1. Go to `/admin` → **Collections** → **Variation Types**
2. Create types:
   - **Size**: XS, S, M, L, XL, XXL
   - **Color**: Red, Blue, Green, Black, White
   - **Material**: Cotton, Polyester, Wool, Silk
   - **Storage**: 64GB, 128GB, 256GB, 512GB

### Variation Values

Each type has configurable values:

| Field | Description |
|-------|-------------|
| **Label** | Display name ("Extra Large") |
| **Value** | Internal value ("xl") |
| **Color Swatch** | Hex color for color variations |
| **Image** | Optional image for the value |
| **Sort Order** | Display order |

### Product Variants

Apply variations to products:

```typescript
// Product with variants
{
  title: "Classic T-Shirt",
  hasVariants: true,
  variationTypes: ['size', 'color'],
  variants: [
    { size: 's', color: 'red', priceInUSD: 2499, stock: 25, sku: 'TS-S-RED' },
    { size: 's', color: 'blue', priceInUSD: 2499, stock: 30, sku: 'TS-S-BLUE' },
    { size: 'm', color: 'red', priceInUSD: 2499, stock: 40, sku: 'TS-M-RED' },
    { size: 'm', color: 'blue', priceInUSD: 2499, stock: 35, sku: 'TS-M-BLUE' },
    { size: 'l', color: 'red', priceInUSD: 2699, stock: 20, sku: 'TS-L-RED' },  // Different price
    { size: 'l', color: 'blue', priceInUSD: 2699, stock: 15, sku: 'TS-L-BLUE' },
  ],
}
```

### Variant Features

| Feature | Description |
|---------|-------------|
| **Per-Variant Pricing** | Different prices per combination |
| **Per-Variant Stock** | Individual inventory tracking |
| **Per-Variant SKU** | Unique identifiers |
| **Per-Variant Images** | Show different images per variant |
| **Auto-Generate SKUs** | Generate from product + options |
| **Low Stock per Variant** | Alerts for specific combinations |

### Variant UI Component

```tsx
import { VariantSelector } from '@bunyaan/asaas/ecommerce'

function ProductPage({ product }) {
  const [selectedVariant, setSelectedVariant] = useState(null)
  
  return (
    <div>
      <h1>{product.title}</h1>
      
      <VariantSelector
        product={product}
        onVariantChange={setSelectedVariant}
        showSwatches={true}
        showStock={true}
      />
      
      <p>Price: {formatPrice(selectedVariant?.price)}</p>
      <p>Stock: {selectedVariant?.stock} available</p>
    </div>
  )
}
```

---

## Shipping Zones & Methods

Configure shipping based on customer location.

### Create Shipping Zones

1. Go to `/admin` → **Collections** → **Shipping Zones**
2. Create zones:

| Zone | Countries | Description |
|------|-----------|-------------|
| **Domestic** | Your country | Local shipping |
| **Europe** | EU countries | European shipping |
| **North America** | US, CA, MX | North American shipping |
| **Rest of World** | All others | International shipping |

### Shipping Methods per Zone

Each zone can have multiple shipping methods:

| Method | Type | Example |
|--------|------|---------|
| **Standard** | Flat rate | $5.99, 5-7 days |
| **Express** | Flat rate | $12.99, 2-3 days |
| **Free Shipping** | Threshold | Free over $50 |
| **Weight-Based** | Per kg | $2/kg |
| **Item-Based** | Per item | $1/item |

### Method Configuration

```typescript
// Example shipping method
{
  name: 'Express Delivery',
  type: 'flat_rate',
  price: 1299, // $12.99
  
  // Conditions
  minOrderValue: 0,
  maxOrderValue: null,
  minWeight: 0,
  maxWeight: 30, // kg
  
  // Delivery estimate
  deliveryDays: {
    min: 2,
    max: 3,
  },
  
  // Tracking
  carrier: 'ups',
  trackingEnabled: true,
}
```

### Free Shipping Rules

Configure free shipping thresholds:

```typescript
asaasPlugin({
  ecommerce: {
    shipping: {
      freeShipping: {
        enabled: true,
        threshold: 5000, // $50.00
        excludeZones: ['rest-of-world'],
        message: 'Free shipping on orders over $50!',
      },
    },
  },
})
```

---

## Tax & VAT System

Asaas provides a comprehensive tax system supporting multiple jurisdictions, tax classes, exemptions, and compliance reporting.

### Quick Start

1. **Enable Tax**: Admin → Globals → Tax Settings → Enable Tax System ✓
2. **Set Default Rate**: Tax Settings → Default Tax Rate (e.g., 20 for UK VAT)
3. **Create Tax Rates**: Admin → Collections → Tax Rates

### Global Tax Settings

| Setting | Description |
|---------|-------------|
| `taxEnabled` | Master switch for all tax features |
| `vatEnabled` | Enable VAT specifically |
| `taxCalculationMode` | `'inclusive'` (prices include tax) or `'exclusive'` |
| `defaultTaxRate` | Default percentage (e.g., 20) |
| `taxLabel` | Display label ("VAT", "GST", "Sales Tax") |
| `taxShipping` | Apply tax to shipping costs |
| `roundPerLine` | Round per line item (HMRC compliant) |

### Tax Rates

Create rates in Admin → Collections → Tax Rates:

| Region | Rate | Type | Description |
|--------|------|------|-------------|
| **UK** | 20% | VAT | Standard VAT |
| **UK Reduced** | 5% | VAT | Reduced rate |
| **US - CA** | 7.25% | Sales Tax | California |
| **EU - DE** | 19% | VAT | Germany |

**Rate Resolution Priority:**
1. Region match: Country → State → Postal Code
2. Tax class: Specific class overrides default
3. Priority: Higher priority rates take precedence
4. Default: Falls back to `defaultTaxRate`

### Tax Classes

Categorize products/services for different rates:

| Class | Description | Typical Rate |
|-------|-------------|--------------|
| `standard` | Default for most goods | 20% |
| `reduced` | Essential items | 5% |
| `zero` | Zero-rated (books, newspapers) | 0% |

### Tax Exemptions

Configure exemptions for specific customers or roles:

1. Enable: Tax Settings → `enableTaxExemptions: true`
2. Set exempt roles: `taxExemptionRoles: ['charity', 'wholesale']`
3. Mark customers as `taxExempt: true`

### Tax Calculation API

```typescript
import { calculateTax, getTaxSettings } from '@bunyaan/asaas/tax'

const settings = await getTaxSettings(payload)

const result = await calculateTax({
  items: [
    { id: '1', name: 'Widget', quantity: 2, unitPrice: 1500, totalPrice: 3000, taxClass: 'standard' },
    { id: '2', name: 'Book', quantity: 1, unitPrice: 1000, totalPrice: 1000, taxClass: 'zero' },
  ],
  shippingCost: 500,
  currency: 'GBP',
  shippingAddress: { country: 'GB', postalCode: 'SW1A 1AA' },
  settings,
  payload,
})
// result.totalTaxAmount = 700 (20% of £35)
```

### Price Utilities

```typescript
import { calculatePriceWithTax, calculatePriceWithoutTax, extractTaxFromPrice } from '@bunyaan/asaas/tax'

calculatePriceWithTax(1000, 20)      // 1200 - add tax
calculatePriceWithoutTax(1200, 20)   // 1000 - remove tax
extractTaxFromPrice(1200, 20)        // 200  - get tax amount
```

### Tax Display Components

```tsx
import { PriceWithTax } from '@bunyaan/asaas/tax'

<PriceWithTax price={1200} currency="GBP" taxRate={20} taxInclusive={true} showTaxLabel={true} />
```

### Tax Reporting

Generate reports for VAT/GST returns:

```typescript
import { generateTaxReport, getReportDateRange } from '@bunyaan/asaas/tax'

const { startDate, endDate } = getReportDateRange('last-quarter')
const report = await generateTaxReport(payload, { startDate, endDate, groupBy: 'month', currency: 'GBP' })

// Export as CSV or JSON
import { formatTaxReportForExport } from '@bunyaan/asaas/tax'
const csv = formatTaxReportForExport(report, 'csv')
```

### Custom Tax Calculator

Override for external tax APIs (Avalara, TaxJar):

```typescript
asaasPlugin({
  tax: {
    taxCalculator: async (context) => {
      const result = await callExternalTaxAPI(context)
      return { taxLines: result.lines, totalTaxAmount: result.total, taxInclusive: false }
    },
  },
})
```

### Tax API Reference

| Function | Description |
|----------|-------------|
| `getTaxSettings(payload)` | Get cached tax settings |
| `isTaxEnabled(payload)` | Check if tax is enabled |
| `calculateTax(context)` | Calculate tax for items |
| `generateTaxReport(payload, options)` | Generate tax report |
| `calculatePriceWithTax(price, rate)` | Add tax to price |
| `calculatePriceWithoutTax(price, rate)` | Remove tax from price | {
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

### Tax Display Components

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
/>
```

### Tax Reporting

Generate reports for VAT/GST returns:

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
  currency: 'GBP',
})

console.log(report.summary)
// {
//   totalSales: 150000,
//   totalTaxableAmount: 125000,
//   totalTaxCollected: 25000,
//   totalExemptSales: 25000,
// }
```

**Export formats:**
```typescript
import { formatTaxReportForExport } from '@bunyaan/asaas/tax'

const csv = formatTaxReportForExport(report, 'csv')
const json = formatTaxReportForExport(report, 'json')
```

**Date range presets:** `'this-month'`, `'last-month'`, `'this-quarter'`, `'last-quarter'`, `'this-year'`, `'last-year'`

### Adding Tax Fields to Custom Collections

```typescript
import { createProductTaxFields, createOrderTaxFields } from '@bunyaan/asaas/tax'

// For products
const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    ...createProductTaxFields({
      wrapInGroup: true,
      groupLabel: 'Tax Settings',
    }),
  ],
}

// For orders (captures tax snapshot)
const Orders: CollectionConfig = {
  slug: 'orders',
  fields: [
    ...createOrderTaxFields({
      includeBreakdown: true,
      includeBusinessTaxId: true,
    }),
  ],
}
```

### Custom Tax Calculator

Override the default calculation logic (e.g., for external tax APIs like Avalara or TaxJar):

```typescript
asaasPlugin({
  tax: {
    taxCalculator: async (context) => {
      const externalResult = await callTaxAPI(context)
      return {
        taxLines: externalResult.lines,
        totalTaxAmount: externalResult.total,
        taxInclusive: false,
      }
    },
  },
})
```

### Tax API Reference

| Function | Description |
|----------|-------------|
| `getTaxSettings(payload)` | Get cached tax settings |
| `isTaxEnabled(payload)` | Check if tax is enabled |
| `calculateTax(context)` | Calculate tax for items |
| `resolveTaxRate(item, address, settings, payload)` | Resolve applicable rate |
| `checkTaxExemption(context)` | Check if customer/item is exempt |
| `generateTaxReport(payload, options)` | Generate tax report |
| `calculatePriceWithTax(price, rate)` | Add tax to price |
| `calculatePriceWithoutTax(price, rate)` | Remove tax from price |
| `extractTaxFromPrice(price, rate)` | Get tax amount from inclusive price |

### Best Practices

1. **Enable per-line rounding** for HMRC compliance in the UK
2. **Store tax snapshots** on orders for historical accuracy
3. **Use tax classes** to categorize products correctly
4. **Test edge cases**: zero-rated items, exempt customers, mixed baskets
5. **Generate reports regularly** for VAT/GST returns

---

## Vouchers & Coupons

Create discount codes for promotions.

### Coupon Types

| Type | Description | Example |
|------|-------------|---------|
| **Percentage** | % off order | 20% off |
| **Fixed Amount** | $ off order | $10 off |
| **Free Shipping** | Remove shipping cost | Free delivery |
| **Buy X Get Y** | BOGO deals | Buy 2 Get 1 Free |

### Create Coupon

1. Go to `/admin` → **Collections** → **Coupons**
2. Configure:

| Field | Description |
|-------|-------------|
| **Code** | Customer-entered code (SUMMER20) |
| **Type** | Percentage, fixed, shipping |
| **Value** | Discount amount |
| **Min Order** | Minimum cart value |
| **Max Discount** | Cap on discount amount |
| **Usage Limit** | Total uses allowed |
| **Per User Limit** | Uses per customer |
| **Valid From/To** | Date range |
| **Products** | Specific products only |
| **Categories** | Specific categories only |
| **New Customers** | First purchase only |

### Coupon Validation

```typescript
import { validateCoupon } from '@bunyaan/asaas/ecommerce'

const result = await validateCoupon({
  code: 'SUMMER20',
  cartTotal: 7500,
  userId: user?.id,
  items: cartItems,
})

if (result.valid) {
  console.log('Discount:', result.discount)
} else {
  console.log('Error:', result.error)
  // 'Coupon expired', 'Minimum order not met', 'Already used', etc.
}
```

### Auto-Apply Coupons

Automatically apply coupons based on conditions:

```typescript
asaasPlugin({
  ecommerce: {
    coupons: {
      autoApply: [
        {
          code: 'FREESHIP50',
          condition: (cart) => cart.total >= 5000,
          message: 'Free shipping applied!',
        },
      ],
    },
  },
})
```

---

## Refund Management

Process refunds from the admin panel.

### Refund Workflow

```
Customer requests refund
        ↓
Admin reviews request
        ↓
Approve / Partial / Reject
        ↓
Process refund via gateway
        ↓
Update order status
        ↓
Notify customer
```

### Issuing Refunds

1. Go to `/admin` → **Collections** → **Orders**
2. Find the order
3. Click **Process Refund**
4. Choose:
   - **Full Refund**: Entire order amount
   - **Partial Refund**: Specific amount
   - **Item Refund**: Specific items only
5. Add reason (optional)
6. Submit

### Refund Options

| Option | Description |
|--------|-------------|
| **Gateway Refund** | Refund via original payment method |
| **Store Credit** | Issue credit to customer account |
| **Manual** | Record external refund |

### Refund Policies

Configure refund rules:

```typescript
asaasPlugin({
  ecommerce: {
    refunds: {
      // Refund window
      windowDays: 30,
      
      // Restocking fee
      restockingFee: {
        enabled: true,
        percentage: 15,
        minDays: 14, // Apply after 14 days
      },
      
      // Non-refundable items
      excludeCategories: ['digital-downloads', 'gift-cards'],
      
      // Auto-approve under threshold
      autoApproveThreshold: 2500, // $25
    },
  },
})
```

### Programmatic Refunds

```typescript
import { processRefund } from '@bunyaan/asaas/ecommerce'

const refund = await processRefund({
  orderId: 'order_123',
  amount: 2500, // $25.00
  reason: 'Customer requested',
  items: ['item_1', 'item_2'], // Optional: specific items
  restockItems: true,
  notifyCustomer: true,
})
```

### Refund Dashboard

Track refund metrics:

```
/admin → Commerce → Refunds
```

Shows:
- Pending refund requests
- Processed refunds
- Refund rate
- Refund reasons breakdown
- Average refund amount

## Inventory

### Stock Management

- **Infinite Inventory**: Never runs out
- **Track Quantity**: Decrements on purchase
- **Low Stock Warning**: Admin notification

```typescript
// Check availability
import { isProductSellable } from '@bunyaan/asaas/ecommerce'

const canSell = isProductSellable(product)
```

## Best Practices

1. **Set prices in all currencies**: Even with auto-conversion
2. **Configure shipping zones**: Cover all target countries
3. **Test checkout flow**: Verify all payment methods
4. **Enable order notifications**: Keep customers informed
5. **Monitor inventory**: Set up low-stock alerts

## Related

- [Payments Guide](./payments.md) — Stripe modes, PayPal, Mollie setup
- [Currency Guide](./currency.md) — Multi-currency setup
- [Bookings Guide](./bookings.md) — Service-based commerce
- [Notifications Guide](./notifications.md) — Order emails
- [Plugin Ecosystem Guide](./plugins.md) — All bundled plugins

---

[← Back to Feature Guides](../README.md#-feature-guides)
