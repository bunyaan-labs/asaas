# Asaas (أساس) Documentation Index & Curriculum

> Complete documentation library for building, configuring, administering, and extending applications powered by **`@bunyaan/asaas`** and the Bunyaan Payload CMS v3 ecosystem. Guides are serialized (`1.0`–`7.3`) into **7 progressive parts** covering developer architecture, APIs/hooks/components, and step-by-step Admin Panel & Content Editor workflows.
>
> 🤖 **Building a new project with an AI coding assistant?** Start with **[The Master Prompt](./the-master-prompt.md)** — a reusable, customizable prompt template that guides AI models to build directly on Asaas after `create-asaas-app`.
>
> **Last Updated:** January 2025

---

## 🆕 Recent Updates

### Custom UI & Headless Storefront SDK (`@bunyaan/asaas/sdk`)
Developers building custom blocks, replacing built-in flows (Booking Wizard, Cart, Cart Drawer, Checkout, Order Confirmation, Account Portal & Security/2FA, Profile, Cookie Banner, or 404/Offline pages), or authoring custom Headers & Footers can import everything from three runtime-safe SDK subpaths: `@bunyaan/asaas/sdk` (`useAsaas()`, `asaas`, `useBookingFlow`, `useCheckoutFlow`, `useOrderConfirmation`, `useAccountSecurity`, `useCatalog`, `useSocialEngagement`, `useUserPortal`, `NotificationPreferencesForm`, `getCountriesList`), `@bunyaan/asaas/sdk/server` (`asaasServer`), and `@bunyaan/asaas/sdk/schema` (`defineBlock`, `commonBlockFields`). See [2.12 Custom Blocks, Headers & Footers SDK](./2.12-custom-blocks-headers-footers-sdk.md).

### Multi-Currency Services (P0 ✅)
Services now use the same canonical pricing triad (`priceInUSD`, `priceInSAR`, `priceInAED`) as Products. The legacy scalar `price` + `currency` fields have been removed. All checkout flows share the unified `resolvePrice()` utility.

### Product Variations System (P1 ✅)
- **Visual Swatches**: `displayType` (color/pill/image), `colorValue`, `swatchImage` fields
- **Aggregated Selector**: New `VariantAttributeSelector` with step-by-step selection
- **Inventory Aggregation**: `ProductCard` shows aggregated stock across variants
- **Admin Sorting**: Drag-and-drop value ordering on Variation Types and per-product Sort by priority dropdowns
- **Price Inheritance**: Variants inherit pricing from parent via `parentDoc` option

### Realtime Plugin Hardening
E.164 phone validation, URL protocol enforcement, extracted channel dispatchers, and batch recipient enrichment.

---

## 🗺️ Curriculum Overview & Learning Path

```mermaid
flowchart TD
    P1["Part 1: Foundations & Setup\n(1.0 – 1.3)"] --> P2["Part 2: Content, Design, Media & Admin\n(2.0 – 2.12)"]
    P2 --> P3["Part 3: Identity, Security & API Layer\n(3.0 – 3.2)"]
    P3 --> P4["Part 4: Money, Commerce, Shipping, Payments & Bookings\n(4.0 – 4.6)"]
    P4 --> P5["Part 5: Taxonomy, Social, Gamification, Marketing & Inline Edit\n(5.0 – 5.4)"]
    P5 --> P6["Part 6: Notifications, Real-Time WebSockets, Alerts & Multisites\n(6.0 – 6.4)"]
    P6 --> P7["Part 7: AI Copilot, Knowledge Base, Search & Ecosystem\n(7.0 – 7.3)"]
```

### Tailored Learning Tracks by Role

| Role | Focus | Essential Guides |
| :--- | :--- | :--- |
| **App Developers & Architects** | Installing `@bunyaan/asaas`, wiring Payload/Next.js layouts, writing custom collections/blocks/actions, and configuring `plugins.*`. | [1.0](./1.0-project-setup-guide.md), [1.1](./1.1-architecture.md), [1.2](./1.2-plugin-ecosystem-controls.md), [2.0](./2.0-cms-pages-and-routing.md), [2.3](./2.3-custom-fields-reference.md), [2.8](./2.8-block-development-guide.md), [2.9](./2.9-custom-header-and-footer.md), [2.10](./2.10-custom-fields-ui-components-and-utils.md), [2.12](./2.12-custom-blocks-headers-footers-sdk.md), [3.2](./3.2-api-routes-and-server-actions.md), [7.3](./7.3-official-and-third-party-plugins.md) |
| **CMS Admins & Content Editors** | Managing dynamic pages, localized content, inline frontend edits, media assets, categories/tags, campaigns, newsletters, and bookings. | [2.0](./2.0-cms-pages-and-routing.md), [2.2](./2.2-admin-panel-and-components.md), [2.4](./2.4-theme-system.md), [2.5](./2.5-locale-and-i18n-system.md), [2.6](./2.6-media-storage.md), [5.0](./5.0-categories-and-tags.md), [5.3](./5.3-marketing-and-newsletters.md), [5.4](./5.4-frontend-inline-editing.md) |
| **Store Managers & Operators** | Multi-currency pricing, catalog imports, bulk spreadsheets, regional shipping zones, payment gateways, refunds, and booking calendars. | [4.0](./4.0-money-contract.md), [4.1](./4.1-currency-system.md), [4.2](./4.2-ecommerce-system.md), [4.3](./4.3-shipping-system.md), [4.4](./4.4-payment-system.md), [4.5](./4.5-payment-architecture.md), [4.6](./4.6-reservations-and-bookings.md) |
| **Security, Realtime & AI Engineers** | RBAC roles, WebAuthn passkeys, reCAPTCHA/Turnstile + AES encryption, Soketi/Apprise deployment, and AI Copilot Trust Layer & knowledge indexing. | [1.3](./1.3-deployment-dokploy-guide.md), [3.0](./3.0-authentication-and-rbac.md), [3.1](./3.1-captcha-security.md), [6.0](./6.0-notifications-and-alerts.md), [6.1](./6.1-realtime-architecture.md), [6.3](./6.3-realtime-deployment.md), [7.0](./7.0-ai-copilot-integration.md), [7.1](./7.1-ai-knowledge-base.md) |

---

## 📚 Complete Serialized Library (39 Guides)

### Part 1: Foundations & Setup (`1.0` – `1.3`)

- **[The Master Prompt (AI Project Builder Template)](./the-master-prompt.md)** — Reusable, customizable master prompt to give AI coding models right after `create-asaas-app` so they build natively on the **Asaas SDK (`@bunyaan/asaas/sdk*`)**, themes, auth, globals, custom fields, upload factories, bundled plugins, and database-first `pages` / `page-templates`.
- **[1.0 Project Setup Guide](./1.0-project-setup-guide.md)** — Scaffolding via `npx create-asaas-app` or manual Payload v3 setup, `AsaasLayout`, `proxy.ts`, catch-all routing, seeding (`pnpm seed`), and initial Administrator onboarding.
- **[1.1 System Architecture](./1.1-architecture.md)** — Design philosophy, `@bunyaan/asaas` subpath exports (`./core`, `./ui`, `./payments`, `./views`, etc.), curried plugin composition, core vs. user-land separation, and Admin visibility controls.
- **[1.2 Plugin Ecosystem Controls](./1.2-plugin-ecosystem-controls.md)** — Controlling official, bundled, and ecosystem plugins (`boolean | object | (defaults) => options`), `extraCollections`, module feature flags, and granular RBAC overrides (`collectionAccess` / `globalAccess`).
- **[1.3 Production Deployment (Dokploy & Docker)](./1.3-deployment-dokploy-guide.md)** — Deploying Next.js standalone builds with PostgreSQL/MongoDB, R2/S3 storage, required runtime secrets, and health verification.

---

### Part 2: Content, Design, Media & Admin Experience (`2.0` – `2.12`)

- **[2.0 Database-First Pages, Page Templates & Routing](./2.0-cms-pages-and-routing.md)** — Database-first page principle (`pages` and `page-templates` collections), zero-boilerplate `[...slug]` dynamic routing, `usePageDocument()`, feature-specific `Website Settings` slugs + `seedPages`, code-level block hiding/extensibility, and the hard-coded Next.js App Router escape hatch.
- **[2.1 Interactive Blocks & Client Services](./2.1-interactive-blocks-and-services.md)** — Stateful client blocks, analytics wrappers, contact forms, interactive portals, and Content Editor block configuration options.
- **[2.2 Admin Panel & Custom Components](./2.2-admin-panel-and-components.md)** — Custom Dashboard widgets, `MediaHubView` (`/admin/globals/media-hub`), rich media preview cells/modals (`MediaFileCell`, `MediaPreviewCell`, `MediaPreviewField`, `MediaPreviewModal`, `OfficeDocumentViewer`, `TextCodeViewer`), admin SCSS styling (`src/theme/admin/`), and Admin UX navigation.
- **[2.3 Custom Fields Reference](./2.3-custom-fields-reference.md)** — Reusable field factories from `@bunyaan/asaas/fields` (`buttonField`, `link`, `linkGroup`, `iconField`, `pasteTextField`, `colourPickerField`, `countryField`, `currencyField`, `phoneField`, `telephoneField`, `payableFields`, `seoTab`, `parentField`, `breadcrumbsField`, `categoryField`, `tagField`, `editableImageField`, `relationalMediaPreviewField`).
- **[2.4 Theme System & Design Tokens](./2.4-theme-system.md)** — Complete CSS custom property & Tailwind v4 design token reference, color semantics, dual light/dark mode mechanics (`[data-theme='dark']`, `dark:`, `useTheme()`), custom block/CSS integration, typography, and `Globals -> Theme`.
- **[2.5 Localization & i18n Engine](./2.5-locale-and-i18n-system.md)** — English (`LTR`) & Arabic (`RTL`) dual-locale architecture, logical Tailwind utilities, locale dictionary merging, `useLocale()`, and side-by-side CMS localization workflows.
- **[2.6 Media Storage & Upload Collections](./2.6-media-storage.md)** — Specialized upload collections (`page-media`, `post-media`, `product-media`, `service-media`, `badge-media`, `profile-media`, `contact-media`, `richtext-media`), S3/Cloudflare R2 storage adapter setup, and local filesystem fallbacks.
- **[2.7 Pagination, Filtering & Search](./2.7-pagination-and-filtering.md)** — Server-driven pagination patterns, faceted category/tag/attribute filtering, URL query synchronization, and `<SearchBar>` / `<SearchView>` integration.
- **[2.8 Block Development Guide](./2.8-block-development-guide.md)** — End-to-end guide for building decoupled, dynamic Payload blocks: backend decoupling, Asaas UI primitives (`AsaasButton`, `AsaasInput`, `AsaasField*`), light/dark semantic themes, Locale (`useLocale`/RTL/LTR), Frontend Editor (`@bunyaan/payload-frontend-editor`), custom fields/hooks/utils, `Website Settings` slugs + `seedPages`, and code-level block hiding/registration.
- **[2.9 Custom Header & Footer Guide](./2.9-custom-header-and-footer.md)** — Replacing Asaas Header & Footer globals and UI by passing app-local config & component references, automatic cache revalidation, and full Asaas ecosystem compatibility (theme, locale/RTL, Website Settings, dynamic page URLs, currency, cart, auth, search & notifications).
- **[2.10 Asaas Custom Fields, UI Components & Utilities Complete Reference](./2.10-custom-fields-ui-components-and-utils.md)** — Unified catalog of all custom Payload CMS fields exported from Asaas & its bundled plugin ecosystem, all Asaas UI / Shadcn / domain / Admin components, React providers & hooks, and every utility, validator, access helper, and server service across all subpaths.
- **[2.11 Rich Text Blocks & Customization](./2.11-richtext-blocks-and-customization.md)** — Extending Lexical editor blocks, inline blocks, and frontend JSX converters.
- **[2.12 Building Custom Blocks, Headers & Footers with the Asaas SDK](./2.12-custom-blocks-headers-footers-sdk.md)** — Dedicated end-to-end guide for custom UIs: `@bunyaan/asaas/sdk` (`useAsaas()`, `asaas`, `useBookingFlow`, `useCatalog`, `useSocialEngagement`, `useUserPortal`), `@bunyaan/asaas/sdk/server` (`asaasServer`), `@bunyaan/asaas/sdk/schema` (`defineBlock`, `commonBlockFields`), custom Headers & Footers, replacing generic blocks, and Asaas's 10 block design principles.

---

### Part 3: Security, Identity & API Layer (`3.0` – `3.2`)

- **[3.0 Authentication & RBAC](./3.0-authentication-and-rbac.md)** — Better Auth bridge, `auth-settings` global, WebAuthn passkeys, TOTP two-factor authentication (`two-factor`, `two-factor-setup`, `accountSecurity`, `memberTwoFactorMode`, `forceAdminPanelTwoFactor`, and per-user Admin Account 2FA), `usePasswordStrength`, forbidden username validation (`forbiddenUsernames.json`), role extensibility (`extendRoles`, `allowRoles`), and User Management in Admin.
- **[3.1 CAPTCHA, Turnstile & Field Encryption](./3.1-captcha-security.md)** — Google reCAPTCHA Enterprise (`useReCaptcha()`), Cloudflare Turnstile (`useTurnstile()`), AES-256-GCM database secret encryption (`FIELD_ENCRYPTION_KEY`), `PublicAppSettings`, and Admin credential rotation.
- **[3.2 API Routes & Server Actions Reference](./3.2-api-routes-and-server-actions.md)** — Route handlers (`/api/*`), Payload REST/GraphQL endpoints, signed webhook handlers (`/api/stripe-webhook`, `/api/mollie-webhook`), Server Actions catalog, and route-vs-action decision matrix.

---

### Part 4: Money, Commerce, Shipping, Payments & Bookings (`4.0` – `4.6`)

- **[4.0 Money Contract — Units, Fields, FX & Rounding](./4.0-money-contract.md)** — Normative currency contract: smallest-unit storage (`products`, `services.priceIn<CUR>`, fixed `depositAmount`) vs. major-unit ledgers (`transactions`, `refunds`, `reservations.amountPaid`, `orders.total`), `Enabled` flag semantics, resolution precedence, FX staleness limits, and decimals-aware rounding matrix.
- **[4.1 Currency System & Polymorphic Payable Guide](./4.1-currency-system.md)** — 31-currency registry, `Website Settings` currency & conversion modes (`manual`, `static_rates`, `live_api`), `resolveItemPrice` / `getItemPrice` / `populatePricing`, `PayableItem` adapters, and Admin pricing cells (`ProductPriceCell`, `CurrencyPricingNotice`).
- **[4.2 eCommerce System](./4.2-ecommerce-system.md)** — Extended `@payloadcms/plugin-ecommerce@^3.96.0`, catalog & variants, CSV/XML/platform Product Importer, JSpreadsheet Bulk Editor, `defaultCountry` checkout flag resolution (`CountryFlag`), `ProductShippingDetails`, and Admin & Customer Order Emails (`notifyOrderPlaced`).
- **[4.3 Shipping & Delivery Zones](./4.3-shipping-system.md)** — `shipping-zones` collection schema, Local & REST API queries, `calculateDeliveryOptions` / `getDeliveryOptionsAction`, flat/threshold/percentage/weight methods, Rest-of-the-World fallback, and Admin logistics setup.
- **[4.4 Payment System & Gateway Adapters](./4.4-payment-system.md)** — `PaymentAdapter` interface, `registerAdapters`, Stripe Card & Express Wallets (`StripeWalletPay` via `ExpressCheckoutElement`), PayPal, Mollie, Bank/Money Transfer & COD, `Payment Settings` global, and Refunds (`RefundActionField`).
- **[4.5 Payment Architecture & Operating Modes](./4.5-payment-architecture.md)** — Deep dive across Direct Single-Tenant (Mode 3), Single-Tenant Connect (Mode 2), and Multi-Tenant Connect (Mode 1), `getMerchantStripeContext`, OAuth onboarding, and merchant security model.
- **[4.6 Reservations & Bookings](./4.6-reservations-and-bookings.md)** — `payload-reserve` + Asaas bridge (`services`, `resources`, `schedules`, `reservations`), direct checkout slot holds (`/api/reserve/hold`), 4 industry blueprints, `BookingsCalendarView`, and `WeeklyScheduleEditor`.

---

### Part 5: Taxonomy, Engagement, Marketing & Inline Editing (`5.0` – `5.4`)

- **[5.0 Categories & Tags](./5.0-categories-and-tags.md)** — Root-scoped hierarchical `categories` tree (`categoryField({ rootSlug })`), centralized on-the-fly `tags` (`tagField()`), Admin Hierarchy Tree View, and importer resolution.
- **[5.1 Social Engagement & Testimonials](./5.1-social-engagement.md)** — `@bunyaan/payload-social` integration (`ReviewsSection`, `LikeDislike`, `Favourite`, `Share`), `Social Settings`, `ReviewModerationView`, `SocialStatusWidget`, REST endpoints, and invite-only curated `Testimonials`.
- **[5.2 Gamification System](./5.2-gamification-system.md)** — `@bunyaan/payload-gamifications` event dispatchers & listeners, `GamificationEngine`, `Badges` / `BadgeMedia` / `UserBadgeProgress` / `UserActivityLogs`, `createGamificationHook`, and Admin badge rule configuration.
- **[5.3 Marketing, Announcements & Newsletters](./5.3-marketing-and-newsletters.md)** — `@bunyaan/payload-marketing`: scheduled `Announcements` & `<CountdownTimer>`, `Newsletters` & `NewsletterSender`, `Subscribers` & unsubscribe views, `AdsenseBlock` & `SubscriptionBlock`, and `@bunyaan/payload-categorization` peer-dependency control.
- **[5.4 Frontend Visual Inline Editing](./5.4-frontend-inline-editing.md)** — `@bunyaan/payload-frontend-editor`: `<FrontendEditProvider>`, `<FrontendEditToolbar>`, `<EditableText>`, `<EditableImage>`, `<EditableBackground>`, `editableImageField()`, CSRF/rate-limiting/sanitization, and Editor visual workflow.

---

### Part 6: Notifications, Real-Time WebSockets, Alerts & Multisites (`6.0` – `6.4`)

- **[6.0 Notifications & In-App Alerts](./6.0-notifications-and-alerts.md)** — Unified email, SMS, real-time toast & alert API (`notify`, `sendAlertForAdmins`), `<NotificationProvider>`, built-in commerce/booking/contact presets, and Admin Alert Inbox usage.
- **[6.1 Realtime Notifications Architecture](./6.1-realtime-architecture.md)** — Multi-phase handshake, WebSocket / SSE isolation, and the 3 function tiers (Dispatchers → Presets → Server Actions) with anti-patterns to avoid.
- **[6.2 Persistent In-App Alerts System](./6.2-realtime-alerts-system.md)** — `Alerts` schema (`CreateAlertInput`), classification/priority triage, `NotificationBellAction`, `AlertsPageView`, `AlertsWidget`, and pagination controls.
- **[6.3 Realtime Notifications Production Deployment](./6.3-realtime-deployment.md)** — Deploying Managed SaaS gateway vs. Self-Hosted Soketi WebSockets + Apprise Docker Compose with `Notification Settings` dynamic client initialization.
- **[6.4 Multisites Fleet Control Plane](./6.4-multisites-network-control-plane.md)** — `@bunyaan/payload-multisites` enabling/disabling/hiding (`multisites: false` by default), creating Spoke (`agent`) and Hub (`hub`) sites, connecting to `hub.bunyaan.io` vs. Self-Hosted SMTP/Realtime, movable overview widget, and live homepage thumbnails.

---

### Part 7: AI Copilot, Knowledge Base, Search & Ecosystem (`7.0` – `7.3`)

- **[7.0 AI Copilot Integration Guide](./7.0-ai-copilot-integration.md)** — `@bunyaan/payload-ai` (*Experimental Preview v0.0.1*): Trust Layer proposals & undo window, BYOM 8-adapter provider routing, `AISettings` slots, `defineAITool`, `buildMcpPluginOptions`, `CopilotPanel`, and `AIReviewQueueView`.
- **[7.1 AI Knowledge Base & Custom Context](./7.1-ai-knowledge-base.md)** — `registerKnowledgeSource(config, { id, label, content })`, flat `*.md` & bilingual `en/`/`ar/` ingestion, automatic synthetic schema indexing via `MiniSearch`, and `searchKnowledge` / `ingestKnowledge`.
- **[7.2 Search & Related Items](./7.2-search-and-related-items.md)** — `@payloadcms/plugin-search` + `payload-plugin-related-items`: title & tags search prioritization, dynamic custom-collection discovery (`getSearchableCollections`), non-destructive `backfillSearchTags`, `beforeSyncWithSearch`, BM25/Jaccard scoring, `WordCloud`, and `<RelatedPosts />` / `getRelated()`.
- **[7.3 Official & Third-Party Plugins Reference](./7.3-official-and-third-party-plugins.md)** — How `@bunyaan/asaas` wraps Payload official plugins (`@3.96.0`) alongside `payload-reserve@^4.4.3`, `@delmaredigital/payload-better-auth@^0.13.2`, `payload-plugin-related-items@^1.0.5`, and `@bunyaan/asaas/fields`.

---

## 🔍 Alphabetical Quick Reference Matrix

| Topic | Guide | Focus |
| :--- | :--- | :--- |
| Admin Panel & Media Hub | [2.2 Admin Panel & Components](./2.2-admin-panel-and-components.md) | Admin UI, Previews, Widgets |
| AI Copilot & Trust Layer | [7.0 AI Copilot Integration](./7.0-ai-copilot-integration.md) | Experimental AI Agent & Review Queue |
| AI Knowledge Base (`registerKnowledgeSource`) | [7.1 AI Knowledge Base](./7.1-ai-knowledge-base.md) | RAG / MiniSearch & Schema Indexing |
| Alerts & Bell Inbox | [6.2 Realtime Alerts System](./6.2-realtime-alerts-system.md) | Persistent Alerts & Triage |
| Announcements & Newsletters | [5.3 Marketing & Newsletters](./5.3-marketing-and-newsletters.md) | Campaigns, Subscribers, AdSense |
| API Routes & Webhooks | [3.2 API Routes & Server Actions](./3.2-api-routes-and-server-actions.md) | Endpoints, Webhooks, Actions |
| Architecture & Subpaths | [1.1 System Architecture](./1.1-architecture.md) | Subpath Exports & Core Boundaries |
| Auth, Passkeys & RBAC | [3.0 Authentication & RBAC](./3.0-authentication-and-rbac.md) | Better Auth, Roles, Security Gates |
| Block Development, Globals & Collections | [2.8 Block Development Guide](./2.8-block-development-guide.md) | Custom Blocks, Locale/Currency/Settings, CRUD |
| Bookings & Calendar | [4.6 Reservations & Bookings](./4.6-reservations-and-bookings.md) | `payload-reserve`, Schedules, Holds |
| CAPTCHA & Field Encryption | [3.1 CAPTCHA & Security](./3.1-captcha-security.md) | reCAPTCHA, Turnstile, AES-256-GCM |
| Categories & Tags | [5.0 Categories & Tags](./5.0-categories-and-tags.md) | `categoryField`, `tagField`, Tree View |
| Currencies & `PayableItem` | [4.1 Currency System](./4.1-currency-system.md) | 31 Currencies, FX Modes, Pricing Cells |
| Custom Schema Fields | [2.3 Custom Fields Reference](./2.3-custom-fields-reference.md) | `@bunyaan/asaas/fields` Builders |
| Custom Fields, UI Components & Utilities (Complete Catalog) | [2.10 Custom Fields, UI Components & Utilities](./2.10-custom-fields-ui-components-and-utils.md) | Ecosystem Fields, `@bunyaan/asaas/ui`, Hooks & Utils |
| Custom UI SDK (`@bunyaan/asaas/sdk*`) | [2.12 Custom Blocks, Headers & Footers SDK](./2.12-custom-blocks-headers-footers-sdk.md) | `useAsaas`, `asaasServer`, `defineBlock`, `useBookingFlow`, Headers/Footers |
| Delivery & Shipping Zones | [4.3 Shipping & Delivery Zones](./4.3-shipping-system.md) | Zones, Strategies, Product Exclusions |
| Deployment (Dokploy & Docker) | [1.3 Production Deployment](./1.3-deployment-dokploy-guide.md) | Standalone Builds, Storage, Secrets |
| eCommerce, Catalogs & Order Emails | [4.2 eCommerce System](./4.2-ecommerce-system.md) | Storefront, Importer, Bulk Editor |
| Frontend Visual Inline Editing | [5.4 Frontend Inline Editing](./5.4-frontend-inline-editing.md) | On-Page Text, Image & Bg Editing |
| Gamification & Badges | [5.2 Gamification System](./5.2-gamification-system.md) | Badges, Listeners, `GamificationEngine` |
| Header & Footer Replacement | [2.9 Custom Header & Footer Guide](./2.9-custom-header-and-footer.md) | Custom GlobalConfig, UI References & Ecosystem Compatibility |
| Interactive Blocks & Portals | [2.1 Interactive Blocks & Services](./2.1-interactive-blocks-and-services.md) | Forms, Portals, Client Hydration |
| Localization (LTR / RTL) | [2.5 Locale & i18n Engine](./2.5-locale-and-i18n-system.md) | English / Arabic & Logical CSS |
| Media Storage (R2 / S3 / Local) | [2.6 Media Storage](./2.6-media-storage.md) | Upload Collections & Cloud Adapters |
| Money Contract (Normative Units) | [4.0 Money Contract](./4.0-money-contract.md) | Smallest vs. Major Units & Rounding |
| Multisites Fleet Control Plane | [6.4 Multisites Network Control Plane](./6.4-multisites-network-control-plane.md) | Enable/Disable/Hide, Spoke & Hub Setup, Thumbnails |
| Notifications & Email/SMS Alerts | [6.0 Notifications & Alerts](./6.0-notifications-and-alerts.md) | `notify()`, `sendAlertForAdmins` |
| Official & 3rd-Party Plugins | [7.3 Official & Third-Party Plugins](./7.3-official-and-third-party-plugins.md) | Official `@payloadcms/*` & Ecosystem |
| Pages, Page Templates & Dynamic Routing | [2.0 Database-First Pages & Routing](./2.0-cms-pages-and-routing.md) | `pages`, `page-templates`, `[...slug]` & Next.js Routes |
| Pagination & Filtering | [2.7 Pagination & Filtering](./2.7-pagination-and-filtering.md) | Lists, Facets & URL Query Sync |
| Payment Architecture & Connect | [4.5 Payment Architecture](./4.5-payment-architecture.md) | Direct / Single / Multi-Tenant Modes |
| Payment Gateways & Refunds | [4.4 Payment System](./4.4-payment-system.md) | Stripe, PayPal, Mollie, COD, Refunds |
| Plugin Controls (`plugins.*`) | [1.2 Plugin Ecosystem Controls](./1.2-plugin-ecosystem-controls.md) | Toggles, `extraCollections`, RBAC |
| Project Setup & Seeding | [1.0 Project Setup Guide](./1.0-project-setup-guide.md) | `create-asaas-app`, Layout, Seeding |
| Realtime Architecture & Tiers | [6.1 Realtime Notifications Architecture](./6.1-realtime-architecture.md) | Dispatchers, Presets, Actions |
| Realtime Deployment (Soketi/SaaS) | [6.3 Realtime Deployment](./6.3-realtime-deployment.md) | Managed SaaS vs. Docker Soketi |
| Related Items & Search | [7.2 Search & Related Items](./7.2-search-and-related-items.md) | Title/Tags Priority, Custom Collections, BM25 |
| Social Engagement & Testimonials | [5.1 Social Engagement](./5.1-social-engagement.md) | Reviews, Likes, Moderation, Invites |
| Theme Engine, Design Tokens & Dark Mode | [2.4 Theme System](./2.4-theme-system.md) | CSS Variables, Color Semantics, Light/Dark & `useTheme()` |
| The Master Prompt (AI Builder Template) | [The Master Prompt](./the-master-prompt.md) | Copy-Paste AI Prompt for Full Asaas Project Integration |
