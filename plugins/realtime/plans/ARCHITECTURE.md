# Bunyaan Managed Notification Cloud — Architecture & Deployment Guide

This document details the unified architecture and deployment of the **Bunyaan Managed Notification Cloud** (`https://bunyaan.io`), integrating with `@bunyaan/payload-realtime` plugin via **Dokploy-hosted infrastructure** (Valkey, Soketi, Apprise).

---

## 1. System Architecture Overview

The Bunyaan Managed Cloud consists of four core components:

1. **Billing Portal & Gateway API (`https://bunyaan.io` & `/api/v1`):** Payload CMS + `@bunyaan/asaas` storefront managing subscriptions, tenant key provisioning, Valkey entitlement sync, HMAC request signing, and billing webhooks.
2. **Dokploy Valkey (Redis-compatible) Rate-Limit & Quota Store (`bunyaan:rt:*`):** Connected via native `node:net`/`node:tls` RESP2 or HTTP REST. Enforces per-minute burst limits, monthly quotas, alert deduplication, and 14-day/6-month usage history.
3. **Dokploy Soketi WebSocket Cluster (`ws.bunyaan.io`):** Powers live collection updates, chat/live indicators, and persistent In-App Alerts.
4. **Dokploy Apprise + Shared Master Telegram/WhatsApp (`apprise.bunyaan.io`) & Built-in RFC 8291 Web Push:** Zero-setup branded notifications.

```mermaid
graph TD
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

### Memory Footprint on Dokploy

| Component | RAM |
| :--- | :--- |
| Valkey (Redis-compatible) | ~50 MB |
| Soketi (`ws.bunyaan.io`) | ~80 MB |
| Apprise (`apprise.bunyaan.io`) | ~35 MB |
| Billing Portal & Gateway API (`bunyaan.io`) | ~140 MB |
| Push Worker (Optional BullMQ) | ~110 MB |
| **Total** | **~415 MB** |

---

## 2. Launch v1 vs. Phase 2 Scope

| Channel | Launch v1 Managed Cloud | Self-Hosted / BYO (All Plans) | Phase 2 (Post-Launch) |
| :--- | :--- | :--- | :--- |
| **WebSockets (`ws`)** | Included (Managed Soketi) | Supported (`mode: 'self-hosted'`) | Same |
| **In-App Persistent Alerts** | Included (Payload `alerts` + live Soketi bell) | Supported | Same |
| **Web Push (`push`)** | Included (Zero-config VAPID + metering) | Supported (Own VAPID keys) | Managed BullMQ gateway worker |
| **Telegram (`telegram`)** | Included (Shared Master Bot) | Supported (Own token / Apprise) | Same |
| **WhatsApp (`whatsapp`)** | Included on paid tiers (Shared Apprise) | Supported (Own WhatsApp / Apprise) | Dedicated WABA templates |
| **Email (`email`)** | **BYO Only** (Payload SMTP, Resend, Apprise) | Supported | Managed Bunyaan Email reselling |
| **SMS (`sms`)** | **BYO Only** (Twilio, Telnyx, Payload `sendSMS`, Apprise) | Supported | Managed Bunyaan SMS reselling |

> **Zero-Setup Brand Identity**: `@bunyaan/asaas` automatically passes `brandName`, `domain`, `serverUrl`, `logoUrl`, and `iconUrl` from Website Settings into `@bunyaan/payload-realtime`. Every client's Web Push, Telegram, WhatsApp, and Email notifications are automatically branded with zero Telegram bot creation or WhatsApp app registration required.

---

## 3. Dokploy Deployment Steps

### Step 1: Deploy Valkey (`bunyaan:rt:*`)

**Valkey** (BSD-3-Clause Linux Foundation fork of Redis 7.2) is 100% wire-compatible with RESP2 protocol.

1. In Dokploy, deploy the **Valkey** template (hostname `valkey.bunyaan.io`, port `6379`, TLS/password enabled).
2. Enable **AOF persistence** (`appendonly yes`, `appendfsync everysec`) for monthly quotas and history survival.
3. Optional: Deploy HTTP REST proxy (Upstash SRH / Webdis) and set `BUNYAAN_MANAGED_VALKEY_REST_URL` / `BUNYAAN_MANAGED_VALKEY_REST_TOKEN`.

**Valkey Keyspace** (`keyPrefix = 'bunyaan:rt'`):

| Key | Purpose | TTL |
| :--- | :--- | :--- |
| `bunyaan:rt:entitlement:{tenantId}` | Cached `{ plan, status, cancelAtPeriodEnd, limits, updatedAt }` | 30 days |
| `bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}` | Per-minute burst counter | 120s |
| `bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}` | Monthly counter (`websocket`, `push`, `telegram`, `whatsapp`, `email`, `sms`) | 400 days |
| `bunyaan:rt:throttled:{tenantId}:{YYYY-MM}` | Count of HTTP 429 throttled requests | 400 days |
| `bunyaan:rt:history:{tenantId}:{YYYY-MM}` | Hash `{YYYY-MM-DD}:{channel}` for 14-day daily breakdown | 400 days |
| `bunyaan:rt:history_months:{tenantId}` | Hash `{YYYY-MM}:{channel}` for 6-month rollup | 400 days |
| `bunyaan:rt:alerted:{tenantId}:{YYYY-MM}:{channel}:{80\|100}` | Deduplication for 80%/100% admin alerts | — |

> **Note**: `@bunyaan/payload-realtime` connects via native `node:net`/`node:tls` RESP2 or HTTP REST (`fetch`) — **no `ioredis` runtime dependency**. Falls back to in-memory KV/hash after `1500ms` if unreachable.

### Step 2: Deploy Soketi (`ws.bunyaan.io`)

1. Deploy **Soketi** (`quay.io/soketi/soketi:1.6-16-debian`) behind Traefik with WSS termination at `https://ws.bunyaan.io` (port `443`, `forceTLS: true`).
2. Configure environment variables:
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
3. Channel isolation: Tenants authorize users on private/presence channels scoped to tenant or user (`private-user-{userId}`, `private-admin-alerts`, `presence-chat-*`).

### Step 3: Deploy Apprise (`apprise.bunyaan.io`)

Subscribers never create Telegram bots or Meta WhatsApp apps in Managed Cloud mode.

1. Deploy **`caronc/apprise:latest`** (e.g. `https://apprise.bunyaan.io`) with persistent volume `/config` and Bearer authentication.
2. Register **Master Shared Telegram Bot** (`@BunyaanNotificationsBot`) and **Central WhatsApp Business credentials** in config key `bunyaan-managed`.
3. Telegram Deep-Linking: Users click **Connect Telegram** → redirect to `https://t.me/BunyaanNotificationsBot?start={token}` → Master Bot links `telegramChatId` to `notification-preferences`.
4. Brand Injection: `prependBrandIdentity()` reads `brandName` and `domain` from `NotificationSettings` and prepends branded header on every message.

### Step 4: Deploy Billing Portal (`https://bunyaan.io`)

1. Deploy Payload CMS + `@bunyaan/asaas` app under `https://bunyaan.io`.
2. Attach Dokploy Valkey, PostgreSQL, Soketi, and Apprise.
3. Set environment variables:
   ```env
   NODE_ENV=production
   NEXT_PUBLIC_SERVER_URL=https://bunyaan.io
   DATABASE_URL=postgresql://dokploy:<PASSWORD>@bunyaan-billing-db:5432/billing_db
   REDIS_URL=redis://bunyaan-rt-valkey:6379
   APPRISE_URL=https://apprise.bunyaan.io
   VAPID_SUBJECT=mailto:admin@bunyaan.io
   MASTER_SECRET=your_super_secret_master_key_for_signing_tenants
   TELEGRAM_BOT_TOKEN=123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ
   TELEGRAM_BOT_USERNAME=BunyaanNotificationsBot
   ```

### Step 5: Configure Client App (`payload.config.ts`)

```typescript
import { realtimePlugin } from '@bunyaan/payload-realtime'
import { isAdmin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    realtimePlugin({
      isAdmin,
      saasGatewayUrl: 'https://bunyaan.io/api/v1', // Default in Managed Cloud mode
      collections: {
        orders: true,
      },
    }),
  ],
})
```

Frontend `<NotificationProvider>` receives `wsHost`, `wsPort`, `wsAppKey`, and `forceTLS` dynamically via `getNotificationClientConfigAction()`, falling back to `MANAGED_CLOUD_CONFIG.soketi` in Managed mode.

---

## 4. Hardcoded Cloud Config & Staging Overrides

**`src/constants/managedCloud.ts`** — Replace placeholders before npm release, or override via env in staging:

| Env Variable | Purpose |
| :--- | :--- |
| `BUNYAAN_MANAGED_VALKEY_URL` / `BUNYAAN_MANAGED_REDIS_URL` | RESP2 connection |
| `BUNYAAN_MANAGED_VALKEY_REST_URL` + `BUNYAAN_MANAGED_VALKEY_REST_TOKEN` | HTTP REST tunneling |
| `BUNYAAN_MANAGED_WS_HOST`, `BUNYAAN_MANAGED_WS_PORT`, `BUNYAAN_MANAGED_WS_APP_ID`, `BUNYAAN_MANAGED_WS_APP_KEY`, `BUNYAAN_MANAGED_WS_APP_SECRET` | Soketi config |
| `BUNYAAN_MANAGED_APPRISE_URL`, `BUNYAAN_MANAGED_APPRISE_CONFIG_KEY`, `BUNYAAN_MANAGED_APPRISE_TOKEN`, `BUNYAAN_MANAGED_TELEGRAM_BOT` | Apprise config |

---

## 5. Pre-Release Verification Checklist

- [ ] Deploy Dokploy Valkey template, verify `valkey-cli PING` (`PONG`) and TLS/password access.
- [ ] Deploy Dokploy Soketi (`ws.bunyaan.io`), verify `wss://` handshake and Valkey adapter sync.
- [ ] Deploy Dokploy Apprise (`apprise.bunyaan.io`), configure Master Telegram Bot & WhatsApp Cloud gateway.
- [ ] Deploy `https://bunyaan.io` (`@bunyaan/asaas`), publish subscription products, test Stripe webhook → Valkey entitlement sync → `/api/ws/billing/webhook` signature verification.
- [ ] Populate production credentials in `src/constants/managedCloud.ts`.
- [ ] Run `pnpm --filter @bunyaan/payload-realtime typecheck`, `test`, and `build` before publishing.
