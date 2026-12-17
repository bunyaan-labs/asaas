[← Back to Feature Guides](../README.md#-feature-guides)

---

# Multi-Currency System

Complete guide to currency configuration, conversion modes, and pricing resolution in Asaas.

---

## Overview

Asaas provides an enterprise-grade multi-currency system designed for global commerce. The system supports 31 currencies with configurable conversion modes, automatic price resolution, and proper handling of different decimal precisions.

**Key features:**
- **31 supported currencies** including Middle Eastern dinars
- **Three conversion modes**: Manual, Static Rates, Live API
- **Automatic price resolution** for products, services, and custom collections
- **Proper decimal handling** for 0, 2, and 3 decimal currencies
- **Admin-configurable** exchange rates and rounding

---

## Supported Currencies

Asaas supports 31 currencies out of the box:

### Americas
| Code | Symbol | Decimals | Name |
|------|--------|----------|------|
| USD | $ | 2 | US Dollar |
| CAD | CA$ | 2 | Canadian Dollar |
| BRL | R$ | 2 | Brazilian Real |
| MXN | MX$ | 2 | Mexican Peso |

### Europe
| Code | Symbol | Decimals | Name |
|------|--------|----------|------|
| EUR | € | 2 | Euro |
| GBP | £ | 2 | British Pound |
| CHF | CHF | 2 | Swiss Franc |
| SEK | kr | 2 | Swedish Krona |
| NOK | kr | 2 | Norwegian Krone |
| RUB | ₽ | 2 | Russian Ruble |

### Middle East
| Code | Symbol | Decimals | Name |
|------|--------|----------|------|
| SAR | ر.س | 2 | Saudi Riyal |
| AED | د.إ | 2 | UAE Dirham |
| QAR | ر.ق | 2 | Qatari Riyal |
| EGP | ج.م | 2 | Egyptian Pound |
| MAD | د.م. | 2 | Moroccan Dirham |
| DZD | د.ج | 2 | Algerian Dinar |
| **KWD** | د.ك | **3** | Kuwaiti Dinar |
| **BHD** | د.ب | **3** | Bahraini Dinar |
| **OMR** | ر.ع | **3** | Omani Rial |
| **JOD** | د.أ | **3** | Jordanian Dinar |
| **IQD** | د.ع | **3** | Iraqi Dinar |

### Asia Pacific
| Code | Symbol | Decimals | Name |
|------|--------|----------|------|
| **JPY** | ¥ | **0** | Japanese Yen |
| CNY | ¥ | 2 | Chinese Yuan |
| INR | ₹ | 2 | Indian Rupee |
| **KRW** | ₩ | **0** | South Korean Won |
| SGD | SG$ | 2 | Singapore Dollar |
| HKD | HK$ | 2 | Hong Kong Dollar |
| AUD | A$ | 2 | Australian Dollar |
| NZD | NZ$ | 2 | New Zealand Dollar |

### Africa
| Code | Symbol | Decimals | Name |
|------|--------|----------|------|
| ZAR | R | 2 | South African Rand |

---

## The Money Contract

All prices in Asaas are stored in **smallest currency units** (cents, pence, fils):

| Currency | Stored Value | Display Value | Explanation |
|----------|--------------|---------------|-------------|
| USD | 2999 | $29.99 | 2 decimals: cents |
| GBP | 1999 | £19.99 | 2 decimals: pence |
| JPY | 3000 | ¥3,000 | 0 decimals: yen |
| KWD | 39750 | 39.750 KD | 3 decimals: fils |

### Why Smallest Units?

- **No floating-point errors**: Integers are precise
- **Consistent storage**: Same logic for all currencies
- **Gateway compatibility**: Stripe, PayPal use smallest units

### Golden Rules

1. **Never double-convert**: Fields named `priceIn<CUR>` are already in smallest units
2. **Use formatting functions**: Never manually divide/multiply for display
3. **Respect decimal differences**: 0, 2, and 3 decimal currencies need different handling

---

## Currency Conversion Modes

Asaas supports three conversion modes, configured in Website Settings:

### Mode 1: Manual (Per-Currency Pricing)

**How it works:**
- Each product/service has explicit prices set for each currency
- No automatic conversion
- If a currency price isn't set, the item is unavailable in that currency

**Best for:**
- Regional pricing strategies
- Price discrimination by market
- Maximum control over pricing

**Configuration:**
```
Admin → Website Settings → Currencies → Conversion Mode → Manual
```

**Example:**
```
Product: "Premium Widget"
├── priceInUSD: 2999 ($29.99)
├── priceInGBP: 2499 (£24.99)  ← Different from USD conversion
├── priceInSAR: 9999 (99.99 SAR)  ← Regional pricing
└── priceInJPY: null  ← Not available in JPY
```

### Mode 2: Static Rates (Admin-Defined)

**How it works:**
- Admin sets exchange rates manually
- Base currency price is converted using these rates
- Rates don't change unless admin updates them

**Best for:**
- Stable pricing (no daily fluctuations)
- Predictable revenue
- Markets with volatile currencies

**Configuration:**
```
Admin → Website Settings → Currencies → Conversion Mode → Static Rates
Admin → Website Settings → Currencies → Exchange Rates
```

**Example rates:**
| Currency | Rate | Meaning |
|----------|------|---------|
| EUR | 0.85 | 1 USD = 0.85 EUR |
| GBP | 0.73 | 1 USD = 0.73 GBP |
| SAR | 3.75 | 1 USD = 3.75 SAR |
| JPY | 110 | 1 USD = 110 JPY |

**Code configuration:**
```typescript
asaasPlugin({
  currency: {
    conversionMode: 'static_rates',
    staticRates: {
      EUR: 0.85,
      GBP: 0.73,
      SAR: 3.75,
      JPY: 110,
    },
  },
})
```

### Mode 3: Live API (Automatic)

**How it works:**
- Exchange rates fetched from external API
- Automatic updates (configurable interval)
- Always current market rates

**Best for:**
- Accurate international pricing
- Markets where customers expect live rates
- High-volume international sales

**Supported providers:**
| Provider | Cost | Notes |
|----------|------|-------|
| **Frankfurter** | Free | ECB rates, 1-day delay |
| **Open Exchange Rates** | Paid | Real-time, 170+ currencies |
| **Exchange Rate API** | Freemium | Good for small sites |
| **Custom** | Varies | Your own API endpoint |

**Configuration:**
```
Admin → Website Settings → Currencies → Conversion Mode → Live API
Admin → Website Settings → Currencies → API Provider → [Select]
Admin → Website Settings → Currencies → API Key → [Enter key]
```

**Code configuration:**
```typescript
asaasPlugin({
  currency: {
    conversionMode: 'live_api',
    fxApi: {
      provider: 'open_exchange_rates',
      apiKey: process.env.OXR_API_KEY,
      cacheTtlHours: 6,
      spreadPercent: 2.0, // Add 2% markup
    },
  },
})
```

---

## Rounding Modes

Configure how converted prices are rounded:

| Mode | Description | Example |
|------|-------------|---------|
| `none` | Exact conversion | $29.99 → €25.49 |
| `roundTo99` | Psychological pricing | $29.99 → €24.99 |
| `roundTo95` | Psychological pricing | $29.99 → €24.95 |
| `nearestInteger` | Round to whole | $29.99 → €25.00 |
| `nearestUnit` | Currency-aware | ¥3,000 (no change for 0-decimal) |

**Note:** Rounding modes only apply to 2-decimal currencies. Zero-decimal (JPY, KRW) and 3-decimal (KWD, BHD) currencies are handled appropriately.

```typescript
asaasPlugin({
  currency: {
    roundingMode: 'roundTo99',
  },
})
```

---

## Admin Configuration

### Website Settings

Configure currencies in the admin panel:

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Languages & Currencies** tab
3. Configure:

| Setting | Description |
|---------|-------------|
| **Default Currency** | Base currency for the store |
| **Supported Currencies** | Currencies customers can use |
| **Conversion Mode** | Manual, Static Rates, or Live API |
| **Exchange Rates** | (For Static Rates mode) |
| **API Settings** | (For Live API mode) |
| **Rounding Mode** | How to round converted prices |
| **Spread Percent** | Markup on conversions |

### Setting Product Prices

In Manual mode, set prices for each currency:

1. Go to `/admin` → **Collections** → **Products**
2. Edit a product
3. In the **Pricing** tab:
   - Enter price in each supported currency
   - Toggle which currencies are enabled
   - Optionally set compare-at prices for discounts

**Admin displays a notice based on conversion mode:**
- **Manual mode**: "Per-currency prices are used directly"
- **Static/Live mode**: "Warning: Per-currency prices are overridden by conversion settings"

---

## Price Resolution

### How Prices Are Resolved

```
Customer selects currency (e.g., SAR)
            ↓
Check conversion mode
            ↓
┌─────────────────────────────────────────────────┐
│ Manual Mode:                                     │
│   → Look up priceInSAR                          │
│   → If not set, item unavailable                │
├─────────────────────────────────────────────────┤
│ Static/Live Mode:                               │
│   → Get base currency price (e.g., priceInUSD) │
│   → Multiply by exchange rate                   │
│   → Apply spread percentage                     │
│   → Apply rounding mode                         │
│   → Return converted price                      │
└─────────────────────────────────────────────────┘
            ↓
Return ResolvedPrice
```

### Using Price Resolution

#### Client-Side (React)

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'
import { Price } from '@bunyaan/asaas/ui'

function ProductPrice({ product }) {
  const { currency, formatCurrency } = useLocale()
  
  // Option 1: Use the Price component
  return <Price doc={product} />
  
  // Option 2: Manual formatting
  return <span>{formatCurrency(product.pricing?.price)}</span>
}
```

#### Server-Side

```typescript
import { getItemPrice, resolveItemPrice } from '@bunyaan/asaas/server'

// Automatic (uses current request currency)
const pricing = await getItemPrice(product)
console.log(pricing.formatted) // "$29.99" or "29.99 ر.س"

// Explicit target currency
const sarPrice = await getItemPrice(product, { targetCurrency: 'SAR' })

// Low-level resolver (for custom logic)
const pricing = resolveItemPrice(product, {
  targetCurrency: 'SAR',
  baseCurrency: 'USD',
  conversionMode: 'static_rates',
  rates: { SAR: 3.75 },
  roundingMode: 'roundTo99',
})
```

### ResolvedPrice Object

```typescript
interface ResolvedPrice {
  // Availability
  available: boolean
  unavailableReason?: string
  
  // Price values
  price: number              // Major units (29.99)
  priceSmallest: number      // Smallest units (2999)
  
  // Currency
  currency: string           // ISO code (USD)
  formatted: string          // Display string ($29.99)
  
  // Conversion info
  isConverted: boolean       // Was price converted?
  resolutionType: 'explicit' | 'converted' | 'base'
  
  // Discount info
  hasDiscount: boolean
  compareAtPrice?: number
  compareAtPriceSmallest?: number
  discountPercent?: number
}
```

---

## Frontend Components

### Currency Switcher

```tsx
import { CurrencyMenu } from '@bunyaan/asaas/ui'

function Header() {
  return (
    <header>
      <CurrencyMenu />
    </header>
  )
}
```

### Price Display

```tsx
import { Price } from '@bunyaan/asaas/ui'

// Basic price
<Price doc={product} />

// With compare-at price
<Price doc={product} showCompareAt />

// Different sizes
<Price doc={product} size="sm" />
<Price doc={product} size="lg" />

// Custom styling
<Price doc={product} className="text-primary font-bold" />
```

### Currency Context

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

function CurrencyInfo() {
  const {
    currency,           // Current currency code
    setCurrency,        // Change currency
    currencies,         // All supported currencies
    formatCurrency,     // Format amount
    formatNumber,       // Format number
  } = useLocale()
  
  return (
    <div>
      <p>Current: {currency}</p>
      <select onChange={(e) => setCurrency(e.target.value)}>
        {currencies.map(c => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    </div>
  )
}
```

---

## Adding Pricing to Custom Collections

Use `payableFields()` to add multi-currency pricing:

```typescript
import { payableFields } from '@bunyaan/asaas/fields'

export const Courses: CollectionConfig = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text' },
    
    // Adds all 31 currency price fields
    ...payableFields({
      defaultRequiresShipping: false,
      defaultTaxable: true,
      hasCompareAtPrice: true,
    }),
  ],
}
```

This generates:
- `priceInUSD`, `priceInUSDEnabled`, `compareAtPriceInUSD`
- `priceInGBP`, `priceInGBPEnabled`, `compareAtPriceInGBP`
- ... (all 31 currencies)
- `shippable`, `taxable` flags
- `storePrice` admin column

---

## Formatting Utilities

### Format Price

```typescript
import { formatPrice, formatPriceRange } from '@bunyaan/asaas/utils'

// Format single price
formatPrice(2999, 'USD')     // "$29.99"
formatPrice(1999, 'GBP')     // "£19.99"
formatPrice(3000, 'JPY')     // "¥3,000"
formatPrice(39750, 'KWD')    // "39.750 KD"

// Format price range
formatPriceRange(1999, 4999, 'USD')  // "$19.99 - $49.99"
```

### Currency Utilities

```typescript
import {
  getCurrencyDecimals,
  getCurrencySymbol,
  getCurrencyMeta,
  toSmallestUnit,
  fromSmallestUnit,
} from '@bunyaan/asaas/utils'

// Get decimal places
getCurrencyDecimals('USD')  // 2
getCurrencyDecimals('JPY')  // 0
getCurrencyDecimals('KWD')  // 3

// Get symbol
getCurrencySymbol('USD')    // "$"
getCurrencySymbol('SAR')    // "ر.س"

// Convert to/from smallest units
toSmallestUnit(29.99, 'USD')    // 2999
fromSmallestUnit(2999, 'USD')   // 29.99

toSmallestUnit(3000, 'JPY')     // 3000 (no change)
toSmallestUnit(39.750, 'KWD')   // 39750
```

---

## Exchange Rate Sync

For Live API mode, Asaas automatically syncs rates:

### Automatic Sync

- Runs on configurable interval (default: 6 hours)
- Caches rates to avoid excessive API calls
- Handles API failures gracefully (uses cached rates)

### Manual Sync

```typescript
import { triggerFxSyncAction } from '@bunyaan/asaas/payments'

// Trigger manual rate sync
await triggerFxSyncAction()
```

### View Current Rates

```typescript
import { getActiveRatesAction } from '@bunyaan/asaas/payments'

const rates = await getActiveRatesAction()
// { EUR: 0.85, GBP: 0.73, SAR: 3.75, ... }
```

---

## Configuration Reference

```typescript
asaasPlugin({
  // Default store currency
  defaultCurrency: 'USD',
  
  // Supported currencies for customers
  supportedCurrencies: ['USD', 'EUR', 'GBP', 'SAR', 'AED'],
  
  currency: {
    // Conversion mode
    conversionMode: 'static_rates', // 'manual' | 'static_rates' | 'live_api'
    
    // Static rates (for static_rates mode)
    staticRates: {
      EUR: 0.85,
      GBP: 0.73,
      SAR: 3.75,
    },
    
    // Live API config (for live_api mode)
    fxApi: {
      provider: 'frankfurter', // 'frankfurter' | 'open_exchange_rates' | 'exchange_rate_api' | 'custom'
      apiKey: process.env.FX_API_KEY,
      customEndpoint: 'https://your-api.com/rates', // for 'custom' provider
      cacheTtlHours: 6,
      spreadPercent: 2.0,
    },
    
    // Rounding
    roundingMode: 'roundTo99', // 'none' | 'roundTo99' | 'roundTo95' | 'nearestInteger' | 'nearestUnit'
  },
})
```

---

## Best Practices

1. **Choose the right mode**: Manual for regional pricing, Static for stability, Live for accuracy
2. **Set all currency prices in Manual mode**: Avoid unavailable items
3. **Add markup in Live mode**: Cover FX fluctuation with spreadPercent
4. **Test all currencies**: Especially 0-decimal (JPY) and 3-decimal (KWD)
5. **Use formatting utilities**: Never manually format prices
6. **Monitor exchange rates**: Review rates periodically in Static mode

## Related

- [Currency Guide](./currency.md) — Basic currency setup
- [Custom Sellable Items](./custom-sellable-items.md) — PayableItem interface
- [E-commerce Guide](./ecommerce.md) — Product pricing
- [Bookings Guide](./bookings.md) — Service pricing

---

[← Back to Feature Guides](../README.md#-feature-guides)
