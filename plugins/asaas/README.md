# @bunyaan/asaas

[![npm version](https://img.shields.io/npm/v/@bunyaan/asaas.svg)](https://www.npmjs.com/package/@bunyaan/asaas)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.97](https://img.shields.io/badge/Payload%20CMS-3.97-black.svg)](https://payloadcms.com)
[![Next.js 16](https://img.shields.io/badge/Next.js-16%20App%20Router-black.svg)](https://nextjs.org)

The master full-stack platform plugin for **Payload CMS 3.x** and **Next.js 16 (App Router)**.

`@bunyaan/asaas` equips a Payload CMS application with database-driven pages and zero-boilerplate catch-all routing, multi-currency eCommerce with unified pricing across products and services, multi-gateway payments, service reservations and booking schedules, product variations with visual swatches, authentication and role-based access control, dynamic light/dark theming, privacy-first analytics, reusable schema field builders, custom admin views, and unified configuration controls over bundled official, third-party, and `@bunyaan/*` plugins.

---

## Table of Contents

1. [Core Capabilities](#core-capabilities)
2. [Bundled Ecosystem Plugins](#bundled-ecosystem-plugins)
3. [Installation & Quick Start](#installation--quick-start)
4. [Configuration & Customization (`asaasPlugin`)](#configuration--customization-asaasplugin)
5. [Collections, Globals, Blocks & UI Primitives](#collections-globals-blocks--ui-primitives)
6. [Subpath Exports Reference](#subpath-exports-reference)
7. [Documentation](#documentation)
8. [License](#license)

---

## Core Capabilities

- **CMS Pages & Zero-Boilerplate Catch-All Routing**: Universal Next.js `[...slug]` router (`AsaasCatchAllPage`), `AsaasLayout`, `AsaasProviders`, hierarchical breadcrumbs, XML sitemaps, and dynamic prefix routing driven from `Website Settings`.
- **Multi-Currency Money Contract & eCommerce**: Integer minor-unit catalog pricing with unified canonical triad (`priceInUSD`, `priceInSAR`, `priceInAED`) across products, variants, and services, 31 registered ISO 4217 currencies, manual/static/live FX conversion modes, shipping zones with country flags, product variations with visual swatches (color/pill/image), aggregated step-by-step variant selector, variant inventory aggregation, checkout validation, and polymorphic `payableFields` for custom sellable collections.
- **Payment Gateway Adapter Registry**: Stripe (Direct, Connect, Elements, Apple/Google Pay), PayPal, Mollie, Cash / Cash on Delivery, Bank Transfer, Money Transfer, transaction ledger, subscriptions, and refund workflows.
- **Reservations & Bookings Engine**: Service catalog, specialist availability, unified buffer scheduling formula (prep before & turnover after), dynamic time-range slot picker (`09:15 - 10:15`), smart practitioner load balancing for "Any Specialist", appointment booking wizard, calendar admin view, and hold tokens.
- **Accounts, Auth & Security**: Better Auth sessions, OAuth/passkeys/2FA support, `admin` / `editor` / `member` + custom roles, forbidden usernames protection, rate limiting, and CAPTCHA integrations.
- **Dynamic Theme & Internationalization**: 8-color semantic light/dark palettes, dedicated header/footer color slots, automatic contrast utilities, Google Fonts, EN/AR UI & content locales, and CSS logical property styling.
- **Admin Panel & Media Hub**: Custom dashboard quick actions/stats widgets, role-based visibility predicates (`adminVisibility`), CSS-mask collection icons, centralized `MediaHub`, and live file preview cells (`MediaPreviewCell`, `MediaFileCell`, `OfficeDocumentViewer`, `TextCodeViewer`).

---

## Bundled Ecosystem Plugins

`@bunyaan/asaas` declares the following Payload, `@bunyaan/*`, and third-party plugins as direct dependencies and wires them automatically inside `asaasPlugin({ plugins: { ... } })`:

| Category                           | Included Packages                                                                                                                                                                                                                                                                                                                                   |
| :--------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Official Payload Plugins**       | `@payloadcms/plugin-ecommerce@^3.97.0`, `@payloadcms/plugin-stripe@^3.97.0`, `@payloadcms/plugin-search@3.97.0`, `@payloadcms/plugin-seo@3.97.0`, `@payloadcms/plugin-nested-docs@3.97.0`, `@payloadcms/plugin-redirects@3.97.0`, `@payloadcms/plugin-form-builder@3.97.0`, `@payloadcms/storage-s3@^3.97.0`, `@payloadcms/richtext-lexical@3.97.0` |
| **Companion `@bunyaan/*` Plugins** | `@bunyaan/payload-categorization`, `@bunyaan/payload-frontend-editor`, `@bunyaan/payload-gamifications`, `@bunyaan/payload-marketing`, `@bunyaan/payload-social`, `@bunyaan/payload-realtime`, `@bunyaan/payload-multisites` _(opt-in)_, `@bunyaan/payload-ai`                                                                                      |
| **Third-Party Integrations**       | `@delmaredigital/payload-better-auth@^0.15.1`, `payload-reserve@^4.4.3`, `payload-plugin-related-items@^1.0.5`                                                                                                                                                                                                                                      |

---

## Installation & Quick Start

### System Requirements

| Dependency  | Required Version | Notes                                                        |
| :---------- | :--------------- | :----------------------------------------------------------- |
| **Node.js** | `>= 22.23.5`     | LTS recommended                                              |
| **pnpm**    | `>= 10.0.0`      | Recommended (npm/yarn/bun also supported)                    |
| **MongoDB** | `>= 7.0`         | Required with Mongoose 9.x (`@payloadcms/db-mongodb@3.97.0`) |

> Payload CMS 3.97.0 bundles Mongoose 9.x which requires MongoDB 7.0+. For PostgreSQL, use `@payloadcms/db-postgres` instead.

### Option 1: Scaffold a New App (Recommended)

```bash
pnpm create @bunyaan/asaas-app my-app
```

### Option 2: Install into an Existing Payload CMS v3 + Next.js 16 Project

```bash
pnpm add @bunyaan/asaas payload@3.97.0 @payloadcms/next@3.97.0 @payloadcms/ui@3.97.0 @payloadcms/db-mongodb@3.97.0 @payloadcms/email-nodemailer@^3.97.0 @payloadcms/richtext-lexical@3.97.0 next@16.5.3 react@19.3.1 react-dom@19.3.1 sharp nodemailer
```

#### Peer Dependencies (`plugins/asaas/package.json`)

- `payload@^3.97.0`
- `@payloadcms/ui@^3.97.0`
- `next@^16.5.3`
- `react@^19.3.1`
- `react-dom@^19.3.1`

### 1. Configure `next.config.ts`

```typescript
import type { NextConfig } from 'next'
import { withPayload } from '@payloadcms/next/withPayload'

const nextConfig: NextConfig = {
  transpilePackages: ['@bunyaan/asaas'],
  images: {
    localPatterns: [{ pathname: '/**' }],
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
}

export default withPayload(nextConfig)
```

### 2. Import Styles (`globals.css` & `postcss.config.mjs`)

```css
/* src/app/(frontend)/globals.css */
@import 'tailwindcss';
@import '@bunyaan/asaas/globals.css';
```

### 3. Register `asaasPlugin` in `src/payload.config.ts`

```typescript
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { asaasPlugin } from '@bunyaan/asaas'
import { getServerSideURL } from '@bunyaan/asaas/utils'

export default buildConfig({
  db: mongooseAdapter({ url: process.env.DATABASE_URL || '' }),
  email: nodemailerAdapter({
    defaultFromAddress: process.env.SMTP_FROM_EMAIL || 'noreply@example.com',
    defaultFromName: process.env.SMTP_FROM_NAME || 'My App',
  }),
  plugins: [
    asaasPlugin({
      defaultCurrency: 'GBP',
      isAdmin: (user) => user?.role === 'admin',
      isEditor: (user) => user?.role === 'editor' || user?.role === 'admin',
      isMember: (user) => user?.role === 'member',
      modules: {
        payments: true,
        ecommerce: true,
        reservations: true,
        analytics: true,
        content: true,
        theme: true,
      },
    }),
  ],
  cors: [getServerSideURL()].filter(Boolean),
})
```

### 4. Wire Better Auth, Proxy & App Router Catch-All Views

- **Better Auth Route (`src/app/api/auth/[...all]/route.ts`)**: Delegate `GET` and `POST` to `payload.betterAuth.handler(request)`.
- **Next.js Proxy (`src/proxy.ts`)**: Export `asaasProxy` (or compose with `withAsaasProxy`) and `asaasProxyConfig` from `@bunyaan/asaas/proxy` for maintenance-mode gating and admin thumbnail rewrites.
- **Root Layout (`src/app/(frontend)/layout.tsx`)**: Wrap children in `<AsaasProviders>` and `<AsaasLayout>` from `@bunyaan/asaas/views`.
- **Catch-All Route (`src/app/(frontend)/[...slug]/page.tsx`)**:

```tsx
import {
  AsaasCatchAllPage,
  asaasCatchAllGenerateMetadata as generateMetadata,
  asaasCatchAllGenerateStaticParams as generateStaticParams,
} from '@bunyaan/asaas/views'

export default AsaasCatchAllPage
export { generateMetadata, generateStaticParams }
```

- **Generate Payload Artifacts**:

```bash
pnpm payload generate:importmap
pnpm payload generate:types
```

---

## Frontend UI & Page Architecture Principles

Every built-in and custom frontend feature in **`@bunyaan/asaas`** follows a strict set of architectural principles designed for human developers and AI coding assistants:

1. **Dynamic CMS Pages (`pages` & `page-templates`)**: All pages are dynamic CMS documents stored in `pages` (standalone and portal routes) or `page-templates` (collection detail views) served via `AsaasCatchAllPage`. Never build hardcoded Next.js page chrome unless a specialized route genuinely requires the App Router escape hatch.
2. **Every Frontend UI Is a Payload Block**: All frontend UI must be packaged as a modular Payload Block (`config.ts`, `config.locales.ts`, React component) rendered via `<RenderBlocks>`.
3. **Complete Backend Decoupling**: Frontend block components must stay completely decoupled from backend internals — never import `payload`, `@payload-config`, DB clients, `@delmaredigital/payload-better-auth`, or `'only-server'` services inside client blocks. Communicate through HTTP endpoints (`/api/*`, Better Auth client helpers) or Next.js `'use server'` Server Actions plus React context hooks.
4. **Use Asaas Basic UI Components (`@bunyaan/asaas/ui`)**: Always build forms, buttons, inputs, dialogs, media, and copy with Asaas UI primitives (`<AsaasButton>`, `<AsaasInput>`, `<AsaasField>`, `<AsaasFieldLabel>`, `<AsaasFieldDescription>`, `<AsaasFieldError>`, `<AsaasSelect>`, `<AsaasModal>`, `<MediaRenderer>`, `<MultilineText>`, `<Price>`, `<CountryFlag>`, `<AsaasIcon>`).
5. **Asaas Theme System (Light & Dark Modes + Semantic Colors)**: Implement both light and dark modes (`[data-theme='dark']`, `useTheme()`) strictly with semantic design tokens (`bg-background`, `bg-surface` / `theme-alt-bg`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `bg-destructive`) — zero hardcoded light-only palette colors.
6. **Locale System, LTR/RTL & Responsiveness**: Localize schema labels/defaults in `config.locales.ts` and fields with `localized: true`, consume `useLocale()` (`t`, `dir`, `locale`) and `getRequestLocale()`, apply `dir={dir}` with logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`; preserve `dir="ltr"` only on numeric OTP/code inputs), and ensure mobile-first responsiveness.
7. **Frontend-Editor Custom Fields & Components**: Use `editableImageField({ relationTo: 'page-media' })` and `<EditableText>` (`multiline` for textareas), `<EditableImage>`, `<MediaRenderer editable={...}>`, `<EditableBackground>`, and `useFrontendEdit()` from `@bunyaan/payload-frontend-editor` (`@bunyaan/asaas/frontend-editor`) so authorized admins/editors can edit copy and media inline.
8. **Reuse Asaas Custom Fields, Utils & Hooks**: Leverage `@bunyaan/asaas/fields` (`buttonField`, `link`, `linkGroup`, `iconField`, `pasteTextField`, `colourPickerField`, `countryField`, `currencyField`, `phoneField`, `telephoneField`, `seoTab`), hooks (`usePageUrls`, `useOptionalPageUrls`, `usePageDocument`, `useRedirectAfterLogin`, `useAuthSettings`, `useAppSettings`), and utilities (`resolveLink`, `resolveButtonFieldProps`, `resolveAuthErrorMessage`, `isSafeInternalRedirectPath`).
9. **Feature-Specific Dynamic Pages (`Website Settings` Slugs + `seedPages`)**: Whenever a feature introduces a dedicated route (such as `two-factor`, `two-factor/setup`, `account/security`, `forgot-password`, `password-reset`), register its configurable slug field in **Website Settings** (`twoFactorSlug`, `twoFactorSetupSlug`, `securitySlug`, etc.), expose it on `PageUrls` (`pageUrls.service.ts` / `usePageUrls()`), and seed + sync the CMS page in `seedPages.ts` and `migratePages.ts`.
10. **Code-Level Block Hiding & Custom Block Extensibility**: Every block can be hidden via code (`asaasPlugin({ hideBlocks })`, `hideBlock('slug')`, `extendAsaasPlugin({ hiddenBlocks })`) across both `pages` and `page-templates` (`resolvePageBlocks()`), and developers can easily register or override blocks (`extraBlocks`, `blocks`, `registerBlock()`, `registerBlockComponents()`, `extendAsaasPlugin({ blocks, components })`, `<RenderBlocks components={...} />`).

> See **[2.0 CMS Pages & Routing](../../packages/create-asaas-app/template/docs/guides/pages-routing.md)**, **[2.8 Block Development Guide](../../packages/create-asaas-app/template/docs/guides/blocks.md)**, and **[.agents/AGENTS.md](../../packages/create-asaas-app/template/.agents/AGENTS.md)** for full implementation templates and checklists.

---

## Database-Driven Page Architecture

**Asaas is designed so that all pages are 100% database-driven and controlled from the CMS.**

Unlike traditional Next.js applications where you create route files (`pages/about.tsx` or `app/about/page.tsx`) for each page, Asaas stores all pages as documents in the database. The frontend uses a single catch-all route (`[...slug]`) that dynamically renders any page based on its database content.

### How It Works

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Asaas Page Routing Flow                       │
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

**Benefits:**

- **Editors control everything** — pages, URLs, layouts, and content — without touching code
- **No deploy needed** for content changes
- **Consistent architecture** across all page types
- **Full localization support** built-in
- **SEO fields** managed per-page in the admin panel

### The `pages` Collection

All standalone CMS pages are stored in the `pages` collection:

| Field     | Purpose                                                |
| --------- | ------------------------------------------------------ |
| `title`   | Page title (localized)                                 |
| `slug`    | URL path (e.g., `about`, `contact`, `services/dental`) |
| `layout`  | Array of blocks that compose the page content          |
| `meta`    | SEO fields (title, description, image)                 |
| `_status` | `published` or `draft`                                 |

**Special slugs:**

- `home` — Renders at `/` (site root)
- Nested slugs like `services/dental` create hierarchical URLs

### The `page-templates` Collection

For collection detail pages (individual products, services, posts), Asaas uses `page-templates`:

| Field            | Purpose                                             |
| ---------------- | --------------------------------------------------- |
| `title`          | Template name (admin reference)                     |
| `collectionSlug` | Target collection (`products`, `services`, `posts`) |
| `onSlug`         | Optional: apply only to a specific item slug        |
| `isDefault`      | Use as the default template for the collection      |
| `layout`         | Block layout for detail pages                       |

**Example flow:**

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

### Page Slugs Configuration (Website Settings)

Special feature pages (cart, checkout, login, account) have configurable URLs via **Admin → Website Settings → Page Slugs**:

| Feature         | Setting              | Default           | URL                |
| --------------- | -------------------- | ----------------- | ------------------ |
| Cart            | `cartSlug`           | `cart`            | `/cart`            |
| Checkout        | `checkoutSlug`       | `checkout`        | `/checkout`        |
| Account         | `accountSlug`        | `account`         | `/account`         |
| Login           | `loginSlug`          | `login`           | `/login`           |
| Signup          | `signupSlug`         | `signup`          | `/signup`          |
| Booking         | `bookingSlug`        | `booking`         | `/booking`         |
| Services        | `servicesSlug`       | `services`        | `/services`        |
| Products        | `productsSlug`       | `products`        | `/products`        |
| Two-Factor      | `twoFactorSlug`      | `two-factor`      | `/two-factor`      |
| Forgot Password | `forgotPasswordSlug` | `forgot-password` | `/forgot-password` |

**Why configurable?**

- A clinic might want `/appointments` instead of `/booking`
- An Arabic site might want `/السلة` instead of `/cart`
- A multi-tenant setup might need `/store/cart`

**Access in code:**

```tsx
// Client components
import { usePageUrls } from '@bunyaan/asaas/views'

function MyComponent() {
  const urls = usePageUrls()
  return <a href={urls.cart}>View Cart ({urls.checkout})</a>
}

// Server components / actions
import { getPageUrls } from '@bunyaan/asaas/core'

async function ServerComponent() {
  const urls = await getPageUrls()
  // urls.cart, urls.checkout, urls.account, etc.
}
```

### The `seedPages` Script

Asaas includes a `seedPages` function that creates essential pages with pre-configured block layouts:

```typescript
import { seedPages } from '@bunyaan/asaas/seed'

// In a seed script or migration
await seedPages(payload, {
  locale: 'en', // Primary locale
  override: false, // Don't overwrite existing pages
  silent: false, // Log progress
})
```

**What it creates:**

- Home, About, Contact, Features pages
- Cart, Checkout, Account, Login, Signup pages
- Services, Booking, Products pages
- Two-Factor, Two-Factor Setup, Account Security pages
- Forgot Password, Reset Password pages

**When to use:**

1. **New project setup** — Run once to bootstrap all essential pages
2. **After adding features** — Reseed to get new feature pages
3. **Development reset** — Recreate pages with fresh defaults

**Run via CLI:**

```bash
# Using pnpm script (if configured in package.json)
pnpm seed

# Or run the seed script directly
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

## Bundled Plugin Ecosystem

`@bunyaan/asaas` bundles and pre-configures a comprehensive ecosystem of plugins organized into four categories:

### Official Payload Plugins

| Plugin        | Package                            | Purpose                              |
| ------------- | ---------------------------------- | ------------------------------------ |
| SEO           | `@payloadcms/plugin-seo`           | Meta tags, OG images, canonical URLs |
| Redirects     | `@payloadcms/plugin-redirects`     | URL redirect management              |
| Nested Docs   | `@payloadcms/plugin-nested-docs`   | Hierarchical documents, breadcrumbs  |
| Form Builder  | `@payloadcms/plugin-form-builder`  | Dynamic form creation                |
| Search        | `@payloadcms/plugin-search`        | Full-text search indexing            |
| S3 Storage    | `@payloadcms/storage-s3`           | S3/R2 file uploads                   |
| Stripe        | `@payloadcms/plugin-stripe`        | Stripe payment integration           |
| eCommerce     | `@payloadcms/plugin-ecommerce`     | Products, variants, orders, carts    |
| Import/Export | `@payloadcms/plugin-import-export` | CSV/JSON data import/export          |
| Sentry        | `@payloadcms/plugin-sentry`        | Error tracking                       |
| MCP           | `@payloadcms/plugin-mcp`           | AI Model Context Protocol            |

### Third-Party Plugins

| Plugin        | Package                               | Purpose                        |
| ------------- | ------------------------------------- | ------------------------------ |
| Better Auth   | `@delmaredigital/payload-better-auth` | OAuth, passkeys, 2FA, sessions |
| Reserve       | `payload-reserve`                     | Service booking & scheduling   |
| Related Items | `payload-plugin-related-items`        | Content similarity suggestions |

### Bunyaan Ecosystem Plugins (`@bunyaan/*`)

| Plugin          | Package                            | Purpose                             |
| --------------- | ---------------------------------- | ----------------------------------- |
| Categorization  | `@bunyaan/payload-categorization`  | Hierarchical categories & tags      |
| Frontend Editor | `@bunyaan/payload-frontend-editor` | Inline visual editing               |
| Gamification    | `@bunyaan/payload-gamification`    | Badges, points, achievements        |
| Marketing       | `@bunyaan/payload-marketing`       | Newsletters, announcements          |
| Social          | `@bunyaan/payload-social`          | Likes, ratings, reviews, shares     |
| Realtime        | `@bunyaan/payload-realtime`        | WebSocket events                    |
| AI              | `@bunyaan/payload-ai`              | AI content generation               |
| Multisites      | `@bunyaan/payload-multisites`      | Multi-tenant fleet control (opt-in) |

### Plugin Configuration Paradigms

All plugins support three configuration approaches:

```typescript
asaasPlugin({
  plugins: {
    // 1. Disable entirely
    sentry: false,

    // 2. Partial override (deep-merged with defaults)
    seo: {
      generateTitle: ({ doc }) => `${doc.title} | My Site`,
    },

    // 3. Transform callback (full control)
    social: (defaults) => ({
      ...defaults,
      collections: {
        ...defaults.collections,
        courses: { likes: true, ratings: true, reviews: true },
      },
    }),

    // Add custom plugins
    additional: [myCustomPlugin()],
  },
})
```

> See **[Plugin Ecosystem Guide](../../packages/create-asaas-app/template/docs/guides/plugins.md)** for detailed configuration options for each plugin.

---

## Configuration & Customization (`asaasPlugin`)

`AsaasPluginOptions` (`plugins/asaas/src/export/index.ts`) exposes declarative overrides so downstream applications never fork core plugin code:

### 1. Subsystems, Commerce & Payable Collections

| Option                     | Purpose                                                                                                      |
| :------------------------- | :----------------------------------------------------------------------------------------------------------- |
| `defaultCurrency`          | Primary ISO 4217 currency code at startup (overridable in `Website Settings`)                                |
| `modules`                  | Toggle or configure `payments`, `analytics`, `reservations`, `ecommerce`, `accounts`, `content`, and `theme` |
| `ecommerceCollectionOrder` | Custom sidebar/dashboard ordering (`['products', 'orders', 'carts', 'variant-types', 'shipping-zones']`)     |
| `payable`                  | Register custom sellable collections (`courses`, `events`, etc.) into checkout validation and fulfillment    |

### 2. Collections, Globals, Fields & Blocks Customization

| Option                                                                                       | Purpose                                                                                                                                                                                                                               |
| :------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `collections` / `globals` / `endpoints`                                                      | Append custom Payload collections, globals, or REST endpoints                                                                                                                                                                         |
| `uploadCollections`                                                                          | Register S3/R2-ready upload collections via `createAsaasUploadCollection`                                                                                                                                                             |
| `collectionOverrides` / `globalOverrides` / `fieldOverrides`                                 | Deep partial merge or `(defaultConfig) => nextConfig` transformer per slug or `"slug.field"`                                                                                                                                          |
| `blocks` / `pageBlocks` / `extraBlocks` / `blockGroups` / `defaultBlockGroup` / `hideBlocks` | Append custom blocks (`createBlock`), assign admin block-picker groups, transform defaults, or hide built-in/custom blocks across `pages` and `page-templates` (`extendAsaasPlugin` / `hideBlock` also supported)                     |
| `overrides` / `blockOverrides`                                                               | Partial-merge or replace built-in page block definitions                                                                                                                                                                              |
| `components`                                                                                 | Swap frontend React renderers for built-in blocks/views (`header`, `footer`, `login`, `faq`, `cart`, `maintenance`, etc.)                                                                                                             |
| `header` / `footer` / `announcement` / `richText`                                            | Replace Header/Footer globals by passing your own `GlobalConfig` reference (`header: CustomHeaderConfig`), disable with `false`, extend fields (`extraFields` / `fields`), customize announcements, or extend Lexical RichText blocks |
| `theme` / `localization`                                                                     | Supply custom theme templates and fonts, or customize Admin UI languages & content locales                                                                                                                                            |

### Replacing Header & Footer (Config & UI by Reference)

Instead of embedding large inline field arrays or overrides inside `asaasPlugin(...)`, author your own Header and Footer modules in your application (`src/globals/Header/` and `src/globals/Footer/`) and pass clean references:

#### 1. Pass Your `GlobalConfig` References in `src/payload.config.ts`

```typescript
import { asaasPlugin } from '@bunyaan/asaas'
import { CustomHeaderConfig } from './globals/Header/config'
import { CustomFooterConfig } from './globals/Footer/config'

export default buildConfig({
  plugins: [
    asaasPlugin({
      // Direct Payload GlobalConfig references replace the built-in Header/Footer schemas
      header: CustomHeaderConfig,
      footer: CustomFooterConfig,

      // You can also pass `{ config: CustomHeaderConfig, revalidate?: boolean }`
      // or disable either global with `header: false` / `footer: false`,
      // or extend built-in fields with `{ extraFields: [...] }`.
    }),
  ],
})
```

When you pass a custom `GlobalConfig`, Asaas automatically:

- Preserves Next.js cache invalidation by attaching a `revalidateTag('global_<slug>')` `afterChange` hook (disable via `{ config, revalidate: false }`).
- Applies public `read` and admin/editor `update` access defaults and groups the global under **Globals** whenever omitted.
- Records custom slugs so `getHeaderData()` and `getFooterData()` resolve them automatically.

Run `pnpm payload generate:types` after changing your global schema so `@/payload-types` reflects your custom fields.

#### 2. Pass Your UI Component References in `src/app/(frontend)/layout.tsx`

Keep React UI imports inside your Next.js layout (rather than `payload.config.ts`) so Payload CLI commands (`generate:types`, `seed`) never bundle frontend UI:

```tsx
import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import { CustomHeader } from '@/globals/Header/Header'
import { CustomFooter } from '@/globals/Footer/Footer'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AsaasLayout headerComponent={CustomHeader} footerComponent={CustomFooter}>
      {children}
    </AsaasLayout>
  )
}

export const generateMetadata = asaasGenerateMetadata
export const viewport = asaasViewport
```

`<AsaasLayout>` also supports JSX elements (`header={<CustomHeader />} footer={<CustomFooter />}`), component maps (`components={{ header: CustomHeader, footer: CustomFooter }}`), and hiding either slot (`hideHeader` / `hideFooter`).

#### 3. Keep Custom Header & Footer UI Compatible with the Asaas Ecosystem

| Ecosystem Feature                          | How to Integrate in Your Custom Header / Footer                                                                                                                                                                                                  | Import Path                                                         |
| :----------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **Cached Global & Settings Data (Server)** | `const { header, settings, logoURL, darkLogoURL, siteName, isLoggedIn, locale, dir } = await getHeaderData<Header>()` and `getFooterData<Footer>()`                                                                                              | `@bunyaan/asaas/content` or `@bunyaan/asaas/utils`                  |
| **Dedicated Header & Footer Theme Tokens** | Use `bg-header-bg text-header-foreground` (`--header-bg`, `--header-foreground`) and `bg-footer-bg text-footer-foreground` (`--footer-bg`, `--footer-foreground`), `useTheme()`, `useHeaderTheme()`, and `<ThemeToggle />` / `<ThemeSwitcher />` | `@bunyaan/asaas/theme`, `@bunyaan/asaas/ui`, `@bunyaan/asaas/views` |
| **Localization & RTL/LTR**                 | Mark schema text fields `localized: true`, use logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`), read `useLocale()` (`locale`, `dir`, `t`, `switchLocale`), and drop in `<LanguageSwitcher />` or `<LanguageMenu />`    | `@bunyaan/asaas/ui`, `@bunyaan/asaas/views`                         |
| **Website Settings & Dynamic Page URLs**   | Read feature flags/contact info via `useAppSettings()` and never hardcode storefront slugs — resolve them via `usePageUrl('cart' \| 'signIn' \| 'account' \| 'search' \| ...)`                                                                   | `@bunyaan/asaas/ui`, `@bunyaan/asaas/views`                         |
| **Storefront & Account Widgets**           | Drop in `<Logo />`, `<CMSLink />`, `<AsaasButton />`, `<HeaderSearch />`, `<CurrencyMenu />`, `<HeaderCartButton />`, `<HeaderNotificationBell isLoggedIn={isLoggedIn} />`, plus `useCurrency()`, `useCart()`, and `useSession()`                | `@bunyaan/asaas/ui`, `@bunyaan/asaas/views`                         |

> See the complete step-by-step guide with full TypeScript & React examples in **[2.9 Custom Header & Footer Guide](../../packages/create-asaas-app/template/docs/2.9-custom-header-and-footer.md)**.

### 3. RBAC, Visibility, Icons & Security

| Option                                                                 | Purpose                                                                                                                |
| :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `roles` / `customRoles` / `canAccessAdminRoles`                        | Extend `'admin'`, `'editor'`, `'member'` with domain roles and grant admin panel entry                                 |
| `isAdmin` / `isEditor` / `isMember` / `canAccessAdmin`                 | Custom role predicate callbacks (also supported nested under `access.*`)                                               |
| `collectionAccess` / `globalAccess`                                    | Granular per-collection or per-global access rules                                                                     |
| `forbiddenUsernames` / `accounts.forbiddenUsernames`                   | Customize reserved usernames (`extra`, `exclude`, `replace`, or callback)                                              |
| `adminVisibility` / `hideCollections*` / `hideGlobals*` / `hideBlocks` | Role-aware visibility predicates hiding collections, globals, or page blocks in `/admin`                               |
| `icons` / `admin.icons`                                                | Dynamic SVG string or URL icons per collection/global slug (in addition to `custom.icon` on configs)                   |
| `adminSlots` / `adminFeatures` / `dashboard`                           | Inject custom React components into dashboard widgets, collection actions, and sidebars; customize quick actions/stats |
| `paths` / `sitemap` / `debug` / `licenseKey` / `billingPortalUrl`      | Override auth/storefront paths, XML sitemap rules, category-filtered debug logging, and Bunyaan Cloud licensing        |

### Hiding Collections, Globals & Blocks

Keep your admin panel clean by hiding unused items:

```typescript
asaasPlugin({
  // Global hides (all users)
  hideCollections: ['faqs', 'announcements'],
  hideGlobals: ['analytics'],
  hideBlocks: ['adsense-block', 'pricing-table'],

  // Role-based hides
  hideCollectionsByRole: {
    editor: ['users', 'orders', 'transactions'],
    member: ['users', 'orders', 'products'],
  },
  hideGlobalsByRole: {
    editor: ['payment-settings', 'auth-settings'],
  },

  // Advanced: allowlists and custom matchers
  adminVisibility: {
    roles: {
      'store-manager': {
        match: (user) => user.role === 'store-manager',
        showCollections: ['products', 'orders', 'shipping-zones'], // Only these
        hideGlobals: ['theme', 'analytics'],
      },
    },
  },
})
```

**Predicate formats** — All hide options accept:

- Array of slugs: `['products', 'orders']`
- Boolean mapping: `{ products: true, orders: true }`
- Predicate function: `(slug, user) => slug.startsWith('social-')`

> See **[Features & Visibility Guide](../../packages/create-asaas-app/template/docs/guides/features-visibility.md)** for complete configuration options and module-to-entity mappings.

### 4. Bundled Plugin Controls (`options.plugins`)

Every bundled official, third-party, and `@bunyaan/*` plugin under `options.plugins` supports the **Three Configuration Paradigms**:

1. `false` — Disable cleanly.
2. `{ ... }` — Partial override merged onto Asaas defaults (`extraCollections` supported on SEO, Search, Redirects, S3 Storage, etc.).
3. `(defaults) => ({ ...defaults, ... })` — Full transformer callback.

Configurable keys: `plugins.seo`, `plugins.redirects`, `plugins.search`, `plugins.nestedDocs`, `plugins.s3Storage`, `plugins.stripe`, `plugins.ecommerce`, `plugins.reservations`, `plugins.betterAuth`, `plugins.relatedItems`, `plugins.collectionActivity`, `plugins.categorization`, `plugins.frontendEditor`, `plugins.gamification`, `plugins.marketing`, `plugins.social`, `plugins.realtime`, `plugins.multisites` _(opt-in)_, `plugins.ai`, `plugins.mcp`, and `plugins.additional`.

---

## Collections, Globals, Blocks & UI Primitives

### Core Collections (`getAsaasCollections` & Subsystems)

- **Accounts & Notifications**: `Users` (`users`), `Profiles` (`profiles`), `NotificationPreferences` (`notification-preferences`)
- **Content**: `Pages` (`pages`), `Posts` (`posts`), `FAQs` (`faqs`), `Contacts` (`contacts`)
- **Standardized Upload Collections**: `PageMedia`, `PostMedia`, `ProductMedia`, `ServiceMedia`, `ProfileMedia`, `RichTextMedia`, `IconMedia`, `ReviewMedia`, `ContactMedia`, `BadgeMedia`
- **Commerce & Logistics**: `ShippingZones` (`shipping-zones`) alongside `@payloadcms/plugin-ecommerce` collections (`products`, `variants`, `orders`, `carts`, `variant-types`)
- **Analytics**: `ActiveSessions`, `DeviceAnalytics`, `BrowserAnalytics`
- **Reservations & Companion Plugins**: Service/booking collections via `payload-reserve`, plus collections from bundled `@bunyaan/*` plugins (`categories`, `tags`, `announcements`, `newsletters`, `subscribers`, `badges`, `user-activity-logs`, `user-badge-progress`, `social-*`, `alerts`, `realtime-logs`)

### Globals (`getAsaasGlobals` / `@bunyaan/asaas/globals`)

- `Header` (`header`), `Footer` (`footer`), `Theme` (`theme`), `Settings` (`settings`), `AuthSettings` (`auth-settings`), `Analytics` (`analytics`), `MediaHub` (`media-hub`), alongside plugin globals (`social-settings`, `notification-settings`, `ai-settings`).

### Page Builder Blocks (`@bunyaan/asaas/blocks`)

- **Marketing & Content**: `HeroCarousel`, `HeroVideo`, `HeroSplit`, `HeroLeadCapture`, `ImageText`, `CTABanner`, `FAQ`, `FeatureCardsGrid`, `StatsBlock`, `TestimonialsBlock`, `PricingTable`, `ProcessSteps`, `TeamBlock`, `PageHeader`, `SectionNav`, `ComparisonTable`, `ContactBlock`, `LogoCards`, `RichTextEditor`, `PostsList`, `Maintenance`, `SubmitTestimonialBlock`
- **Accounts & Identity**: `Login`, `Register`, `Account`, `Profile`, `ForgotPassword`, `ResetPassword`, `TwoFactor` (`two-factor`), `TwoFactorSetup` (`two-factor-setup`), `AccountSecurity` (`accountSecurity`), `PublicProfile`, `UserDashboard`, `OrderList`, `AddressList`, `NotificationsList`, `BookingsList`, `FavouritesList`
- **eCommerce & Checkout**: `Checkout`, `Cart`, `FeaturedProductsBlock`, `ProductCategoriesBlock`, `ProductPromoBannerBlock`, `SingleProductHeroBlock`, `ProductsList`, `OrderHistory`, `OrderDetail`, `FavouriteProducts`, `PaymentConfirmation`
- **Reservations & Search**: `ServicesGridBlock`, `BookingWizardBlock`, `FeaturedServiceBlock`, `ServicesListBlockConfig`, `BookingHistoryBlockConfig`, `BookingDetailBlockConfig`, `BookingWizardPageBlockConfig`, `SingleServiceBlockConfig`, `OrderConfirmationBlockConfig`, `SearchResults`
- **Block Registry Utilities**: `pageBlocks`, `RenderBlocks`, `createBlock`, `groupBlocks`, `resolvePageBlocks`, `registerBlock`, `hideBlock`, `showBlock`, `extendAsaasPlugin`, `registerBlockComponent`, `registerBlockComponents`, `customBlockRegistry`

### Custom Field Generators (`@bunyaan/asaas/fields`)

`buttonField`, `link`, `linkGroup`, `colourPickerField`, `iconField`, `categoryField`, `categoryFieldWithRoot`, `tagField`, `editableImageField`, `countryField`, `currencyField`, `payableFields`, `currencyPricingFields`, `seoField`, `seoTab`, `seoFields`, `parentField`, `breadcrumbsField`, `telephoneField`, and validators (`validateNonNegativeNumber`, `validatePositiveNumber`, `validateNumberBounds`, `validateTextLength`, `validateUsernameField`).

### Key Admin Components (`@bunyaan/asaas/admin/*`)

`MediaHubView`, `RelationalMediaPreview`, `MediaPreviewCell`, `MediaFileCell`, `MediaPreviewField`, `MediaPreviewModal`, `OfficeDocumentViewer`, `TextCodeViewer`, `ProductPriceCell`, `ProductPriceSummaryField`, `CurrencyPricingNotice`, `ServicePricingCell`, `StoreCurrencySelectField`, `PhoneFieldComponent`, `FaviconUploader`, `ResetPasswordButton`, `GenerateSitemapButton.client`.

---

## Subpath Exports Reference

`@bunyaan/asaas` publishes 72 targeted entry points in `package.json` to keep client/server/admin bundle boundaries clean:

| Subpath                                                                                                                                                                           | Contents                                                                                                                                                                                           |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bunyaan/asaas`                                                                                                                                                                  | Master `asaasPlugin`, `AsaasPluginOptions`, error/lifecycle/media helpers, and core types                                                                                                          |
| `@bunyaan/asaas/views`                                                                                                                                                            | `AsaasCatchAllPage`, `AsaasLayout`, `AsaasProviders`, `RenderBlocks`, `FloatingCartDrawer`, page views & React context hooks (`useCart`, `useCheckout`, `useTheme`, `useLocale`, `useAppSettings`) |
| `@bunyaan/asaas/blocks`                                                                                                                                                           | All page builder block configs, React block components, and dynamic registry (`createBlock`, `resolvePageBlocks`)                                                                                  |
| `@bunyaan/asaas/fields`                                                                                                                                                           | Reusable Payload schema field generators (`payableFields`, `categoryField`, `currencyField`, `countryField`, `buttonField`, `seoTab`, etc.)                                                        |
| `@bunyaan/asaas/ui` / `/components`                                                                                                                                               | Storefront UI primitives (`AsaasButton`, `Price`, `CurrencyMenu`, `LanguageSwitcher`, `CountryFlag`, `Pagination`, `SearchBar`, `ImageMedia`, etc.)                                                |
| `@bunyaan/asaas/collections` / `/globals`                                                                                                                                         | Built-in collection (`getAsaasCollections`) and global (`getAsaasGlobals`) definitions                                                                                                             |
| `@bunyaan/asaas/admin` & `/admin/*`                                                                                                                                               | Admin cells, views, widgets, and media preview suite                                                                                                                                               |
| `@bunyaan/asaas/server`                                                                                                                                                           | Server-only pricing (`getItemPrice`, `resolveItemPrice`, `validateCheckoutPricing`), payable registry, and service actions                                                                         |
| `@bunyaan/asaas/payments`, `/ecommerce`, `/reservations`, `/accounts`, `/analytics`, `/content`, `/theme`, `/search`, `/auth`                                                     | Subsystem collections, adapters, hooks, components, server actions (`finalizeBookingAction`, `getPublicSlotsAction`, `userCancelBookingAction`, `userRescheduleBookingAction`), and utilities      |
| `@bunyaan/asaas/plugins`                                                                                                                                                          | Bundled plugin wrappers, `defineSocialCollection`, `defineRelatedItemsCollection`, `createSearchBeforeSync`, notification/gamification hook factories                                              |
| `@bunyaan/asaas/ai`, `/categorization`, `/frontend-editor`, `/gamifications`, `/marketing`, `/social`, `/notifications`, `/multisites`, `/multisites/client`, `/multisites/admin` | Facade re-exports for companion `@bunyaan/*` packages                                                                                                                                              |
| `@bunyaan/asaas/proxy`, `/seed`, `/security`, `/middleware`, `/errors`, `/validation`, `/sitemap`, `/utils`, `/payloadConfig`                                                     | Next.js maintenance proxy, database/page CLI & API seeders, rate limiting, CAPTCHA, sitemaps, and Payload config helpers                                                                           |
| `@bunyaan/asaas/globals.css`, `@bunyaan/asaas/admin.scss`, `@bunyaan/asaas/multisites.scss`                                                                                       | Frontend Tailwind theme stylesheet, Payload Admin custom styles, and Multisites Admin styles                                                                                                       |

---

## Documentation

Complete developer architecture guides and CMS admin/content manuals live in the documentation library (`packages/create-asaas-app/template/docs`):

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/README.md)**

### Getting Started

- 🚀 **[Installation](../../packages/create-asaas-app/template/docs/getting-started/01-installation.md)**
- 📁 **[Project Structure](../../packages/create-asaas-app/template/docs/getting-started/02-project-structure.md)**
- ▶️ **[First Run](../../packages/create-asaas-app/template/docs/getting-started/03-first-run.md)**
- 🌐 **[Deployment](../../packages/create-asaas-app/template/docs/getting-started/04-deployment.md)**

### Feature Guides

- 🎨 **[Themes](../../packages/create-asaas-app/template/docs/guides/themes.md)** · **[Locale & i18n](../../packages/create-asaas-app/template/docs/guides/locale.md)** · **[Currency](../../packages/create-asaas-app/template/docs/guides/currency.md)**
- 📄 **[Pages & Routing](../../packages/create-asaas-app/template/docs/guides/pages-routing.md)** · **[Blocks](../../packages/create-asaas-app/template/docs/guides/blocks.md)** · **[Plugin Ecosystem](../../packages/create-asaas-app/template/docs/guides/plugins.md)** · **[Features & Visibility](../../packages/create-asaas-app/template/docs/guides/features-visibility.md)**
- 🔐 **[Authentication](../../packages/create-asaas-app/template/docs/guides/authentication.md)** · **[Payments](../../packages/create-asaas-app/template/docs/guides/payments.md)** · **[E-commerce](../../packages/create-asaas-app/template/docs/guides/ecommerce.md)** · **[Bookings](../../packages/create-asaas-app/template/docs/guides/bookings.md)**
- ✏️ **[Frontend Editor](../../packages/create-asaas-app/template/docs/guides/frontend-editor.md)** · **[Media Storage](../../packages/create-asaas-app/template/docs/guides/media-storage.md)** · **[Search](../../packages/create-asaas-app/template/docs/guides/search.md)**
- 🎮 **[Gamification](../../packages/create-asaas-app/template/docs/guides/gamification.md)** · **[Social](../../packages/create-asaas-app/template/docs/guides/social.md)** · **[Marketing](../../packages/create-asaas-app/template/docs/guides/marketing.md)**
- 🔔 **[Notifications](../../packages/create-asaas-app/template/docs/guides/notifications.md)** · **[AI Copilot](../../packages/create-asaas-app/template/docs/guides/ai-copilot.md)**

### Tutorial: Build a Clinic Website

- **[Part 0–10](../../packages/create-asaas-app/template/docs/tutorial/)**: Setup → Pages → Locale → Currency → Services → Booking → Payments → Custom Blocks → Auth → Launch
- **[Part 11](../../packages/create-asaas-app/template/docs/tutorial/11-custom-booking-block.md)**: Custom Booking UI · **[Part 12](../../packages/create-asaas-app/template/docs/tutorial/12-custom-checkout-block.md)**: Custom Checkout UI · **[Part 13](../../packages/create-asaas-app/template/docs/tutorial/13-email-templates.md)**: Email Templates

### API Reference

- **[SDK Hooks](../../packages/create-asaas-app/template/docs/api/sdk-hooks.md)** · **[UI Components](../../packages/create-asaas-app/template/docs/api/ui-components.md)** · **[Custom Fields](../../packages/create-asaas-app/template/docs/api/custom-fields.md)** · **[Server Utilities](../../packages/create-asaas-app/template/docs/api/server-utilities.md)** · **[Providers](../../packages/create-asaas-app/template/docs/api/providers.md)**

---

## License

MIT © [Bunyaan](https://bunyaan.io)
