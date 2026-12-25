# AI Agent Skills & Architecture

A curated collection of skills and execution guidelines for AI coding agents operating within the **Asaas (أساس) Foundation** monorepo.

> **Last Updated:** January 2025

---

## Recent Updates

### Multi-Currency Services (P0 ✅)

- **Unified Pricing Model**: Services now use the same canonical triad (`priceInUSD`, `priceInSAR`, `priceInAED`) as Products — no more separate `price` + `currency` fields
- **`resolvePrice()` Enhancements**: Added `parentDoc` option enabling variant→parent price inheritance
- **Checkout Unification**: All checkout flows (services, products, variants) share the same currency resolution logic

### Product Variations System (P1 ✅)

- **Visual Swatches**: `displayType` field supporting `color` (hex), `pill` (text), `image` (thumbnail)
- **Aggregated Selector**: New `VariantAttributeSelector` component with step-by-step selection and smart combination filtering
- **Inventory Aggregation**: `ProductCard` aggregates `stockOnHand` across all variants
- **Admin Sorting**: Drag-and-drop value ordering on Variation Types and per-product Sort by priority dropdowns

### Realtime Plugin Hardening

- E.164 phone number validation
- URL protocol validation (http/https enforcement)
- Extracted channel dispatchers
- Named constants for rate limits
- Batch recipient enrichment

---

## Available Skills

### 1. `asaas-template` (Primary Platform Skill)

> Master developer guide and architecture reference for building, extending, and developing plugins in the Asaas Foundation monorepo (Payload CMS v3, Next.js 16 App Router, `@bunyaan` plugin suite).

**When to use:** Working on the Asaas platform plugin (`@bunyaan/asaas`), any of the supporting plugins (`@bunyaan/payload-social`, `@bunyaan/payload-gamifications`, `@bunyaan/payload-categorization`, `@bunyaan/payload-frontend-editor`, `@bunyaan/payload-marketing`, `@bunyaan/payload-realtime`), developing new plugins, configuring payments, analytics, reservations, eCommerce, or deploying to Dokploy via Docker.

**Covers:**

- **Monorepo Topology**: Workspaces (`plugins/*`, `dev/*`), package exports, and dependency boundaries.
- **Core vs. User-Land Architecture**: Generic reusable plugins vs. consumer application logic.
- **Subpath Exports**: Dedicated `./ui`, `./core`, `./fields`, `./utils`, `./payments`, `./ecommerce`, etc.
- **Reusable Fields & UI Primitives**: 14 custom schema fields (`@bunyaan/asaas/fields`), built-in validators, 3 collection icon registration methods, and UI components (`<AsaasButton>`, `<ImageMedia>`, `<Pagination>`).
- **AI Developer Guidelines**: Curried plugin factory pattern, runtime options pattern on `config.custom`, server actions vs. server-only services, client component exports, admin component string paths.
- **Supporting Plugins**: Full reference for Social, Gamification, Categorization, Frontend Editor, Marketing, and Real-Time Notifications.
- **Deployment**: Docker multi-stage builds and Dokploy deployment.

[View full documentation →](skills/asaas-template/SKILL.md)

---

### 2. `payload`

> Comprehensive development guidelines for Payload CMS projects. Covers collections, fields, hooks, access control, queries, and plugin development with TypeScript-first patterns.

**When to use:** Working with Payload projects (`payload.config.ts`, collections, fields, hooks, access control). Debugging validation errors, security issues, relationship queries, transactions, or hook behavior.

**Covers:**

- **Collections**: Auth, uploads, drafts, live preview configurations
- **Fields**: All field types including relationships, arrays, blocks, joins, virtual fields
- **Hooks**: beforeChange, afterChange, beforeValidate, field hooks
- **Access Control**: Collection, field, and global access patterns including RBAC and multi-tenant
- **Queries**: Local API, REST, and GraphQL with complex operators
- **Database Adapters**: MongoDB, Postgres, SQLite configurations and transactions
- **Advanced Features**: Jobs queue, custom endpoints, localization, plugins

[View full documentation →](skills/payload/README.md)

---

### 3. `cms-migration`

> Interactive workflow to design Payload collections from source CMS data. Config-first approach: establish data structure through conversation before importing.

**When to use:** Migrating content to Payload from WordPress, Contentful, Strapi, Sanity, Webflow, or other CMSs. Working with data exports (JSON, CSV) that need to be mapped to Payload collections.

**Covers:**

- **Data Analysis**: Identify field types, relationships, and patterns from source data
- **Collection Design**: Generate Payload collection configs through iterative conversation
- **Field Mapping**: Complete reference for all Payload field types with source patterns
- **Migration Patterns**: WordPress, Contentful, Strapi field mappings
- **Common Pitfalls**: Select vs relationship disambiguation, rich text handling

[View full documentation →](skills/cms-migration/SKILL.md)

---

### 4. `realtime`

> Comprehensive architectural guide and developer manual for multichannel real-time notifications (Email, SMS, WebSockets, Soketi, Apprise, Push, Telegram, WhatsApp) in the Asaas Foundation ecosystem.

**When to use:** Working on real-time notification dispatching, transactional email templates, in-app notifications, user presence, typing indicators, self-hosted Soketi WebSocket server integration, Apprise universal notification gateway, or Twilio SMS integration in Asaas applications.

**Covers:**

- **Zero-Blocking Architecture**: Background execution, serverless safety, and error isolation.
- **Unified Dispatcher**: `notify()`, dynamic recipient resolution (`'admins'`, `'user'`, IDs), and transactional presets.
- **Branded Email Templating**: EJS + Juice CSS inlining with dynamic fallback to `site-settings` and `email-settings` globals (RTL/LTR).
- **Self-Hosted Soketi WebSockets**: Docker deployment, HMAC-SHA256 signing, `/api/ws/auth`, and Next.js client initialization (`disableStats: true`).
- **Remote Apprise Gateway**: Docker deployment, 80+ chat/push services (Telegram, WhatsApp, Slack, Discord), and tag routing.
- **Client React Hooks & Admin UI**: `<NotificationProvider>`, `useNotifications`, `usePresence`, `useTypingIndicator`, and `<AdminLiveToast />`.

[View full documentation →](skills/realtime/SKILL.md)

---

### 5. `multisites`

> Comprehensive architectural guide and developer reference for `@bunyaan/payload-multisites` (Hub-and-Spoke fleet monitoring, security posture & 7 auto-wired incident detectors, Bunyaan Realtime Cloud live KPIs, and POST-only Admin SSO).

**When to use:** Working on `@bunyaan/payload-multisites`, configuring Hub/Agent/Both roles in `asaasPlugin({ plugins: { multisites } })`, pairing spokes (`hub.bunyaan.io` or Self-Hosted Hub), registering custom metric collectors or posture checks, or debugging HMAC/SSRF/SSO/realtime streaming.

**Covers:**

- **Dual-Role Architecture**: Disabled by default (`multisites: false`), `role: 'agent'`, `role: 'hub'`, `role: 'both'`, and `hidden: true` stealth mode.
- **Security Invariants**: AES-256-GCM secret storage, HMAC-SHA256 request signing + replay protection, IPv4/IPv6 SSRF protection, atomic one-time pairing, and POST-only 30s Admin SSO.
- **Posture Audits & 7 Auto-Wired Incident Detectors**: 13 posture checks with scoped auto-resolution and 7 non-blocking real-time detectors wired across `@bunyaan/asaas`.
- **Notifications & Realtime Policy**: Managed `hub.bunyaan.io` vs. Self-Hosted SMTP Email-Only fallback vs. active Bunyaan Realtime Cloud streaming.

[View full documentation →](skills/multisites/SKILL.md)

---

### 6. `block-development`

> Mandatory rules and templates for building decoupled, theme-compliant, bilingual (RTL/LTR), inline-editable, extensible Payload CMS blocks rendered dynamically through `pages` and `page-templates`.

**When to use:** Creating or modifying any frontend UI block, adding feature-specific dynamic pages/slugs (`Website Settings` + `seedPages`), wiring Frontend Editor (`@bunyaan/payload-frontend-editor`), or hiding/extending blocks (`hideBlocks`, `hideBlock`, `extendAsaasPlugin`).

[View full documentation →](skills/block-development/SKILL.md)

---

### 7. `custom-ui-sdk`

> Unified Headless Storefront & Block SDK guide (`@bunyaan/asaas/sdk`, `@bunyaan/asaas/sdk/server`, `@bunyaan/asaas/sdk/schema`) for building bespoke brand UI blocks, replacing generic Asaas blocks and drawers (`BookingWizard`, `Cart` / `CartDrawer`, `Checkout`, `OrderConfirmation`, `Account`, `Security/2FA`, `Profile`, `ProductCard`, `ServiceCard`, `NotFound`), and creating custom Headers & Footers while preserving theme tokens, EN/AR RTL, multi-currency, inline editing, and Payload access control.

**When to use:** Building custom branded UI blocks or custom Header/Footer/Drawer replacements in a consumer Asaas app, connecting UI to bookings/checkout/commerce/social/marketing/search/accounts/security via `useAsaas()`, `asaas`, `asaasServer`, `defineBlock()`, `useBookingFlow()`, `useCheckoutFlow()`, `useOrderConfirmation()`, `useAccountSecurity()`, `useCatalog()`, `useSocialEngagement()`, or `useUserPortal()`.

[View full documentation →](skills/custom-ui-sdk/SKILL.md)

---

### 8. `livekit`

> Opt-in WebRTC video conferencing, 1:1 audio/video calling, live streaming, waiting rooms, server-verified Super Chats, and zero-dependency mobile SDK (`@bunyaan/payload-livekit`).

**When to use:** Enabling `asaasPlugin({ plugins: { livekit } })`, mounting `@bunyaan/payload-livekit` standalone in any Payload CMS project, connecting LiveKit Cloud or local `livekit-server --dev`, updating `Permissions-Policy`, or building mobile clients with `@bunyaan/payload-livekit/sdk`.

[View full documentation →](skills/livekit/SKILL.md)

---

## Workspace Rules

See [`.agents/AGENTS.md`](AGENTS.md) for mandatory coding standards, strict separation of concerns, and tool usage rules.
