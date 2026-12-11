# Engineering Backlog & Implementation Roadmap — `@bunyaan/asaas`

> **Last updated:** December 2026
>
> **Current state:** `@bunyaan/asaas` (`v1.0.0`) runs on **Payload CMS `3.94.2`**, **Next.js `16.4.6`**, **React `19.3.1`**, **Tailwind CSS v4**, and **TypeScript `5.9.3`**. It composes all **8** workspace `@bunyaan/*` plugins, **11** official Payload plugins, and **4+** ecosystem plugins (`@delmaredigital/payload-better-auth`, `payload-reserve`, `payload-plugin-related-items`, `collectionActivityPlugin` / `testimonialsPlugin`).

> [!IMPORTANT]
>
> ### 🚀 Asaas v2.0 Strategic Direction (Major Next-Gen Goals)
>
> 1. **Payload CMS v4 Support**: Upgrade the core CMS engine to **Payload CMS v4** (`Asaas v2.0`).
> 2. **TanStack First (Default Framework)**: Make **TanStack Start / TanStack** the **default storefront & app framework** (`@bunyaan/asaas-tanstack`), while keeping Next.js supported as a first-class headless adapter (`@bunyaan/asaas-next`).
> 3. **100% MACH Architecture Migration**: Transition the entire ecosystem to **Microservices, API-First, Cloud-Native, and Headless (MACH)** — see the full conversion plan in **[`MACH-architecture-plan.md`](./MACH-architecture-plan.md)**.

---

## Table of Contents — Ecosystem Plugins Roadmap

| Plugin              | Package                            | Status       | Roadmap / Plan                                                                 |
| :------------------ | :--------------------------------- | :----------- | :----------------------------------------------------------------------------- |
| **Asaas**           | `@bunyaan/asaas`                   | Production   | [Roadmap Overview](#roadmap-overview)                                          |
| **Categorization**  | `@bunyaan/payload-categorization`  | Production   | [TODO.md](../categorization/TODO.md)                                           |
| **Frontend Editor** | `@bunyaan/payload-frontend-editor` | Production   | [TODO.md](../frontend-editor/TODO.md)                                          |
| **Gamification**    | `@bunyaan/payload-gamifications`   | Production   | [TODO.md](../gamification/TODO.md)                                             |
| **Marketing**       | `@bunyaan/payload-marketing`       | Production   | [TODO.md](../marketing/TODO.md)                                                |
| **Multisites**      | `@bunyaan/payload-multisites`      | Production   | [README.md](../multisites/README.md)                                           |
| **Realtime**        | `@bunyaan/payload-realtime`        | Production   | [TODO.md](../realtime/TODO.md)                                                 |
| **Social**          | `@bunyaan/payload-social`          | Production   | [TODO.md](../social/TODO.md)                                                   |
| **AI**              | `@bunyaan/payload-ai`              | Experimental | [ai-first-implementation-plan.md](../ai/plans/ai-first-implementation-plan.md) |

---

## Roadmap Overview

| Milestone                                                | Scope & Domain                                                                                                                                             | Status                | Priority      |
| :------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- | :------------ |
| **Core Plugin & Composition**                            | Zod options validation, lifecycle hooks, 8 `@bunyaan/*`, 11 official, 4 ecosystem plugins                                                                  | ✅ **Done**           | P0            |
| **Polymorphic `PayableItem` & Gateways**                 | `PayableItem`, `payableFields`, 7 gateway adapters, Express Broker OAuth, checkout pricing validation                                                      | ✅ **Done**           | P0            |
| **Multi-Currency & Automated FX Sync**                   | Canonical price triad, `resolvePrice()`, `fxSync.service.ts` + hourly `asaas:fx-sync`, `CurrencyMenu`                                                      | ✅ **Done**           | P0            |
| **Extensible RBAC & Multi-Method Auth**                  | `extendRoles`/`defineRole`/`defineAuthConfig`, 2FA (`TOTP`/backup codes), Magic Link, Phone/Email OTP, Social SSO                                          | ✅ **Done**           | P0            |
| **Reservations & 4-Mode Booking Payments**               | `payload-reserve`, `full \| deposit \| pay_on_arrival \| free`, slot holds, practitioner balancing                                                         | ✅ **Done**           | P0            |
| **Product Variations & Bulk Importer**                   | Visual swatches, `VariantAttributeSelector`, inventory aggregation, Bulk JSpreadsheet Editor, 9 import parsers                                             | ✅ **Done**           | P1            |
| **Multisites Control Plane & GDPR**                      | Hub-and-Spoke monitoring (`role: 'hub' \| 'agent' \| 'both'`), POST Admin SSO, GDPR Cookie Consent & Export                                                | ✅ **Done**           | P1            |
| **Social & Notification Decoupling**                     | `@bunyaan/asaas/social` barrel, bilingual notification templates via `overrideAsaasNotificationTemplates()`                                                | ✅ **Done**           | P1            |
| **Testing Infrastructure**                               | `112` `.test.(ts\|tsx)` files in `plugins/asaas/src` + integration & Playwright specs in `dev/asaas-demo`                                                  | ✅ **Done (Ongoing)** | P1            |
| **Theme Engine & Palette System**                        | 14 light/dark presets, SSR `ThemeVariables`, Header/Footer WCAG chrome & custom replacement; adaptive palette & `colorRole` remaining                      | 🟡 **Partial**        | P0            |
| **Discounts, Coupons & Promotions**                      | Basic `%`/`fixed` coupons (`coupons`), checkout validation & `orders.couponCode`; BOGO/tiered/bundles & `<VoucherInput />` remaining                       | 🟡 **Partial**        | P1            |
| **Customer Portal & Account Hub**                        | `/account/*`, `/orders`, `/order-detail`, `/bookings`, `/booking-detail`, manual guest order claim; auto-linking, fulfillment & `/orders/track` remaining  | 🟡 **Partial**        | P2            |
| **Subscriptions & Customer Portal**                      | `subscriptions` collection, Stripe/Mollie sync, HMAC Stripe Portal (`GET /api/stripe/portal`); multi-cadence & Dunning remaining                           | 🟡 **Partial**        | P3            |
| **SaaS Licensing Client SDK**                            | `src/licensing/` (`LicenseManager`, `validator.ts`, `portalClient.ts`) scaffolded; crypto sig verification & runtime gating remaining                      | 🟡 **Partial**        | P3            |
| **P1 — Warehouse & Multi-Location Stock**                | `warehouses`, `inventory-movements` immutable ledger, split order allocation, low-stock alerts                                                             | 🔲 **Next**           | P1            |
| **P1 — Fulfillment, Tracking & Print Labels**            | Order fulfillment workflow, `/orders/track`, `CarrierAdapter`, ready-to-print shipping labels & slips                                                      | 🔲 Todo               | P1            |
| **P1 — i18n Cleanup & Extensible Locales**               | Remove hardcoded locales across blocks/code; easy frontend & backend locale registration API                                                               | 🔲 Todo               | P1            |
| **P1 — Invoicing & COGS Accounting**                     | Sequential `invoiceNumber`, `InvoiceTemplate` PDF endpoint, `costPrice` / COGS / `grossProfit`, CSV ledger                                                 | 🔲 Todo               | P1            |
| **P2 — Appointment Follow-Up & Session Notes**           | Reservation follow-ups (Lexical rich-text + file uploads) with user notifications in session                                                               | 🔲 Todo               | P2            |
| **P2 — Admin Notification Preferences Panel**            | Per-user notification preference controls directly inside the Payload Admin panel                                                                          | 🔲 Todo               | P2            |
| **P2 — Guest Booking Amendment Portal**                  | `guestToken` magic-link self-service cancel/reschedule & differential payment settlement                                                                   | 🔲 Todo               | P2            |
| **Asaas v2.0 — Payload v4 + TanStack First + 100% MACH** | Support **Payload CMS v4**, make **TanStack** the default framework, migrate to **100% MACH** ([`MACH-architecture-plan.md`](./MACH-architecture-plan.md)) | 📐 **Planned (v2.0)** | **P0 (v2.0)** |

---

## ✅ Completed Work

### Core Architecture & Plugin Composition (P0)

- Async IIFE plugin factory (`src/export/index.ts`) with Zod options validation and deep merge configuration (`deepMerge`)
- Lifecycle hooks: `onInit`, `beforeConfig`, `afterConfig`, `onReady`, plus configurable rate limiting
- Composition across all **8** `@bunyaan/*` plugins (`ai`, `categorization`, `frontend-editor`, `gamification`, `marketing`, `multisites`, `realtime`, `social`), **11** official Payload plugins (`redirects`, `nested-docs`, `seo`, `form-builder`, `s3`, `search`, `stripe`, `ecommerce`, `import-export`, `sentry`, `mcp`), and ecosystem integrations (`@delmaredigital/payload-better-auth`, `payload-reserve`, `payload-plugin-related-items`, `collectionActivityPlugin`, `testimonialsPlugin`)
- Admin visibility & override APIs (`hideCollections`, `hideGlobals`, `hideCollectionsByRole`, `hideGlobalsByRole`, `adminVisibility`, `collectionOverrides`, `globalOverrides`, `fieldOverrides`, dashboard widget registry)
- Essentials & seeding: `healthEndpoint` (`GET /api/health`), `maintenanceStatusEndpoint`, `sitemap.service.ts`, `seedAll.ts` / `seedPages.ts` / `POST /api/asaas/seed`, and GDPR Cookie Consent integration (`CookieBannerWrapper.tsx`)

### Polymorphic Payments & Gateway Pipeline (P0)

- **Polymorphic `PayableItem` Engine** (`src/payments/types/payable.ts`, `src/payments/registry/payableRegistry.ts`, `src/payments/services/payableLifecycle.service.ts`):
  - Supports built-in `'product' | 'service' | 'course' | 'ticket' | 'subscription' | 'donation'` and custom `payable.collections` with `validateAvailability`, `resolvePayableItem`, `onPaymentSuccess`, and `onPaymentRefunded`
  - Adapters: `docToPayableItem`, `productToPayableItem`, `serviceToPayableItem`
  - Schema helpers (`src/payments/fields/payableFields.ts`): `payableFields`, `currencyPricingFields`, `buildCurrencyTriadForceSelect`, `moneyFieldAccess`
  - Dynamic checkout flow (`CheckoutFlow.client.tsx`) automatically skips shipping/address steps when `!requiresAnyShipping`
- **7 Payment Adapters + Broker Connect** (`src/payments/adapters/`):
  - Stripe Card & Wallet, PayPal, Mollie, Bank Transfer, Money Transfer, Cash (COD & Instant Cash)
  - Server-side authoritative pricing validation via `validateCheckoutPricing.service.ts` across all checkout actions
  - Webhook & Connect endpoints: `POST /api/stripe-webhook`, `POST /api/mollie-webhook`, `/api/stripe/connect/*`, and Bunyaan Billing Broker OAuth (`/api/payments/express/:provider/{start,callback,disconnect}`)

### Multi-Currency & Automated FX Sync (P0)

- Canonical pricing triad (`priceInUSD`, `priceInSAR`, `priceInAED`) unified across Products, Product Variants, Services, and `payableFields`
- Centralized resolution utilities: `resolvePrice()`, `resolveItemPrice()` (`parentDoc` inheritance + `hasVariantOwnPricing`), and `getItemPrice()`
- Automated live FX engine (`src/payments/currency/fxSync.service.ts`, `src/payments/currency/fxSyncTask.ts`):
  - `currencyConversionMode` (`'manual' | 'static_rates' | 'live_api'`), `fxSpreadPercent` (default `2.0%`), `roundingMode` (`roundTo99`, etc.), providers `'frankfurter' | 'open_exchange_rates' | 'exchange_rate_api' | 'custom'`
  - Hourly scheduled job (`FX_SYNC_TASK_SLUG = 'asaas:fx-sync'`, `0 * * * *`), admin actions (`triggerFxSyncAction`, `getActiveRatesAction`), rates cached in `settings.fxApiConfig.cachedRates`
  - Storefront `CurrencyMenu.tsx` / `CurrencyProvider`, Admin `ProductPriceCell.tsx`, and Bulk Editor currency switcher

### Extensible RBAC & Multi-Method Auth (P0)

- **Developer-Extensible Role System** (`src/auth/roles.ts`, `roleChecks.ts`, `accessOverrides.ts`, `registrationRole.service.ts`):
  - `extendRoles()`, `registerRoles()`, `defineRole()`, `defineAuthConfig()`, `registerRoleDefinitions()`, `setDefaultRegistrationRole()`, `applyRolePermissions()`
  - Developers can extend frontend-only roles (inheriting `member` access with `adminAccess: false`), add custom admin-panel roles (`adminAccess: true`), override built-in `admin`/`editor` permissions declaratively, and select per-Register-block default roles guarded by admin password verification (`POST /api/auth-roles/confirm-admin-assignment`) and `pages`/`page-templates` hooks
- **Two-Factor Authentication (2FA)** (`src/auth/betterAuthOptions.ts`, `twoFactorPolicy.ts`, `twoFactorGate.ts`, `enforceFrontendTwoFactorSetup.ts`):
  - TOTP & backup codes enabled across standard credentials, Magic Link, Phone OTP, and Social SSO callbacks (`google`, `github`, `linkedin`, `twitter`)
  - Self-service enrollment/management via `/account/security`, `/two-factor`, `/two-factor/setup`, admin force-admin-2FA policy settings, `GET /api/two-factor-status`, `GET /api/two-factor/policy-status`, `POST /api/two-factor/admin-disable`
- **Multi-Method Sign-In**: Username/Email + Password, Magic Link (`GET /api/auth/magic-reset`), Phone OTP via SMS, and 6-digit Email Verification OTP

### Reservations & 4-Mode Booking System (P0)

- Integrated `payload-reserve` `4.4.2` with `full`, `deposit`, `pay_on_arrival`, and `free` payment modes (`src/reservations/utils/servicePayment.ts`, `DepositAmountField.tsx`)
- Multi-step `<BookingWizard />` (`booking-wizard` and `booking-wizard-page` blocks), slot hold acquisition/release (`src/reservations/utils/slotHold.ts`), load-balanced specialist assignment (`finalizeBooking.action.ts`), buffer/schedule validation (`getPublicSlots.action.ts`), and authenticated booking management (`userBooking.service.ts`)
- Gamification activity dispatch (`recordBookingGamification`) wired automatically via `reservePlugin.ts`

### eCommerce Variations, Bulk Editor & Multi-Platform Import (P1)

- Visual variant attributes (`color`, `image`, `pill`, `text`, `size`, `number`, `dropdown`), `sortOrder`, `colorValue`, `swatchImage`, `VariantAttributeSelector.tsx`, parent inventory aggregation
- Spreadsheet Bulk Product Editor (`bulkProduct.service.ts`, `ProductJSpreadsheet.tsx`, `BulkEditorModal.tsx`) with multi-currency pricing edits
- Product Importer (`src/ecommerce/services/import/productImport.service.ts`) with **9** parsers: CSV, XML, Shopify, WooCommerce, Magento, OpenCart, Payload, Wix, and generic index routing
- Gamification eCommerce integration (`recordOrderGamification` dispatching `order_placed`, `total_purchases`, `product_purchased`)

### Multisites, Notifications & Social (P1)

- **Multisites Integration** (`src/multisites/`): Hub-and-Spoke config defaults (`buildAsaasMultisitesDefaults`), telemetry collectors, security posture checks, incident hooks (`orders`, `refunds`, `reservations`, `contacts`, `social-reviews`, `users`, `deletion-logs`, `alerts`), and Better Auth Admin SSO session minting (`asaasSsoSession.ts`)
- **Notifications Decoupling** (`src/notifications/`): Bilingual EN/AR templates registered via `overrideAsaasNotificationTemplates()`, `asaasSiteInfoResolver`, and domain helpers (`notifyOrderPlaced`, `notifyBookingCreated`, `notifyRefundRaised`, etc.)
- **Social Integration** (`src/export/social.ts`): Full barrel re-exporting factories, components, admin views, and `defineSocialCollection()`

---

## 🟡 Partially Implemented (Remaining Work Tracked Below)

### 1. Theme Engine — Adaptive Dark Derivation & Semantic Block Roles (`P0`)

- **Location**: `src/theme/`
- **Already Done**:
  - `Theme` global (`slug: 'theme'`) with **14** built-in light + dark palettes (`palettes.ts`), `registerThemeTemplate()`, `PresetPickerField.tsx`, `ThemeVariables.tsx` (zero-FOUC SSR `:root` + `[data-theme='dark']`), `InitTheme.tsx`, `HeaderThemeProvider`, `AdminThemeVariables`, Tailwind v4 tokens (`asaas-globals.css`)
  - Header & Footer palette derivation with WCAG >= 4.5:1 contrast (`deriveHeaderFooterPalette`, `pickForeground`, `pickBestForeground`, `contrastRatio` in `src/core/utils/colors.ts`; `buildHeaderFooterCssVars` in `resolveThemeData.ts`), plus custom Header/Footer global & component replacement API (`buildHeaderGlobal`, `buildFooterGlobal`, `AsaasLayout`)
- **Remaining Work**:
  - [ ] **`deriveAdaptivePalette(primaryHex)`** (`src/theme/colors/adaptive.ts`): auto-derive cohesive dark surfaces from any custom `primaryHex` instead of falling back to static `#09090b`/`#121214`/`#18181b` when `darkColors` are omitted.
  - [ ] **Dev Contrast Warnings**: emit dev warning in `pickForeground()` when computed foreground/background ratio falls below `4.5:1`.
  - [ ] **Semantic Block `colorRole` Field**: standardize `colorRole: 'default' | 'muted' | 'accent' | 'primary' | 'inverted'` across CMS blocks to replace ad-hoc `alternateBgColor` booleans.
  - [ ] **Admin Live Theme Preview**: add an interactive dark-mode toggle & live derived swatch preview inside the Admin `Theme` form.

### 2. Discounts, Promotions & Vouchers Engine (`P1`)

- **Location**: `src/ecommerce/`
- **Already Done**:
  - Basic coupons powered by `@bunyaan/payload-marketing` (`coupons` collection, `validateCoupon`, `incrementCouponUsage`, `POST /api/coupons/validate`, tested in `coupons.test.ts`), single-coupon input in `CheckoutItemsReview.tsx`, server-side discount validation (`validateCheckoutPricing.service.ts`), persisted on `orders.couponCode` / `orders.discountAmount`.
- **Remaining Work**:
  - [ ] **`promotions` Collection & Engine** (`src/ecommerce/promotions/evaluator.service.ts`): support `bogo`, `tiered_basket`, `bundle`, `free_shipping`, `targetCategories`/`targetProducts`, `usageLimitPerCustomer`, and stacking rules (`allowStacking`).
  - [ ] **Dedicated `<VoucherInput />` Component** & **Admin Promotions Dashboard** (redemption analytics and revenue impact).

### 3. Customer Portal & Guest-to-Account Linking (`P2`)

- **Location**: `src/accounts/`, `src/ecommerce/`, `src/reservations/`
- **Already Done**:
  - Seeded & active routes/blocks: `/account`, `/account/orders` + `/orders`, `/order-detail`, `/account/bookings` + `/bookings`, `/booking-detail`, `/account/favourites` + `/favourites`, `/profile`, `/u`, `/account/addresses`, `/account/notifications`, `/account/security`, `/account/reviews`, plus manual guest **order** claim (`claimGuestOrderService` / `claimGuestOrderAction`) and email-fallback reads.
- **Remaining Work**:
  - [ ] **Automatic `user.create.after` Guest Claiming Hook** (`linkGuestRecords`): automatically link matching guest `orders`, `reservations`, and `subscriptions` when a guest creates or verifies an account with the same email.
  - [ ] **Missing Routes Referenced/Expected**: build `/orders/track` public/authenticated order tracking page & block (linked in `UserDashboard.client.tsx`), build `/account/subscriptions` portal page/block, and expose `orderDetail` & `bookingDetail` in `getPageUrls()` (`src/core/services/pageUrls.service.ts`).

### 4. Subscriptions & Multi-Cadence Dunning (`P3`)

- **Location**: `src/payments/`
- **Already Done**:
  - `subscriptions` collection (`stripeSubscriptionId`, `mollieSubscriptionId`, `subscriptionKey`), `isSubscription` + `subscriptionInterval` on `products`, Stripe subscription webhooks (`customer.subscription.{created,updated,deleted}`), and `GET /api/stripe/portal` HMAC guest/user Stripe Customer Portal integration (`ManageSubscriptionButton.tsx`, `portalToken.ts`, `stripePortalCatalog.ts`).
- **Remaining Work**:
  - [ ] **Multi-Cadence `subscriptionOptions` Array & Subscribe-and-Save UI**: allow per-product/service intervals (`weekly | biweekly | monthly | quarterly | annual`) with configurable discount badges.
  - [ ] **Self-Service Pause / Skip / Interval Controls**: native UI actions in `/account/subscriptions` alongside Stripe Portal.
  - [ ] **Automated Dunning Engine**: handle Stripe `invoice.payment_failed`, retry schedule (+3d, +7d, +14d), dunning notifications via `@bunyaan/payload-realtime`, and auto-cancellation after final failure.

### 5. SaaS Licensing Client SDK (`P3`)

- **Location**: `src/licensing/` (`index.ts`, `types.ts`, `validator.ts`, `portalClient.ts`, `LicenseManager.ts`)
- **Already Done**:
  - Exported scaffold (`LicenseManager`, `requireProFeature`, `withQuotaEnforcement`, `validateLicenseToken`, `syncLicenseWithPortal`, `reportPortalUsage`) initialized in `asaasPlugin`.
- **Remaining Work**:
  - [ ] **Cryptographic Signature Verification**: `validator.ts` currently parses `payloadB64.sig` without verifying the signature (Ed25519 / asymmetric verification against Asaas portal public key still needed).
  - [ ] **Stateless Quota Store & Offline Cache**: replace process-local `Map` quota tracking in `LicenseManager` with Payload DB / Redis persistence (`72h` encrypted cache & 7-day grace period banner).
  - [ ] **Runtime Feature Enforcement**: wire `requireProFeature` / `withQuotaEnforcement` into gated Pro modules (`0` active call sites currently).

---

## 🔲 Remaining Backlog (Not Yet Implemented)

### P1 — Multi-Location Warehouse & Inventory Management (`src/ecommerce/inventory/`)

- [ ] **`warehouses` Collection**: `name`, `code`, `address`, `geo` (lat/lng), `isFulfillmentCenter`, `isActive`.
- [ ] **Per-Location Inventory on `products`**: `{ warehouse, onHand, reserved }` rows + computed virtual `available`.
- [ ] **`inventory-movements` Immutable Ledger**: `purchase_receipt | order_allocation | transfer | adjustment | return` audit records (`update`/`delete` disabled).
- [ ] **`allocateOrderInventory()` Engine & Low-Stock Alerts**: geo-distance allocation, split-fulfillment across nodes, and `@bunyaan/payload-realtime` alerts when stock falls below `lowStockThreshold`.

### P1 — Order Fulfillment, Tracking, Carrier Shipping & Ready-to-Print Labels (`src/ecommerce/shipping/`, `src/ecommerce/fulfillment/`)

- [ ] **Order Fulfillment & Tracking Pipeline**: granular fulfillment states (`unfulfilled | packing | shipped | in_transit | delivered`), shipment timeline UI on `/account/orders` / `/order-detail`, and a dedicated `/orders/track` lookup page & block.
- [ ] **`CarrierAdapter` Interface & Providers**: pluggable adapters for **EasyPost**, **Shippo**, direct **DHL**, and **FedEx** (`getRates`, `createLabel`, `trackShipment`).
- [ ] **Ready-to-Print Shipping Labels & Packing Slips**: parcel dimensions/weight form on `orders`, live rate comparison, downloadable/ready-to-print 4×6 thermal ZPL/PNG & PDF shipping labels and packing slips, auto-populating `trackingNumber`, `carrier`, `labelUrl`, `shippingCost`.
- [ ] **`POST /api/shipping/carrier-webhook`**: ingest tracking updates (`in_transit`, `out_for_delivery`, `delivered`) and dispatch customer notifications.

### P1 — Localization Cleanup & Developer-Extensible Locales (`src/essentials/i18n/`, `src/payload-config/localization.config.ts`)

- [ ] **Remove Hardcoded Locales**: audit all blocks, components, and services to eliminate hardcoded `'en'` / `'ar'` / `'en-US'` literals and inline bilingual ternaries in favor of `useLocale().t()` / centralized locale registries.
- [ ] **Easy New-Locale Registration (Frontend + Backend)**: unified developer API (`extraLocales` + dictionary merging) so apps can add any new language/RTL-LTR config across Payload Admin localization, `Settings.languages`, and frontend UI translations without patching `@bunyaan/asaas`.

### P1 — Invoicing, Receipts & COGS Profit Accounting (`src/ecommerce/accounting/`, `src/ecommerce/invoicing/`)

- [ ] **Sequential Invoice Numbering**: atomic invoice counter settings (`invoicePrefix`, `invoiceMinDigits`, `invoiceIncludeYear`) assigning `invoiceNumber` on completed orders.
- [ ] **PDF / HTML Invoice Endpoint & `<InvoiceTemplate />`**: `GET /api/ecommerce/orders/[id]/invoice?format=pdf|html` (replacing basic browser `window.print()` in `OrderDetail.client.tsx`) + customer/admin download & resend email actions.
- [ ] **COGS & Gross Profit Ledger**: admin-only `costPrice` on products/variants, immutable `costAtPurchase` snapshots on `orderItems`, actual `shippingCost` & `gatewayFee`, computed `grossProfit` / `marginPercent`, date-range accounting widget, and CSV export (`calculateRevenueStats.ts` currently aggregates revenue only).

### P2 — Appointment Follow-Up & Session Notes (`src/reservations/`)

- [ ] **Appointment Follow-Up Records**: attach follow-up notes (Lexical rich-text editor) and file/media uploads (`documents` / `attachments`) directly to a reservation session (e.g. summaries, prescriptions, deliverables).
- [ ] **Session User Notifications**: automatically notify the booking customer (in-app alert, realtime toast/event, and email/push per user preferences) when a staff member posts or updates a session follow-up.

### P2 — Admin Panel Per-User Notification Preferences (`src/notifications/`, `src/admin/`)

- [ ] **Admin Notification Control Panel**: expose a self-service notification preferences view inside the Payload Admin panel (under account/profile or dedicated admin view) so each admin/staff user can configure their own channels, event categories, and quiet hours without editing global `NotificationSettings`.

### P2 — Guest Booking Self-Service & Amendments (`src/reservations/guest/`)

- [ ] **Magic-Link Guest Booking Token**: signed `guestToken` stored hashed on `reservations` with `/bookings/manage?token=...` links in confirmation emails (`userBooking.service.ts` currently requires authenticated `userId`).
- [ ] **`<GuestBookingManagementView />` & Differential Settlement**: unauthenticated view, slot-picker reschedule, cancel with slot re-release, and checkout/refund settlement when switching service prices.

---

## 📐 Asaas v2.0 — Payload v4, TanStack First & 100% MACH Architecture (Planned)

> [!IMPORTANT]
> **Full conversion plan**: **[`MACH-architecture-plan.md`](./MACH-architecture-plan.md)** (baseline audit: `1,071` non-test `src/` files in `@bunyaan/asaas`, `44` `'use server'` files, `164` `next/*` imports, `59` `@payload-config` imports).

- **Asaas v1.x Guardrails**: While Asaas v1.x stays stable on Payload v3 + Next.js App Router, all **new** backend functionality follows MACH-readiness guardrails: pure framework-agnostic `*.service.ts` modules exposed via Payload REST `Endpoint`s, zero new `next/*` or `@payload-config` imports, and zero local disk or single-instance memory state.
- **Core v2.0 Deliverables**:
  - [ ] **Payload CMS v4 Upgrade**: migrate core plugin architecture, collections, globals, and admin customizations to **Payload CMS v4**.
  - [ ] **TanStack First (Default Framework)**: adopt **TanStack Start** (`@bunyaan/asaas-tanstack`) as the default frontend framework and template, with `@bunyaan/asaas-next` maintained as an optional headless frontend package.
  - [ ] **M — Microservices**: decompose `@bunyaan/asaas` into bounded headless domain packages (`payments`, `commerce`, `reservations`, `auth`, `analytics`).
  - [ ] **A — API-First**: replace `'use server'` actions with versioned REST endpoints (`/api/v1/*`), OpenAPI 3.1 schema generation, and `@bunyaan/asaas-sdk`.
  - [ ] **C — Cloud-Native**: Redis-backed rate limits/quotas, object storage only, background jobs, OpenTelemetry, and Kubernetes probes.
  - [ ] **H — Headless**: zero framework coupling in core packages, cleanly powering TanStack Start (default) and Next.js storefronts via the SDK.
