# Admin Settings Configuration

[← Back to Feature Guides](../README.md#-feature-guides)

This guide covers the essential Admin Panel settings that developers need to configure for their Asaas application. These settings control core functionality like currency, locale, theme, authentication, payments, user profiles, and notifications.

---

## Overview of Admin Globals

Asaas provides several global settings accessible from the Admin panel:

| Global | Path | Purpose |
|--------|------|---------|
| **Website Settings** | `/admin/globals/settings` | Site identity, locale, currency, page slugs, integrations |
| **Theme** | `/admin/globals/theme` | Colors, typography, fonts |
| **Payment Settings** | `/admin/globals/payment-settings` | Stripe, PayPal, Mollie, offline methods |
| **Header** | `/admin/globals/header` | Navigation, logo, CTA buttons |
| **Footer** | `/admin/globals/footer` | Footer links, social, copyright |
| **Tax Settings** | `/admin/globals/tax-settings` | Tax rates, VAT configuration |

---

## Website Settings

**Path:** Admin → Globals → Website Settings

The main configuration hub for your site.

### Identity Tab

| Field | Description | Default |
|-------|-------------|---------|
| **Logo** | Site logo (light theme) | — |
| **Dark Logo** | Logo for dark mode | — |
| **Site Name** | Displayed in header, emails, SEO | "Asaas Foundation" |
| **Favicon** | Browser tab icon (use the uploader) | — |

```typescript
// Access in code
import { getSettings } from '@bunyaan/asaas/core'

const settings = await getSettings()
console.log(settings.siteName)  // "My Store"
console.log(settings.logo)      // Media object
```

### Open Graph Tab

Default social sharing metadata:

| Field | Description |
|-------|-------------|
| **OG Image** | Default share image (1200×630px recommended) |
| **OG Title** | Default title for social shares |
| **OG Description** | Default description for social shares |

### Site Status Tab

| Field | Description | Default |
|-------|-------------|---------|
| **Maintenance Mode** | Show maintenance page to visitors | `false` |
| **Maintenance Page** | Page to display during maintenance | — |
| **Enable Analytics Dashboard** | Show analytics in admin | `true` |
| **Enable Live Visitors** | Show live visitor map | `true` |
| **Enable Gamification** | Badges, points, achievements | `true` |
| **Enable E-commerce** | Products, cart, checkout | `true` |
| **Enable Bookings** | Services, reservations | `true` |

### Page Slugs Tab

Configure URLs for special pages. This allows localization and customization of page paths.

| Setting | Default | URL |
|---------|---------|-----|
| `homeSlug` | `home` | `/` |
| `loginSlug` | `login` | `/login` |
| `registerSlug` | `register` | `/register` |
| `accountSlug` | `account` | `/account` |
| `cartSlug` | `cart` | `/cart` |
| `checkoutSlug` | `checkout` | `/checkout` |
| `bookingSlug` | `booking` | `/booking` |
| `productsSlug` | `products` | `/products` |
| `servicesSlug` | `services` | `/services` |

Access in code:

```typescript
// Client components
import { usePageUrls } from '@bunyaan/asaas/providers'

function Navigation() {
  const urls = usePageUrls()
  return <a href={urls.cart}>Cart</a>
}

// Server components
import { getPageUrls } from '@bunyaan/asaas/core'

const urls = await getPageUrls()
redirect(urls.checkout)
```

### Locales & Currencies Tab

**Languages:**
- Select enabled languages (e.g., English, Arabic, French)
- First language is the default

**Currency Settings:**

| Field | Description | Default |
|-------|-------------|---------|
| **Default Currency** | Primary store currency | `GBP` (or `ASAAS_DEFAULT_CURRENCY` env) |
| **Supported Currencies** | Currencies customers can pay in | `[GBP]` |
| **Conversion Mode** | How to convert between currencies | `manual` |
| **Rounding Mode** | Price rounding strategy | `roundTo99` |

**Conversion Modes:**

| Mode | Description |
|------|-------------|
| `manual` | Prices set manually per currency |
| `static_rates` | Fixed exchange rates you define |
| `live_api` | Auto-fetch from exchange rate API |

```typescript
// Environment variable for default currency
ASAAS_DEFAULT_CURRENCY=USD
```

### Contact Info Tab

| Field | Description |
|-------|-------------|
| **Primary Phone** | Business phone number |
| **Primary Email** | Business email |
| **WhatsApp Number** | WhatsApp contact (with country code) |
| **Physical Address** | Business address |

### Social Media Tab

Add social links that appear in the footer and throughout the site:

```json
[
  { "name": "Twitter", "url": "https://twitter.com/yourhandle", "icon": "twitter" },
  { "name": "Instagram", "url": "https://instagram.com/yourhandle", "icon": "instagram" },
  { "name": "LinkedIn", "url": "https://linkedin.com/company/yourcompany", "icon": "linkedin" }
]
```

### Google Services Tab (Admin Only)

| Field | Description |
|-------|-------------|
| **Google Analytics ID** | GA4 measurement ID (G-XXXXXXXXXX) |
| **Google Tag Manager ID** | GTM container ID (GTM-XXXXXXX) |
| **AdSense ID** | Publisher ID for ads |
| **reCAPTCHA** | Enterprise reCAPTCHA settings |
| **Cloudflare Turnstile** | Alternative CAPTCHA |

---

## Theme Settings

**Path:** Admin → Globals → Theme

### Colors

**Mode:** Choose between `preset` (pre-built themes) or `custom` (pick your own colors).

**Preset Themes:**
- `default_monochrome` — Clean black/white
- `ocean_blue` — Professional blue
- `forest_green` — Natural green
- `sunset_orange` — Warm orange
- And many more...

**Custom Colors:**

| Color | Purpose |
|-------|---------|
| **Primary** | Buttons, links, CTAs |
| **Secondary** | Secondary buttons, accents |
| **Accent** | Highlights, badges |
| **Background** | Page background |
| **Surface** | Cards, modals |
| **Text Primary** | Main text color |
| **Text Secondary** | Muted text |
| **Border** | Borders, dividers |
| **Header Bg/Text** | Header colors |
| **Footer Bg/Text** | Footer colors |

### Typography

**Font Source:** `preset` or `google`

**Preset Fonts:**
- Latin: Arial, Inter, Roboto, Poppins, etc.
- Arabic: Cairo, Almarai, Amiri, Noto Naskh Arabic, etc.

**Per-Locale Fonts:**

Configure different fonts for different languages:

```json
{
  "localeFonts": [
    { "locale": "ar", "fontSource": "preset", "presetFont": "Cairo, sans-serif" },
    { "locale": "en", "fontSource": "google", "googleFontUrl": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" }
  ]
}
```

Access theme in code:

```typescript
// Client
import { useTheme } from '@bunyaan/asaas/providers'

function MyComponent() {
  const { theme, isDark, toggleDarkMode } = useTheme()
  return <div style={{ color: theme.colors.primary }}>...</div>
}

// Server
import { getTheme } from '@bunyaan/asaas/core'

const theme = await getTheme()
```

---

## Payment Settings

**Path:** Admin → Globals → Payment Settings

> **Note:** This global is only visible to Admin users.

### Stripe Tab

| Field | Description |
|-------|-------------|
| **Enabled** | Turn Stripe payments on/off |
| **Mode** | Express (Bunyaan), Direct (your keys), or Connect (marketplace) |
| **Platform Fee %** | Fee for marketplace mode |
| **Merchant User** | User receiving payments in marketplace mode |

**Operating Modes (auto-detected):**

| Mode | Environment Variables | Use Case |
|------|----------------------|----------|
| Express | None | Quick setup via Bunyaan |
| Direct | `STRIPE_SECRET_KEY` | Your own Stripe account |
| Connect | `STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID` | Marketplace |

### PayPal Tab

| Field | Description |
|-------|-------------|
| **Enabled** | Turn PayPal on/off |
| **Client ID** | PayPal app client ID |
| **Client Secret** | PayPal app secret (admin only) |

Environment variables:
```env
NEXT_PUBLIC_PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_ENVIRONMENT=sandbox  # or 'live'
```

### Mollie Tab

| Field | Description |
|-------|-------------|
| **Enabled** | Turn Mollie on/off |
| **Mode** | Express or Direct |

### Bank Transfer Tab

| Field | Description |
|-------|-------------|
| **Enabled** | Allow bank transfers |
| **Bank Name** | Your bank's name |
| **Account Holder Name** | Name on account |
| **Account Number** | Bank account number |
| **IBAN** | International bank account number |
| **SWIFT/BIC Code** | International bank code |

### Money Transfer Tab

| Field | Description |
|-------|-------------|
| **Enabled** | Allow money transfers |
| **Service Name** | e.g., "Western Union" |
| **Instructions** | Rich text instructions |

### Cash Tab

| Field | Description |
|-------|-------------|
| **Enable Instant Cash** | Admin-only immediate payment |
| **Enable Cash on Delivery** | Customer pays on delivery |
| **COD Instructions** | Instructions shown to customer |

Access in code:

```typescript
import { getPaymentSettings } from '@bunyaan/asaas/payments'

const settings = await getPaymentSettings()
if (settings.stripe.enabled) {
  // Stripe is configured
}
```

---

## User Profiles

**Path:** Admin → Collections → Profiles

User profiles extend the base user data with additional fields:

| Field | Description | Privacy |
|-------|-------------|---------|
| **Display Name** | Public username | Public |
| **Full Name** | Real name | Public |
| **Avatar** | Profile picture | Public |
| **Bio** | About text | Public |
| **Country/City** | Location | Public |
| **Phone** | Phone number | Owner + Admin |
| **Gender** | Gender identity | Owner + Admin |
| **Date of Birth** | Birthday | Owner + Admin |
| **Occupation** | Job title | Owner + Admin |

### Extending Profiles

Add custom fields to profiles:

```typescript
// In your Payload config
import { Profiles } from '@bunyaan/asaas/collections'

export const ExtendedProfiles = {
  ...Profiles,
  fields: [
    ...Profiles.fields,
    // Add your custom fields
    {
      name: 'companyName',
      type: 'text',
      label: 'Company Name',
    },
    {
      name: 'linkedinUrl',
      type: 'text',
      label: 'LinkedIn Profile',
    },
  ],
}
```

Access profiles:

```typescript
import { getProfile, updateProfile } from '@bunyaan/asaas/accounts'

// Get current user's profile
const profile = await getProfile(userId)

// Update profile
await updateProfile(userId, {
  displayName: 'New Name',
  bio: 'Updated bio',
})
```

---

## Notification Preferences

**Path:** Admin → Collections → Notification Preferences

Each user has notification preferences controlling how they receive alerts.

### Per-Category Channels

Users can enable/disable channels per notification category:

| Category | Channels |
|----------|----------|
| **Orders** | In-App, Email, Push, SMS, WhatsApp, Telegram |
| **Bookings** | In-App, Email, Push, SMS, WhatsApp, Telegram |
| **Security** | In-App, Email, Push, SMS |
| **Marketing** | Email, Push |
| **Social** | In-App, Email, Push |
| **Gamification** | In-App, Push |
| **System** | In-App, Email |

### Quiet Hours

Users can set "Do Not Disturb" periods:

| Field | Description |
|-------|-------------|
| **Enabled** | Turn quiet hours on/off |
| **Start Hour** | When quiet hours begin (0-23) |
| **End Hour** | When quiet hours end (0-23) |
| **Timezone Offset** | User's timezone (minutes from UTC) |

### Admin Notification Settings

Admins receive notifications for certain events (configurable per admin):

- New user registration
- New order placed
- Order status changed
- New booking
- Low stock alert
- New review submitted
- Contact form submission

Access preferences:

```typescript
import { getNotificationPreferences, updateNotificationPreferences } from '@bunyaan/asaas/notifications'

// Get user's preferences
const prefs = await getNotificationPreferences(userId)

// Check if user wants email for orders
if (prefs.categories.find(c => c.category === 'orders')?.email) {
  // Send email
}

// Update preferences
await updateNotificationPreferences(userId, {
  categories: [
    { category: 'marketing', email: false, push: true },
  ],
  quietHours: {
    enabled: true,
    startHour: 22,
    endHour: 7,
  },
})
```

---

## Tax Settings

**Path:** Admin → Globals → Tax Settings

Configure tax rates and VAT settings.

| Field | Description |
|-------|-------------|
| **Enable Tax** | Calculate taxes on orders |
| **Default Rate** | Default tax percentage |
| **Tax Label** | Display label (e.g., "VAT", "Sales Tax") |
| **Tax Included in Price** | Whether displayed prices include tax |

See the [E-commerce Guide](./ecommerce.md) for detailed tax configuration.

---

## Environment Variables

Many settings can be initialized via environment variables:

```env
# Currency
ASAAS_DEFAULT_CURRENCY=USD

# Stripe
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CONNECT_CLIENT_ID=ca_...  # For marketplace

# PayPal
NEXT_PUBLIC_PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_ENVIRONMENT=live

# Mollie
MOLLIE_API_KEY=live_...

# Google Services
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=G-...
NEXT_PUBLIC_GTM_ID=GTM-...

# reCAPTCHA
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=...
RECAPTCHA_API_KEY=...
RECAPTCHA_PROJECT_ID=...

# Cloudflare Turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=...
```

---

## Initial Setup Checklist

When setting up a new Asaas application, configure these settings:

### 1. Essential (Do First)
- [ ] **Site Name** — Website Settings → Identity
- [ ] **Logo** — Website Settings → Identity
- [ ] **Default Currency** — Website Settings → Locales & Currencies
- [ ] **Languages** — Website Settings → Locales & Currencies

### 2. Branding
- [ ] **Theme Colors** — Theme → Colors
- [ ] **Fonts** — Theme → Typography
- [ ] **Favicon** — Website Settings → Identity
- [ ] **OG Image** — Website Settings → Open Graph

### 3. Contact & Social
- [ ] **Email** — Website Settings → Contact Info
- [ ] **Phone** — Website Settings → Contact Info
- [ ] **Social Links** — Website Settings → Social Media

### 4. E-commerce (if using)
- [ ] **Payment Gateway** — Payment Settings → Stripe/PayPal
- [ ] **Tax Settings** — Tax Settings
- [ ] **Supported Currencies** — Website Settings → Locales & Currencies

### 5. Analytics (optional)
- [ ] **Google Analytics** — Website Settings → Google Services
- [ ] **CAPTCHA** — Website Settings → Google Services

---

## Programmatic Access

### Reading Settings

```typescript
import { getSettings, getTheme, getPageUrls } from '@bunyaan/asaas/core'
import { getPaymentSettings } from '@bunyaan/asaas/payments'

// In a Server Component or Server Action
export async function MyPage() {
  const settings = await getSettings()
  const theme = await getTheme()
  const urls = await getPageUrls()
  const payments = await getPaymentSettings()
  
  return (
    <div>
      <h1>{settings.siteName}</h1>
      <p>Primary color: {theme.colors.custom?.primary}</p>
      <a href={urls.cart}>Go to Cart</a>
    </div>
  )
}
```

### Using Providers (Client)

```typescript
'use client'
import { useSettings, useTheme, usePageUrls, useLocale } from '@bunyaan/asaas/providers'

export function ClientComponent() {
  const { settings } = useSettings()
  const { theme, isDark, toggleDarkMode } = useTheme()
  const urls = usePageUrls()
  const { locale, setLocale, t } = useLocale()
  
  return (
    <div>
      <h1>{settings.siteName}</h1>
      <button onClick={toggleDarkMode}>
        {isDark ? 'Light Mode' : 'Dark Mode'}
      </button>
      <select value={locale} onChange={(e) => setLocale(e.target.value)}>
        <option value="en">English</option>
        <option value="ar">العربية</option>
      </select>
    </div>
  )
}
```

---

## Related Documentation

- [Themes Guide](./themes.md) — Detailed theming documentation
- [Advanced Theming](./themes-advanced.md) — Custom fonts, CSS tokens
- [Locale & i18n](./locale.md) — Multi-language setup
- [Currency Guide](./currency.md) — Currency basics
- [Multi-Currency System](./multi-currency.md) — Exchange rates, conversion
- [Authentication](./authentication.md) — Auth settings and methods
- [Payments](./payments.md) — Payment gateway configuration
- [Notifications](./notifications.md) — Notification channels and templates
- [Admin Panel](./admin-panel.md) — Dashboard customization

---

[← Back to Feature Guides](../README.md#-feature-guides)
