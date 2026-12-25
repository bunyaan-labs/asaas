# <a href="https://asaas.foundation" target="_blank" rel="noopener noreferrer"><img src="https://asaas.foundation/api/page-media/file/asaas-logo-small-1.png" alt="Asaas Foundation Logo" width="38" align="absmiddle" /></a> Asaas (أساس) Foundation

> **The modular, enterprise-ready foundation for modern web platforms on Payload CMS v3 and Next.js 16.**

# Asaas Documentation

> Build modern web applications with Asaas — a full-stack platform built on Payload CMS and Next.js.

## Core Philosophy: 100% Database-Driven Pages

**Asaas is designed so that all pages are 100% database-driven and controlled from the CMS.**

Unlike traditional Next.js apps where you create route files for each page, Asaas stores all pages in the database. The frontend uses a single catch-all route (`[...slug]`) that:

1. Looks up the requested URL in the `pages` collection
2. Fetches the page's block layout
3. Renders the blocks dynamically

This means:
- **Editors control everything** — pages, URLs, layouts, and content — without touching code
- **No deploy needed** for content changes
- **Consistent architecture** across all page types
- **Full localization support** built-in

```
┌─────────────────────────────────────────────────────────────────────┐
│                        How Asaas Routing Works                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   User visits /about                                                 │
│         ↓                                                            │
│   [...slug] catch-all route (AsaasCatchAllPage)                      │
│         ↓                                                            │
│   Query `pages` collection where slug = "about"                      │
│         ↓                                                            │
│   Fetch page document with layout (blocks array)                     │
│         ↓                                                            │
│   <RenderBlocks blocks={page.layout} />                              │
│         ↓                                                            │
│   Rendered page with all configured blocks                           │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Quick Navigation

### 🚀 Getting Started
New to Asaas? Start here.

| Guide | Description |
|-------|-------------|
| [Installation](./getting-started/01-installation.md) | Scaffold a new project |
| [Project Structure](./getting-started/02-project-structure.md) | Understand the codebase |
| [First Run](./getting-started/03-first-run.md) | Run locally & verify |
| [Deployment](./getting-started/04-deployment.md) | Deploy to production |

### 📖 Feature Guides
Learn how to integrate and customize each feature.

| Guide | Description |
|-------|-------------|
| [Themes](./guides/themes.md) | Customize colors, dark mode, design tokens |
| [Advanced Theming](./guides/themes-advanced.md) | Fonts per locale, custom presets, CSS tokens |
| [Locale & i18n](./guides/locale.md) | Multi-language, RTL support |
| [Currency](./guides/currency.md) | Multi-currency pricing basics |
| [Multi-Currency System](./guides/multi-currency.md) | Conversion modes, exchange rates, price resolution |
| [Blocks](./guides/blocks.md) | Create custom page blocks |
| [Rich Text Editor](./guides/rich-text-editor.md) | Lexical editor, custom blocks, toolbar config |
| [Pages & Routing](./guides/pages-routing.md) | CMS pages, templates, catch-all routing |
| [Plugin Ecosystem](./guides/plugins.md) | Configure bundled & third-party plugins |
| [Features & Visibility](./guides/features-visibility.md) | Toggle features, hide collections/globals/blocks |
| [Authentication](./guides/authentication.md) | Email/password, social SSO, magic link, phone, 2FA, passkeys |
| [Payments](./guides/payments.md) | Stripe Express/Direct/Connect, PayPal, Mollie, offline methods |
| [Adding Payment Adapters](./guides/adding-payment-adapters.md) | Create custom payment gateways |
| [E-commerce](./guides/ecommerce.md) | Products, variants, cart, checkout, taxes, refunds |
| [Custom Sellable Items](./guides/custom-sellable-items.md) | PayableItem interface, cart integration |
| [Bookings](./guides/bookings.md) | Services, resources, scheduling |
| [Categories & Tags](./guides/categories-tags.md) | Hierarchical categories, tags, filtering |
| [Frontend Editor](./guides/frontend-editor.md) | Inline visual editing |
| [Custom Headers & Footers](./guides/custom-headers-footers.md) | Replace default header/footer with custom components |
| [Notifications](./guides/notifications.md) | Email, SMS, push, realtime, Telegram, WhatsApp |
| [Media Storage](./guides/media-storage.md) | Uploads, S3/R2 configuration |
| [Search](./guides/search.md) | Site search & filtering |
| [Pagination & Search](./guides/pagination-and-search.md) | Paginated lists, filters, custom search |
| [Gamification](./guides/gamification.md) | Badges, points, achievements |
| [Social](./guides/social.md) | Reviews, likes, shares |
| [Marketing](./guides/marketing.md) | Newsletters, announcements, contact forms |
| [Multisites](./guides/multisites.md) | Fleet management, Hub & Spoke architecture |
| [LiveKit WebRTC & Calling](./guides/livekit.md) | Opt-in video conferencing, 1:1 calls, streaming & mobile SDK |
| [AI Copilot](./guides/ai-copilot.md) | AI integration (experimental) |
| [Admin Panel](./guides/admin-panel.md) | Dashboard widgets, bulk editor, live map, collection icons, quick stats |
| [Admin Settings](./guides/admin-settings.md) | Website settings, theme, currency, locale, payments, profiles, notifications |
| [Analytics](./guides/analytics.md) | Visitor tracking, e-commerce analytics |
| [Privacy & Compliance](./guides/privacy-compliance.md) | Cookie consent, GDPR, data handling |
| [CAPTCHA & Security](./guides/captcha-security.md) | reCAPTCHA Enterprise, Cloudflare Turnstile |
| [API Routes & Actions](./guides/api-routes.md) | REST API, webhooks, server actions |
| [Realtime Architecture](./guides/realtime.md) | WebSocket, SSE, Web Push, preferences |

### 🏥 Tutorial: Build a Clinic Website
Step-by-step guide building a complete booking website.

| Part | Topic |
|------|-------|
| [0. Overview](./tutorial/00-overview.md) | What we're building |
| [1. Setup](./tutorial/01-setup.md) | Scaffold the project |
| [2. Pages](./tutorial/02-pages.md) | Create Home, About, Contact |
| [3. Locale](./tutorial/03-locale.md) | Add EN, AR, Italian |
| [4. Currency](./tutorial/04-currency.md) | Enable GBP, USD, EUR |
| [5. Services](./tutorial/05-services.md) | Create clinic services |
| [6. Booking](./tutorial/06-booking.md) | Set up scheduling |
| [7. Payments](./tutorial/07-payments.md) | Configure Stripe |
| [8. Custom Block](./tutorial/08-custom-block.md) | Build DoctorCard block |
| [9. Auth](./tutorial/09-auth.md) | User signup & login |
| [11. Custom Booking UI](./tutorial/11-custom-booking-block.md) | Branded booking wizard |
| [12. Custom Checkout UI](./tutorial/12-custom-checkout-block.md) | Branded checkout form |
| [13. Email Templates](./tutorial/13-email-templates.md) | Customize notification emails |
| [10. Launch](./tutorial/10-launch.md) | Deploy to production |

### 📚 API Reference
Technical documentation for developers.

| Section | Description |
|---------|-------------|
| [SDK Hooks](./api/sdk-hooks.md) | `useAsaas`, `useLocale`, `useTheme`, etc. |
| [SDK Reference](./guides/sdk-reference.md) | Complete `useAsaas()`, `asaas`, `asaasServer` API reference |
| [UI Components](./api/ui-components.md) | Buttons, inputs, switchers |
| [All Blocks Reference](./api/all-blocks.md) | 50+ pre-built page blocks |
| [All Fields Reference](./api/all-fields.md) | Complete field factories reference |
| [Custom Fields](./api/custom-fields.md) | Payload field factories |
| [Server Utilities](./api/server-utilities.md) | Server-side functions |
| [Providers](./api/providers.md) | React context providers |

---

## Key Concepts

### Pages Collection

The `pages` collection stores all CMS pages:

| Field | Purpose |
|-------|---------|
| `title` | Page title (localized) |
| `slug` | URL path (e.g., `about`, `contact`) |
| `layout` | Array of blocks that compose the page |
| `meta` | SEO fields (title, description, image) |
| `status` | `published` or `draft` |

**Special slugs**: The `home` slug renders at `/` (root).

### Page Templates Collection

The `page-templates` collection provides reusable layouts for collection detail pages (products, services, posts):

| Field | Purpose |
|-------|---------|
| `title` | Template name |
| `collectionSlug` | Target collection (e.g., `products`, `services`) |
| `onSlug` | Optional: apply only to specific item slug |
| `isDefault` | Use as default template for the collection |
| `layout` | Block layout for detail pages |

**How it works:**

```
User visits /products/blue-widget
        ↓
[...slug] catch-all route
        ↓
Looks up "blue-widget" in `products` collection
        ↓
Finds page-template where collectionSlug = "products"
        ↓
Renders product data + template blocks
```

### Page Slugs (Website Settings)

Special pages (cart, checkout, login, account) have configurable URLs via **Website Settings → Page Slugs**:

| Feature | Setting | Default | URL |
|---------|---------|---------|-----|
| Cart | `cartSlug` | `cart` | `/cart` |
| Checkout | `checkoutSlug` | `checkout` | `/checkout` |
| Account | `accountSlug` | `account` | `/account` |
| Login | `loginSlug` | `login` | `/login` |
| Signup | `signupSlug` | `signup` | `/signup` |
| Booking | `bookingSlug` | `booking` | `/booking` |
| Services | `servicesSlug` | `services` | `/services` |
| Products | `productsSlug` | `products` | `/products` |
| Two-Factor | `twoFactorSlug` | `two-factor` | `/two-factor` |

**Why configurable?** Different businesses need different URLs:
- A clinic might want `/appointments` instead of `/booking`
- An Arabic site might want `/السلة` instead of `/cart`
- A multi-tenant setup might need `/store/cart`

**Access in code:**

```tsx
// Client components
import { usePageUrls } from '@bunyaan/asaas/providers'
const urls = usePageUrls()
// urls.cart, urls.checkout, urls.account, etc.

// Server components
import { getPageUrls } from '@bunyaan/asaas/core'
const urls = await getPageUrls()
```

### The seedPages Script

Asaas includes a `seedPages` function that creates essential pages with pre-configured block layouts:

```typescript
import { seedPages } from '@bunyaan/asaas/seed'

// In a seed script or migration
await seedPages(payload, {
  locale: 'en',      // Primary locale
  override: false,   // Don't overwrite existing pages
  silent: false,     // Log progress
})
```

**What it creates:**

| Page | Slug | Purpose |
|------|------|---------|
| Home | `home` | Landing page with hero, features, testimonials |
| Features | `features` | Frontend features showcase |
| Admin Features | `admin-features` | Admin panel features showcase |
| About | `about` | Company information |
| Contact | `contact` | Contact form and details |
| Cart | `cart` | Shopping cart |
| Checkout | `checkout` | Checkout flow |
| Account | `account` | User dashboard |
| Login | `login` | User login |
| Signup | `signup` | User registration |
| Services | `services` | Service listing |
| Booking | `booking` | Booking wizard |
| Products | `products` | Product listing |
| Two-Factor | `two-factor` | 2FA verification |
| Two-Factor Setup | `two-factor/setup` | 2FA setup |
| Account Security | `account/security` | Security settings |
| Forgot Password | `forgot-password` | Password reset request |
| Reset Password | `reset-password` | Password reset form |

**When to use:**

1. **New project setup** — Run once to bootstrap all essential pages
2. **After adding features** — Reseed to get new feature pages
3. **Development reset** — Recreate pages with fresh defaults

**Run via CLI:**

```bash
# Using pnpm script (if configured)
pnpm seed

# Or directly
pnpm payload run src/scripts/seed.ts
```

**Example seed script (`src/scripts/seed.ts`):**

```typescript
import { getPayload } from 'payload'
import config from '@payload-config'
import { seedPages } from '@bunyaan/asaas/seed'

async function seed() {
  const payload = await getPayload({ config })
  
  console.log('🌱 Seeding pages...')
  const result = await seedPages(payload, {
    locale: 'en',
    override: false, // Set true to overwrite existing
  })
  
  console.log(`✅ Created: ${result.created.join(', ')}`)
  console.log(`⏭️ Skipped: ${result.skipped.join(', ')}`)
  
  process.exit(0)
}

seed()
```

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────────────────┐
│                      Asaas Page Architecture                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────┐    ┌──────────────────┐    ┌────────────────┐  │
│  │                 │    │                  │    │                │  │
│  │  Pages          │    │  Page Templates  │    │  Website       │  │
│  │  Collection     │    │  Collection      │    │  Settings      │  │
│  │                 │    │                  │    │                │  │
│  │  • Home         │    │  • Products      │    │  • Page Slugs  │  │
│  │  • About        │    │  • Services      │    │  • Cart URL    │  │
│  │  • Contact      │    │  • Posts         │    │  • Login URL   │  │
│  │  • Cart         │    │  • Custom        │    │  • Account URL │  │
│  │  • Checkout     │    │                  │    │                │  │
│  │  • Account      │    │                  │    │                │  │
│  │  • Login        │    │                  │    │                │  │
│  │  • etc.         │    │                  │    │                │  │
│  │                 │    │                  │    │                │  │
│  └────────┬────────┘    └────────┬─────────┘    └───────┬────────┘  │
│           │                      │                      │           │
│           └──────────────────────┼──────────────────────┘           │
│                                  │                                   │
│                                  ▼                                   │
│                    ┌─────────────────────────┐                       │
│                    │                         │                       │
│                    │   [...slug] Catch-All   │                       │
│                    │   (AsaasCatchAllPage)   │                       │
│                    │                         │                       │
│                    └────────────┬────────────┘                       │
│                                 │                                    │
│                                 ▼                                    │
│                    ┌─────────────────────────┐                       │
│                    │                         │                       │
│                    │   <RenderBlocks />      │                       │
│                    │                         │                       │
│                    └─────────────────────────┘                       │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Need Help?

- **API Reference**: See the [API Reference](./api/README.md) for detailed SDK documentation
- **GitHub Issues**: Report bugs or request features
- **Contributing**: See the [contributor docs](/docs) for contribution guidelines
