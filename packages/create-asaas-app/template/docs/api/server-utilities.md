← [Back to Documentation](../README.md)

---

# Server Utilities

Server-side functions from Asaas.

## Server SDK

### `asaasServer`

Main server SDK for fetching data.

```typescript
import { asaasServer } from '@bunyaan/asaas/sdk/server'
```

**Available methods:**

```typescript
// Context
const ctx = await asaasServer.context()
// { locale, currency, user }

// Header & Footer
const header = await asaasServer.header()
const footer = await asaasServer.footer()

// Settings
const settings = await asaasServer.settings()
const theme = await asaasServer.theme()
const urls = await asaasServer.urls()

// Pricing
const price = await asaasServer.pricing.getPrice(product, 'USD')

// Collections
const products = await asaasServer.products.find({ limit: 10 })
const services = await asaasServer.services.find({ limit: 10 })
const posts = await asaasServer.posts.find({ limit: 10 })

// Globals
const paymentSettings = await asaasServer.globals.paymentSettings()
const authSettings = await asaasServer.globals.authSettings()
```

---

## Locale Utilities

### `getRequestLocale()`

Get current locale from request cookies.

```typescript
import { getRequestLocale } from '@bunyaan/asaas/core'

export default async function Page() {
  const locale = await getRequestLocale() // 'en' | 'ar' | ...
  
  const page = await payload.find({
    collection: 'pages',
    locale,
  })
}
```

### `isRtlLocale()`

Check if locale is right-to-left.

```typescript
import { isRtlLocale } from '@bunyaan/asaas/core'

const isRtl = isRtlLocale('ar') // true
const isLtr = isRtlLocale('en') // false
```

**RTL locales:** `ar`, `fa`, `he`, `ur`, `arc`, `dv`, `ps`, `ku`, `ug`, `syr`, `yi`

### `getLocaleDirection()`

Get text direction for locale.

```typescript
import { getLocaleDirection } from '@bunyaan/asaas/core'

const dir = getLocaleDirection('ar') // 'rtl'
const dir2 = getLocaleDirection('en') // 'ltr'
```

---

## Pricing Utilities

### `getItemPrice()`

Get resolved price for a product or service.

```typescript
import { getItemPrice } from '@bunyaan/asaas/server'

const price = await getItemPrice({
  item: product,
  currency: 'USD',
})
// { amount: 2999, currency: 'USD', available: true }
```

### `resolvePrice()`

Resolve price with currency conversion.

```typescript
import { resolvePrice } from '@bunyaan/asaas/server'

const result = resolvePrice({
  priceInUSD: 2999,
  priceInGBP: 2399,
}, 'EUR')
// { amount: 2799, currency: 'EUR', converted: true }
```

### `formatPrice()`

Format price for display.

```typescript
import { formatPrice } from '@bunyaan/asaas/utils'

formatPrice(2999, 'USD') // "$29.99"
formatPrice(2399, 'GBP') // "£23.99"
formatPrice(3000, 'JPY') // "¥3,000"
```

### `toSmallestUnit()` / `toMajorUnit()`

Convert between currency units.

```typescript
import { toSmallestUnit, toMajorUnit } from '@bunyaan/asaas/utils'

toSmallestUnit(29.99, 'USD') // 2999
toMajorUnit(2999, 'USD')     // 29.99
```

---

## Settings Utilities

### `getAppSettings()`

Get cached app settings.

```typescript
import { getAppSettings } from '@bunyaan/asaas/core'

const settings = await getAppSettings()
// { siteName, logo, defaultCurrency, supportedCurrencies, ... }
```

### `getPageUrls()`

Get page URL mappings.

```typescript
import { getPageUrls } from '@bunyaan/asaas/core'

const urls = await getPageUrls()
// { cart: '/cart', checkout: '/checkout', account: '/account', ... }
```

### `getThemeData()`

Get theme configuration.

```typescript
import { getThemeData } from '@bunyaan/asaas/theme'

const theme = await getThemeData()
// { light: { primary, secondary, ... }, dark: { ... } }
```

---

## Header & Footer

### `getHeaderData()` / `getFooterData()`

Get navigation data.

```typescript
import { getHeaderData, getFooterData } from '@bunyaan/asaas/content'

const header = await getHeaderData()
// { logo, navLinks, ctaButton, ... }

const footer = await getFooterData()
// { links, socialLinks, copyright, ... }
```

---

## Notification Utilities

### `notify()`

Send notification across channels.

```typescript
import { notify } from '@bunyaan/asaas/notifications'

await notify({
  channel: 'email',
  to: 'user@example.com',
  subject: 'Order Confirmed',
  template: 'order-confirmation',
  data: { orderNumber: '12345' },
})
```

### `dispatchRealtime()`

Send realtime notification.

```typescript
import { dispatchRealtime } from '@bunyaan/asaas/notifications'

await dispatchRealtime({
  userId: 'user-123',
  title: 'New Message',
  message: 'You have a new booking request.',
  type: 'info',
})
```

### `sendAlertForAdmins()`

Send alert to all admins.

```typescript
import { sendAlertForAdmins } from '@bunyaan/asaas/notifications'

await sendAlertForAdmins({
  title: 'Low Stock Alert',
  message: 'Product X is running low.',
  priority: 'medium',
})
```

---

## Sitemap Utilities

### `getAsaasSitemap()` / `getAsaasRobots()`

Generate sitemap and robots.txt.

```typescript
// src/app/sitemap.ts
import { getAsaasSitemap } from '@bunyaan/asaas/sitemap'
export default getAsaasSitemap()

// src/app/robots.ts
import { getAsaasRobots } from '@bunyaan/asaas/sitemap'
export default getAsaasRobots()
```

---

## Search Utilities

### `performSearchAction()`

Execute site search.

```typescript
import { performSearchAction } from '@bunyaan/asaas/search'

const results = await performSearchAction({
  query: 'consultation',
  limit: 10,
  collections: ['services', 'posts'],
})
```

---

## Shipping Utilities

### `calculateDeliveryOptions()`

Calculate shipping options.

```typescript
import { calculateDeliveryOptions } from '@bunyaan/asaas/ecommerce'

const options = await calculateDeliveryOptions({
  country: 'GB',
  items: cartItems,
  currency: 'GBP',
})
// [{ method: 'standard', price: 500, days: 3-5 }, ...]
```

---

## Validation Utilities

### `validateUrl()`

Validate URL format.

```typescript
import { validateUrl } from '@bunyaan/asaas/core'

const isValid = validateUrl('https://example.com') // true
```

### `validateTextLength()`

Create text length validator.

```typescript
import { validateTextLength } from '@bunyaan/asaas/core'

{
  name: 'title',
  type: 'text',
  validate: validateTextLength(100, 1, 'Title'),
}
```

---

## Security Utilities

### `rateLimitAction()`

Apply rate limiting to server actions.

```typescript
import { rateLimitAction } from '@bunyaan/asaas/security'

const result = await rateLimitAction('contact-form', async () => {
  // Your action logic
})
```

### `csrfProtectedAction()`

Protect action with CSRF token.

```typescript
import { csrfProtectedAction } from '@bunyaan/asaas/security'

const result = await csrfProtectedAction(token, async () => {
  // Protected action
})
```

---

← [Back to Documentation](../README.md)
