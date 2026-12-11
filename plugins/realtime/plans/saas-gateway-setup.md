# Bunyaan Managed Cloud & SaaS Infrastructure Setup Guide

This guide details how the **Bunyaan Managed Notification Cloud** (`https://bunyaan.io`) integrates with `@bunyaan/payload-realtime` when operating in **Managed Cloud (`mode: 'saas'`)**, and how to connect your Dokploy-hosted **Valkey (Redis-compatible)**, **Soketi**, **Apprise**, **Web Push**, and **`@bunyaan/asaas`-powered Billing Portal**.

> For a complete deployment checklist and endpoint blueprint for `https://bunyaan.io`, also see [managed-service-implementation-plan.md](./managed-service-implementation-plan.md).

---

## 1. System Architecture Overview

The Bunyaan Managed Cloud consists of four core components:

1. **Billing Portal & Gateway API (`https://bunyaan.io` & `https://bunyaan.io/api/v1`):** Deployed with Payload CMS + `@bunyaan/asaas`. Manages subscription products (`Free`, `Starter`, `Growth`, `Pro`), provisions `(tenantId, saasApiKey, saasSecretKey)`, syncs entitlements to Valkey, signs/verifies requests (`X-Bunyaan-Signature`), and emits signed billing webhooks.
2. **Dokploy Valkey (Redis-compatible) Rate-Limit & Quota Store (`bunyaan:rt:*`):** Connected directly by the plugin via native `node:net`/`node:tls` RESP2 or HTTP REST (`MANAGED_CLOUD_CONFIG.redis`). Enforces per-minute burst limits, monthly channel quotas, 80%/100% alert deduping, and 14-day/6-month usage history.
3. **Dokploy Soketi WebSocket Cluster (`ws.bunyaan.io`):** Powers live collection updates, chat/live indicators, and persistent In-App Alerts.
4. **Dokploy Apprise + Shared Master Telegram/WhatsApp (`apprise.bunyaan.io`) & Built-in RFC 8291 Web Push:** Zero-setup notifications automatically branded with the subscriber's `brandName`, `domain`, `serverUrl`, `logoUrl`, and `iconUrl`.

```mermaid
graph TD
    subgraph CMS ["Client Payload CMS (@bunyaan/payload-realtime)"]
        UI["Admin Panel NotificationDashboard\n(Upgrade / Downgrade / Cancel / History)"]
        BillingAPI["Custom Endpoints: /api/ws/billing/{status,connect,subscription,webhook}"]
        QuotaSvc["managedQuota.ts (Native RESP2 / REST + HMAC-SHA256)"]
        Notify["notify() / dispatchEvent() / dispatchPush() / dispatchApprise()"]
        UI --> BillingAPI
        BillingAPI --> QuotaSvc
        Notify --> QuotaSvc
    end

    subgraph Billing ["https://bunyaan.io (@bunyaan/asaas)"]
        Portal["/connect & Storefront Subscriptions\n(Free / Starter / Growth / Pro)"]
        GwAPI["Gateway API (/api/v1/*)"]
        Portal -->|"Issues tenantId + saasApiKey + saasSecretKey"| GwAPI
        GwAPI -->|"Signed Webhook POST /api/ws/billing/webhook"| BillingAPI
    end

    subgraph Dokploy ["Dokploy Managed Infrastructure"]
        Valkey[("Valkey / Redis-compatible (bunyaan:rt:*)\nRate limits, Quotas, Entitlements, History")]
        Soketi["Soketi Cluster (ws.bunyaan.io)"]
        Apprise["Apprise Server (apprise.bunyaan.io)\nShared Master Telegram Bot & WhatsApp"]
    end

    UI -->|"Connect / Manage Billing"| Portal
    QuotaSvc <-->|"Authenticate, Rate-Limit, Meter"| Valkey
    Notify -->|"X-Bunyaan-Signature"| GwAPI
    BillingAPI -->|"Verify & Tier Actions"| GwAPI
    GwAPI -->|"Sync Entitlements"| Valkey
    GwAPI -->|"Publish WS"| Soketi
    GwAPI -->|"Branded Messages"| Apprise
```

### Launch v1 Managed vs. BYO Channels

- **Managed at Launch v1:** Real-Time WebSockets (`ws`), In-App Persistent Alerts, Web Push (`push`), Telegram (`telegram`), and WhatsApp (`whatsapp` on paid plans).
- **BYO at Launch v1 (All Tiers):** Email (`Payload Email Adapter`, `Resend`, `Apprise`) and SMS (`Twilio`, `Telnyx`, `Payload sendSMS`, `Apprise`) use the subscriber's own credentials. Managed Bunyaan Email & SMS reselling will launch in Phase 2.

---

## 2. Step-by-Step Infrastructure Setup

### Step 1: Configure Dokploy Valkey (`bunyaan:rt:*`)

`src/services/managedQuota.ts` communicates with **Valkey** (100% Redis RESP2 compatible, available as a ready template on Dokploy) directly via TCP/TLS RESP2 or HTTP REST (`MANAGED_CLOUD_CONFIG.redis` in `src/constants/managedCloud.ts`, zero `ioredis` dependency).

* **Valkey Keyspace (`keyPrefix = 'bunyaan:rt'`):**
  - `bunyaan:rt:entitlement:{tenantId}` — Cached `{ plan, status, cancelAtPeriodEnd, limits, updatedAt }`
  - `bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}` — Per-minute burst counter (TTL: `120s`)
  - `bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}` — Monthly channel counter (`websocket`, `push`, `telegram`, `whatsapp`, `email`, `sms`, TTL: `400d`)
  - `bunyaan:rt:throttled:{tenantId}:{YYYY-MM}` — Count of HTTP 429 throttled requests this billing period
  - `bunyaan:rt:history:{tenantId}:{YYYY-MM}` — Hash `{YYYY-MM-DD}:{channel}` for 14-day daily usage breakdown
  - `bunyaan:rt:history_months:{tenantId}` — Hash `{YYYY-MM}:{channel}` for 6-month historical rollup
  - `bunyaan:rt:alerted:{tenantId}:{YYYY-MM}:{channel}:{80|100}` — Prevents duplicate admin threshold alerts

* **Hardcoded Cloud Config & Staging Env Overrides (`src/constants/managedCloud.ts`):**
  Replace placeholders before npm release, or override via env in staging:
  - `BUNYAAN_MANAGED_VALKEY_URL` (or `BUNYAAN_MANAGED_REDIS_URL`) / `BUNYAAN_MANAGED_VALKEY_REST_URL` + `BUNYAAN_MANAGED_VALKEY_REST_TOKEN`
  - `BUNYAAN_MANAGED_WS_HOST`, `BUNYAAN_MANAGED_WS_PORT`, `BUNYAAN_MANAGED_WS_APP_ID`, `BUNYAAN_MANAGED_WS_APP_KEY`, `BUNYAAN_MANAGED_WS_APP_SECRET`
  - `BUNYAAN_MANAGED_APPRISE_URL`, `BUNYAAN_MANAGED_APPRISE_CONFIG_KEY`, `BUNYAAN_MANAGED_APPRISE_TOKEN`, `BUNYAAN_MANAGED_TELEGRAM_BOT`

### Step 2: Configure Subscription Tiers on `https://bunyaan.io`

Create subscription products matching `MANAGED_TIER_CATALOG` (`src/constants/managedPublic.ts`):

| Tier | Price | WebSockets/mo | Web Push/mo | Telegram/mo | WhatsApp/mo | Burst Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Free` | `$0/mo` | `100,000` | `5,000` | `500` | `0` | `60 req/min` |
| `Starter` *(Recommended)* | `$15/mo` | `10,000,000` | `100,000` | `25,000` | `1,000` | `600 req/min` |
| `Growth` | `$49/mo` | `50,000,000` | `1,000,000` | `100,000` | `5,000` | `3,000 req/min` |
| `Pro` | `$129/mo` | `250,000,000` | `5,000,000` | `500,000` | `25,000` | `10,000 req/min` |

Whenever a customer purchases, upgrades, downgrades, or cancels a subscription on `https://bunyaan.io`:
1. Provision or update `(tenantId, saasApiKey, saasSecretKey)` on their tenant record.
2. Update `bunyaan:rt:entitlement:{tenantId}` in Valkey.
3. Dispatch an HMAC-SHA256 signed webhook to the subscriber's CMS endpoint `POST /api/ws/billing/webhook`.

### Step 3: OAuth Handshake & Manual Key Entry (`/connect`)

1. The CMS Admin Panel sends the user to:
   `https://bunyaan.io/connect?callback_url={encodedAdminUrl}&plan={tierId}`
2. After login or checkout completion on `bunyaan.io`, redirect back to:
   ```
   {callback_url}?saas_api_key={saasApiKey}&saas_secret_key={saasSecretKey}&tenant_id={tenantId}&plan={tierId}
   ```
3. `src/components/NotificationDashboard/useHandshake.ts` immediately strips all query params via `window.history.replaceState`, calls `POST /api/ws/billing/connect` to verify the keys and store them cleanly in `notification-settings`, and transitions directly to `ConnectedView`.
4. Subscribers who purchased keys directly from their `bunyaan.io` account can also open the **Already have subscription keys?** panel in `DisconnectedView` (or edit `NotificationSettings` directly) to paste `tenantId`, `saasApiKey`, and `saasSecretKey`.

---

## 3. Billing Portal Gateway API Endpoints (`https://bunyaan.io/api/v1`)

All authenticated calls from `@bunyaan/payload-realtime` include:
- `Authorization: Bearer {saasApiKey}`
- `X-SaaS-Key: {saasApiKey}`
- `X-Tenant-ID: {tenantId}`
- `X-Bunyaan-Signature: sha256={hmac}` *(HMAC-SHA256 of `${timestamp}.${body}` signed with `saasSecretKey`)*
- `X-Bunyaan-Timestamp: {unixMs}`
- `X-Brand-Name` & `X-Brand-Domain` *(on dispatch routes)*

| Endpoint | Purpose |
| :--- | :--- |
| `POST /api/v1/tenant/verify` | Validates `(tenantId, saasApiKey, X-Bunyaan-Signature)` and returns `{ valid, status, plan, cancelAtPeriodEnd, limits }` |
| `GET /api/v1/tenant/usage` | Returns live monthly counters, rate limit status, warnings, and `history` (`daily` 14d / `monthly` 6m) |
| `POST /api/v1/tenant/subscription` | Processes `{ tenantId, action: 'subscribe' \| 'upgrade' \| 'downgrade' \| 'cancel' \| 'resume', targetPlan, returnUrl }` and returns `{ plan, status, cancelAtPeriodEnd, checkoutUrl? }` |
| `POST /api/v1/tenant/portal-session` | Returns `{ url }` for invoice & payment management on `bunyaan.io` |
| `POST /api/v1/notify` | Multi-channel Managed dispatch (`realtime`, `push`, `telegram`, `whatsapp`) with `brand` injection & Valkey quota metering |
| `POST /api/v1/dispatch` | Proxies Payload collection `afterChange`/`afterDelete` events to Soketi |
| `POST /api/v1/ws/auth` | Signs Pusher/Soketi private/presence auth tokens when local Soketi secret is omitted |
| `POST /api/v1/telegram/connect-link` | Mints deep-link URLs to your Shared Master Telegram Bot (`https://t.me/BunyaanNotificationsBot?start=...`) |
| `POST /api/v1/auto-enroll` | Auto-provisions instant Free tier credentials when `autoEnroll` is triggered |

---

## 4. Custom Billing & Webhook Endpoints in `@bunyaan/payload-realtime`

Mounted automatically under `endpointPrefix` (default `/api/ws`) via `src/endpoints/billingEndpoints.ts`:

| Client CMS Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/ws/billing/status` | Admin User | Returns `BillingStatusResponse` (`usage`, `warnings`, `history.daily`, `history.monthly`, `tiers`, `redisBackend`) |
| `POST /api/ws/billing/connect` | Admin User | Verifies pasted `(tenantId, saasApiKey, saasSecretKey)` via `verifyTenantSubscription`, updates `NotificationSettings`, and caches Valkey entitlement |
| `POST /api/ws/billing/subscription` | Admin User | Executes `subscribe`, `upgrade`, `downgrade`, `cancel`, `resume`, or `portal-session` directly from `NotificationDashboard` |
| `POST /api/ws/billing/webhook` | HMAC (`X-Bunyaan-Billing-Signature`) | Receives `subscription.activated \| upgraded \| downgraded \| canceled \| past_due`, `quota.warning \| exceeded`, and `keys.rotated` from `bunyaan.io`, updates `NotificationSettings` & Valkey cache, and fires in-app Admin `alerts` |

---

## 5. Admin Dashboard Behavior (`NotificationDashboard/*`)

1. **Disconnected State (`DisconnectedView.tsx`):**
   - Renders Managed Tier cards (`Free`, `Starter`, `Growth`, `Pro`) with one-click **Connect to Bunyaan Cloud** redirect to `https://bunyaan.io/connect`.
   - Includes a collapsible **Paste Subscription Keys Manually** form submitting directly to `POST /api/ws/billing/connect`.
2. **Connected State (`ConnectedView.tsx`):**
   - Polls `GET /api/ws/billing/status` to render live progress bars for WebSockets, Web Push, Telegram, and WhatsApp, plus current per-minute burst throughput and throttled request count.
   - Displays **Quota & Billing Alerts** when reaching 80% warning, 100% exhaustion, missing secret key, `past_due`, or `canceled`.
   - Renders **14-Day Daily** and **6-Month Monthly** usage history tables.
   - Provides in-panel **Upgrade / Downgrade**, **Cancel / Resume**, **Update Keys**, and **Billing Invoices (`bunyaan.io`)** actions.

---

## 6. Deploying Infrastructure on Dokploy

1. **Databases:** Deploy PostgreSQL/MongoDB for `bunyaan.io` and **Valkey** (`valkey.bunyaan.io` via the Dokploy Valkey template) with AOF persistence.
2. **Soketi:** Deploy `quay.io/soketi/soketi:1.6-16-debian` behind `ws.bunyaan.io` using `SOKETI_ADAPTER_DRIVER=redis` (pointing to your Valkey host/port/password).
3. **Apprise:** Deploy `caronc/apprise:latest` behind `apprise.bunyaan.io` with `/config` persistence and your Master Telegram Bot + WhatsApp credentials.
4. **Billing Portal:** Deploy the `@bunyaan/asaas` Next.js/Payload app behind `https://bunyaan.io`.
5. **Client App Configuration (`payload.config.ts`):**
   ```typescript
   import { realtimePlugin } from '@bunyaan/payload-realtime'
   import { isAdmin } from '@bunyaan/asaas'

   export default buildConfig({
     plugins: [
       realtimePlugin({
         isAdmin,
         // Defaults automatically to 'https://bunyaan.io/api/v1' in Managed Cloud mode
         saasGatewayUrl: 'https://bunyaan.io/api/v1',
         collections: {
           orders: true,
         },
       }),
     ],
   })
   ```
   *(Frontend `<NotificationProvider>` receives `wsHost`, `wsPort`, `wsAppKey`, and `forceTLS` dynamically via `getNotificationClientConfigAction()`, falling back to `MANAGED_CLOUD_CONFIG.soketi` in Managed mode.)*
