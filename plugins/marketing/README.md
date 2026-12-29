# @bunyaan/payload-marketing

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-marketing.svg)](https://www.npmjs.com/package/@bunyaan/payload-marketing)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.x](https://img.shields.io/badge/Payload%20CMS-3.x-blue.svg)](https://payloadcms.com)

A complete marketing, newsletter campaign, subscriber management, announcement bar, and promotional block engine for **Payload CMS 3.x** and **Next.js 16 (App Router)**.

---

## Features

- 📰 **Newsletter Campaigns**: Compose rich Lexical emails directly in the Payload Admin panel and dispatch to all active subscribers with one click.
- 👥 **Audience & Subscriber Segmentation**: Manage subscribers with opt-in status, category preferences (powered by `@bunyaan/payload-categorization`), and cryptographic one-click unsubscribe links.
- 📢 **Top Announcement Bar**: Schedule promotional announcement banners with active date ranges, priority levels, CTA links, and user dismiss memory.
- ⏳ **Countdown Timer**: Render highly-responsive countdown timers for product launches, sales events, or webinar start dates.
- 🧩 **Ready-to-Use Page Blocks**:
  - `SubscriptionBlock` — Email capture banner with customizable titles, descriptions, and privacy notices.
  - `AdsenseBlock` — Google AdSense integration block supporting responsive ad units and client slots.
- 🔒 **Cryptographic Unsubscribe**: Secure HMAC-SHA256 token verification for unsubscribe requests with a drop-in Next.js page component.
- 🧪 **Test Email Dispatcher**: Send sample test emails to an admin address before broadcasting to your entire list.
- 🧩 **Factory Collections & Modular Exports**: Configurable collection factories, drop-in blocks, and React client components for any Payload CMS v3 project.
- 🎁 **Vouchers / Gift Cards**: Create and manage gift card vouchers with secure code generation, partial redemption support, balance tracking, and multi-currency conversion.
- 🌐 **i18n Support**: Built-in English and Arabic translations with extensible i18n dictionary.
- ⚙️ **Configurable Collections**: Factory functions for all collections with customizable options.

---

## Installation

### Standard Installation (Without Category Segmentation)

```bash
pnpm add @bunyaan/payload-marketing lucide-react sonner react-hook-form zod
# or
npm install @bunyaan/payload-marketing lucide-react sonner react-hook-form zod
```

### With Categories (Recommended — Default Configuration)

```bash
pnpm add @bunyaan/payload-marketing @bunyaan/payload-categorization lucide-react sonner react-hook-form zod
```

> **Peer Dependencies**:
>
> - **Required peers**: `payload@^3.97.0`, `@payloadcms/plugin-ecommerce@^3.97.0`, `@payloadcms/richtext-lexical@^3.97.0`, `@payloadcms/ui@^3.97.0`, `react@^19.3.1`, `react-dom@^19.3.1` (`next@^16.5.3` optional)
> - **Standalone (no Asaas required)**: `@bunyaan/payload-marketing` works 100% independently of Asaas as long as `@payloadcms/plugin-ecommerce` is installed. When `enableCategories` is omitted, it auto-detects whether a `categories` collection exists; announcement internal links auto-filter `['pages', 'posts']` to collections actually present in your Payload config (falling back to custom URL links only).
> - **Category Peer Dependency (`@bunyaan/payload-categorization@^1.0.11`)**: Listed as optional in `peerDependenciesMeta`, but **required at runtime whenever `enableCategories: true`** so newsletters, announcements, and subscribers can attach `categoryField()` taxonomies.

---

## Quick Start

### 1. Register the Plugin in `payload.config.ts`

```typescript
import { buildConfig } from 'payload'
import { marketingPlugin } from '@bunyaan/payload-marketing'

export default buildConfig({
  // ...
  plugins: [
    marketingPlugin({
      // All options are optional with sensible defaults
      isAdmin: (user) => user?.role === 'admin',
      isEditor: (user) => ['admin', 'editor'].includes(user?.role),
    }),
  ],
})
```

This injects the following collections into your CMS:

- `newsletters` — Newsletter draft, subject, rich content, recipient filter, and dispatch button.
- `subscribers` — Email addresses, category interests, status (`active` / `unsubscribed`).
- `announcements` — Scheduled top-bar notification messages.
- `contact-media` — Media assets used in marketing blocks.
- `coupons` — Discount codes with percentage or fixed amount off.
- `vouchers` — Gift card vouchers with balance tracking and partial redemption.

And the following global:

- `marketing-settings` — Configure announcement rotation interval, discount redemption mode, voucher code length, and orders collection slug.

### 2. With Categories (Optional)

```typescript
import { buildConfig } from 'payload'
import { marketingPlugin } from '@bunyaan/payload-marketing'
import { categorizationPlugin } from '@bunyaan/payload-categorization'

export default buildConfig({
  plugins: [
    // Categorization plugin enables category-based audience segmentation
    categorizationPlugin({
      rootCategories: [
        { slug: 'newsletters', title: 'Newsletter Topics' },
        { slug: 'announcements', title: 'Announcement Categories' },
        { slug: 'subscribers', title: 'Subscriber Interests' },
      ],
    }),
    marketingPlugin({
      enableCategories: true, // Default when categorization is installed
    }),
  ],
})
```

---

## Plugin Options

```typescript
export interface MarketingPluginOptions {
  /** Disable the plugin entirely */
  disabled?: boolean

  /** Bunyaan license key (optional) */
  licenseKey?: string

  /**
   * Slug of the users collection for relationships (e.g., in contact-media).
   * @default 'users'
   */
  usersCollection?: string

  /**
   * Slug of the contacts collection for contact form submissions.
   * Set to `false` to disable contact form actions entirely.
   * @default 'contacts'
   */
  contactsCollection?: string | false

  /**
   * Static directory for uploaded contact media files.
   * @default Relative to plugin source: '../../public/media'
   */
  mediaStaticDir?: string

  /**
   * Whether to include category fields in collections (announcements, newsletters, subscribers).
   * Requires @bunyaan/payload-categorization to be installed.
   * Set to `false` to disable category fields entirely.
   * @default true (when categorization is available)
   */
  enableCategories?: boolean

  /**
   * Custom predicate to evaluate admin privileges.
   * Used by marketing collections and admin UI components.
   */
  isAdmin?: (user: any) => boolean

  /**
   * Custom predicate to evaluate editor privileges.
   * Used by marketing collections that allow editor access.
   */
  isEditor?: (user: any) => boolean

  /**
   * Optional notification integrations for email on contact replies
   * and admin alerts on new subscribers.
   */
  notifications?: {
    sendEmailNotification: (template: string, to: string, content: any) => Promise<void>
    sendEmailForAdmins: (template: string, data: any) => Promise<void>
  }

  /**
   * Optional branded email renderer for newsletters.
   * When omitted, a plain fallback template is used.
   */
  readEmailTemplate?: (args: { template: string; data: any }) => string

  /** Toggle individual collections */
  collections?: {
    announcements?: boolean
    contactMedia?: boolean
    newsletters?: boolean
    subscribers?: boolean
  }

  /** Toggle individual blocks */
  blocks?: {
    adsense?: boolean
    subscription?: boolean
  }

  /** Announcement bar customization */
  announcement?: {
    enabled?: boolean
    interval?: number
    linkRelationTo?: string[]
    component?: React.ComponentType<any>
    counterComponent?: React.ComponentType<any>
  }

  /** Component overrides */
  components?: {
    announcement?: React.ComponentType<any>
    counter?: React.ComponentType<any>
    countdown?: React.ComponentType<any>
  }
}
```

---

## Collection Factory Functions

All collections are created via factory functions, allowing full customization:

### Announcements

```typescript
import { createAnnouncementsCollection } from '@bunyaan/payload-marketing'

// With default options (categories enabled)
const Announcements = createAnnouncementsCollection()

// Without categories
const Announcements = createAnnouncementsCollection({
  enableCategories: false,
})
```

**Built-in Validations:**

- `showFrom` must not be in the past (on create, with 5-minute grace period)
- `showUntil` must be on or after `showFrom`

### Newsletters

```typescript
import { createNewslettersCollection } from '@bunyaan/payload-marketing'

const Newsletters = createNewslettersCollection({
  enableCategories: true,
})
```

### Subscribers

```typescript
import { createSubscribersCollection } from '@bunyaan/payload-marketing'

const Subscribers = createSubscribersCollection({
  enableCategories: true,
})
```

### Contact Media

```typescript
import { createContactMediaCollection } from '@bunyaan/payload-marketing'

const ContactMedia = createContactMediaCollection({
  usersCollection: 'users',
  staticDir: '../../public/media',
})
```

### Coupons

```typescript
import { createCouponsCollection, type CouponsOptions } from '@bunyaan/payload-marketing'

// Basic usage with default options
const Coupons = createCouponsCollection()

// With custom options
const Coupons = createCouponsCollection({
  usersCollection: 'customers', // For future user-specific coupons
  includeValidateEndpoint: true, // Enable POST /api/coupons/validate (default: true)
  access: {
    // Custom access control (optional)
    create: ({ req }) => req.user?.role === 'admin',
    read: ({ req }) => !!req.user,
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
})
```

**Built-in Features:**

- Percentage or fixed-amount discounts
- Start/expiry date validation
- Global usage limits with tracking
- Minimum order amount requirements
- Rate-limited validation endpoint (10 req/min)
- Atomic usage count increments (MongoDB `$inc`)

**REST API Endpoint:**

```bash
# Validate a coupon code
POST /api/coupons/validate
Content-Type: application/json
{
  "code": "SAVE20",
  "subtotal": 100.00
}

# Response
{
  "valid": true,
  "code": "SAVE20",
  "type": "percentage",
  "value": 20,
  "discountAmount": 20.00,
  "newSubtotal": 80.00
}
```

**Service Functions:**

```typescript
import {
  validateCoupon,
  incrementCouponUsage,
  normalizeCouponCode,
  calculateCouponDiscount,
} from '@bunyaan/payload-marketing'

// Validate a coupon against checkout subtotal
const result = await validateCoupon({
  payload,
  code: 'SAVE20',
  subtotal: 100.0,
})

// After successful order, increment usage count
await incrementCouponUsage({
  payload,
  couponId: result.couponId,
  // or: code: 'SAVE20'
})
```

### Vouchers (Gift Cards)

```typescript
import { createVouchersCollection } from '@bunyaan/payload-marketing'

// Default options
const Vouchers = createVouchersCollection()

// With custom users collection
const Vouchers = createVouchersCollection({
  usersCollection: 'customers',
  includeMultiCurrencyFields: true, // For fixed-price-per-currency mode
})
```

**Built-in Features:**

- Cryptographically secure 8-character codes (configurable length via Marketing Settings)
- Partial redemption with balance tracking
- Optional user assignment (exclusive, non-transferable)
- Start/expiry date validation
- Redemption history with timestamps
- Multi-currency support (manual fixed prices or automatic conversion)

---

## Vouchers / Gift Cards

The vouchers feature provides a complete gift card system with secure code generation, balance tracking, and multi-currency support.

### Creating Vouchers

Vouchers can be created via the Admin panel or programmatically:

```typescript
import { generateVoucherCode } from '@bunyaan/payload-marketing'

// Generate a secure code (uses configured length from Marketing Settings)
const code = generateVoucherCode() // e.g., "ABCD1234"

// Or with explicit length
const longCode = generateVoucherCode(12) // e.g., "ABCDEF123456"
```

### Validating Vouchers

```typescript
import { validateVoucher } from '@bunyaan/payload-marketing'

const result = await validateVoucher({
  payload,
  code: 'ABCD1234',
  subtotal: 100.0, // Cart subtotal in target currency
  targetCurrency: 'EUR', // Customer's checkout currency
  userId: 'user-123', // Optional: for user-exclusive vouchers
})

if (result.valid) {
  console.log(`Voucher applies ${result.applicableAmount} discount`)
  console.log(`New balance would be: ${result.newBalance}`)
} else {
  console.log(`Error: ${result.error}`)
}
```

### Redeeming Vouchers

After successful payment, redeem the voucher to deduct the balance:

```typescript
import { redeemVoucher } from '@bunyaan/payload-marketing'

const result = await redeemVoucher({
  payload,
  code: 'ABCD1234',
  amount: 50.0, // Amount to deduct (in checkout currency)
  currency: 'EUR', // Checkout currency
  userId: 'user-123', // Who redeemed
  orderCollection: 'orders',
  orderId: 'order-456',
})

if (result.redeemed) {
  console.log(`Previous balance: ${result.previousBalance}`)
  console.log(`New balance: ${result.newBalance}`)
}
```

### Fetching User's Vouchers

```typescript
import { getUserVouchers } from '@bunyaan/payload-marketing'

const vouchers = await getUserVouchers({
  payload,
  userId: 'user-123',
  includeUsed: false, // Exclude fully redeemed vouchers
  includeExpired: false, // Exclude expired vouchers
})
```

### Marketing Settings

Configure voucher behavior via the Marketing Settings global:

```typescript
import { getMarketingSettings } from '@bunyaan/payload-marketing'

const settings = await getMarketingSettings(payload)

// settings.announcementInterval: seconds between announcements (default: 8, min: 1)

// settings.discountRedemptionMode:
// - 'exclusive': Only coupon OR voucher allowed (default)
// - 'voucher_first': Voucher applied first, then coupon on remainder
// - 'coupon_first': Coupon applied first, then voucher on remainder

// settings.voucherCodeLength: 6-16 (default: 8)
// settings.defaultOrdersCollectionSlug: default 'orders' (from @payloadcms/plugin-ecommerce)
```

### Multi-Currency Support

Vouchers support three currency modes (configured in Website Settings):

1. **Automatic Conversion (Live API)**: Voucher values auto-convert using live exchange rates
2. **Static Rates**: Voucher values auto-convert using admin-defined rates
3. **Fixed Price Per Currency (Manual)**: Admin sets explicit values for each currency

For manual mode, the vouchers collection includes `valueInUSD`, `valueInEUR`, etc. fields.

### REST Endpoints

| Endpoint                     | Method | Description                       |
| ---------------------------- | ------ | --------------------------------- |
| `/api/vouchers/validate`     | POST   | Validate a voucher code           |
| `/api/vouchers/redeem`       | POST   | Redeem a voucher (deduct balance) |
| `/api/vouchers/user/:userId` | GET    | Get user's vouchers               |

**Rate Limiting:** 10 requests per minute per IP for validation endpoint.

---

## Components

### Add Announcement Bar to Layout

Display active site-wide announcements at the very top of your site:

```tsx
// app/(frontend)/layout.tsx
import { AnnouncementBar } from '@bunyaan/payload-marketing/client'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Shows the highest-priority active announcement */}
        <AnnouncementBar />
        <main>{children}</main>
      </body>
    </html>
  )
}
```

### Newsletter Subscription Form

#### Standalone Component:

```tsx
'use client'

import { SubscriptionForm } from '@bunyaan/payload-marketing/client'

export function FooterNewsletter() {
  return (
    <div className="p-6 bg-slate-900 text-white rounded-xl">
      <h3 className="text-xl font-bold">Stay up to date</h3>
      <p className="text-sm text-slate-400 mb-4">Get our weekly updates in your inbox.</p>
      <SubscriptionForm />
    </div>
  )
}
```

#### Using the Payload CMS Block:

```typescript
// collections/Pages.ts
import { SubscriptionBlockConfig, AdsenseBlockConfig } from '@bunyaan/payload-marketing'

export const Pages = {
  slug: 'pages',
  fields: [
    {
      name: 'layout',
      type: 'blocks',
      blocks: [
        SubscriptionBlockConfig,
        AdsenseBlockConfig,
        // ...other blocks
      ],
    },
  ],
}
```

Then render with `<SubscriptionBlock>`:

```tsx
import { SubscriptionBlock } from '@bunyaan/payload-marketing/client'

// Inside your block renderer:
if (block.blockType === 'subscription-block') {
  return <SubscriptionBlock key={block.id} {...block} />
}
```

### Countdown Timer

```tsx
'use client'

import { CountdownTimer } from '@bunyaan/payload-marketing/client'

export function FlashSale() {
  return (
    <div className="text-center py-10 bg-amber-500 text-white">
      <h2 className="text-3xl font-extrabold mb-4">Flash Sale Ends In:</h2>
      <CountdownTimer targetDate="2026-12-31T23:59:59Z" />
    </div>
  )
}
```

### Unsubscribe Route

Create a single file in your Next.js App Router for 1-click tokenized unsubscribe:

```tsx
// app/(frontend)/newsletter/unsubscribe/page.tsx
import { AsaasUnsubscribePage } from '@bunyaan/payload-marketing'

export default AsaasUnsubscribePage
```

This handles the HMAC validation, cancels the subscription in the database, and displays a user-friendly confirmation screen.

---

## Server Actions & API

Call server actions directly from client or server components:

```typescript
import {
  subscribeToNewsletter,
  sendNewsletterToSubscribers,
  sendTestNewsletter,
  addContact,
  updateContactAfterReply,
} from '@bunyaan/payload-marketing'

// 1. Subscribe a new user
const result = await subscribeToNewsletter({
  email: 'reader@example.com',
  categories: ['tech', 'design'],
})

// 2. Dispatch a newsletter to all subscribers (Admin only)
await sendNewsletterToSubscribers('newsletter-doc-id')

// 3. Send a test email to preview formatting
await sendTestNewsletter('newsletter-doc-id', 'admin@example.com')

// 4. Add a contact form submission
await addContact({
  name: 'John Doe',
  email: 'john@example.com',
  message: 'Hello!',
})
```

---

## Request-Safe Configuration Access

For serverless environments, use the request-safe helpers instead of module-level state:

```typescript
import {
  getMarketingConfig,
  getRoleChecksFromPayload,
  getNotificationsFromPayload,
  getContactsCollectionFromPayload,
} from '@bunyaan/payload-marketing'

// In a server action or API endpoint
async function myServerAction(payload: Payload) {
  // Get the full marketing config
  const config = getMarketingConfig(payload)

  // Get role check functions
  const { isAdmin, isEditor } = getRoleChecksFromPayload(payload)

  // Get notification handlers
  const notifications = getNotificationsFromPayload(payload)

  // Get configured contacts collection slug
  const contactsSlug = getContactsCollectionFromPayload(payload)
}
```

---

## Internationalization (i18n)

The plugin includes built-in translations for English and Arabic:

```typescript
import { marketingI18n } from '@bunyaan/payload-marketing'

// Access translations
const enTranslations = marketingI18n.en
const arTranslations = marketingI18n.ar

// Available keys:
// - newsletterSender.testEmails
// - newsletterSender.sendTest
// - newsletterSender.sendingTest
// - newsletterSender.confirmReady
// - newsletterSender.send
// - newsletterSender.sending
// - newsletterSender.testSuccess
// - newsletterSender.sendSuccess
// - newsletterSender.error
// - newsletterSender.noSubscribers
// - subscription.title
// - subscription.description
// - subscription.namePlaceholder
// - subscription.emailPlaceholder
// - subscription.buttonText
// - subscription.submitting
// - subscription.success
// - subscription.error
```

### Using the useLocale Hook

```tsx
'use client'

import { useLocale } from '@bunyaan/payload-marketing/client'

export function LocalizedComponent() {
  const { locale, dir, t } = useLocale()

  return (
    <div dir={dir}>
      <h2>{t('subscription.title')}</h2>
      <p>{t('subscription.description')}</p>
    </div>
  )
}
```

---

## Custom Link Field

The plugin exports a configurable link field for use in your collections:

```typescript
import { link } from '@bunyaan/payload-marketing'

// Default: links to pages and posts
const defaultLink = link()

// Custom: link to specific collections
const customLink = link({
  relationTo: ['pages', 'products', 'services'],
  required: true,
  disableLabel: false,
})
```

---

## Sub-path Exports

| Export Path                                                         | Contents                                                                                                                                                |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bunyaan/payload-marketing`                                        | Plugin factory, collection factories, voucher services (`validateVoucher`, `redeemVoucher`, `generateVoucherCode`), server actions, blocks, i18n, types |
| `@bunyaan/payload-marketing/client`                                 | React client components (`AnnouncementBar`, `CountdownTimer`, `SubscriptionBlock`, `SubscriptionForm`, `AdsenseBlock`, `AsaasUnsubscribePage`)          |
| `@bunyaan/payload-marketing/actions`                                | Server actions (`subscribeToNewsletter`, `sendNewsletterToSubscribers`, `sendTestNewsletter`, `addContact`)                                             |
| `@bunyaan/payload-marketing/options`                                | Re-export of `MarketingPluginOptions` type                                                                                                              |
| `@bunyaan/payload-marketing/admin/send-newsletter/NewsletterSender` | Admin newsletter campaign dispatcher component                                                                                                          |
| `@bunyaan/payload-marketing/admin/vouchers/VoucherCodeField`        | Admin voucher code field with auto-generate button                                                                                                      |
| `@bunyaan/payload-marketing/blocks/*`                               | Individual block configs and components (`subscription-block/*`, `adsense-block/*`)                                                                     |

---

## Migration from Previous Versions

### Deprecated APIs

The following APIs are deprecated and will be removed in a future version:

```typescript
// ❌ Deprecated: Module-level state (unsafe in serverless)
import { configureRoleChecks, getRoleChecks } from '@bunyaan/payload-marketing'

// ✅ Preferred: Request-safe helpers
import { getRoleChecksFromPayload } from '@bunyaan/payload-marketing'

// In your code:
const roleChecks = getRoleChecksFromPayload(req.payload)
```

### Collection Factories

Collections are now created via factory functions:

```typescript
// ❌ Old: Direct import
import { Announcements } from '@bunyaan/payload-marketing'

// ✅ New: Factory function (more configurable)
import { createAnnouncementsCollection } from '@bunyaan/payload-marketing'
const Announcements = createAnnouncementsCollection({ enableCategories: false })
```

---

## Security

The plugin ships with several security hardening measures out of the box.

### Rate Limiting

An in-memory sliding-window rate limiter (`src/utils/rateLimit.ts`) guards the two most exposed public surfaces:

| Endpoint / Action                     | Limit                | Scope  |
| :------------------------------------ | :------------------- | :----- |
| `subscribeToNewsletter` server action | 5 requests / minute  | Per IP |
| `POST /api/coupons/validate`          | 10 requests / minute | Per IP |
| `POST /api/vouchers/validate`         | 10 requests / minute | Per IP |
| `POST /api/vouchers/redeem`           | 10 requests / minute | Per IP |

Requests that exceed the limit receive an HTTP `429` response with a `Retry-After` header. The limiter is in-process; for strict multi-instance enforcement pair it with a shared store such as [Upstash Rate Limit](https://upstash.com/docs/oss/sdks/ts/ratelimit/overview).

### Input Validation

- **Newsletter subscribe**: email is normalised, length-capped at 254 characters, and validated against an RFC 5322 regex before any database query.
- **Contact form (`addContact`)**: all incoming data is parsed through a Zod schema (field-specific max lengths, email format). The raw object is cloned through `JSON.parse/JSON.stringify` to break any prototype chain before spreading into `payload.create()`.
- **Coupon validate endpoint**: request body is typed and validated before hitting the service layer.
- **Server URL for uploads**: `NEXT_PUBLIC_SERVER_URL` is validated via `new URL()` to ensure it is a well-formed `http:`/`https:` URL before being used in a `fetch()` call, preventing SSRF.

### HTML Sanitization

Newsletter emails built from Lexical rich text pass through two layers of sanitization before being sent:

1. **`htmlEscape(headline)`** — the subject / headline (a plain-text value) is HTML-escaped before it is interpolated into any template string.
2. **`sanitizeHtml(contentHtml)`** — the Lexical-converted body is run through an allowlist sanitizer that removes 17 dangerous block tags (`<script>`, `<style>`, `<iframe>`, `<object>`, `<svg>` …), all `on*` event handlers, and `javascript:` / `data:` / `vbscript:` URI schemes.

### Cryptographic Unsubscribe Links

Every subscriber receives a unique one-click unsubscribe URL containing an HMAC-SHA256 token signed with `NEWSLETTER_SECRET` (falls back to `PAYLOAD_SECRET`). Token verification uses `crypto.timingSafeEqual` to prevent timing-based enumeration.

```
NEWSLETTER_SECRET=your-high-entropy-secret   # add to .env
```

If this variable is absent the plugin will log a warning and fall back to `PAYLOAD_SECRET`. Always set a dedicated `NEWSLETTER_SECRET` in production.

### Cookie Consent & Region Detection

The cookie consent feature detects the visitor's privacy regulation (GDPR, CCPA, LGPD, PIPEDA) from the browser's IANA timezone string — entirely client-side. This information is used only to decide whether to show the consent banner and which categories require opt-in; it is never transmitted to or logged by the server.

---

## Privacy / GDPR

- **Subscriber data**: the `subscribers` collection stores only email, signup timestamp, and status. No tracking identifiers are set without user consent.
- **Cookie consent**: the plugin ships a fully-configurable `CookieConsentProvider` with GDPR/CCPA/LGPD/PIPEDA region detection, persistent consent storage (`SameSite=Lax; Secure`), and a cookie-cleanup helper (`clearNonEssentialCookies`) that removes analytics and marketing cookies when consent is withdrawn.
- **Unsubscribe**: the unsubscribe endpoint sets `status: 'unsubscribed'` immediately without any delay or dark-pattern confirmation screen.
- **Contact attachments**: uploaded files are stored in `contact-media` and are only accessible to the uploader or admin/editor roles.

---

## Documentation

Full documentation for marketing announcements, countdowns, and newsletters is available in the central documentation repository:

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/index.md)**
- 📢 **[5.3 Marketing, Newsletters & Announcements Guide](../../packages/create-asaas-app/template/docs/5.3-marketing-and-newsletters.md)**
- 🗂️ **[5.0 Categories & Tags System (Peer Dependency)](../../packages/create-asaas-app/template/docs/5.0-categories-and-tags.md)**
- 🏛️ **[1.1 Platform Architecture Overview](../../packages/create-asaas-app/template/docs/1.1-architecture.md)**

---

## License

MIT © [Bunyaan](https://github.com/levantX)
