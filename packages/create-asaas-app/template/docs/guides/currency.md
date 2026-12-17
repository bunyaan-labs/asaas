← [Back to Documentation](../README.md)

---

# Currency System

Configure multi-currency pricing for your Asaas store.

## Admin Configuration

Set up currencies in the admin panel:

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Locales & Currencies** tab
3. Configure:
   - **Default Currency**: Primary store currency (e.g., GBP)
   - **Supported Currencies**: Additional currencies customers can use

## Conversion Modes

| Mode | Description | Best For |
|------|-------------|----------|
| `manual` | Each product needs explicit prices per currency | Full control over pricing |
| `static_rates` | Admin sets exchange rates manually | Stable pricing |
| `live_api` | Auto-fetch rates from exchange API | Always current rates |

Configure in Website Settings → Currency Conversion Mode.

## Supported Currencies

Asaas supports 31 currencies out of the box:

| Region | Currencies |
|--------|------------|
| **Americas** | USD, CAD, BRL, MXN |
| **Europe** | EUR, GBP, CHF, SEK, NOK, RUB |
| **Middle East** | SAR, AED, KWD, QAR, BHD, OMR, JOD, EGP, MAD, DZD, IQD |
| **Asia Pacific** | JPY, CNY, INR, KRW, SGD, HKD, AUD, NZD |
| **Africa** | ZAR |

**Note**: Some currencies have different decimal places:
- **0 decimals**: JPY, KRW
- **2 decimals**: Most currencies
- **3 decimals**: KWD, BHD, OMR, JOD, IQD

## Using Currency in Code

### Currency Switcher

```tsx
import { CurrencyMenu } from '@bunyaan/asaas/ui'

<CurrencyMenu />
```

### Access Currency Context

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

function PriceDisplay({ amount }: { amount: number }) {
  const { currency, formatCurrency } = useLocale()
  
  return <span>{formatCurrency(amount)}</span>
}
```

### Display Product Prices

```tsx
import { Price } from '@bunyaan/asaas/ui'

// Automatically handles currency conversion
<Price product={product} />
```

## Pricing Products

### In Admin Panel

1. Open a Product in `/admin`
2. Scroll to **Pricing** section
3. Enter prices for each enabled currency:
   - `priceInUSD`: Price in US dollars (in cents, e.g., 2999 = $29.99)
   - `priceInGBP`: Price in British pounds (in pence)
   - etc.

### In Code (Custom Collections)

Add pricing fields to custom collections:

```typescript
import { payableFields } from '@bunyaan/asaas/fields'

const Courses = {
  slug: 'courses',
  fields: [
    { name: 'title', type: 'text' },
    ...payableFields(), // Adds all currency pricing fields
  ],
}
```

## Price Storage

Prices are stored in **smallest currency units** (cents, pence, fils):

| Currency | Stored Value | Display Value |
|----------|--------------|---------------|
| USD | 2999 | $29.99 |
| GBP | 1999 | £19.99 |
| JPY | 3000 | ¥3,000 |
| KWD | 9990 | 9.990 KD |

**Important**: Never manually convert stored prices. Use the built-in formatting functions.

## Exchange Rates

### Manual Rates

Configure in Website Settings → Static Rates:

```json
[
  { "currency": "EUR", "rate": 0.85 },
  { "currency": "SAR", "rate": 3.75 }
]
```

### Live API Rates

1. Enable `live_api` conversion mode
2. Choose provider:
   - **Frankfurter** (free, ECB rates)
   - **Open Exchange Rates** (requires API key)
   - **Exchange Rate API** (requires API key)
3. Enter API key if required

## Formatting Prices

```typescript
import { formatPrice } from '@bunyaan/asaas/utils'

// Format with currency symbol
formatPrice(2999, 'USD') // "$29.99"
formatPrice(1999, 'GBP') // "£19.99"
formatPrice(3000, 'JPY') // "¥3,000"
formatPrice(9990, 'KWD') // "9.990 KD"
```

## Best Practices

1. **Set prices in all supported currencies**: Even with auto-conversion, explicit prices ensure accuracy
2. **Use smallest units**: Store prices as integers to avoid floating-point errors
3. **Test all currencies**: Verify display and checkout work correctly
4. **Consider regional pricing**: Adjust prices for purchasing power, not just exchange rates

## Related

- [E-commerce Guide](./ecommerce.md) — Full checkout setup
- [Bookings Guide](./bookings.md) — Service pricing

---

← [Back to Documentation](../README.md)
