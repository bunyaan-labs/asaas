← [Back to Documentation](../README.md)

---

# Lesson 5: Add Multiple Currencies

Let's enable GBP, USD, and EUR so patients can see prices in their preferred currency.

## Configure Currencies in Admin

1. Go to `/admin` → **Globals** → **Website Settings**
2. Click **Locales & Currencies** tab
3. Configure:
   - **Default Currency**: GBP (British Pounds)
   - **Supported Currencies**: Select GBP, USD, EUR

4. Configure **Currency Conversion Mode**:
   - **Manual**: Set prices explicitly for each currency
   - **Static Rates**: Enter exchange rates manually
   - **Live API**: Auto-fetch current rates

For this tutorial, choose **Static Rates**.

## Set Exchange Rates

If using Static Rates:

1. Scroll to **Static Exchange Rates**
2. Add rates (relative to GBP):

| Currency | Rate |
|----------|------|
| USD | 1.27 |
| EUR | 1.17 |

3. Save

## Understanding Price Storage

Prices in Asaas are stored in **smallest currency units** (pence, cents):

| Display | Stored Value | Currency |
|---------|--------------|----------|
| £50.00 | 5000 | GBP |
| $63.50 | 6350 | USD |
| €58.50 | 5850 | EUR |

The admin panel handles conversion for you — just enter the display price.

## Test Currency Display

1. Visit your clinic website
2. Find the currency selector (usually in header)
3. Switch between GBP, USD, EUR
4. Notice prices change based on:
   - Your explicit price, OR
   - Converted from default using exchange rate

## Add Currency Switcher (if not present)

If you need to add it to a custom header:

```tsx
import { CurrencyMenu } from '@bunyaan/asaas/ui'

function Header() {
  return (
    <header>
      <nav>{/* navigation */}</nav>
      <CurrencyMenu />
    </header>
  )
}
```

## Locale-Currency Pairing

You might want to suggest currencies based on language:

| Language | Suggested Currency |
|----------|-------------------|
| English | GBP |
| Arabic | USD (or local currency) |
| Italian | EUR |

This is automatic when users switch languages if they haven't manually set a currency.

## Price Display in Components

When building custom components:

```tsx
'use client'
import { useLocale } from '@bunyaan/asaas/providers'

function PriceTag({ amount }) {
  const { formatCurrency } = useLocale()
  
  // amount is in smallest units (e.g., 5000 = £50.00)
  return <span>{formatCurrency(amount)}</span>
}
```

For services and products, use the Price component:

```tsx
import { Price } from '@bunyaan/asaas/ui'

<Price amount={5000} /> {/* Shows £50.00 or equivalent */}
```

## Verify Currency Works

Test on the frontend:

1. **Default (GBP)**: Prices show as £50.00
2. **Switch to USD**: Prices show as ~$63.50
3. **Switch to EUR**: Prices show as ~€58.50

Check:
- ✅ Currency symbol displays correctly
- ✅ Conversion rates are accurate
- ✅ Selection persists across pages

## What We've Done

✅ Enabled GBP, USD, EUR currencies  
✅ Set GBP as default  
✅ Configured exchange rates  
✅ Tested currency switching  
✅ Understood price storage

## Next Step

Now let's create the clinic services that patients can book.

→ [Lesson 6: Create Services](./06-services.md)

---

← [Back to Documentation](../README.md)
