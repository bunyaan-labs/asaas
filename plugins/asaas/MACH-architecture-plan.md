# Asaas v2.0 — 100% MACH Architecture Conversion Plan

> **Target Release**: **Asaas v2.0** (aligned with **Payload CMS v4**, supporting both **Next.js** and **TanStack Start** via Payload v4's framework adapter architecture)  
> **Scope**: `@bunyaan/asaas` and all supporting workspace plugins (`ai`, `categorization`, `frontend-editor`, `gamification`, `marketing`, `multisites`, `realtime`, `social`)  
> **Status**: Planned — **Asaas v1.x stays stable on Payload v3 + Next.js** while following the non-breaking v1.x → v2.0 guardrails documented in `AGENTS.md`.

---

## 1. Objectives & Definition of 100% MACH

When Asaas v2.0 begins on Payload CMS v4, the entire `@bunyaan/*` ecosystem will transition to **100% MACH**:

| Pillar                                      | Target State in Asaas v2.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M — Microservices (Composable Services)** | Decompose the 1,071-file `@bunyaan/asaas` monolith plugin into independent, bounded-context headless domain packages communicating via service interfaces and domain events—deployable either as one cloud-native unit or as independently scaled physical microservices (e.g., `realtime`, `ai`, `payments`, `analytics`, `commerce`).                                                                                                                                                                                 |
| **A — API-First**                           | Zero Next.js Server Actions (`'use server'`). 100% of business functionality exposed via versioned REST endpoints (`/api/v1/*`) + Payload REST/GraphQL, backed by Zod contracts, an auto-generated **OpenAPI 3.1** specification, a framework-agnostic TypeScript SDK (`@bunyaan/asaas-sdk`), Bearer JWT + scoped API Key authentication, explicit CORS/CSRF controls, idempotency keys, and signed outbound webhooks.                                                                                                  |
| **C — Cloud-Native**                        | 100% stateless horizontal scaling across containers/serverless replicas. Zero local disk writes (`public/`), zero single-instance in-memory state (`Map` / `setInterval` rate limits & license quotas), Redis-backed rate limiting & optional session caching, S3/R2 object storage as first-class media storage, async job queues for long-running work, Kubernetes liveness/readiness probes, and OpenTelemetry tracing.                                                                                              |
| **H — Headless**                            | Complete separation of backend CMS/commerce/auth packages from frontend UI frameworks. **Zero** `next/*` imports (`next/headers`, `next/cache`, `next/navigation`, `next/link`, `next/image`, `next/server`), **zero** `revalidatePath`/`revalidateTag`/`unstable_cache`, and **zero** consumer `@payload-config` imports in any backend package. Storefront UI kits live in separate framework packages (`@bunyaan/asaas-next`, `@bunyaan/asaas-tanstack`) consuming the backend exclusively via `@bunyaan/asaas-sdk`. |

---

## 2. Baseline Audit Snapshot (v1.0)

Verified measurements across `plugins/*/src` (excluding test files):

| Package                            | Path                      | Src Files | `'use server'` Files | `next/headers` or `next/cache` | Total `next/*` Imports | `@payload-config` Imports | `revalidate*` / `unstable_cache` | Node `fs` Imports |
| :--------------------------------- | :------------------------ | :-------: | :------------------: | :----------------------------: | :--------------------: | :-----------------------: | :------------------------------: | :---------------: |
| `@bunyaan/payload-social`          | `plugins/social`          |    79     |          0           |               0                |           0            |             0             |                0                 |         0         |
| `@bunyaan/payload-multisites`      | `plugins/multisites`      |    100    |          0           |               0                |           1            |             0             |                0                 |         1         |
| `@bunyaan/payload-frontend-editor` | `plugins/frontend-editor` |    26     |          0           |               0                |           3            |             0             |                0                 |         0         |
| `@bunyaan/payload-realtime`        | `plugins/realtime`        |    78     |          1           |               1                |           3            |             3             |                0                 |         1         |
| `@bunyaan/payload-categorization`  | `plugins/categorization`  |    26     |          2           |               0                |           1            |             5             |                0                 |         0         |
| `@bunyaan/payload-gamifications`   | `plugins/gamification`    |    41     |          3           |               0                |           0            |             5             |                0                 |         0         |
| `@bunyaan/payload-ai`              | `plugins/ai`              |    105    |          3           |               3                |           4            |             4             |                0                 |         1         |
| `@bunyaan/payload-marketing`       | `plugins/marketing`       |    66     |          8           |               1                |           3            |            10             |                1                 |         0         |
| `@bunyaan/asaas`                   | `plugins/asaas`           |   1,071   |          44          |               53               |          164           |            59             |                18                |         5         |
| **Total**                          | —                         | **1,592** |        **61**        |             **58**             |        **179**         |          **86**           |              **19**              |       **8**       |

**Existing Reference Blueprints**:

- `@bunyaan/payload-social` already has **0 `'use server'` files**, **0 `next/*` imports**, and **0 `@payload-config` imports**, communicating strictly through `${apiBase}/social/*`.
- `@bunyaan/payload-multisites` and `@bunyaan/payload-frontend-editor` already follow REST-first architecture with **0 `'use server'` files** and **0 `@payload-config` imports**.

---

## 3. Target Architecture

```mermaid
flowchart TB
    subgraph Frontends["Headless Presentation Layer (Independent Repos / Apps)"]
        NextApp["Next.js App (@bunyaan/asaas-next)"]
        TanStackApp["TanStack Start App (@bunyaan/asaas-tanstack)"]
        MobileApp["iOS / Android / Flutter"]
        B2B["3rd-Party Integrations / CLI"]
    end

    subgraph SDK["Typed Client Contract Layer"]
        AsaasSDK["@bunyaan/asaas-sdk (Generated from OpenAPI 3.1 / Zod)"]
    end

    subgraph Gateway["REST & GraphQL API Layer (/api/v1/* + /api/graphql)"]
        MW["Unified Middleware: Auth (Cookie | Bearer JWT | API Key) · 2FA Gate · Origin/CSRF · CORS · Redis Rate Limit · Zod Validation · Idempotency-Key · OpenTelemetry"]
        Endpoints["Domain REST Endpoints"]
    end

    subgraph Backend["Headless Backend Domain Packages (Payload v4 Core — Zero Next.js)"]
        Core["@bunyaan/core"]
        Auth["@bunyaan/auth"]
        CMS["@bunyaan/cms"]
        Commerce["@bunyaan/commerce"]
        Payments["@bunyaan/payments"]
        Reservations["@bunyaan/reservations"]
        Analytics["@bunyaan/analytics"]
        Plugins["Companion Plugins (social · gamification · categorization · marketing · realtime · ai · multisites · frontend-editor)"]
    end

    subgraph Infra["Cloud-Native Infrastructure"]
        DB[("Database (MongoDB / Postgres)")]
        Redis[("Redis (Rate Limits · Quotas · Sessions · Pub/Sub)")]
        S3[("Object Storage (S3 / R2 / GCS)")]
        Jobs["Async Job Queue (Payload Jobs / BullMQ)"]
        Webhooks["Outbound Signed Webhooks & Domain Event Bus"]
    end

    Frontends --> AsaasSDK --> MW --> Endpoints --> Backend
    Backend --> DB
    Backend --> Redis
    Backend --> S3
    Backend --> Jobs
    Backend --> Webhooks
    Webhooks -.->|"cache.invalidate / domain events"| Frontends
```

### Mandatory Service & Endpoint Contract Rules

1. **Pure Server-Only Services (`*.service.ts`)**:
   - Top-of-file directive: `import 'only-server'` (never `'use server'`).
   - Zero imports from `next/*` or `@payload-config`.
   - Explicit dependency injection signature:

     ```ts
     export interface ServiceContext {
       payload: Payload
       user?: User | null
       locale?: string
       requestId?: string
       clientIp?: string
     }

     export async function exampleService(
       ctx: ServiceContext,
       input: ValidatedInput,
     ): Promise<ServiceResult> { ... }
     ```

   - Authorization, resource ownership, and 2FA setup enforcement run inside the service or shared domain guard so internal callers (jobs, webhooks, CLI) cannot bypass security rules.

2. **Thin REST Endpoint Adapters (`*.endpoint.ts`)**:
   - Built using a shared factory `createAsaasApiEndpoint({ method, path, auth, roles, enforceTwoFactorSetup, csrf, rateLimit, idempotency, inputSchema, outputSchema, handler })`.
   - Extracts `{ payload: req.payload, user: req.user, locale, requestId, clientIp }`, validates input with Zod, invokes the service, and maps domain errors (`AsaasError`) to standardized HTTP status codes and RFC 9457 error envelopes (`{ code, message, fieldErrors, requestId }`).

---

## 4. Complete Server Action → Service + REST Migration Catalog (61 Files)

### 4.1 Companion Plugins (17 Files — Migrate First)

| Plugin                 | Current `'use server'` File                                                       | Target Service (`only-server`)                              | Target REST Endpoint (`/api/v1/*`)                                                                              | Auth / Guards                                 |
| :--------------------- | :-------------------------------------------------------------------------------- | :---------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **realtime** (1)       | `plugins/realtime/src/actions/alerts.action.ts`                                   | `alerts.service.ts`                                         | `GET /api/v1/realtime/alerts`, `POST /api/v1/realtime/alerts/:id/read`, `POST /api/v1/realtime/alerts/read-all` | User session / Bearer                         |
| **categorization** (2) | `plugins/categorization/src/categoryAdmin.action.ts`                              | `category.service.ts` _(exists)_                            | `GET/POST/PATCH/DELETE /api/v1/categories/tree/*` _(extend `category.endpoints.ts`, enable by default)_         | Admin / Editor                                |
| **categorization**     | `plugins/categorization/src/tagAdmin.action.ts`                                   | `tag.service.ts` _(exists)_                                 | `POST/PATCH/DELETE /api/v1/tags/manage/*`                                                                       | Admin / Editor                                |
| **gamification** (3)   | `plugins/gamification/src/actions/dailyLogin.action.ts`                           | `gamification.service.ts`                                   | `POST /api/v1/gamification/daily-login`                                                                         | User session / Bearer + Redis rate limit      |
| **gamification**       | `plugins/gamification/src/actions/registerActivity.action.ts`                     | `gamification.service.ts`                                   | `POST /api/v1/gamification/register` _(consolidate with existing endpoint)_                                     | User / Admin + Redis rate limit               |
| **gamification**       | `plugins/gamification/src/actions/shareContent.action.ts`                         | `gamification.service.ts`                                   | `POST /api/v1/gamification/share`                                                                               | User session / Bearer + share verification    |
| **ai** (3)             | `plugins/ai/src/actions/conversation.action.ts`                                   | `conversation.service.ts` _(exists)_                        | `GET/POST/DELETE /api/v1/ai/conversations/*` _(consolidate with `endpoints/chat.ts`)_                           | Admin / Editor                                |
| **ai**                 | `plugins/ai/src/actions/proposals.action.ts`                                      | `approveProposal/applyProposal/revert.service.ts` _(exist)_ | `POST /api/v1/ai/proposals/:id/{approve,reject,apply,revert}` _(consolidate with `endpoints/proposals.ts`)_     | Admin / Editor                                |
| **ai**                 | `plugins/ai/src/actions/settings.action.ts`                                       | `aiSettings.service.ts`                                     | `GET/PATCH /api/v1/ai/settings`, `POST /api/v1/ai/settings/test`                                                | Admin only                                    |
| **marketing** (8)      | `plugins/marketing/src/actions/contacts/addContact.action.ts`                     | `contacts.service.ts`                                       | `POST /api/v1/marketing/contacts`                                                                               | Public + Turnstile/CAPTCHA + Redis rate limit |
| **marketing**          | `plugins/marketing/src/actions/contacts/updateContactAfterReply.action.ts`        | `contacts.service.ts`                                       | `POST /api/v1/marketing/contacts/:id/reply`                                                                     | Admin / Editor                                |
| **marketing**          | `plugins/marketing/src/actions/newsletters/getNewsletterCategories.action.ts`     | `newsletters.service.ts`                                    | `GET /api/v1/marketing/newsletters/categories`                                                                  | Public (cacheable)                            |
| **marketing**          | `plugins/marketing/src/actions/newsletters/subscribeToNewsletter.action.ts`       | `newsletters.service.ts`                                    | `POST /api/v1/marketing/newsletters/subscribe`                                                                  | Public + CAPTCHA + rate limit                 |
| **marketing**          | `plugins/marketing/src/actions/newsletters/unsubscribeFromNewsletter.action.ts`   | `newsletters.service.ts`                                    | `POST /api/v1/marketing/newsletters/unsubscribe`                                                                | Signed token / Public                         |
| **marketing**          | `plugins/marketing/src/actions/newsletters/sendTestNewsletter.action.ts`          | `newsletters.service.ts`                                    | `POST /api/v1/marketing/newsletters/:id/test-send`                                                              | Admin / Editor                                |
| **marketing**          | `plugins/marketing/src/actions/newsletters/sendNewsletterToSubscribers.action.ts` | `newsletters.service.ts` + **Async Job**                    | `POST /api/v1/marketing/newsletters/:id/send` _(returns `202 Accepted` + job ID)_                               | Admin / Editor + Idempotency-Key              |
| **marketing**          | `plugins/marketing/src/actions/newsletters/updateNewsletter.action.ts`            | `newsletters.service.ts`                                    | `PATCH /api/v1/marketing/newsletters/:id`                                                                       | Admin / Editor                                |

---

### 4.2 `@bunyaan/asaas` Master Plugin (44 Files)

#### Accounts & Auth (8 files)

| Current `'use server'` File                              | Target Service (`only-server`)             | Target REST Endpoint (`/api/v1/*`)                             | Auth / Guards                 |
| :------------------------------------------------------- | :----------------------------------------- | :------------------------------------------------------------- | :---------------------------- |
| `accounts/actions/profiles/getProfileByUserId.action.ts` | `profiles.service.ts`                      | `GET /api/v1/accounts/profiles/:userId`                        | Public/Owner scoped           |
| `accounts/actions/profiles/saveProfile.action.ts`        | `profiles.service.ts`                      | `PUT /api/v1/accounts/profile`                                 | User + 2FA Setup Gate + CSRF  |
| `accounts/actions/profiles/deleteAccount.action.ts`      | `deleteAccount.service.ts`                 | `DELETE /api/v1/accounts/me`                                   | User + 2FA Setup Gate + CSRF  |
| `accounts/actions/adminResetPassword.action.ts`          | `adminResetPassword.service.ts` _(exists)_ | `POST /api/v1/accounts/users/:id/reset-password`               | Admin only + CSRF             |
| `accounts/actions/setUserPassword.action.ts`             | `setUserPassword.service.ts` _(exists)_    | `POST /api/v1/accounts/me/password`                            | User + 2FA Setup Gate + CSRF  |
| `accounts/actions/deleteUserReview.action.ts`            | `userReviews.service.ts`                   | `DELETE /api/v1/accounts/me/reviews/:id`                       | User (owner) + 2FA Setup Gate |
| `accounts/actions/checkSmtp.ts`                          | `emailCapabilities.service.ts`             | `GET /api/v1/bootstrap/auth` _(fold boolean into auth config)_ | Public (sanitized)            |
| `auth/getAuthSettings.ts`                                | `authSettings.service.ts`                  | `GET /api/v1/bootstrap/auth`                                   | Public (sanitized, cacheable) |

#### Essentials, Content, Search, Testimonials & UI (7 files)

| Current `'use server'` File                        | Target Service (`only-server`)                  | Target REST Endpoint (`/api/v1/*`)                            | Auth / Guards                          |
| :------------------------------------------------- | :---------------------------------------------- | :------------------------------------------------------------ | :------------------------------------- |
| `essentials/actions/getAppSettings.ts`             | `appSettings.service.ts`                        | `GET /api/v1/bootstrap/app`                                   | Public (sanitized, ETag/Cache-Control) |
| `content/actions/getPostFilters.action.ts`         | `postFilters.service.ts`                        | `GET /api/v1/content/posts/filters`                           | Public (cacheable)                     |
| `content/admin/reply-button/SendReplyButton.tsx`   | _Remove accidental `'use server'` directive_    | Uses `POST /api/v1/marketing/contacts/:id/reply`              | Admin / Editor                         |
| `search/actions/performSearch.action.ts`           | `search.service.ts`                             | `GET /api/v1/search` _(consolidate with `searchEndpoint.ts`)_ | Public + rate limit                    |
| `testimonials/actions/getTestimonials.action.ts`   | `testimonials.service.ts`                       | `GET /api/v1/testimonials`                                    | Public (cacheable)                     |
| `testimonials/actions/submitTestimonial.action.ts` | `testimonials.service.ts`                       | `POST /api/v1/testimonials`                                   | Public/User + CAPTCHA + rate limit     |
| `ui/components/pagination/action.ts`               | _Remove — client uses standard REST pagination_ | Standard `GET /api/v1/<resource>?page=&limit=`                | Matches resource ACL                   |

#### eCommerce (12 files)

| Current `'use server'` File                      | Target Service (`only-server`)                        | Target REST Endpoint (`/api/v1/*`)                                          | Auth / Guards                           |
| :----------------------------------------------- | :---------------------------------------------------- | :-------------------------------------------------------------------------- | :-------------------------------------- |
| `ecommerce/actions/getProductFilters.action.ts`  | `productFilters.service.ts`                           | `GET /api/v1/commerce/products/filters`                                     | Public (cacheable)                      |
| `ecommerce/actions/getDeliveryOptions.action.ts` | `deliveryCalculator.service.ts` _(exists)_            | `POST /api/v1/commerce/delivery-options`                                    | Public/User                             |
| `ecommerce/actions/syncCart.action.ts`           | `syncCart.service.ts` _(exists)_                      | `PUT /api/v1/commerce/cart`                                                 | User + CSRF                             |
| `ecommerce/actions/userAddresses.action.ts`      | `userAddresses.service.ts` _(exists)_                 | `GET/POST/PATCH/DELETE /api/v1/commerce/addresses/*`                        | User + 2FA Setup Gate                   |
| `ecommerce/actions/userFavourites.action.ts`     | `userFavourites.service.ts` _(exists)_                | `GET/POST/DELETE /api/v1/commerce/favourites/*`                             | User + 2FA Setup Gate                   |
| `ecommerce/actions/userOrders.action.ts`         | `userOrders.service.ts` _(exists)_                    | `GET /api/v1/commerce/orders`, `GET /api/v1/commerce/orders/:id`            | User + 2FA Setup Gate                   |
| `ecommerce/actions/cancelOrder.action.ts`        | `cancelOrder.service.ts` _(exists)_                   | `POST /api/v1/commerce/orders/:id/cancel`                                   | User/Admin + 2FA Gate + Idempotency-Key |
| `ecommerce/actions/claimGuestOrder.action.ts`    | `claimGuestOrder.service.ts` _(exists)_               | `POST /api/v1/commerce/orders/claim`                                        | User + verified order token             |
| `ecommerce/actions/orderIssue.action.ts`         | `orderIssue.service.ts` _(exists)_                    | `POST/PATCH /api/v1/commerce/orders/:id/issues`                             | User/Admin                              |
| `ecommerce/actions/orderRefund.action.ts`        | `orderRefund.service.ts` _(exists)_                   | `POST /api/v1/commerce/orders/:id/refunds`                                  | Admin + Idempotency-Key                 |
| `ecommerce/actions/bulkProducts.action.ts`       | `bulkProduct.service.ts` _(exists)_ + **Async Job**   | `POST /api/v1/commerce/products/bulk`                                       | Admin / Editor                          |
| `ecommerce/actions/importProducts.action.ts`     | `productImport.service.ts` _(exists)_ + **Async Job** | `POST /api/v1/commerce/products/import` _(returns `202 Accepted` + job ID)_ | Admin / Editor                          |

#### Payments (12 files)

| Current `'use server'` File                                 | Target Service (`only-server`)                 | Target REST Endpoint (`/api/v1/*`)                                                       | Auth / Guards                                   |
| :---------------------------------------------------------- | :--------------------------------------------- | :--------------------------------------------------------------------------------------- | :---------------------------------------------- |
| `payments/getPaymentSettings.ts`                            | `paymentSettings.service.ts`                   | `GET /api/v1/payments/config`                                                            | Public (sanitized — no secrets)                 |
| `payments/currency/triggerFxSync.action.ts`                 | `fxSync.service.ts` _(exists)_ + **Async Job** | `POST /api/v1/payments/fx/sync`                                                          | Admin only                                      |
| `payments/adapters/offlineCheckout.action.ts`               | `offlineCheckout.service.ts`                   | `POST /api/v1/payments/offline/checkout`                                                 | Public/User + Idempotency-Key                   |
| `payments/adapters/mollie/mollieCheckout.action.ts`         | `mollieCheckout.service.ts`                    | `POST /api/v1/payments/mollie/checkout`                                                  | Public/User + Idempotency-Key                   |
| `payments/adapters/paypal/paypalOrders.action.ts`           | `paypalOrders.service.ts`                      | `POST /api/v1/payments/paypal/orders`, `POST /api/v1/payments/paypal/orders/:id/capture` | Public/User + Idempotency-Key                   |
| `payments/adapters/stripe/stripeCreateIntent.ts`            | `stripeIntent.service.ts`                      | `POST /api/v1/payments/stripe/payment-intents`                                           | Public/User + Idempotency-Key                   |
| `payments/adapters/stripe/verifyStripePayment.ts`           | `stripeVerify.service.ts`                      | `POST /api/v1/payments/stripe/verify`                                                    | Public/User                                     |
| `payments/adapters/stripe/stripeProxy.action.ts`            | `stripeProxy.service.ts`                       | `POST /api/v1/payments/stripe/proxy` _(tightly scoped operations)_                       | Authenticated / Admin                           |
| `payments/adapters/stripe/cancelSubscription.action.ts`     | `stripeSubscription.service.ts`                | `POST /api/v1/payments/stripe/subscriptions/:id/cancel`                                  | User (owner) + 2FA Setup Gate + Idempotency-Key |
| `payments/adapters/stripe/createPortalSession.action.ts`    | `stripePortal.service.ts`                      | `POST /api/v1/payments/stripe/portal-sessions`                                           | User + 2FA Setup Gate                           |
| `payments/adapters/stripe/requestGuestPortalLink.action.ts` | `stripePortal.service.ts`                      | `POST /api/v1/payments/stripe/guest-portal-link`                                         | Public + rate limit                             |
| `payments/adapters/stripe/refundTransaction.action.ts`      | `stripeRefund.service.ts`                      | `POST /api/v1/payments/transactions/:id/refund`                                          | Admin + Idempotency-Key                         |

#### Reservations (5 files)

| Current `'use server'` File                      | Target Service (`only-server`)         | Target REST Endpoint (`/api/v1/*`)                     | Auth / Guards                 |
| :----------------------------------------------- | :------------------------------------- | :----------------------------------------------------- | :---------------------------- |
| `reservations/actions/getServicesList.action.ts` | `servicesCatalog.service.ts`           | `GET /api/v1/reservations/services`                    | Public (cacheable)            |
| `reservations/actions/getPublicSlots.action.ts`  | `availability.service.ts`              | `GET /api/v1/reservations/services/:id/slots`          | Public                        |
| `reservations/actions/finalizeBooking.action.ts` | `bookingPayment.service.ts` _(exists)_ | `POST /api/v1/reservations/bookings/finalize`          | Public/User + Idempotency-Key |
| `reservations/actions/userBooking.action.ts`     | `userBooking.service.ts` _(exists)_    | `GET/POST/PATCH /api/v1/reservations/bookings/*`       | User + 2FA Setup Gate         |
| `reservations/actions/bookingAdmin.action.ts`    | `bookingAdmin.service.ts` _(exists)_   | `POST/PATCH /api/v1/reservations/admin/bookings/:id/*` | Admin / Editor                |

---

## 5. Pillar-by-Pillar Execution Plan

### Phase 0 — v1.x Pre-Conversion Guardrails (Active Today)

- Keep all v1.0 Server Actions intact (no breaking changes on Payload v3).
- Follow the v1.x → v2.0 guidelines in `AGENTS.md`:
  - All **new** backend capabilities use pure `only-server` services (`*.service.ts`) + Payload REST `Endpoint`s.
  - All new/touched services accept `{ payload, user, locale }` explicitly (zero `next/*`, zero `@payload-config`).
  - No new local filesystem writes or process-local mutable `Map` state.
  - Fix isolated production wins early when convenient (e.g., removing mistaken `'use server'` from `SendReplyButton.tsx`, implementing `RedisRateLimitStore`).

---

### Phase 1 — Shared REST API Platform & Companion Plugin Migration

**Goal**: Prove the full REST + SDK + middleware stack on the 5 companion plugins with Server Actions (`17` files) before touching `@bunyaan/asaas` core.

1. **Create Shared API Middleware Kit** (`createAsaasApiEndpoint`):
   - Uniform auth extraction supporting:
     - Session Cookie (browser storefronts + Payload Admin)
     - `Authorization: Bearer <token>` (mobile apps, SPAs)
     - `x-api-key` (B2B / server-to-server)
   - Enforced **Origin/CSRF protection** by default for cookie-authenticated mutations (exempting Bearer/API Key calls).
   - Shared **2FA Setup Enforcement Gate** (replacing per-action `enforceActionTwoFactorSetup` calls).
   - **Zod input/output schema validation** with automatic OpenAPI metadata registration.
   - **Idempotency-Key middleware** backed by Redis (with DB fallback) for checkout, refunds, bookings, and mass newsletter sends.
   - Standardized RFC 9457 error responses + `x-request-id` correlation headers.
2. **Migrate all 17 Server Actions across companion plugins**:
   - `realtime` (1) → `categorization` (2) → `gamification` (3) → `ai` (3) → `marketing` (8).
   - Eliminate all `27` `@payload-config` imports in companion plugins (`marketing`: 10, `categorization`: 5, `gamification`: 5, `ai`: 4, `realtime`: 3).
   - Remove `src/actions/` and `./actions` exports in each companion plugin upon completion.

---

### Phase 2 — `@bunyaan/asaas` Server Action Removal & Typed SDK

**Goal**: Eliminate all `44` `'use server'` files and `59` `@payload-config` imports in `@bunyaan/asaas`.

1. **Extract Missing Pure Services**:
   - Ensure every single domain mutation/query in Section 4.2 lives in a pure `only-server` `*.service.ts` file accepting `ServiceContext` (`{ payload, user, locale }`).
2. **Expose Versioned REST Endpoints (`/api/v1/*`)**:
   - Migrate domain by domain: `essentials/content/search/testimonials` → `accounts` → `reservations` → `ecommerce` → `payments`.
   - Consolidate existing unversioned endpoints (`/api/search`, `/api/maintenance-status`, `/api/health`, `/api/stripe-webhook`, etc.) under `/api/v1/*` with clean OpenAPI schemas.
3. **Generate OpenAPI 3.1 + Publish `@bunyaan/asaas-sdk`**:
   - Serve machine-readable spec at `GET /api/v1/openapi.json` (plus optional Swagger/Scalar UI gated by config).
   - Publish a lightweight, zero-framework TypeScript client (`createAsaasClient({ baseUrl, getAuthHeaders, credentials })`) providing full compile-time types across Next.js, TanStack Start, React Native, Flutter codegen, and Node scripts.
4. **Rewire All Callers & Delete Legacy Actions**:
   - Update all frontend blocks, providers, and Payload Admin components to call `@bunyaan/asaas-sdk`.
   - Delete all `*.action.ts` files and remove `./actions` package exports.

---

### Phase 3 — API-First Auth, CORS & Outbound Event/Webhook Bus

**Goal**: Make the backend genuinely consumable from any origin, device, or external system.

1. **Enable Multi-Channel Better Auth Plugins**:
   - Add Better Auth's `bearer()` and `apiKey()` plugins to `betterAuthOptions.ts` alongside existing cookie sessions (`@delmaredigital/payload-better-auth` already contains Bearer JWT and API key resolution support).
   - Document scoped API key permissions for B2B, storefront SSR servers, and automation workers.
2. **First-Class CORS Configuration**:
   - Expose explicit `cors: { origins, credentials, allowedHeaders }` configuration wired across all `/api/v1/*` and `/api/auth/*` endpoints (including `OPTIONS` preflight handling).
3. **Domain Event Bus & Outbound Webhooks**:
   - Introduce a `webhook-endpoints` collection & `webhook-deliveries` log with:
     - Standardized domain event taxonomy (`content.page.published`, `content.post.published`, `global.settings.updated`, `commerce.order.paid`, `commerce.order.cancelled`, `reservations.booking.confirmed`, `accounts.user.approved`, `payments.refund.completed`).
     - HMAC-SHA256 payload signing (`X-Asaas-Signature`, `X-Asaas-Timestamp`, `X-Asaas-Event`, `X-Asaas-Delivery-Id`).
     - Exponential backoff retries + dead-letter inspection in Admin UI.

---

### Phase 4 — Cloud-Native Statelessness & Scalability Hardening

**Goal**: Guarantee safe horizontal scaling across multiple containers or serverless instances.

1. **Eliminate All Local Filesystem Writes & Dependencies**:
   - **`uploadFaviconEndpoint.ts`**: Stop writing `favicon.ico` / `favicon.svg` to `public/` with `fs.writeFile`. Store uploaded favicons in a Payload upload collection (S3/R2/GCS) and serve via CDN URL or dynamic `/api/v1/branding/favicon` route with `Cache-Control: public, max-age=86400`.
   - **`sitemap.service.ts`**: Serve dynamic cached XML (with HTTP `Cache-Control` / `ETag` or object-storage cached artifacts) without requiring local `fs` reads/writes.
   - **`thumbnailsEndpoint.ts`**: Remove local `fs` reads; stream/proxy from object storage or signed CDN URLs.
   - **`readEmailTemplate.ts` & `realtime/templates/compiler.ts`**: Bundle default EJS templates as compiled string modules at build time rather than reading `.ejs` files from `process.cwd()` at runtime (serverless-safe).
   - **`ai/knowledge/ingest.service.ts`**: Support ingesting from S3/object storage/URLs/streams rather than local directory scans (`fs.readdir`).
2. **Externalize All Process-Local State to Redis / DB**:
   - Implement `RedisRateLimitStore` in `plugins/asaas/src/core/middleware/rateLimiter.ts` (using existing `ioredis` dependency) and share it with `plugins/gamification/src/utils/rateLimit.ts`. Remove unguarded `setInterval` timers in serverless environments.
   - Externalize `LicenseManager.quotaUsage` (`plugins/asaas/src/licensing/LicenseManager.ts`) from an in-memory `Map` to Redis/DB.
   - Wire optional Redis `secondaryStorage` in `betterAuthOptions.ts` for fast stateless session/verification lookups.
   - Wire Redis Pub/Sub in `@bunyaan/payload-realtime` self-hosted SSE/WS mode for multi-replica fan-out.
   - Remove remaining module-level mutable config singletons in favor of `payload.config.custom`.
3. **Move Heavy Workloads to Async Job Workers**:
   - Migrate blocking HTTP operations to Payload Jobs Queue / BullMQ workers:
     - `sendNewsletterToSubscribers`
     - `importProducts` & `bulkProducts`
     - `fxSyncTask`
     - `ai/knowledge/ingest.service.ts`
     - Outbound webhook deliveries & notification channel retries
4. **Observability & Container Readiness**:
   - Split health checks into `GET /api/v1/health/live` (process liveness) and `GET /api/v1/health/ready` (DB + Redis + storage connectivity).
   - Emit structured JSON logs + OpenTelemetry traces with `x-request-id` across API → Service → DB/External Gateway → Worker Job.

---

### Phase 5 — Payload CMS v4 Migration, True Headless Split & Composable Services

**Goal**: Leverage Payload v4's framework-agnostic core (Next.js + TanStack Start) and cleanly decouple backend packages from frontend presentation.

1. **Upgrade Core to Payload CMS v4**:
   - Adopt Payload v4's framework adapter model (`@payloadcms/next` and `@payloadcms/tanstack-start`) and framework-neutral Admin UI.
   - Migrate all custom Payload Admin views/fields across plugins to Payload v4's framework-neutral admin component conventions.
2. **Physically Split Backend vs. Frontend UI Packages**:
   - **Headless Backend Packages (Zero `next/*`, Zero `tanstack/*`, Zero Frontend React)**:
     - `@bunyaan/core` (shared middleware, errors, RBAC, webhooks, upload factory, i18n backend helpers)
     - `@bunyaan/auth` (Better Auth config, 2FA, OTP verification, users, profiles)
     - `@bunyaan/cms` (pages, posts, page-templates, header/footer globals, media, search, SEO/sitemaps, theme tokens)
     - `@bunyaan/commerce` (products, variants, cart, orders, addresses, shipping zones, coupons, favourites)
     - `@bunyaan/payments` (Stripe, Mollie, PayPal, offline gateways, FX currency, subscriptions, refunds, payable registry)
     - `@bunyaan/reservations` (services, availability slots, bookings)
     - `@bunyaan/analytics` (page views, live visitors, geo/device stats)
     - `@bunyaan/asaas` (thin umbrella meta-plugin composing the headless backend packages above via opt-in flags—matching the developer ergonomics of v1.0 without forcing monolithic coupling).
   - **Framework-Agnostic SDK**:
     - `@bunyaan/asaas-sdk` (typed API client + shared DTO types + pure client utilities like `resolvePrice`, `resolveAuthErrorMessage`, `twoFactorPolicy`).
   - **Frontend Storefront Kits**:
     - `@bunyaan/asaas-ui` (framework-agnostic React + Tailwind v4 UI primitives & blocks accepting router/link/image adapters via context—eliminating hard `next/link`, `next/navigation`, `next/image` imports!).
     - `@bunyaan/asaas-next` (Next.js adapter: `<AsaasNextProvider>`, `proxy.ts`, `/api/revalidate` webhook receiver, Next.js `Link`/`Image`/router bindings).
     - `@bunyaan/asaas-tanstack` (TanStack Start adapter: `<AsaasTanStackProvider>`, TanStack Router bindings, Vite SSR data loaders, cache invalidation handler).
3. **Remove All `next/cache` Hooks & Direct RSC Database Queries**:
   - Replace all `18` `revalidatePath`/`revalidateTag`/`unstable_cache` call sites inside backend hooks/services with domain event emissions (`content.page.updated`, `global.settings.updated`, etc.).
   - Refactor the 5 RSC page blocks currently calling `getPayload()` directly (`FeaturedPostBlock`, `FAQBlock`, `single-post`, `single-product`, `single-service`) to fetch via `@bunyaan/asaas-sdk` / route loaders.
   - Expose unified storefront bootstrap/resolution endpoints (`GET /api/v1/storefront/bootstrap`, `GET /api/v1/pages/resolve?path=...&locale=...`).
4. **Enforce Bounded-Context Microservice Rules**:
   - Prohibit direct cross-domain collection queries between backend packages (e.g., `commerce` communicates with `payments` via `PayableService` interface or HTTP/events, not raw `transactions` collection mutations; `gamification` and `realtime` listen via domain events).
   - Provide an optional standalone microservice deployment template (Docker/Kubernetes + API Gateway) for extracting high-load domains (`realtime`, `ai`, `payments`, `analytics`, or `commerce`) into independent runtime services without modifying business logic.

---

## 6. Definition of Done — 100% MACH Verification Checklist

Asaas v2.0 is considered **100% MACH** only when every automated check below passes:

- [ ] **Zero Server Actions**: `0` files containing `'use server'` across all `plugins/*/src`.
- [ ] **Zero Framework Lock-In in Backend**: `0` imports of `next/*`, `@tanstack/*`, or `@payload-config` inside any headless backend package (`@bunyaan/core`, `@bunyaan/auth`, `@bunyaan/cms`, `@bunyaan/commerce`, `@bunyaan/payments`, `@bunyaan/reservations`, `@bunyaan/analytics`, and companion backend plugins).
- [ ] **100% API-First Coverage**: Every user-facing and admin operation is documented in `GET /api/v1/openapi.json` and callable through `@bunyaan/asaas-sdk` with Cookie, Bearer JWT, or API Key auth.
- [ ] **Multi-Origin Headless Verification**: A completely separate frontend deployed on a different origin (both a **Next.js** app and a **TanStack Start** app) runs every core journey (registration + email OTP, login + 2FA, profile, CMS pages, search, cart/checkout, bookings, notifications) strictly over HTTPS APIs + CORS + Bearer/Cookie auth with zero shared database connection.
- [ ] **Cloud-Native Multi-Replica Test**: Running ≥2 stateless backend replicas behind a load balancer with a read-only container filesystem (`readOnlyRootFilesystem: true`), S3/R2 storage, and Redis passes full E2E tests (including favicon upload, rate limiting, license quotas, OTP verification, 2FA, bulk imports, newsletter sends, and realtime notifications).
- [ ] **Event-Driven Cache Invalidation**: Publishing a page or updating site settings triggers signed outbound webhooks that invalidate Next.js ISR and TanStack/CDN caches without any `next/cache` call inside the backend.
- [ ] **Bounded-Context Independence**: Lint/architecture tests (`eslint` boundaries / dependency-cruiser) enforce zero illegal cross-domain imports and zero direct cross-domain DB writes.
