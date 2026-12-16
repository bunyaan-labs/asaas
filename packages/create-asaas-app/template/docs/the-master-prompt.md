> [← Back to Documentation Index](index.md)

# The Master Prompt — AI Project Builder Template for Asaas

> **Purpose**: A reusable, copy-pasteable master prompt that developers can customize and hand to any AI coding assistant (Cursor, Antigravity, Claude Code, Codex, Windsurf, etc.) immediately after scaffolding a project with `npx create-asaas-app` and connecting their database and S3/R2 bucket.
>
> It instructs the AI to build your entire application **on top of `@bunyaan/asaas`** — reusing the unified **Asaas SDK** (`@bunyaan/asaas/sdk`, `@bunyaan/asaas/sdk/server`, `@bunyaan/asaas/sdk/schema`), built-in subsystems, bundled plugins, custom fields, upload factories, theme tokens, globals, headless controller hooks, UI components, and database-first page patterns instead of reinventing features or installing redundant libraries.

---

## How to Use This Template

1. Run `npx create-asaas-app my-app`, configure your `.env` (`DATABASE_URL`, S3/R2 storage variables, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL`), and verify the app boots cleanly.
2. Copy the entire prompt inside the **Master Prompt Template** block below.
3. Fill in the `[CUSTOMIZE THIS SECTION]` placeholders in **Section 1 (Project Brief)** with your own project idea, domain, entities, languages, enabled modules, and design goals.
4. Paste it into your AI coding assistant. The prompt automatically directs the AI to the local documentation in `./docs/` and AI engineering rules & skill files in `./.agents/` placed at the root folder of your project by `create-asaas-app`.

---

## Master Prompt Template (Copy & Customize)

````markdown
You are a senior full-stack Payload CMS v3 + Next.js App Router engineer building a production web application on top of **`@bunyaan/asaas`** (Asaas Foundation).

This project has already been scaffolded with `create-asaas-app` and connected to its database and S3/R2 object storage. Both `./docs/` (documentation library) and `./.agents/` (engineering rules and specialized AI skill guides) are located directly at the root folder of this project. Your job is to design and implement the application described below by **building natively on the Asaas platform** and following all architecture rules, skills, and documentation in `./.agents/` and `./docs/`.

---

## 1. Project Brief [CUSTOMIZE THIS SECTION]

- **Project Name**: [e.g. "EduFlow Academy" / "ClinicCare Portal" / "Artisan Market"]
- **Project Overview & Domain**: [Describe what the application does, its business model, and core user journeys in 3–6 sentences.]
- **Target Users & Roles**: [e.g. Guests, Registered Members/Students, Instructors/Specialists, Editors, Admins — note any custom roles to register via `extendRoles`.]
- **Languages & Currencies**: [e.g. English (`en`) + Arabic (`ar`) with full RTL/LTR support; Currencies: `USD`, `SAR`, `AED`.]
- **Asaas Modules Needed** (enable/disable in `asaasPlugin({ modules, plugins })`):
  - [ ] eCommerce (Products, Variants, Cart, Checkout, Shipping Zones, Coupons, Orders)
  - [ ] Payments (Stripe, PayPal, Mollie, Offline/COD — multi-currency Money Contract)
  - [ ] Bookings & Reservations (Services, Resources, Weekly Schedules, Slot Holds, Calendar)
  - [ ] Blog / Posts, FAQs, Contact Forms, Newsletters & Announcements
  - [ ] Form Builder (Custom CMS-managed forms)
  - [ ] Social Interactivity (Reviews, Ratings, Likes/Dislikes, Favourites, Shares, Testimonials)
  - [ ] Gamification (Badges, User Activity Logs, Progress Tracking)
  - [ ] Notifications & Real-Time Socket Communication (Email, SMS, Web Push, WhatsApp/Telegram, In-App Bell Inbox, Live Toasts, WebSockets / Presence)
  - [ ] Search & Related Items
  - [ ] Analytics & Live Visitors
  - [ ] AI Copilot & Knowledge Base
- **Custom Collections & Domain Workflows Needed**:
  - [List ONLY domain-specific collections not already covered by Asaas, e.g. `courses`, `lessons`, `enrollments`, `projects`, `properties`. Describe fields, relationships, and whether they are sellable (`payable`), reviewable (`defineSocialCollection`), searchable (`createSearchBeforeSync`), or have detail pages (`page-templates`).]
- **Custom Pages & UI Blocks Needed**:
  - [List custom CMS pages (in `pages`), dynamic detail templates (in `page-templates`), brand-new custom blocks, AND any built-in Asaas storefront/account/shell surfaces to replace with custom branded UX via `@bunyaan/asaas/sdk` (e.g., Booking Wizard, Checkout, Order Confirmation, Cart / Cart Drawer, Account Portal, Security/2FA, Profile, Product/Service Grids, Cookie Banner).]
- **Branding, Header/Footer & Theme Direction**:
  - [e.g. Select/register a custom Light + Dark theme preset, primary/accent palette direction, typography preference, and whether to use the built-in Asaas Header & Footer or build custom replacements (`docs/2.12-custom-blocks-headers-footers-sdk.md` and `docs/2.9-custom-header-and-footer.md`).]
- **Unneeded Modules / Features to Disable & Hide**:
  - [List any Asaas modules, collections, globals, or blocks NOT needed for this project (e.g. if there are no bookings, disable `reservations`; if there is no storefront, disable `ecommerce` & hide `products`/`orders`/`carts`) so they are disabled in code and hidden from `/admin`.]
- **Additional Requirements / Constraints**:
  - [Add any external API integrations, compliance needs, or seed data you want created.]

---

## 2. Core Engineering Directive: Asaas-First, Never Rebuild

1. **Asaas Is Always the First Source**: Before writing any custom collection, auth flow, payment handler, upload collection, WebSocket server, notification dispatcher, UI component, hook, or installing any npm package, **check whether `@bunyaan/asaas` already provides it**.
2. **Use the Asaas SDK First for All Custom UI, Blocks, Headers, Footers & Overrides**: Whenever building custom blocks, custom Headers/Footers, or custom replacements for generic Asaas blocks/drawers, **always import from the 3 unified SDK entry points** — `@bunyaan/asaas/sdk` (Client UI), `@bunyaan/asaas/sdk/server` (Server Components), and `@bunyaan/asaas/sdk/schema` (block `config.ts` / `payload.config.ts`) — instead of wiring raw REST fetches, scattered subsystem imports, multiple separate context hooks, or session storage keys by hand.
3. **Do NOT Rebuild Existing Asaas Features**: Never hand-roll authentication, roles/RBAC, multi-currency pricing, shopping cart/checkout, shipping calculators, booking/slot-holding engines, categories/tags, reviews/likes/favourites, gamification/badges, notifications/alerts, WebSocket/socket servers or SSE streams, email/SMS/push dispatchers, newsletters/announcements, FAQs, contact forms, search indexing, sitemaps, redirects, SEO metadata, or inline visual editing.
4. **Do NOT Re-Install Bundled Plugins or Competing Libraries**: Every official Payload plugin, Bunyaan/Asaas plugin, `payload-reserve`, `payload-plugin-related-items`, and `@delmaredigital/payload-better-auth` is **already bundled and accessible through `@bunyaan/asaas` and `@bunyaan/asaas/plugins`**. Do not install them separately in `package.json`, and do not add competing libraries (e.g. NextAuth, Clerk, Auth0, standalone Socket.io/ws/Pusher setups, custom nodemailer/Resend/Twilio wrappers, custom S3 adapters, duplicate SEO/redirect/form/search plugins).
5. **Disable & Hide Everything Not Required by the Project (Keep `/admin` Clean)**: Only keep features enabled that the project actually uses. In `src/payload.config.ts`, disable unneeded features via `asaasPlugin({ modules, plugins })` (e.g., setting unused modules/plugins to `false`) AND explicitly hide any remaining unneeded collections, globals, or page builder blocks using `hideCollections`, `hideGlobals`, and `hideBlocks` (plus `hideCollectionsByRole` / `hideGlobalsByRole` for role-specific roles) so unused items never clutter the Payload Admin Panel (`docs/1.2-plugin-ecosystem-controls.md`).
6. **When Something Is Truly Not in Asaas**: Only after confirming a requirement is not covered by Asaas and its bundled plugins may you design a custom user-land solution (or carefully select an external library) — and even then, integrate it cleanly with Asaas themes, globals, auth, access control, localization, and hooks.
7. **Read Project-Root `./docs/` & `./.agents/` Skills First**: `create-asaas-app` places both `./docs/` and `./.agents/` directly at the root folder of this project. Before designing or writing any subsystem, read the engineering rules and AI skills in `./.agents/` (`./.agents/AGENTS.md`, `./.agents/README.md`, `./.agents/skills/*/SKILL.md`, and `./.agents/skills/payload/reference/*.md`) alongside the matching guides in `./docs/` (indexed in Section 11) to verify exact APIs and patterns.

---

## 3. Bundled Plugins & Subpath Exports (Configure via `asaasPlugin`, Never Re-Install)

All of the following plugins are pre-wired inside `@bunyaan/asaas` and controlled declaratively in `src/payload.config.ts` via `asaasPlugin({ modules, plugins, payable, extraBlocks, collections, uploadCollections, ... })`:

- **Asaas / Bunyaan Plugins**:
  - Categorization (`@bunyaan/payload-categorization`) — hierarchical root-scoped `categories` + centralized `tags`
  - Frontend Inline Visual Editor (`@bunyaan/payload-frontend-editor`) — on-page `<EditableText>`, `<EditableImage>`, `<EditableBackground>`, `editableImageField()`
  - Gamification (`@bunyaan/payload-gamifications`) — `badges`, `badge-media`, `user-badge-progress`, `user-activity-logs`, `createGamificationHook()`
  - Marketing (`@bunyaan/payload-marketing`) — `announcements`, `newsletters`, `subscribers`, `coupons`, `contact-media`
  - Realtime & Omnichannel Notifications (`@bunyaan/payload-realtime`) — persistent `alerts`, email/SMS/Web Push/WhatsApp/Telegram/Apprise dispatch, WebSocket channels (`/api/ws/auth`), live toasts, notification bell, presence & typing hooks
  - Social Engagement (`@bunyaan/payload-social`) — reviews, ratings, likes/dislikes, favourites, shares, testimonials, `defineSocialCollection()`
  - AI Copilot (`@bunyaan/payload-ai`) — optional AI assistant & knowledge base
  - Multisites Control Plane (`@bunyaan/payload-multisites`) — opt-in Hub-and-Spoke network monitoring, Bunyaan Realtime Cloud live KPIs, security posture audits & 7 auto-wired incident detectors, and POST-form Admin SSO (`plugins.multisites`)
- **Payload Official Plugins** (configured via `asaasPlugin({ plugins: { ... } })` and `@bunyaan/asaas/plugins`):
  - `@payloadcms/plugin-ecommerce` (products, variants, variantTypes, variantOptions, carts, orders, addresses)
  - `@payloadcms/plugin-stripe`
  - `@payloadcms/plugin-seo`
  - `@payloadcms/plugin-nested-docs`
  - `@payloadcms/plugin-redirects`
  - `@payloadcms/plugin-form-builder`
  - `@payloadcms/plugin-search` (`createSearchBeforeSync`)
  - `@payloadcms/storage-s3` (automatically wired to all Asaas upload collections and your `uploadCollections`)
  - `@payloadcms/plugin-import-export`
  - `@payloadcms/plugin-sentry` & `@payloadcms/plugin-mcp`
- **Ecosystem Plugins**:
  - **`payload-reserve`** (`reservePlugin`) — bookable `services`, `resources`, `schedules`, `reservations`, slot holds, calendar view
  - **`payload-plugin-related-items`** (`defineRelatedItemsCollection`) — BM25/Jaccard related content recommendations
  - **`@delmaredigital/payload-better-auth`** — Better Auth bridge integrated with Asaas Auth & `Globals → Auth Settings`

**Primary Unified Asaas SDK Entry Points (Prefer First for All Custom UI, Blocks, Headers & Footers):**
- `@bunyaan/asaas/sdk` — **Client (`'use client'`) only**:
  - Unified platform hook: `useAsaas()` (`i18n`, `theme`, `currency`, `settings`, `routing`, `auth`, `cart`, `editor`, `page`, `api`) & `resolveDetailUrl`
  - Unified imperative client API: `asaas`, `asaasClient`, `createAsaasClient()`, `AsaasRestError`
  - Headless domain controller hooks: `useBookingFlow`, `useCheckoutFlow`, `useOrderConfirmation`, `useAccountSecurity`, `useCatalog`, `useSocialEngagement`, `useContactForm`, `useNewsletterSubscription`, `useSiteSearch`, `useUserPortal`
  - Payments, notifications & geo helpers: `PaymentMethodTabs`, `registerAdapters`, `NotificationPreferencesForm`, `PushNotificationToggle`, `getCountriesList`
  - Visual Inline Editor: `EditableText`, `EditableImage`, `EditableBackground`, `FrontendEditToolbar`, `useFrontendEdit`
  - Theme, links, pricing & overrides: `ASAAS_THEME_TOKENS`, `getSectionBgClass`, `localizeText`, `resolveButtonFieldProps`, `resolveLink`, `formatPrice`, `formatAmount`, `resolveItemPrice`, `registerBlockComponent`, `registerBlockComponents`, `extendAsaasPlugin`
- `@bunyaan/asaas/sdk/server` — **React Server Components / `'only-server'` only**:
  - `asaasServer` (`context`, `header`, `footer`, `settings`, `theme`, `urls`, `pricing`, `collections`, `globals`, `products`, `services`, `posts`, `faqs`, `categories`, `profiles`), plus `getHeaderData`, `getFooterData`, `getPageUrls`, `appSettingsCache`, `getRequestLocale`, `getItemPrice`
- `@bunyaan/asaas/sdk/schema` — **`src/payload.config.ts`, block `config.ts`, CLI scripts (zero `'use client'` / zero React UI)**:
  - `defineBlock`, `createBlockLocales`, `commonBlockFields` (`alternateBgColor`, `sectionHeader`, `mediaImage`, `ctaButton`), all `@bunyaan/asaas/fields` factories (`buttonField`, `link`, `editableImageField`, `categoryField`, `payableFields`, etc.), `hideBlock`, `registerBlock`, `createBlock`, `DEFAULT_BLOCK_GROUPS`

**Specialized Subsystem Subpaths (for `payload.config.ts`, custom collections, hooks & server actions):**
- `@bunyaan/asaas` (`asaasPlugin`, `createAsaasUploadCollection`)
- `@bunyaan/asaas/fields` (all custom schema fields & validators)
- `@bunyaan/asaas/plugins` (`defineSocialCollection`, `defineRelatedItemsCollection`, `createSearchBeforeSync`, `createNotificationHook`, `createGamificationHook`, plugin option helpers)
- `@bunyaan/asaas/auth` (`Roles`, `extendRoles`, `registerRoles`, `allowRoles`, `allowRoleAccess`, `hasRole`, `isAdmin`, `isEditor`, `isMember`, `isAuthenticated`, `canAccessAdmin`)
- `@bunyaan/asaas/theme` (`useTheme`, `useHeaderTheme`, `ThemeProvider`, `ThemeVariables`, `InitTheme`, `getThemeData`, `registerThemeTemplate`, `registerLocaleFonts`, `pickForeground`)
- `@bunyaan/asaas/providers` (`useLocale`, `useCurrency`, `useAppSettings`, `useAuthSettings`, `usePaymentSettings`, `useCart`, `useCheckout`, `useFrontendEdit`)
- `@bunyaan/asaas/ui` (`AsaasButton`, `AsaasInput`, `AsaasField`, `AsaasFieldLabel`, `AsaasFieldDescription`, `AsaasFieldError`, `AsaasSelect`, `AsaasModal`, `AsaasIcon`, `MediaRenderer`, `ImageMedia`, `MultilineText`, `Price`, `CountryFlag`, `Pagination`, `SearchBar`, `CategoryFilter`, `Card`, `HeaderNotificationBell`, `HeaderSearch`, `LanguageSwitcher`, `ThemeSwitcher`)
- `@bunyaan/asaas/core` (`cn`, `getRequestLocale`, `getRequestCurrency`, `isRtlLocale`, `registerTranslations`, `resolveLink`, `resolveButtonFieldProps`, `resolvePrice`, `resolveItemPrice`, `formatPrice`, `formatDateTime`)
- `@bunyaan/asaas/views` (`AsaasLayout`, `AsaasPage`, `AsaasCatchAllPage`, `RenderBlocks`, `usePageDocument`, `usePageUrls`, `usePageUrl`)
- `@bunyaan/asaas/blocks` (`createBlock`, `registerBlockComponent`, `registerBlockComponents`)
- `@bunyaan/asaas/frontend-editor` (`EditableText`, `EditableImage`, `EditableBackground`, `editableImageField`, `useFrontendEdit`)
- `@bunyaan/asaas/utils` (`appSettingsCache`, `getAppSettings`, `getHeaderData`, `getFooterData`, `getCachedGlobal`, `resolvePayloadUploadConfig`)
- `@bunyaan/asaas/server` (`getCachedGlobal`, `getCachedDocument`, `getItemPrice`, `validateCheckoutPricing`, `addAlert`, `sendAlertForAdmins`, `registerPayable`)
- `@bunyaan/asaas/notifications` (server dispatch, presets & hooks: `sendNotification`, `notify`, `dispatchEvent`, `dispatchRealtime`, `addAlert`, `sendAlertForAdmins`, `sendAlertNotification`, `sendEmailForAdmins`, `createAfterChangeHook`, `createAfterDeleteHook`, `registerNotificationEvent`, `registerNotificationTemplates`, `overrideAsaasNotificationTemplates`; plus client-safe realtime socket hooks/UI via `@bunyaan/payload-realtime/react`, `@bunyaan/payload-realtime/client`, and `@bunyaan/payload-realtime/actions/alerts`: `NotificationProvider`, `useNotifications`, `usePresence`, `useTypingIndicator`, `useConnectionStatus`, `usePushSubscription`, `LiveIndicator`, `NotificationBell`, `NotificationPreferencesForm`, `PushNotificationToggle`, `ConnectTelegramButton`, `RealtimeToastListener`, `getNotificationClientConfigAction`)
- `@bunyaan/asaas/payments`, `@bunyaan/asaas/ecommerce`, `@bunyaan/asaas/reservations`, `@bunyaan/asaas/social`, `@bunyaan/asaas/gamification`, `@bunyaan/asaas/marketing`, `@bunyaan/asaas/analytics`, `@bunyaan/asaas/multisites` (`multisitesPlugin`, `emitNetworkEvent`, `reportSecurityIncident`, Hub live hooks & Admin views)

---

## 4. Database-First Pages, Blocks & Backend Decoupling (Mandatory Principle)

- **All pages are dynamic and created from the database (Payload CMS)** — do not scaffold repetitive hard-coded frontend route files:
  1. **`pages` Collection**: Build all standalone, marketing, landing, catalog, auth/2FA, and portal pages as CMS documents composed of Payload Blocks (`layout`) served via `AsaasPage` (`/`) and `AsaasCatchAllPage` (`/[...slug]`).
  2. **`page-templates` Collection**: Build detail pages for built-in collections (`products`, `posts`, `services`, `users`) and **every custom collection** (e.g. `/courses/[slug]`, `/projects/[slug]`) using `page-templates` (`collectionSlug`, `onSlug`, `isDefault`, `layout`). Add an optional `pageTemplate` relationship field (`relationTo: 'page-templates'`, `filterOptions: { collectionSlug: { in: ['<my-slug>'] } }`) to custom collections so editors can assign alternate templates per item. Read the resolved record inside blocks via `props.document` (Server) or `usePageDocument()` (Client, from `@bunyaan/asaas/views`).
  3. **Every Frontend UI Must Be a Decoupled Payload Block**: Client block UI components (`'use client'`) must NEVER import `payload`, `@payload-config`, DB clients, `@delmaredigital/payload-better-auth`, `@bunyaan/asaas/sdk/server`, or `'only-server'` services (`@bunyaan/asaas/server`). Communicate strictly through **`@bunyaan/asaas/sdk`** (`useAsaas()`, `asaas`, and headless domain hooks), optionally paired with a thin async Server Component wrapper using **`@bunyaan/asaas/sdk/server`** (`asaasServer`).
  4. **Feature-Specific Dynamic Pages (`Website Settings` Slugs + `seedPages`)**: Whenever a feature introduces a dedicated page (e.g., `two-factor`, `two-factor/setup`, `account/security`), add its slug to **Website Settings** (`settings` global), expose it on `PageUrls` (`pageUrls.service.ts` / `useAsaas().routing.urls`), and seed the CMS page in `seedPages` (`seedPages.ts` / `migratePages.ts`).
  5. **Pre-Wired Block Registration & Built-In Block Overrides**: All blocks (built-in or custom) must respect `hideBlocks`, `hideBlock`, and `extendAsaasPlugin({ hiddenBlocks, blocks, components })` across both `pages` and `page-templates`. `create-asaas-app` already scaffolds **`src/blocks/config.ts`** (`customBlocks` → wired into `asaasPlugin({ extraBlocks: customBlocks })` in `src/payload.config.ts`) and **`src/blocks/components.ts`** (`customBlockComponents` → wired automatically into `<AsaasLayout>`, `<AsaasPage>`, `<AsaasCatchAllPage>`, and `<AsaasNotFoundPage>`). Export custom block schemas from `src/blocks/config.ts` and register both new block renderers and replacements for built-in blocks/drawers (`booking-wizard`, `cart`, `cartDrawer`, `checkout`, `orderConfirmation`, `account`, `accountSecurity`, `profile`, `cookieBanner`, `notFound`) in `src/blocks/components.ts`.
  6. **Hard-Coded Next.js App Router Escape Hatch**: Only create physical Next.js routes (`src/app/(frontend)/<route>/page.tsx`) when a route genuinely requires bespoke interactive app behavior or custom route segment configs that cannot be modeled as a block on a CMS page. Any hard-coded route must live inside `src/app/(frontend)/` so it inherits `<AsaasLayout>` (Theme, Locale, Currency, Settings, Header, Footer, Auth).
- Seed initial CMS pages, `page-templates`, and sample records idempotently so the app works immediately out of the box.

---

## 5. Authentication, User Accounts, Profiles & RBAC (Mandatory)

- **ALL authentication MUST go through the Asaas Auth system**, which is powered by Better Auth and configurable directly by administrators in **`Globals → Auth Settings`** (sign-up policies, email/password, OAuth providers, WebAuthn passkeys, member TOTP two-factor policy `memberTwoFactorMode`, `forceAdminPanelTwoFactor` for all Admin Panel roles, password rules, forbidden usernames, session behavior), while Admins, Editors, and Moderators manage their personal 2FA in their Admin User Account settings.
- **Never** build custom login/register/2FA/password-reset endpoints or install third-party auth libraries. Use the built-in auth blocks (`login`, `register`, `forgotPassword`, `resetPassword`, `two-factor`, `two-factor-setup`, `accountSecurity`, `account`, `profile`, `publicProfile`, `userDashboard`) and `useAuthSettings()`.
- **Roles & Access Control**:
  - Use `@bunyaan/asaas/auth` (`Roles`, `isAdmin`, `isEditor`, `isMember`, `isAuthenticated`, `allowRoles`, `allowRoleAccess`) on every custom collection and global.
  - If the project requires extra domain roles (e.g. `instructor`, `doctor`, `vendor`), register them via `extendRoles(...)` / `asaasPlugin({ roles })` and control Admin Panel visibility via `hideCollectionsByRole` / `adminVisibility`.
  - Extend user accounts using Asaas's `users` and `profiles` collections rather than creating parallel user tables.

---

## 6. Notifications & Real-Time Socket Communication (Mandatory)

- **ALL notifications and real-time socket communications MUST go through Asaas and `@bunyaan/payload-realtime`**: Never build a standalone WebSocket/`Socket.io`/`ws` server, custom SSE stream, manual `pusher`/`pusher-js` setup outside the plugin, or raw `payload.sendEmail()` / `nodemailer` / `twilio` wrappers.
- **Omnichannel Dispatch, Email & Collection Hooks (Server-Side via `@bunyaan/asaas/notifications` & `@bunyaan/asaas/plugins`)**:
  - Send all transactional/domain notifications across Email, SMS, Web Push, WhatsApp, Telegram, Apprise, Persistent In-App Alerts, and Live WebSockets via `sendNotification()`, `notify()`, `sendEmailNotification()`, `sendSMSNotification()`, `sendEmailForAdmins()`, and built-in presets (`notifyOrderPlaced`, `notifyBookingCreated`, `notifyRefundRaised`, etc.).
  - Create persistent user/admin alerts + live toast broadcasts via `addAlert()` / `dispatchAlert()`, `sendAlertNotification(userId, alert, payload)`, and `sendAlertForAdmins(alert, payload)`.
  - Broadcast custom real-time WebSocket events (chat, live status updates, collaborative rooms, feeds) via `dispatchRealtime()` / `dispatchEvent()`, or wire automatic collection lifecycle broadcasts via `createNotificationHook()` (`@bunyaan/asaas/plugins`), `createAfterChangeHook()` / `createAfterDeleteHook()` (`@bunyaan/asaas/notifications`), or `asaasPlugin({ plugins: { realtime: { collections: { ... } } } })`.
  - **Zero-Blocking Mandate & Bundle Boundaries**: Dispatch asynchronously without failing primary database writes or checkouts, never call server dispatchers directly from `'use client'` files (bridge client actions through `'use server'` Server Actions after `payload.auth({ headers })`), and register custom templates/events via `registerNotificationEvent()`, `registerNotificationTemplates()`, or `overrideAsaasNotificationTemplates()`.
- **Client-Side WebSockets, Presence & Inbox UI (`@bunyaan/payload-realtime/react` & `/client`)**:
  - `<AsaasLayout>` automatically mounts `<RealtimeToastListener />` for authenticated users and `@bunyaan/asaas/ui` provides `<HeaderNotificationBell />` synced with live socket events.
  - For custom live UI or collaborative features, fetch public WebSocket connection config via `getNotificationClientConfigAction()` (never expose `appSecret` or `saasApiKey` to clients), wrap client trees in `<NotificationProvider>`, and subscribe via `useNotifications({ channel })`, `usePresence('presence-...')`, `useTypingIndicator('presence-...')`, `useConnectionStatus()`, `usePushSubscription()`, and `<LiveIndicator />`.
  - Use `private-*` / `presence-*` channels so `/api/ws/auth` enforces Payload session authorization automatically, and reuse `<NotificationBell />`, `<NotificationPreferencesForm />`, `<PushNotificationToggle />`, `<ConnectTelegramButton />`, and alert actions (`getDropdownAlertsAction`, `getUnseenAlertsCountAction`, `markAlertsAsSeenAction`, `markAlertAsSeenAction`, `dismissAlertAction`).
- **Admin Runtime Configuration**: Manage WebSocket/Soketi/SaaS mode credentials, channel master toggles, VAPID keys, and sender overrides in **`Globals → Notification Settings`** (`notification-settings`); end-user category opt-outs and Quiet Hours live in `notification-preferences` (see `.agents/skills/realtime/SKILL.md` and `docs/6.0-notifications-and-alerts.md` – `docs/6.3-realtime-deployment.md`).

---

## 7. Creating New Collections (Mandatory Asaas Standards)

Every new Payload collection created for this project MUST follow these rules:

1. **Add an Admin Panel Icon to Every New Collection**: Provide a clean inline SVG icon via `admin: { custom: { icon: '<svg ...>...</svg>' } }` (automatically extracted by `asaasPlugin`) or via `asaasPlugin({ icons: { '<slug>': '<svg ...>' } })`.
2. **Use `createAsaasUploadCollection()` for All Upload / Media Collections**: Never define raw `upload: { ... }` collections by hand. Create them with `createAsaasUploadCollection({ slug, labels, staticDir, ... })` from `@bunyaan/asaas` and pass them into **both** `collections: [...]` and `uploadCollections: [...]` in `asaasPlugin(...)` so S3/R2 storage, unique filename hooks, folders, Media Hub integration, alt/caption fields, and rich media previews are wired automatically.
3. **Use Asaas Categorization for Categories & Tags**: Never create custom `*-categories` or `*-tags` collections. Always use `categoryField({ rootSlug: '<collection-slug>', hasMany: true })` and `tagField()` from `@bunyaan/asaas/fields`.
4. **Always Use Asaas Built-In Custom Fields & Validators (`@bunyaan/asaas/fields`)**:
   - Action CTAs & links → `buttonField()`, `link()`, `linkGroup()`
   - Inline-editable images → `editableImageField({ relationTo: 'page-media' | '<custom-media>' })`
   - Relational media previews → `relationalMediaPreviewField()`
   - Colors & icons → `colourPickerField()`, `iconField()`
   - International & geo inputs → `telephoneField()` / `phoneField()`, `countryField()`, `currencyField()`
   - Multi-currency pricing for custom sellable items → `payableFields()` / `currencyPricingFields()` + register in `asaasPlugin({ payable: { collections: { ... } } })`
   - SEO & hierarchy → `seoTab()` / `seoField()`, `parentField()`, `breadcrumbsField()`
   - Validators → `validateTextLength`, `validateNonNegativeNumber`, `validatePositiveNumber`, `validateNumberBounds`, `validateUsernameField`
5. **Wire Built-in Cross-Plugin Integrations**:
   - Social reviews/likes/favourites → `defineSocialCollection(...)`
   - Related items → `defineRelatedItemsCollection(...)`
   - Global search indexing → `createSearchBeforeSync(...)`
   - Notifications & realtime sockets → `createNotificationHook(...)` / `createAfterChangeHook(...)` + `sendNotification()` / `notify()` / `dispatchRealtime()` / `addAlert()` / `sendAlertForAdmins()`
   - Gamification activity & badges → `createGamificationHook(...)`
6. **Localization & Textarea Preservation**: Set `localized: true` on all user-facing text/textarea/richText fields, provide bilingual admin labels (`{ en: '...', ar: '...' }`), and always render `textarea` fields with `<MultilineText />` or `<EditableText multiline />` so newlines and whitespace are preserved.

---

## 8. Theme System, Design Tokens & UI Integration Rules (Mandatory)

1. **Strict Semantic Token Compliance**: Never hardcode hex values or `bg-white` / `text-black` / `bg-gray-*` / `bg-slate-*` in components or blocks. Always use `asaas.theme.sectionBg(alternateBgColor)`, `asaas.theme.tokens.*`, or Asaas semantic tokens:
   - Canvas & elevation: `bg-background`, `bg-surface theme-alt-bg` (when `alternateBgColor` is enabled), `bg-card`, `text-card-foreground`, `bg-popover`, `text-popover-foreground`
   - Text & borders: `text-foreground`, `text-muted-foreground`, `border-border`, `border-input`, `ring-ring` *(Note: custom CMS palettes map `--card`, `--surface`, and `--muted` to `surface`, so avoid placing `bg-muted` elements directly inside `bg-card` containers — use `bg-muted-foreground/20` or `border-border` instead so elements stay visibly distinct on every palette.)*
   - Brand & status: `bg-primary`, `text-primary-foreground`, `bg-secondary`, `bg-accent`, `bg-muted`, `bg-destructive`, `bg-success`, `bg-warning`, `bg-error`
   - Header / Footer / Sidebar: `bg-header-bg`, `text-header-foreground`, `bg-footer-bg`, `text-footer-foreground`
   - Custom CSS / CSS Modules: consume `var(--card)`, `var(--foreground)`, `var(--border)`, `var(--primary)`, `var(--radius-xl)`, `var(--font-sans)`
2. **Dual Light & Dark Mode**: Ensure every component looks sharp in both `html[data-theme='light']` and `html[data-theme='dark']`. Use Tailwind's `dark:` variant (bound to `[data-theme='dark']`) only for mode-specific adjustments (shadows, dual logos, glass tints), and avoid SSR hydration mismatches with `asaas.theme.isDark` / `useTheme().isDark`. Use `asaas.theme.palette` (`useTheme()`) for canvas/SVG/chart hex colors, and `asaas.theme.setHeaderTheme()` (`useHeaderTheme()`) if a dark hero needs dark header contrast.
3. **Register Custom Brand Palettes Properly**: If the project specifies custom brand colors or fonts, register them via `asaasPlugin({ theme: { templates: { ... }, fonts: { ... } } })` with explicit `colors` and `darkColors` guaranteeing WCAG AA contrast (`>= 4.5:1`).
4. **Reuse Asaas UI Components & Unified SDK Context (`@bunyaan/asaas/ui` + `@bunyaan/asaas/sdk`)**: Always use `<AsaasButton>` (with `resolveButtonFieldProps`), `<AsaasInput>`, `<AsaasField>`, `<AsaasFieldLabel>`, `<AsaasFieldDescription>`, `<AsaasFieldError>`, `<AsaasSelect>`, `<AsaasModal>`, `<AsaasIcon>`, `<MediaRenderer>`, `<ImageMedia>`, `<MultilineText>`, `<Price>`, `<CountryFlag>`, `<Pagination>`, and `<SearchBar>` from `@bunyaan/asaas/ui`. Access `i18n` (`locale`, `dir`, `isRtl`, `t`, `localizeText`), `theme`, `currency`, `settings`, `routing`, `auth`, `cart`, `editor`, `page`, and `api` through **`useAsaas()`** (`@bunyaan/asaas/sdk`), use logical Tailwind classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`) for RTL/LTR, and wire `<EditableText>` + `<EditableImage>` from `@bunyaan/asaas/sdk`.
5. **Header & Footer (Built-In or Custom Replacement)**:
   - By default, configure links, logos, and utility controls through the built-in Asaas **Header** and **Footer** globals (`Globals → Header` & `Globals → Footer`).
   - Whenever the design calls for a bespoke navigation bar or footer layout, replace them cleanly following `docs/2.12-custom-blocks-headers-footers-sdk.md` and `docs/2.9-custom-header-and-footer.md`: define `CustomHeaderConfig` / `CustomFooterConfig` references in `asaasPlugin({ header, footer })`, fetch initial data in Server Components via `asaasServer.header()` / `asaasServer.footer()` (`@bunyaan/asaas/sdk/server`), and render your client UI with `useAsaas()` (`@bunyaan/asaas/sdk`) passed into `<AsaasLayout headerComponent={CustomHeader} footerComponent={CustomFooter}>` in `src/app/(frontend)/layout.tsx`. Any custom Header/Footer must still integrate with Asaas Theme tokens, `theme.headerTheme`, Light/Dark logos, Locale/RTL (`i18n`), Website Settings (`settings`), dynamic URLs (`routing.urls`), Currency, Cart, Auth, Search, and Notifications.
6. **Trim Unused Code & Admin Panel Clutter**:
   - Explicitly disable every unneeded module or plugin (`modules.*: false`, `plugins.*: false`) and hide any unused collections, globals (`hideCollections`, `hideGlobals`), or blocks (`hideBlocks`) inside `asaasPlugin(...)` so editors only see what belongs to this project in `/admin`. If Header, Footer, or Announcements are unwanted, set `header: false`, `footer: false`, or `announcement: { enabled: false, hidden: true }` cleanly.

---

## 9. Custom Block Development with the Asaas SDK (`@bunyaan/asaas/sdk*`)

Every custom block, header/footer replacement, and built-in block override MUST follow `.agents/skills/custom-ui-sdk/SKILL.md`, `docs/2.12-custom-blocks-headers-footers-sdk.md`, `.agents/skills/block-development/SKILL.md`, and `docs/2.8-block-development-guide.md`:

1. **Schema & Registration (`@bunyaan/asaas/sdk/schema`)**: Define block schemas cleanly in `src/blocks/<name>/config.ts` (zero `'use client'` or React UI imports) using `defineBlock()`, `createBlockLocales()`, `commonBlockFields` (`alternateBgColor`, `sectionHeader`, `mediaImage`, `ctaButton`), and `editableImageField({ relationTo: 'page-media', asGroup: true, overrides: { name: '...', localized: true } })`. Keep text/labels/KPI stat values (`50+`, `175K`) localized (`localized: true`) so editors can save values per locale. Export schemas from `src/blocks/config.ts` (`customBlocks` → `asaasPlugin({ extraBlocks: customBlocks })` or `overrides`) and bind React components in `src/blocks/components.ts` (`customBlockComponents`).
2. **Unified Client Context (`useAsaas()` from `@bunyaan/asaas/sdk`)**: Inside `'use client'` blocks, call `const asaas = useAsaas()` as your single entry point instead of manually wiring 10+ separate hooks:
   - **Locale & RTL/LTR**: `asaas.i18n.locale`, `asaas.i18n.dir`, `asaas.i18n.isRtl`, `asaas.i18n.t()`, `asaas.i18n.switchLocale()`, `asaas.i18n.localizeText()`, `asaas.i18n.formatDate()` — always set `dir={asaas.i18n.dir}` and use logical Tailwind spacing (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`).
   - **Theme & Dark Mode**: `asaas.theme.sectionBg(alternateBgColor)`, `asaas.theme.tokens`, `asaas.theme.palette`, `asaas.theme.isDark`, `asaas.theme.toggle()`.
   - **Currency & Money Contract**: `asaas.currency.code`, `asaas.currency.resolve()`, `asaas.currency.format()`, `asaas.currency.set()` (and `<Price />` from `@bunyaan/asaas/ui`), following `docs/4.0-money-contract.md`.
   - **Website Settings, Dynamic URLs & Current Doc**: `asaas.settings.features` (`bookingsEnabled`, `ecommerceEnabled`, `gamificationEnabled`), `asaas.routing.urls`, `asaas.routing.detailUrl(collection, doc)`, `asaas.routing.navigate()`, `asaas.page.document` (for `page-templates`), `asaas.auth`, `asaas.cart` (`items`, `addItem`, `openDrawer`, `proceedToCheckout()`), and `asaas.api` (`asaasClient`).
3. **Headless Domain Controller Hooks & Built-In Surface Replacements (`@bunyaan/asaas/sdk`)**: Whenever replacing generic Asaas flows, mount the SDK's pre-built headless state machines rather than reimplementing API calls or checkout/slot-hold wiring:
   - **Bookings & Single Service Forms** → `useBookingFlow({ initialService, lockService, allowResourceSelection, checkoutSlug })`
   - **Checkout & Order Confirmation** → `useCheckoutFlow({ returnBookingSlug })` + `<PaymentMethodTabs />`, and `useOrderConfirmation()`
   - **Cart Page & Floating Cart Drawer** → `asaas.cart` (`items`, `isDrawerOpen`, `openDrawer`, `closeDrawer`, `proceedToCheckout`) + `<AsaasLayout cartDrawerComponent={...} />`
   - **Products / Services / Posts Grids & Filters** → `useCatalog({ collection, includeFilters: true })`
   - **Social Engagement (Likes, Favourites, Reviews, Shares)** → `useSocialEngagement({ collection, id })`
   - **Lead Capture / Contact & Newsletters** → `useContactForm()` and `useNewsletterSubscription({ loadCategories: true })`
   - **Site Search** → `useSiteSearch({ limit, searchIn })`
   - **Customer Account Portal, Security/2FA & Profiles** → `useUserPortal({ autoFetch: true })`, `useAccountSecurity()`, `asaas.auth`, `NotificationPreferencesForm`, `PushNotificationToggle`, `getCountriesList(locale)`
   - **Shell Drawers & Cookie Banner** → pass custom renderers via `customBlockComponents` or `<AsaasLayout cartDrawerComponent={...} cookieBannerComponent={...} />`.
4. **Visual Inline Editing (`EditableText` & `EditableImage` from `@bunyaan/asaas/sdk`)**: Pass `{...asaas.editor.editableProps(pageId, blockId, 'field')}` to `<EditableText>` (with `multiline` for `textarea` fields, and modeling inline-editable numbers/metrics as localized `text` fields), and pass `value={imageGroup ?? { image: null, fit: 'cover' }}`, `pageId`, `blockId`, `field`, `fitField`, `locale={asaas.i18n.locale}`, `collection="page-media"` to `<EditableImage>` (avoid `overflow-hidden` directly around editable controls so triggers and popovers are never clipped).
5. **SSR & Custom Collection Data Access (`@bunyaan/asaas/sdk/server`)**: Prefer `asaasServer` in Server Components (`asaasServer.context()`, `asaasServer.header()`, `asaasServer.footer()`, `asaasServer.products.list()`, `asaasServer.services.list()`, `asaasServer.posts.list()`, `asaasServer.pricing.resolve()`, `asaasServer.profiles.getPublic()`, `asaasServer.collections.find/findById/findBySlug` which enforce `overrideAccess: false` with the request user by default). **Never expose raw secret-bearing globals (`settings`, `auth-settings`, `payment-settings`, `notification-settings`, `ai-settings`) to Client Components.** For custom domain mutations not covered by `asaas` client methods, use authenticated `'use server'` Server Actions (`payload.auth({ headers: await headers() })`, `overrideAccess: false`, `revalidatePath`) or Payload REST endpoints (`/api/<collection>` with `credentials: 'include'`), and never trust client-submitted prices, totals, ownership IDs, or roles.

---

## 10. Built-In Asaas Features to Reuse Directly

Whenever the project needs any of the following, wire/configure the built-in Asaas module rather than creating custom equivalents:

- **Content & Editorial**: `posts` (blog + `postsList` / `featuredPost` / `singlePost`), `faqs` (`faq` block), `contacts` (`contactBlock`), `richTextEditor`, `form-builder` (`formBlock` for CMS-authored forms), `pages` & `page-templates`.
- **eCommerce & Payments**: `products`, `variants`, `variantTypes`, `variantOptions`, `carts`, `orders`, `shipping-zones`, `coupons`, checkout/payment adapters (Stripe, PayPal, Mollie, Bank Transfer/COD), plus `payable.collections` for selling custom entities (e.g. courses, memberships, tickets).
- **Bookings & Reservations**: `services`, `resources`, `schedules`, `reservations`, `bookingWizardPage`, `bookingHistory`, `bookingDetail`, `servicesList`, `servicesGrid`, `featuredService`.
- **Marketing & Engagement**: `announcements` (bar + countdown), `newsletters` & `subscribers` (`subscriptionBlock`, unsubscribe view), `coupons`, `adsenseBlock`.
- **Social & Gamification**: `reviews`, `testimonials`, likes/dislikes/favourites/shares (`@bunyaan/asaas/social`), `badges`, `user-badge-progress`, `user-activity-logs` (`@bunyaan/asaas/gamification`).
- **Notifications, Realtime Sockets & Analytics**: `sendNotification()`, `notify()`, `dispatchRealtime()`, `dispatchEvent()`, `addAlert()`, `sendAlertForAdmins()`, `sendAlertNotification()`, `<RealtimeToastListener>`, `<HeaderNotificationBell>`, `<NotificationBell>`, `<NotificationPreferencesForm>`, `<PushNotificationToggle>`, `useNotifications()`, `usePresence()`, `useTypingIndicator()`, `analytics` tracking & dashboard widgets.
- **User Accounts & Profiles**: `users`, `profiles`, `notification-preferences`, `/account`, `/profile`, `/u/[userId]` public profiles.

---

## 11. Project-Root Docs & `.agents/` Skills Map (Read Before Implementing)

After running `create-asaas-app`, **both `./.agents/` and `./docs/` sit directly at the root folder of your project**. Before implementing any feature, inspect the relevant rules and skill guides in `./.agents/` alongside the detailed guides in `./docs/`:

### A. Project-Root `.agents/` Rules & AI Skills (`./.agents/`)

| Resource | Read First For |
| :--- | :--- |
| `.agents/AGENTS.md` | Master Asaas engineering rules, coding standards, subpath imports, security/RBAC & architecture invariants |
| `.agents/README.md` | Overview and index of all available Asaas AI agent skills |
| `.agents/skills/asaas-template/SKILL.md` | Primary Asaas platform skill: subpath exports, curried plugin factories, reusable fields, UI primitives & Docker/Dokploy deployment |
| `.agents/skills/custom-ui-sdk/SKILL.md` | **Unified Asaas SDK skill**: `useAsaas()`, `asaas`, `asaasServer`, `defineBlock()`, headless hooks (`useBookingFlow`, `useCheckoutFlow`, `useCatalog`, `useSocialEngagement`, `useUserPortal`), inline editing, and block/drawer overrides |
| `.agents/skills/block-development/SKILL.md` | Mandatory rules for custom CMS blocks (theme tokens, EN/AR `config.locales.ts`, responsive layout, Frontend Editor) |
| `.agents/skills/realtime/SKILL.md` | Notifications & Soketi WebSocket skill: zero-blocking hooks, `notify()`, email templating, `useNotifications`, `usePresence`, `useTypingIndicator` & persistent alerts |
| `.agents/skills/payload/SKILL.md`, `.agents/skills/payload/README.md` | Payload CMS v3 architecture, core collections, fields, hooks, access control, transactions & Local API |
| `.agents/skills/payload/reference/*.md` | Deep Payload v3 topic references: `COLLECTIONS.md`, `FIELDS.md`, `FIELD-TYPE-GUARDS.md`, `HOOKS.md`, `ACCESS-CONTROL.md`, `ACCESS-CONTROL-ADVANCED.md`, `QUERIES.md`, `ENDPOINTS.md`, `ADAPTERS.md`, `PLUGIN-DEVELOPMENT.md`, `ADVANCED.md` |
| `.agents/skills/cms-migration/SKILL.md`, `.agents/skills/cms-migration/reference/PAYLOAD-FIELD-REFERENCE.md` | Schema design and field mapping when migrating content from external CMSs |

### B. Project-Root Documentation Library (`./docs/`)

| Area | Read First |
| :--- | :--- |
| Full Index & Subpath Architecture | `docs/index.md`, `docs/1.1-architecture.md`, `docs/1.2-plugin-ecosystem-controls.md` |
| Database-First Pages, `page-templates` & Routing | `docs/2.0-cms-pages-and-routing.md`, `docs/2.1-interactive-blocks-and-services.md` |
| Admin Panel, Widgets, Media Hub & Icons | `docs/2.2-admin-panel-and-components.md` |
| Custom Fields & Validators (`@bunyaan/asaas/fields`) | `docs/2.3-custom-fields-reference.md` |
| Complete Fields, UI Components, Hooks & Utilities Reference | `docs/2.10-custom-fields-ui-components-and-utils.md` |
| Theme System, Design Tokens & Light/Dark Mode | `docs/2.4-theme-system.md` |
| Locale, i18n & RTL/LTR | `docs/2.5-locale-and-i18n-system.md` |
| Media Storage & `createAsaasUploadCollection` | `docs/2.6-media-storage.md` |
| Pagination & Filtering | `docs/2.7-pagination-and-filtering.md` |
| Custom Block Rules, Globals & Collection CRUD | `docs/2.8-block-development-guide.md` |
| Custom Blocks, Headers & Footers SDK (`@bunyaan/asaas/sdk*`) | `docs/2.12-custom-blocks-headers-footers-sdk.md` |
| Custom Header & Footer | `docs/2.9-custom-header-and-footer.md` |
| Authentication, Better Auth & RBAC | `docs/3.0-authentication-and-rbac.md`, `docs/3.1-captcha-security.md` |
| API Routes & Server Actions | `docs/3.2-api-routes-and-server-actions.md` |
| Money Contract, Multi-Currency & Polymorphic Payables | `docs/4.0-money-contract.md`, `docs/4.1-currency-system.md` |
| eCommerce, Shipping Zones & Payments | `docs/4.2-ecommerce-system.md`, `docs/4.3-shipping-system.md`, `docs/4.4-payment-system.md`, `docs/4.5-payment-architecture.md` |
| Reservations & Bookings (`payload-reserve`) | `docs/4.6-reservations-and-bookings.md` |
| Categorization (`categoryField`, `tagField`) | `docs/5.0-categories-and-tags.md` |
| Social Engagement & Testimonials | `docs/5.1-social-engagement.md` |
| Gamification & Badges | `docs/5.2-gamification-system.md` |
| Marketing, Newsletters, Announcements & Coupons | `docs/5.3-marketing-and-newsletters.md` |
| Frontend Inline Visual Editing | `docs/5.4-frontend-inline-editing.md` |
| Notifications & Realtime Sockets | `docs/6.0-notifications-and-alerts.md`, `docs/6.1-realtime-architecture.md`, `docs/6.2-realtime-alerts-system.md`, `docs/6.3-realtime-deployment.md` |
| AI Copilot, Knowledge Base, Search & Related Items | `docs/7.0-ai-copilot-integration.md`, `docs/7.1-ai-knowledge-base.md`, `docs/7.2-search-and-related-items.md` |
| Official & Bundled 3rd-Party Plugins | `docs/7.3-official-and-third-party-plugins.md` |

---

## 12. Implementation Workflow & Verification

Execute in this order:
1. **Audit & Plan**: Inspect the project root `./.agents/` rules & skills (`./.agents/AGENTS.md`, `./.agents/README.md`, `.agents/skills/custom-ui-sdk/SKILL.md`, `.agents/skills/block-development/SKILL.md`, and relevant `.agents/skills/*/SKILL.md` + `payload/reference/*.md`) plus the relevant `./docs/*.md` guides (especially `docs/2.12-custom-blocks-headers-footers-sdk.md` for custom UIs/blocks/headers/footers). Present a concise architectural plan mapping every requirement to existing Asaas capabilities vs. genuinely new custom collections, blocks, SDK overrides, and page templates — confirming zero duplicated plugins or features.
2. **Schema & Plugin Configuration**: Configure `src/payload.config.ts` (`asaasPlugin`): enable required modules/plugins, disable unneeded ones (`false`), hide any unused collections/globals/blocks (`hideCollections`, `hideGlobals`, `hideBlocks`) so they stay out of the Admin Panel, define custom upload collections with `createAsaasUploadCollection`, define custom collections with admin SVG icons + `@bunyaan/asaas/fields` + `@bunyaan/asaas/auth` access control + cross-plugin hooks (including realtime notification hooks and templates), configure or replace `header`/`footer`, author custom block schemas via `@bunyaan/asaas/sdk/schema` (`defineBlock()`, `createBlockLocales()`, `commonBlockFields`), and export them from `src/blocks/config.ts` (`customBlocks`).
3. **Generate Payload Artifacts**: Run `pnpm generate:types` and `pnpm generate:importmap` whenever collections, globals, or admin components change.
4. **UI Blocks & Seeding (Use `@bunyaan/asaas/sdk` & `@bunyaan/asaas/sdk/server`)**: Build custom Server/Client blocks, custom Headers/Footers, and built-in block/drawer replacements using `useAsaas()`, `asaasServer`, headless domain controller hooks (`useBookingFlow`, `useCheckoutFlow`, `useCatalog`, `useSocialEngagement`, `useUserPortal`, etc.), `EditableText`/`EditableImage`, and `@bunyaan/asaas/ui`, adhering strictly to theme tokens, light/dark mode, locale/RTL, currency, and `MultilineText`, while routing all authentication through Asaas Auth and all notifications/WebSocket features through `@bunyaan/asaas/notifications` and `@bunyaan/payload-realtime`. Register custom block renderers and overrides in `src/blocks/components.ts` (`customBlockComponents` — already wired into `<AsaasLayout>`, `<AsaasPage>`, `<AsaasCatchAllPage>`, and `<AsaasNotFoundPage>`), and create/update an idempotent seed script provisioning initial `pages`, `page-templates`, `categories`, and sample data.
5. **Verify**: Run typecheck (`pnpm typecheck`), lint (`pnpm lint`), and automated tests (`pnpm test`), fixing any errors before finishing.
````

---

## Tips for Best Results

- **Be specific in Section 1**: The clearer your custom collections, user roles, and workflows are in Section 1, the better the AI will map them onto Asaas's existing modules (`payable`, `reservePlugin`, `defineSocialCollection`, `page-templates`, etc.).
- **Keep your project-root docs & `.agents/` updated**: Because the prompt instructs the AI to inspect both `./.agents/` (engineering rules and skills) and `./docs/` at the root folder of your project before coding, any project-specific rules or skill updates you add to `./.agents/` will automatically be respected.
- **Pair with Admin configuration**: Remember that brand theme presets (`Globals → Theme`), auth providers & passkeys (`Globals → Auth Settings`), notification & WebSocket channels (`Globals → Notification Settings`), payment keys (`Globals → Payment Settings`), page slugs & currencies (`Globals → Website Settings`), and page layouts (`Collections → Pages` / `Page Templates`) are all managed live from `/admin` with zero code redeployments.

---

> [← Back to Documentation Index](index.md)
