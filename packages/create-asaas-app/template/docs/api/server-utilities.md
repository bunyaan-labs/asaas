← [Back to Documentation](../README.md)

---

# Server Utilities

Server-side functions for data fetching, pricing, notifications, and more. These utilities run only on the server (Server Components, API routes, Server Actions).

---

## Server SDK

### `asaasServer`

Main server SDK providing type-safe access to Asaas data and operations.

```typescript
import { asaasServer } from '@bunyaan/asaas/sdk/server'
```

#### Methods

---

#### `asaasServer.context()`

Get the current request context including locale, currency, and user.

**Returns:**
```typescript
interface RequestContext {
  locale: string          // Current locale code
  currency: string        // Current currency code
  user: User | null       // Authenticated user or null
  dir: 'ltr' | 'rtl'      // Text direction
}
```

**Example:**
```typescript
export default async function Page() {
  const ctx = await asaasServer.context()
  
  console.log(ctx.locale)   // 'en'
  console.log(ctx.currency) // 'GBP'
  console.log(ctx.user)     // { id: '...', email: '...' } or null
  console.log(ctx.dir)      // 'ltr'
}
```

---

#### `asaasServer.header()`

Get header navigation data.

**Returns:**
```typescript
interface HeaderData {
  logo: Media | null
  navLinks: NavLink[]
  ctaButton: ButtonData | null
  showLanguageSwitcher: boolean
  showCurrencyMenu: boolean
  showThemeToggle: boolean
  showSearch: boolean
}
```

**Example:**
```typescript
export default async function Header() {
  const header = await asaasServer.header()
  
  return (
    <nav>
      {header.logo && <img src={header.logo.url} alt="" />}
      {header.navLinks.map(link => (
        <a key={link.id} href={link.url}>{link.label}</a>
      ))}
    </nav>
  )
}
```

---

#### `asaasServer.footer()`

Get footer data.

**Returns:**
```typescript
interface FooterData {
  columns: FooterColumn[]
  socialLinks: SocialLink[]
  copyright: string
  legalLinks: Link[]
}
```

---

#### `asaasServer.settings()`

Get website settings.

**Returns:**
```typescript
interface AppSettings {
  siteName: string
  logo: Media | null
  favicon: Media | null
  defaultLocale: string
  supportedLocales: string[]
  defaultCurrency: string
  supportedCurrencies: string[]
  timezone: string
  contactEmail: string | null
  contactPhone: string | null
  address: string | null
  socialLinks: SocialLink[]
}
```

---

#### `asaasServer.theme()`

Get theme configuration.

**Returns:**
```typescript
interface ThemeConfig {
  light: ThemePalette
  dark: ThemePalette
  defaultMode: 'light' | 'dark' | 'system'
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full'
  fontFamily: string
}
```

---

#### `asaasServer.urls()`

Get page URL mappings.

**Returns:**
```typescript
interface PageUrls {
  home: string
  cart: string
  checkout: string
  account: string
  login: string
  signup: string
  services: string
  booking: string
  products: string
  blog: string
  contact: string
  search: string
}
```

---

#### `asaasServer.pricing.getPrice(item, currency)`

Get resolved price for an item.

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `item` | `Product \| Service` | Item with pricing fields |
| `currency` | `string` | Target currency code |

**Returns:**
```typescript
interface ResolvedPrice {
  amount: number       // Price in smallest units
  currency: string     // Currency code
  available: boolean   // Whether price is available
  converted: boolean   // Whether price was converted
  compareAt?: number   // Compare-at price (if on sale)
}
```

**Example:**
```typescript
const price = await asaasServer.pricing.getPrice(product, 'USD')

if (price.available) {
  console.log(`$${price.amount / 100}`) // "$29.99"
  if (price.compareAt) {
    console.log(`Was: $${price.compareAt / 100}`)
  }
}
```

---

#### `asaasServer.products.find(options)`

Find products with filtering and pagination.

**Parameters:**
```typescript
interface FindOptions {
  limit?: number           // Max results (default: 10)
  page?: number            // Page number (1-indexed)
  where?: WhereQuery       // Payload where query
  sort?: string            // Sort field (prefix with - for desc)
  depth?: number           // Relationship depth
}
```

**Returns:**
```typescript
interface PaginatedResult<T> {
  docs: T[]
  totalDocs: number
  totalPages: number
  page: number
  hasNextPage: boolean
  hasPrevPage: boolean
}
```

**Example:**
```typescript
const featured = await asaasServer.products.find({
  limit: 4,
  where: { featured: { equals: true } },
  sort: '-createdAt',
})
```

---

#### `asaasServer.services.find(options)`

Find services (same interface as products).

---

#### `asaasServer.posts.find(options)`

Find blog posts (same interface as products).

---

#### `asaasServer.globals.paymentSettings()`

Get payment gateway settings.

**Returns:**
```typescript
interface PaymentSettings {
  stripeEnabled: boolean
  stripePublishableKey: string | null
  paypalEnabled: boolean
  paypalClientId: string | null
  codEnabled: boolean
  enabledMethods: string[]
}
```

---

#### `asaasServer.globals.authSettings()`

Get authentication settings.

**Returns:**
```typescript
interface AuthSettings {
  allowRegistration: boolean
  requireEmailVerification: boolean
  allowGuestCheckout: boolean
  allowGuestBooking: boolean
  twoFactorEnabled: boolean
  passkeysEnabled: boolean
}
```

---

## Locale Utilities

### `getRequestLocale()`

Get current locale from request cookies/headers.

```typescript
import { getRequestLocale } from '@bunyaan/asaas/core'
```

**Returns:** `Promise<string>` - Locale code (e.g., `'en'`, `'ar'`)

**Example:**
```typescript
export default async function Page() {
  const locale = await getRequestLocale()
  
  const page = await payload.findByID({
    collection: 'pages',
    id: pageId,
    locale, // Pass to Payload for localized content
  })
}
```

**When to Use:**

Use in Server Components and Server Actions to get the current user's locale for:
- Fetching localized content from Payload
- Formatting dates and numbers
- Determining text direction

---

### `isRtlLocale(locale)`

Check if a locale uses right-to-left text direction.

```typescript
import { isRtlLocale } from '@bunyaan/asaas/core'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `locale` | `string` | Locale code to check |

**Returns:** `boolean` - `true` if RTL

**RTL Locales:** `ar`, `fa`, `he`, `ur`, `arc`, `dv`, `ps`, `ku`, `ug`, `syr`, `yi`

**Example:**
```typescript
isRtlLocale('ar') // true
isRtlLocale('en') // false
isRtlLocale('he') // true
```

---

### `getLocaleDirection(locale)`

Get text direction for a locale.

```typescript
import { getLocaleDirection } from '@bunyaan/asaas/core'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `locale` | `string` | Locale code |

**Returns:** `'ltr' | 'rtl'`

**Example:**
```typescript
getLocaleDirection('ar') // 'rtl'
getLocaleDirection('en') // 'ltr'
```

---

### `getLocaleMessages(locale)`

Get translation messages for a locale.

```typescript
import { getLocaleMessages } from '@bunyaan/asaas/core'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `locale` | `string` | Locale code |

**Returns:** `Promise<Record<string, any>>` - Nested translation object

**Example:**
```typescript
const messages = await getLocaleMessages('ar')

console.log(messages.common.search) // "بحث"
console.log(messages.booking.confirm) // "تأكيد الحجز"
```

---

## Pricing Utilities

### `getItemPrice(options)`

Get resolved price for a product or service.

```typescript
import { getItemPrice } from '@bunyaan/asaas/server'
```

**Parameters:**
```typescript
interface GetItemPriceOptions {
  item: Product | Service   // Item with pricing fields
  currency: string          // Target currency code
  quantity?: number         // Quantity for bulk pricing (default: 1)
}
```

**Returns:**
```typescript
interface ResolvedPrice {
  amount: number          // Price in smallest units (cents/pence)
  currency: string        // Currency code
  available: boolean      // Whether price is available for this currency
  converted: boolean      // Whether price was converted from another currency
  conversionRate?: number // Exchange rate used (if converted)
  compareAt?: number      // Original price (if on sale)
}
```

**Example:**
```typescript
const price = await getItemPrice({
  item: product,
  currency: 'USD',
})

if (!price.available) {
  return <p>Price not available in your currency</p>
}

const displayPrice = price.amount / 100 // Convert cents to dollars
```

---

### `resolvePrice(priceData, currency)`

Resolve multi-currency price data to a specific currency.

```typescript
import { resolvePrice } from '@bunyaan/asaas/server'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `priceData` | `object` | Object with `priceIn{CURRENCY}` fields |
| `currency` | `string` | Target currency code |

**Returns:** `ResolvedPrice` (same as above)

**Example:**
```typescript
const product = {
  priceInUSD: 2999,
  priceInGBP: 2399,
  priceInEUR: null, // Not set
}

resolvePrice(product, 'USD')
// { amount: 2999, currency: 'USD', available: true, converted: false }

resolvePrice(product, 'GBP')
// { amount: 2399, currency: 'GBP', available: true, converted: false }

resolvePrice(product, 'EUR')
// { amount: 2799, currency: 'EUR', available: true, converted: true, conversionRate: 0.93 }
```

---

### `formatPrice(amount, currency)`

Format price for display.

```typescript
import { formatPrice } from '@bunyaan/asaas/utils'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `amount` | `number` | Amount in smallest units |
| `currency` | `string` | Currency code |

**Returns:** `string` - Formatted price (e.g., "$29.99")

**Example:**
```typescript
formatPrice(2999, 'USD') // "$29.99"
formatPrice(2399, 'GBP') // "£23.99"
formatPrice(2799, 'EUR') // "€27.99"
formatPrice(3000, 'JPY') // "¥3,000" (zero-decimal currency)
formatPrice(10000, 'BHD') // "BHD 10.000" (3-decimal currency)
```

---

### `toSmallestUnit(amount, currency)`

Convert major units to smallest units.

```typescript
import { toSmallestUnit } from '@bunyaan/asaas/utils'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `amount` | `number` | Amount in major units (e.g., 29.99) |
| `currency` | `string` | Currency code |

**Returns:** `number` - Amount in smallest units (e.g., 2999)

**Example:**
```typescript
toSmallestUnit(29.99, 'USD') // 2999
toSmallestUnit(3000, 'JPY')  // 3000 (JPY has no decimals)
toSmallestUnit(10, 'BHD')    // 10000 (BHD has 3 decimals)
```

---

### `toMajorUnit(amount, currency)`

Convert smallest units to major units.

```typescript
import { toMajorUnit } from '@bunyaan/asaas/utils'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `amount` | `number` | Amount in smallest units |
| `currency` | `string` | Currency code |

**Returns:** `number` - Amount in major units

**Example:**
```typescript
toMajorUnit(2999, 'USD') // 29.99
toMajorUnit(3000, 'JPY') // 3000
toMajorUnit(10000, 'BHD') // 10
```

---

## Settings Utilities

### `getAppSettings()`

Get cached application settings.

```typescript
import { getAppSettings } from '@bunyaan/asaas/core'
```

**Returns:** `Promise<AppSettings>`

**Example:**
```typescript
const settings = await getAppSettings()

console.log(settings.siteName)           // "Bright Smile Clinic"
console.log(settings.supportedLocales)   // ['en', 'ar', 'it']
console.log(settings.supportedCurrencies) // ['GBP', 'USD', 'EUR']
```

---

### `getPageUrls()`

Get page URL mappings.

```typescript
import { getPageUrls } from '@bunyaan/asaas/core'
```

**Returns:** `Promise<PageUrls>`

**Example:**
```typescript
const urls = await getPageUrls()

// Use in server-side redirects
redirect(urls.login)
```

---

### `getThemeData()`

Get theme configuration.

```typescript
import { getThemeData } from '@bunyaan/asaas/theme'
```

**Returns:** `Promise<ThemeConfig>`

**Example:**
```typescript
const theme = await getThemeData()

// Access palette colors
console.log(theme.light.primary)  // '#3b82f6'
console.log(theme.dark.background) // '#0f172a'
```

---

### `getThemeColors()`

Get resolved theme colors for the current mode.

```typescript
import { getThemeColors } from '@bunyaan/asaas/server'
```

**Returns:** `Promise<ThemePalette>`

```typescript
interface ThemePalette {
  primary: string
  primaryForeground: string
  secondary: string
  background: string
  foreground: string
  card: string
  cardForeground: string
  muted: string
  mutedForeground: string
  border: string
  // ... etc
}
```

**When to Use:**

Use for server-rendered content that needs theme colors:
- Email templates
- PDF generation
- Open Graph images

---

### `getSiteSettings()`

Get site settings including logo and contact info.

```typescript
import { getSiteSettings } from '@bunyaan/asaas/server'
```

**Returns:**
```typescript
interface SiteSettings {
  siteName: string
  logo: Media | null
  favicon: Media | null
  address: string | null
  phone: string | null
  email: string | null
  adminEmail: string
  siteUrl: string
}
```

---

## Notification Utilities

### `sendEmail(options)`

Send an email using configured SMTP.

```typescript
import { sendEmail } from '@bunyaan/asaas/notifications'
```

**Parameters:**
```typescript
interface SendEmailOptions {
  to: string | string[]    // Recipient(s)
  subject: string          // Email subject
  html: string             // HTML body
  text?: string            // Plain text fallback
  from?: string            // Override sender
  replyTo?: string         // Reply-to address
  attachments?: Attachment[]
}
```

**Returns:** `Promise<{ success: boolean; error?: string }>`

**Example:**
```typescript
await sendEmail({
  to: 'customer@example.com',
  subject: 'Booking Confirmed',
  html: renderedEmailHtml,
})
```

---

### `notify(options)`

Send notification across multiple channels.

```typescript
import { notify } from '@bunyaan/asaas/notifications'
```

**Parameters:**
```typescript
interface NotifyOptions {
  channel: 'email' | 'sms' | 'push' | 'realtime'
  to: string               // Recipient (email, phone, userId)
  subject?: string         // For email
  template?: string        // Template name
  data?: Record<string, any> // Template data
  message?: string         // Direct message (if no template)
}
```

**Example:**
```typescript
// Using template
await notify({
  channel: 'email',
  to: 'customer@example.com',
  template: 'booking-confirmation',
  data: { booking, customer },
})

// Direct message
await notify({
  channel: 'sms',
  to: '+1234567890',
  message: 'Your appointment is confirmed for tomorrow at 10am.',
})
```

---

### `dispatchRealtime(options)`

Send realtime notification to connected user.

```typescript
import { dispatchRealtime } from '@bunyaan/asaas/notifications'
```

**Parameters:**
```typescript
interface RealtimeNotificationOptions {
  userId: string           // Target user ID
  title: string            // Notification title
  message: string          // Notification body
  type: 'info' | 'success' | 'warning' | 'error'
  action?: {               // Optional action button
    label: string
    url: string
  }
}
```

**Example:**
```typescript
await dispatchRealtime({
  userId: 'user-123',
  title: 'New Booking Request',
  message: 'You have a new booking request for tomorrow.',
  type: 'info',
  action: {
    label: 'View Booking',
    url: '/admin/collections/bookings/abc123',
  },
})
```

---

### `sendAlertForAdmins(options)`

Send alert to all admin users.

```typescript
import { sendAlertForAdmins } from '@bunyaan/asaas/notifications'
```

**Parameters:**
```typescript
interface AdminAlertOptions {
  title: string
  message: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  channel?: 'email' | 'realtime' | 'both' // default: 'both'
}
```

**Example:**
```typescript
await sendAlertForAdmins({
  title: 'Low Stock Alert',
  message: 'Product "Widget X" has only 5 items remaining.',
  priority: 'medium',
})
```

---

## Search Utilities

### `performSearchAction(options)`

Execute site-wide search.

```typescript
import { performSearchAction } from '@bunyaan/asaas/search'
```

**Parameters:**
```typescript
interface SearchOptions {
  query: string            // Search query
  limit?: number           // Max results (default: 10)
  collections?: string[]   // Collections to search
  locale?: string          // Locale for results
}
```

**Returns:**
```typescript
interface SearchResults {
  results: SearchResult[]
  total: number
  query: string
}

interface SearchResult {
  id: string
  title: string
  excerpt?: string
  url: string
  type: 'page' | 'service' | 'product' | 'post'
  image?: Media
  score: number
}
```

**Example:**
```typescript
const results = await performSearchAction({
  query: 'consultation',
  limit: 5,
  collections: ['services', 'posts'],
})
```

---

## Sitemap Utilities

### `getAsaasSitemap()`

Generate sitemap for the site.

```typescript
// src/app/sitemap.ts
import { getAsaasSitemap } from '@bunyaan/asaas/sitemap'

export default getAsaasSitemap()
```

---

### `getAsaasRobots()`

Generate robots.txt.

```typescript
// src/app/robots.ts
import { getAsaasRobots } from '@bunyaan/asaas/sitemap'

export default getAsaasRobots()
```

---

## Security Utilities

### `rateLimitAction(key, action)`

Apply rate limiting to server actions.

```typescript
import { rateLimitAction } from '@bunyaan/asaas/security'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `key` | `string` | Unique key for this action type |
| `action` | `() => Promise<T>` | Action to execute |

**Returns:** `Promise<T>` - Action result

**Throws:** Error if rate limit exceeded

**Example:**
```typescript
export async function submitContactForm(data: FormData) {
  return rateLimitAction('contact-form', async () => {
    // Your form handling logic
    // Rate limited to prevent spam
  })
}
```

---

### `csrfProtectedAction(token, action)`

Protect server action with CSRF validation.

```typescript
import { csrfProtectedAction } from '@bunyaan/asaas/security'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `token` | `string` | CSRF token from request |
| `action` | `() => Promise<T>` | Protected action |

**Returns:** `Promise<T>` - Action result

**Throws:** Error if CSRF token invalid

---

## Validation Utilities

### `validateUrl(url)`

Validate URL format.

```typescript
import { validateUrl } from '@bunyaan/asaas/core'
```

**Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `url` | `string` | URL to validate |

**Returns:** `boolean`

**Example:**
```typescript
validateUrl('https://example.com')     // true
validateUrl('not-a-url')               // false
validateUrl('http://localhost:3000')   // true
```

---

### `validateTextLength(maxLength, minLength?, fieldName?)`

Create a text length validator for Payload fields.

```typescript
import { validateTextLength } from '@bunyaan/asaas/core'
```

**Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `maxLength` | `number` | — | Maximum characters |
| `minLength` | `number` | `0` | Minimum characters |
| `fieldName` | `string` | `'Field'` | Field name for errors |

**Returns:** Payload validation function

**Example:**
```typescript
{
  name: 'title',
  type: 'text',
  validate: validateTextLength(100, 1, 'Title'),
  // Error: "Title must be between 1 and 100 characters"
}
```

---

← [Back to Documentation](../README.md)
