# Bunyaan Managed Cloud — SaaS Operations Guide

This document covers the operational aspects of the Bunyaan Managed Notification Cloud: subscription tiers, gateway API endpoints, billing portal integration, and admin dashboard behavior.

---

## 1. Subscription Tiers & Products

Create subscription products matching `MANAGED_TIER_CATALOG` (`src/constants/managedPublic.ts`):

| Tier | Price | WebSockets/mo | Web Push/mo | Telegram/mo | WhatsApp/mo | Burst Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Free` | $0/mo | 100,000 | 5,000 | 500 | 0 | 60 req/min |
| `Starter` *(Recommended)* | $15/mo | 10,000,000 | 100,000 | 25,000 | 1,000 | 600 req/min |
| `Growth` | $49/mo | 50,000,000 | 1,000,000 | 100,000 | 5,000 | 3,000 req/min |
| `Pro` | $129/mo | 250,000,000 | 5,000,000 | 500,000 | 25,000 | 10,000 req/min |

**All tiers include:**
- Unlimited In-App Alerts
- BYO Email (Payload SMTP, Resend, Apprise)
- BYO SMS (Twilio, Telnyx, Payload `sendSMS`, Apprise)

---

## 2. Credential Structure & Key Provisioning

### Credential Types

| Credential | Format | Purpose |
| :--- | :--- | :--- |
| `tenantId` | `tnt_...` | Unique tenant identifier |
| `saasApiKey` | `bk_live_...` | Public-facing Bearer token / `X-SaaS-Key` |
| `saasSecretKey` | `bsk_live_...` | HMAC-SHA256 signing for `X-Bunyaan-Signature` and webhook verification |

### Key Provisioning (`NotificationTenants` Collection on `bunyaan.io`)

Add a `notification-tenants` collection linked to subscriber's user & order/subscription:

```typescript
{
  tenantId: 'tnt_' + 16 random hex bytes,
  saasApiKey: 'bk_live_' + 24 random hex bytes,
  saasSecretKey: 'bsk_live_' + 32 random hex bytes,
  plan: 'free' | 'starter' | 'growth' | 'pro',
  status: 'active' | 'trialing' | 'past_due' | 'canceled',
  cancelAtPeriodEnd: boolean,
  webhookUrl: 'https://{clientDomain}/api/ws/billing/webhook'
}
```

Whenever a subscription is created/upgraded/downgraded/canceled/renewed:
1. Write/update `bunyaan:rt:entitlement:{tenantId}` in Valkey immediately.
2. POST HMAC-signed `BillingWebhookEvent` to `{clientSiteUrl}/api/ws/billing/webhook`.

---

## 3. OAuth Handshake & Manual Key Entry (`/connect`)

### Automated Handshake Flow

1. CMS Admin Panel sends user to: `https://bunyaan.io/connect?callback_url={encodedAdminUrl}&plan={tierId}`
2. After login/checkout on `bunyaan.io`, redirect back to:
   ```
   {callback_url}?saas_api_key={saasApiKey}&saas_secret_key={saasSecretKey}&tenant_id={tenantId}&plan={tierId}
   ```
3. `src/components/NotificationDashboard/useHandshake.ts` immediately strips all query params via `window.history.replaceState`, calls `POST /api/ws/billing/connect` to verify and store keys, and transitions to `ConnectedView`.

### Manual Key Entry

Subscribers who purchased keys directly from their `bunyaan.io` account can:
- Use the **Already have subscription keys?** panel in `DisconnectedView`
- Paste `tenantId`, `saasApiKey`, and `saasSecretKey` to verify via `POST /api/ws/billing/connect`

---

## 4. Gateway API Endpoints (`https://bunyaan.io/api/v1`)

All authenticated calls from `@bunyaan/payload-realtime` include:
- `Authorization: Bearer {saasApiKey}`
- `X-SaaS-Key: {saasApiKey}`
- `X-Tenant-ID: {tenantId}`
- `X-Bunyaan-Signature: sha256={hmac}` *(HMAC-SHA256 of `${timestamp}.${body}` signed with `saasSecretKey`)*
- `X-Bunyaan-Timestamp: {unixMs}`
- `X-Brand-Name` & `X-Brand-Domain` *(on dispatch routes)*

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/connect` | GET (Page) | Authenticated connect flow; redirects back with credentials |
| `/api/v1/tenant/verify` | POST | Validates `(tenantId, saasApiKey, X-Bunyaan-Signature)` → `{ valid, status, plan, cancelAtPeriodEnd, limits }` |
| `/api/v1/tenant/usage` | GET | Returns live monthly counters, rate limit status, warnings, and `history` (daily 14d / monthly 6m) |
| `/api/v1/tenant/subscription` | POST | Processes `{ action: 'subscribe' \| 'upgrade' \| 'downgrade' \| 'cancel' \| 'resume', targetPlan, returnUrl }` → `{ plan, status, cancelAtPeriodEnd, checkoutUrl? }` |
| `/api/v1/tenant/portal-session` | POST | Returns `{ url }` for invoice & payment management |
| `/api/v1/notify` | POST | Multi-channel dispatch (`realtime`, `push`, `telegram`, `whatsapp`) with `brand` injection & Valkey quota metering |
| `/api/v1/dispatch` | POST | Proxies Payload collection `afterChange`/`afterDelete` events to Soketi |
| `/api/v1/ws/auth` | POST | Signs Pusher/Soketi private/presence auth tokens |
| `/api/v1/telegram/connect-link` | POST | Mints deep-link URLs to Shared Master Telegram Bot |
| `/api/v1/auto-enroll` | POST | Auto-provisions instant Free tier credentials when `autoEnroll` triggered |

---

## 5. Plugin Billing Endpoints (`@bunyaan/payload-realtime`)

Mounted automatically under `endpointPrefix` (default `/api/ws`) via `src/endpoints/billingEndpoints.ts`:

| Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/ws/billing/status` | Admin User | Returns `BillingStatusResponse` (`usage`, `warnings`, `history.daily`, `history.monthly`, `tiers`, `redisBackend`) |
| `POST /api/ws/billing/connect` | Admin User | Verifies pasted/received keys via `verifyTenantSubscription`, updates `NotificationSettings`, caches Valkey entitlement |
| `POST /api/ws/billing/subscription` | Admin User | Executes `subscribe`, `upgrade`, `downgrade`, `cancel`, `resume`, or `portal-session` from Admin UI |
| `POST /api/ws/billing/webhook` | HMAC (`X-Bunyaan-Billing-Signature`) | Receives `subscription.activated \| upgraded \| downgraded \| canceled \| past_due`, `quota.warning \| exceeded`, `keys.rotated` from `bunyaan.io`, updates `NotificationSettings` & Valkey cache, fires Admin `alerts` |

---

## 6. Admin Dashboard Behavior (`NotificationDashboard/*`)

### Disconnected State (`DisconnectedView.tsx`)

- Renders Managed Tier cards (`Free`, `Starter`, `Growth`, `Pro`) with one-click **Connect to Bunyaan Cloud** redirect to `https://bunyaan.io/connect`
- Collapsible **Paste Subscription Keys Manually** form submitting to `POST /api/ws/billing/connect`
- Launch v1 Managed Tier preview cards with BYO Email/SMS note

### Connected State (`ConnectedView.tsx`)

- Polls `GET /api/ws/billing/status` to render:
  - Live progress bars for WebSockets, Web Push, Telegram, and WhatsApp
  - Current per-minute burst throughput and throttled request count
- **Quota & Billing Alerts**: 80% warning, 100% exhaustion, missing secret key, `past_due`, or `canceled`
- **Usage History Tables**: 14-Day Daily and 6-Month Monthly breakdown
- **In-Panel Actions**:
  - Upgrade / Downgrade tier cards
  - Cancel / Resume subscription buttons
  - Update Keys drawer
  - **Manage Invoices (`bunyaan.io`)** button

---

## 7. Webhook Event Types

Events received at `POST /api/ws/billing/webhook` from `bunyaan.io`:

| Event Type | Description |
| :--- | :--- |
| `subscription.activated` | New subscription activated |
| `subscription.upgraded` | Upgraded to higher tier |
| `subscription.downgraded` | Downgraded to lower tier |
| `subscription.canceled` | Subscription canceled |
| `subscription.past_due` | Payment failed, grace period |
| `quota.warning` | 80% usage threshold reached |
| `quota.exceeded` | 100% usage threshold reached |
| `keys.rotated` | API keys were rotated |

All webhooks are verified via HMAC-SHA256 signature (`X-Bunyaan-Billing-Signature`) before processing.
