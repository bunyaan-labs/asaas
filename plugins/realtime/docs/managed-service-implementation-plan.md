# Bunyaan Managed Notification Service — Step-by-Step Implementation Plan

This document is the complete operational and engineering guide to launching the **Bunyaan Managed Notification Cloud**, monetized through **`https://bunyaan.io`** (built with Payload CMS + `@bunyaan/asaas`) and powered by Dokploy-hosted infrastructure (**Valkey (Redis-compatible)**, **Soketi**, **Apprise**) alongside the **`@bunyaan/payload-realtime`** plugin.

---

## Architecture & Launch Scope

```mermaid
graph TB
  subgraph ClientCMS["Client Website (Payload CMS + @bunyaan/asaas + @bunyaan/payload-realtime)"]
    AdminUI["NotificationDashboard & NotificationSettings\n(tenantId, saasApiKey, saasSecretKey)"]
    PluginCore["managedQuota + dispatchEvent + channels/push + channels/apprise"]
    BillingAPI["Custom REST Endpoints\n/api/ws/billing/{status,connect,subscription,webhook}"]
    AdminUI --> BillingAPI
    BillingAPI --> PluginCore
  end

  subgraph Dokploy["Dokploy Managed Infrastructure"]
    Valkey["Valkey 8+ / Redis-compatible (bunyaan:rt:*)\nRate limits, Quotas, Entitlements, 14d/6m History"]
    Soketi["Soketi WebSocket Cluster (ws.bunyaan.io)\nSockets & Live In-App Alerts"]
    Apprise["Apprise Server (apprise.bunyaan.io)\nShared Telegram Bot & WhatsApp"]
    WebPush["RFC 8291 VAPID Push Engine\n(+ Optional BullMQ Push Worker)"]
  end

  subgraph BillingPortal["https://bunyaan.io (@bunyaan/asaas Storefront & Gateway)"]
    Products["Subscription Products\nFree / Starter / Growth / Pro"]
    KeyIssuer["Tenant Keys & Stripe Webhooks\ntenantId + saasApiKey + saasSecretKey"]
    GwAPI["Gateway API (/api/v1/*)\nverify, usage, subscription, portal-session, ws/auth, notify, dispatch, telegram/connect-link, auto-enroll"]
    Products --> KeyIssuer
    KeyIssuer --> GwAPI
  end

  PluginCore <-->|"RESP2 TCP/TLS or HTTP REST"| Valkey
  PluginCore <-->|"Signed API (X-Bunyaan-Signature)"| Soketi
  PluginCore <-->|"Branded Payload"| Apprise
  PluginCore --> WebPush
  BillingAPI <-->|"HMAC-SHA256 Signed Calls & Webhooks"| BillingPortal
  KeyIssuer -->|"Sync Entitlements"| Valkey
```

### Launch v1 vs. Phase 2 Scope

| Channel | Launch v1 Managed Cloud | Self-Hosted / BYO Credentials (All Plans) | Phase 2 (Post-Launch) |
| :--- | :--- | :--- | :--- |
| **WebSockets (`ws`)** | Included (Managed Soketi on Dokploy) | Supported (`mode: 'self-hosted'`) | Same |
| **In-App Persistent Alerts** | Included (Payload `alerts` + live Soketi bell) | Supported | Same |
| **Web Push (`push`)** | Included (Zero-config VAPID + Push metering) | Supported (Own VAPID keys) | Managed BullMQ gateway worker |
| **Telegram (`telegram`)** | Included (Shared Master Bot, zero client bot setup) | Supported (Own Telegram Bot token / Apprise) | Same |
| **WhatsApp (`whatsapp`)** | Included on paid tiers (Shared Apprise gateway) | Supported (Own WhatsApp / Apprise) | Dedicated WABA templates |
| **Email (`email`)** | **BYO Only** (Payload Email Adapter SMTP, Resend, Apprise) | Supported | Managed Bunyaan Email reselling |
| **SMS (`sms`)** | **BYO Only** (Twilio, Telnyx, Payload `sendSMS`, Apprise) | Supported | Managed Bunyaan SMS reselling |

> **Zero-Setup Subscriber Brand Identity**: `@bunyaan/asaas` automatically passes `brandName`, `domain`, `serverUrl`, `logoUrl`, and `iconUrl` from Website Settings into `@bunyaan/payload-realtime`, so every client's Web Push, Telegram, WhatsApp, and Email notifications are automatically branded with that subscriber's store name, URL, and identity — with zero Telegram bot creation or WhatsApp app registration required by the subscriber.

---

## Step 1: Deploy & Configure Valkey on Dokploy (Fast Rate Limiting & Quotas)

**Valkey** (the BSD-3-Clause Linux Foundation fork of Redis 7.2, available as a 1-click template in Dokploy) is 100% wire-compatible with the Redis RESP2 protocol and serves as the authoritative fast path for authenticating entitlements, enforcing per-minute burst rate limits, tracking monthly quotas, storing 14-day/6-month usage history, and preventing duplicate threshold alerts.

1. In Dokploy, deploy the **Valkey** template (e.g. hostname `valkey.bunyaan.io` on port `6379`, TLS/password enabled).
2. Enable **AOF persistence** (`appendonly yes`, `appendfsync everysec`) so monthly quotas and historical usage survive container restarts.
3. Optional: If you want HTTP REST tunneling instead of raw TCP (or both), deploy a **Redis-compatible HTTP REST proxy (Upstash SRH / Webdis)** and set `BUNYAAN_MANAGED_VALKEY_REST_URL` / `BUNYAAN_MANAGED_VALKEY_REST_TOKEN`.
4. **Key Schema (`bunyaan:rt:*`)** used by `src/services/managedQuota.ts` (`keyPrefix = 'bunyaan:rt'`):
   - `bunyaan:rt:entitlement:{tenantId}` — JSON `{ plan, status, cancelAtPeriodEnd, limits, updatedAt }` (TTL: 30 days).
   - `bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}` — Integer burst counter incremented per dispatch (`INCRBY`, TTL: `120s`).
   - `bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}` — Monthly counter for `websocket | push | telegram | whatsapp | email | sms` (TTL: 400 days).
   - `bunyaan:rt:throttled:{tenantId}:{YYYY-MM}` — Count of HTTP 429 throttled requests this month (TTL: 400 days).
   - `bunyaan:rt:history:{tenantId}:{YYYY-MM}` — Valkey/Redis Hash mapping `{YYYY-MM-DD}:{channel}` to daily usage counts (used for the 14-day table in Admin UI; TTL: 400 days).
   - `bunyaan:rt:history_months:{tenantId}` — Valkey/Redis Hash mapping `{YYYY-MM}:{channel}` to monthly totals (used for the 6-month history table; TTL: 400 days).
   - `bunyaan:rt:alerted:{tenantId}:{YYYY-MM}:{channel}:{80|100}` — Deduplication flag ensuring 80% warning and 100% exhaustion alerts notify the admin once per threshold per month.
5. Note that `@bunyaan/payload-realtime` connects via **native `node:net` / `node:tls` RESP2** or HTTP REST (`fetch`) — **no `ioredis` runtime dependency is needed**. If Valkey is temporarily unreachable (e.g., local unit tests or cold dev startup), `managedQuota.ts` falls back gracefully to an in-memory KV/hash store after `1500ms`.

---

## Step 2: Deploy & Configure Soketi on Dokploy (Managed WebSockets)

1. In Dokploy, deploy **Soketi** (`quay.io/soketi/soketi:1.6-16-debian`) behind Traefik with WSS termination at `https://ws.bunyaan.io` (port `443`, `forceTLS: true`).
2. Configure environment variables on Soketi (Soketi's `redis` adapter connects natively to Valkey):
   ```env
   SOKETI_DEFAULT_APP_ID=bunyaan-cloud
   SOKETI_DEFAULT_APP_KEY=bunyaan-public-key
   SOKETI_DEFAULT_APP_SECRET=<STRONG_RANDOM_SECRET>
   SOKETI_DEFAULT_APP_ENABLE_CLIENT_MESSAGES=true
   SOKETI_DEFAULT_APP_MAX_CONNS=100000
   SOKETI_ADAPTER_DRIVER=redis
   SOKETI_DB_REDIS_HOST=<DOKPLOY_INTERNAL_VALKEY_HOST>
   SOKETI_DB_REDIS_PORT=6379
   SOKETI_DB_REDIS_PASSWORD=<VALKEY_PASSWORD>
   ```
3. Channel isolation rules enforced by the plugin:
   - Standalone/Managed tenants authorize users on private/presence channels scoped to the tenant or user (`private-user-{userId}`, `private-admin-alerts`, `presence-chat-*`).
   - When `mode === 'saas'`, `handlePostAuth` verifies the tenant subscription (`saasStatus !== 'canceled'`) and burst rate limit before signing the Pusher/Soketi channel token.

---

## Step 3: Deploy & Configure Apprise on Dokploy (Zero-Setup Telegram & WhatsApp)

Subscribers never create Telegram bots or Meta WhatsApp developer apps in Managed Cloud mode.

1. In Dokploy, deploy **`caronc/apprise:latest`** (e.g. `https://apprise.bunyaan.io`) with persistent volume `/config` and Bearer authentication token.
2. Register your **Master Shared Telegram Bot** (created once via `@BotFather`, e.g., `@BunyaanNotificationsBot`) and your **Central WhatsApp Business Cloud API / Gateway credentials** inside the Apprise persistent config key (`bunyaan-managed`) or gateway environment.
3. **Telegram End-User Deep Linking (`src/utils/telegramOnboarding.ts`)**:
   - The subscriber's user clicks **Connect Telegram** in the app UI.
   - The client CMS generates a signed deep-link token and redirects the user to `https://t.me/BunyaanNotificationsBot?start={token}` (falling back automatically to `MANAGED_CLOUD_CONFIG.apprise.telegramBotUsername`).
   - The Master Bot receives `/start {token}` and webhook-links that user's `telegramChatId` back to the subscriber's Payload `notification-preferences` record.
4. **Subscriber Brand Injection (`src/channels/apprise.ts`)**:
   - Before every Telegram or WhatsApp dispatch, `prependBrandIdentity()` reads `brandName` and `domain`/`serverUrl` resolved from `NotificationSettings` or `@bunyaan/asaas` Website Settings and prepends a branded header (`*[BrandName]* · domain.com`) cleanly on every message.
   - `channels/apprise.ts` checks `authenticateAndMeterManagedUsage({ channel: 'telegram' | 'whatsapp' })` and routes via `dispatchViaSaasGateway()` with `X-Bunyaan-Signature` whenever local Apprise URL / Telegram Bot Token is omitted in `mode === 'saas'`.

---

## Step 4: Web Push Service Setup

1. **Built-in Web Push Engine (`src/channels/push.ts`)**:
   - Uses native Node `node:crypto` ECDH P-256 + HKDF-SHA256 + AES-128-GCM encryption (RFC 8291) and ES256 VAPID JWT signing (`vapid.ts`). Zero external `web-push` npm dependency is required.
   - Behind-the-scenes **`push-subscriptions`** collection automatically stores browser endpoints and keys per user (admins do not need to manage it manually).
   - `dispatchPush()` enforces `saasStatus !== 'canceled'` and meters `authenticateAndMeterManagedUsage({ channel: 'push', count: targetSubs.length })` in `mode === 'saas'`.
2. **Optional Managed Push Queue Worker on `bunyaan.io`**:
   - When deploying dedicated high-throughput background push workers on Dokploy (Valkey + BullMQ), route `push` via `gatewayManagedChannels: ['push']` or gateway `/api/v1/dispatch` so fan-outs of 10k+ subscribers execute off-process without blocking the client CMS request loop.

---

## Step 5: Deploy `https://bunyaan.io` Using Payload CMS + `@bunyaan/asaas`

Because `@bunyaan/asaas` already provides multi-tier storefront products, checkout, Stripe/payment webhooks, user accounts, and licensing foundations, **`bunyaan.io`** should be deployed directly as a Payload CMS + `@bunyaan/asaas` application on Dokploy.

### 5.1 Subscription Tiers & Products Catalog

Create four subscription products matching `MANAGED_TIER_CATALOG` in `src/constants/managedPublic.ts`:

| Tier ID | Name | Monthly Price | WebSocket Events/mo | Web Push/mo | Telegram/mo | WhatsApp/mo | Burst Rate Limit | Email / SMS (Launch v1) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `free` | **Free** | `$0/mo` | `100,000` | `5,000` | `500` | `0` | `60 req/min` | BYO Only |
| `starter` | **Starter** (Recommended) | `$15/mo` | `10,000,000` | `100,000` | `25,000` | `1,000` | `600 req/min` | BYO Only |
| `growth` | **Growth** | `$49/mo` | `50,000,000` | `1,000,000` | `100,000` | `5,000` | `3,000 req/min` | BYO Only |
| `pro` | **Pro** | `$129/mo` | `250,000,000` | `5,000,000` | `500,000` | `25,000` | `10,000 req/min` | BYO Only |

### 5.2 Key Provisioning (`NotificationTenants` Collection)

Add a `notification-tenants` collection on `bunyaan.io` linked to the subscriber's user & order/subscription:
- `tenantId`: `tnt_` + 16 random hex bytes
- `saasApiKey`: `bk_live_` + 24 random hex bytes (Bearer token / `X-SaaS-Key`)
- `saasSecretKey`: `bsk_live_` + 32 random hex bytes (used for HMAC-SHA256 `X-Bunyaan-Signature` & webhook verification)
- `plan`: `'free' | 'starter' | 'growth' | 'pro'`
- `status`: `'active' | 'trialing' | 'past_due' | 'canceled'`
- `cancelAtPeriodEnd`: boolean
- `webhookUrl`: Optional client CMS webhook URL (`https://{clientDomain}/api/ws/billing/webhook`)

Whenever a subscription is created, upgraded, downgraded, canceled, or renewed via Stripe/payment hooks on `bunyaan.io`:
1. Write/update `bunyaan:rt:entitlement:{tenantId}` in Dokploy Valkey immediately (`SET bunyaan:rt:entitlement:{tenantId} '{"plan":"Growth","status":"active"}' EX 2592000`).
2. POST an HMAC-signed `BillingWebhookEvent` (`X-Bunyaan-Billing-Signature: sha256=...`, `X-Bunyaan-Timestamp`) to `{clientSiteUrl}/api/ws/billing/webhook`.

### 5.3 Gateway API Routes Required on `https://bunyaan.io`

Implement these Next.js / Payload endpoints under `/api/v1/*` and `/connect`:

| Route | Method | Purpose |
| :--- | :--- | :--- |
| `/connect` | `GET` (Page) | Authenticated connect flow; lets user pick/confirm a subscription & redirects back to `callback_url?saas_api_key=...&saas_secret_key=...&tenant_id=...&plan=...` |
| `/api/v1/tenant/verify` | `POST` | Validates `(tenantId, saasApiKey)` + optional HMAC signature; returns `{ valid, status, plan, cancelAtPeriodEnd, limits }` |
| `/api/v1/tenant/usage` | `GET` | Reads `bunyaan:rt:usage:{tenantId}:*`, `history`, `history_months`, and `throttled` from Valkey; returns authoritative `UsageData` |
| `/api/v1/tenant/subscription` | `POST` | Executes `{ action: 'subscribe' \| 'upgrade' \| 'downgrade' \| 'cancel' \| 'resume', targetPlan, returnUrl }`; updates Stripe/subscription, Valkey entitlement, and returns `{ plan, status, cancelAtPeriodEnd, checkoutUrl? }` |
| `/api/v1/tenant/portal-session` | `POST` | Generates an authenticated billing portal session URL (`{ url }`) for invoice & card management |
| `/api/v1/ws/auth` | `POST` | Proxies Pusher/Soketi private/presence channel signature using Dokploy Soketi app secret after verifying tenant entitlement & rate limit |
| `/api/v1/notify` & `/api/v1/dispatch` | `POST` | Authenticates HMAC-signed dispatch payload, enforces Valkey quota, publishes to Soketi / Apprise (Telegram & WhatsApp), and returns `429` when rate limit or quota is reached |
| `/api/v1/telegram/connect-link` | `POST` | Creates an end-user deep-link token mapped to the Shared Master Telegram Bot webhook |
| `/api/v1/auto-enroll` | `POST` | Provisions an instant Free tier `(tenantId, saasApiKey, saasSecretKey, saasPlan: 'Free')` for zero-friction onboarding (optional secret bypass in sandbox) |

---

## Step 6: Hardcode Managed Cloud Credentials & Finalize `@bunyaan/payload-realtime`

All runtime plugin logic for Managed Cloud authentication, Valkey rate limiting/quotas, history tracking, HMAC signatures, and Admin billing UI is already built in `@bunyaan/payload-realtime`:

1. **`src/constants/managedCloud.ts`**:
   Before publishing the npm package for production, replace the placeholder credentials in `MANAGED_CLOUD_CONFIG` (or set `BUNYAAN_MANAGED_*` env vars during staging):
   - `redis.url` / `redis.restUrl` / `redis.restToken` (pointed at your Dokploy Valkey instance via `BUNYAAN_MANAGED_VALKEY_URL` or `BUNYAAN_MANAGED_REDIS_URL`)
   - `soketi.host`, `soketi.port`, `soketi.appId`, `soketi.appKey`, `soketi.appSecret`
   - `apprise.url`, `apprise.configKey`, `apprise.bearerToken`, `apprise.telegramBotUsername`
2. **`src/globals/NotificationSettings.ts`**:
   Admins can manually paste `tenantId`, `saasApiKey` (Subscription API Key), and `saasSecretKey` (Subscription Secret Key) or receive them automatically via `/connect` handshake; `saasPlan` and `saasStatus` remain read-only so tiers cannot be spoofed client-side.
3. **`src/services/managedQuota.ts`**:
   - `signManagedRequest()` & `verifyManagedWebhookSignature()`
   - `verifyTenantSubscription()`
   - `authenticateAndMeterManagedUsage()` (burst rate limits -> `429`, monthly quotas -> `429`, 80% / 100% `dispatchAdminAlert()`, 14-day & 6-month history hashes)
   - `getManagedBillingStatus()` (real-time usage + `UsageHistoryData` + `QuotaWarningItem[]`)
4. **`src/endpoints/billingEndpoints.ts`** (mounted under `endpointPrefix`, default `/api/ws`):
   - `GET /api/ws/billing/status` — Returns full `BillingStatusResponse` (requires admin user).
   - `POST /api/ws/billing/connect` — Validates pasted/received keys against `bunyaan.io/api/v1/tenant/verify`, saves them to `notification-settings`, and caches entitlement in Valkey.
   - `POST /api/ws/billing/subscription` — Handles `subscribe`, `upgrade`, `downgrade`, `cancel`, `resume`, and `portal-session` actions directly from the Admin UI.
   - `POST /api/ws/billing/webhook` — Verifies HMAC-SHA256 signature from `bunyaan.io`, syncs plan/status/keys, refreshes Valkey cache, and creates Admin `alerts`.
5. **Channel & Auth Guards**:
   - `src/index.ts` (`handlePostAuth`) blocks canceled SaaS tenants (`403`) and enforces WebSocket burst limits (`429`) before signing Soketi tokens.
   - `src/actions/alerts.action.ts` blocks canceled tenants from receiving Soketi client credentials and supplies `MANAGED_CLOUD_CONFIG.soketi` fallback in Managed mode.
   - `src/channels/push.ts`, `src/dispatcher/dispatchEvent.ts`, `src/dispatcher/saasGateway.ts`, `src/channels/apprise.ts`, and `src/utils/telegramOnboarding.ts` all enforce `saasStatus !== 'canceled'`, sign gateway calls with `X-Bunyaan-Signature`, and meter Managed Valkey quotas.

---

## Step 7: Admin Panel Features (`src/components/NotificationDashboard/*`)

- **DisconnectedView**:
  - One-click **Connect Bunyaan Cloud** redirect to `https://bunyaan.io/connect`
  - **Already have subscription keys?** collapsible form to paste `tenantId`, `saasApiKey`, and `saasSecretKey` and verify via `POST /api/ws/billing/connect`
  - Launch v1 Managed Tier preview cards (Free, Starter, Growth, Pro) with BYO Email/SMS note
- **ConnectedView**:
  - Real-time subscription status badge (`active`, `trialing`, `past_due`, `canceled`), current plan, and quota store backend indicator
  - Live usage bars & counters for **WebSocket Events**, **Web Push**, **Telegram**, and **WhatsApp**
  - **Rate Limit & Throttling telemetry** (`currentMinuteCount / rateLimitPerMinute` + `throttledCount`)
  - **Quota & Billing Warnings panel** (80% warning, 100% exhaustion, missing secret key, past-due/canceled alerts)
  - **Usage History** (last 14 days daily breakdown + last 6 months trend table)
  - **In-Panel Plan Management**: Upgrade / Downgrade tier cards, Cancel / Resume subscription buttons, Rotate/Update Keys drawer, and **Manage Invoices (`bunyaan.io`)** button.

---

## Pre-Release Verification Checklist

- [ ] Deploy Dokploy Valkey template, verify `valkey-cli PING` (`PONG`) and TLS/password access.
- [ ] Deploy Dokploy Soketi (`ws.bunyaan.io`), verify `wss://` handshake and Valkey (`SOKETI_ADAPTER_DRIVER=redis`) sync.
- [ ] Deploy Dokploy Apprise (`apprise.bunyaan.io`), configure Master Telegram Bot & WhatsApp Cloud gateway.
- [ ] Deploy `https://bunyaan.io` (`@bunyaan/asaas`), publish Free / Starter / Growth / Pro subscription products, test Stripe webhook -> Valkey entitlement sync -> `/api/ws/billing/webhook` signature verification.
- [ ] Populate production credentials in `src/constants/managedCloud.ts` (`MANAGED_CLOUD_CONFIG`).
- [ ] Run `pnpm --filter @bunyaan/payload-realtime typecheck`, `test`, and `build` before publishing `@bunyaan/payload-realtime` and `@bunyaan/asaas`.
