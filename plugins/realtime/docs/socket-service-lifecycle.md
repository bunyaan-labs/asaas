# Socket & Managed Notification Service Lifecycle: Subscription, Auth, Quotas, and Cancellation

This document explains the technical lifecycle of a tenant subscribing to, authenticating with, metering quotas for, and canceling the **Bunyaan Managed Notification Service** via **`https://bunyaan.io`** (built with `@bunyaan/asaas`), **Dokploy Soketi** (`ws.bunyaan.io`), **Dokploy Apprise** (`apprise.bunyaan.io`), and **Dokploy Valkey (Redis-compatible)** (`bunyaan:rt:*`).

---

## 1. Subscription & Provisioning Flow

When a user subscribes or upgrades on **`https://bunyaan.io`**:

```mermaid
sequenceDiagram
    autonumber
    actor Developer
    participant CMS as Client CMS Admin (/admin/globals/notification-settings)
    participant Portal as bunyaan.io (@bunyaan/asaas)
    participant Payment as Stripe / Payment Provider
    participant Valkey as Dokploy Valkey (bunyaan:rt:*)

    Developer->>CMS: Clicks "Connect" or "Upgrade Plan" (or pastes keys manually)
    CMS->>Portal: GET /connect?callback_url=...&plan=starter
    Portal->>Payment: Checkout Session (or instant Free tier activation)
    Payment-->>Portal: Webhook: subscription active / updated
    activate Portal
    Portal->>Portal: Provision tenantId, saasApiKey, saasSecretKey
    Portal->>Valkey: SET bunyaan:rt:entitlement:{tenantId} { plan, status }
    deactivate Portal
    Portal-->>CMS: Redirects with ?saas_api_key=...&saas_secret_key=...&tenant_id=...&plan=...
    CMS->>CMS: useHandshake strips params & calls POST /api/ws/billing/connect
    CMS->>Portal: POST /api/v1/tenant/verify (HMAC signed)
    CMS-->>Developer: Transitions to ConnectedView with live Valkey usage & history
```

### Credential Structure:
- `tenantId`: Unique tenant identifier (`tnt_...`).
- `saasApiKey`: Public-facing tenant API key (`bk_live_...`) sent in `Authorization: Bearer ...` and `X-SaaS-Key`.
- `saasSecretKey`: Tenant HMAC-SHA256 signing secret (`bsk_live_...`) used to sign outbound requests (`X-Bunyaan-Signature` + `X-Bunyaan-Timestamp`) and verify inbound webhooks at `POST /api/ws/billing/webhook`.
- **Dokploy Cluster Configuration (`src/constants/managedCloud.ts`):** `MANAGED_CLOUD_CONFIG` supplies the hardcoded production Valkey (`redis://...` RESP2), Soketi (`ws.bunyaan.io`), Apprise (`apprise.bunyaan.io`), and `bunyaan.io` endpoints (with `BUNYAAN_MANAGED_*` env overrides for staging).

---

## 2. Authentication & Architecture Flow

There are two complementary planes of communication:

1. **Server-to-Server Dispatching & Metering:** When the client CMS backend sends Socket events, Web Push, Telegram, or WhatsApp notifications.
2. **Client-to-Server Live WebSockets:** When browsers connect directly to **Dokploy Soketi (`ws.bunyaan.io`)** via `pusher-js` and authorize private/presence channels through `/api/ws/auth`.

```mermaid
graph TD
    subgraph Server["1. Server Dispatch & Metering"]
        CMS["Client CMS Backend"] -->|"1. Check entitlement, rate limit & quota"| Valkey[("Dokploy Valkey\nbunyaan:rt:*")]
        CMS -->|"2. POST /api/v1/dispatch or /notify\nX-Bunyaan-Signature (HMAC)"| Gateway["bunyaan.io/api/v1"]
        Gateway -->|"3. Publish event"| Soketi["Soketi Cluster (ws.bunyaan.io)"]
        CMS -->|"2b. Built-in RFC 8291 WebPush (metered)"| WebVendors["Apple / Google / Mozilla Push"]
        Gateway -->|"3b. Branded Telegram & WhatsApp"| Apprise["Dokploy Apprise (apprise.bunyaan.io)"]
    end

    subgraph Client["2. Client Listening"]
        Browser["React / Next.js Browser"] -->|"Direct WSS connection\nwsHost: ws.bunyaan.io"| Soketi
        Browser -->|"POST /api/ws/auth"| CMSAuth["Client CMS handlePostAuth\n(Checks saasStatus & burst limit)"]
        CMSAuth -->|"Sign with cluster secret or proxy /v1/ws/auth"| Browser
    end

    Soketi -->|"Real-Time Events"| Browser
```

### A. Server-to-Server Dispatching (Code Mapping)

- **Quota & Auth Guard (`src/services/managedQuota.ts`):**
  Every Managed Cloud dispatch runs `authenticateAndMeterManagedUsage({ payload, settings, channel, count })`, which verifies `saasStatus !== 'canceled'`, checks per-minute burst rate limits (`bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}`), checks monthly channel limits (`bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}`), and records 14-day daily + 6-month monthly history hashes.
- **Collection Hook WebSocket Events (`src/dispatcher/dispatchEvent.ts`):**
  When `mode === 'saas'`, `resolveTargets()` meters the `websocket` quota (`429` block if exhausted) and sends an HMAC-signed `POST` to `${gatewayUrl}/dispatch` (default: `https://bunyaan.io/api/v1/dispatch`).
- **Unified Multi-Channel Dispatch (`src/dispatcher/saasGateway.ts` & `src/dispatcher/notify.ts`):**
  Sends an HMAC-signed `POST` to `https://bunyaan.io/api/v1/notify` carrying the tenant's automatic `brand` object (`name`, `domain`, `serverUrl`, `logoUrl`, `iconUrl` inherited from `@bunyaan/asaas` Website Settings).
- **Web Push (`src/channels/push.ts`) & Apprise/Telegram/WhatsApp (`src/channels/apprise.ts`):**
  Enforce `saasStatus !== 'canceled'` and meter `push`, `telegram`, and `whatsapp` quotas before delivery.
- **Self-Hosted Mode (`settings.mode === 'self-hosted'`):**
  Signs requests using local `wsAppKey` + `wsAppSecret` (`signPusherRequest()`) and posts directly to the subscriber's own Soketi server without SaaS quota checks.

### B. Client-to-Server WebSocket Connection (Code Mapping)

1. **`src/actions/alerts.action.ts` (`getNotificationClientConfigAction`):**
   - If `settings.mode === 'saas'` and `settings.saasStatus === 'canceled'`, returns `null` so canceled tenants cannot initialize WebSocket connections.
   - Resolves `wsHost`, `wsPort`, `wsAppKey`, `forceTLS`, and `cluster` with automatic fallback to `MANAGED_CLOUD_CONFIG.soketi`.
2. **`src/index.ts` (`handlePostAuth`):**
   - Validates the logged-in Payload user and private/presence channel ownership first.
   - In `mode === 'saas'`, enforces `saasStatus !== 'canceled'` (`403`) and `authenticateAndMeterManagedUsage` burst limit (`429`), then signs locally using `wsAppSecret || MANAGED_CLOUD_CONFIG.soketi.appSecret` or proxies to `https://bunyaan.io/api/v1/ws/auth`.
3. **`src/realtime/NotificationProvider.tsx` & `src/realtime/useNotifications.ts`:**
   - Connects via `pusher-js` to `wsHost`, subscribes to channels (`private-user-{userId}`, `private-admin-alerts`, presence channels), and feeds live hooks (`useNotifications`, `usePresence`, `useTypingIndicator`).

---

## 3. Burst Rate Limiting, Quotas & Usage History

```mermaid
graph TD
    Req["Incoming Managed Request"] --> StatusCheck{"saasStatus active/trialing?"}
    StatusCheck -->|canceled / unconnected| Block403["Return 403 Forbidden"]
    StatusCheck -->|active| BurstCheck{"Valkey INCRBY ratelimit:{tenant}:{minute}\n<= tier.rateLimitPerMinute?"}
    BurstCheck -->|exceeded| Throttle429["INCR throttled & Return 429 Too Many Requests"]
    BurstCheck -->|within burst limit| MonthlyCheck{"Valkey usage:{tenant}:{month}:{ch} + count\n<= tier.limit?"}
    MonthlyCheck -->|exceeded| Quota429["Dispatch 100% Admin Alert + Return 429"]
    MonthlyCheck -->|within quota| Incr["INCRBY usage + HINCRBY daily & monthly history"]
    Incr --> WarnCheck{"Usage >= 80%?"}
    WarnCheck -->|yes, first time this month| Alert80["Dispatch 80% Admin Warning Alert"]
    WarnCheck -->|no| Deliver["Forward to Soketi / WebPush / Apprise"]
    Alert80 --> Deliver
```

### Valkey Keys Managed by `src/services/managedQuota.ts` (`bunyaan:rt:*`):
- **Burst Rate Limit (`bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}`):** Prevents traffic spikes (`60 req/min` on Free up to `10,000 req/min` on Pro; `120s` TTL).
- **Monthly Quota (`bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}`):** Hard cap per channel (`websocket`, `push`, `telegram`, `whatsapp`; `400d` TTL).
- **Throttled Counter (`bunyaan:rt:throttled:{tenantId}:{YYYY-MM}`):** Exposed in `ConnectedView.tsx` so admins see blocked bursts or quota overages.
- **Usage History Hashes (`bunyaan:rt:history:{tenantId}:{YYYY-MM}` & `bunyaan:rt:history_months:{tenantId}`):** Powers the **14-day Daily** and **6-month Monthly** breakdown tables via `GET /api/ws/billing/status`.
- **Alert Deduplication (`bunyaan:rt:alerted:{tenantId}:{YYYY-MM}:{channel}:{80|100}`):** Triggers in-app Admin `alerts` once at 80% and once at 100%.

---

## 4. Subscription Changes, Cancellation & Access Revocation

Administrators can upgrade, downgrade, cancel, or resume right inside the Payload Admin Panel via `POST /api/ws/billing/subscription`, or via the hosted portal at `https://bunyaan.io`:

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Dashboard as Admin NotificationDashboard
    participant PluginAPI as CMS /api/ws/billing/subscription
    participant Billing as bunyaan.io
    participant Valkey as Dokploy Valkey
    participant Webhook as CMS /api/ws/billing/webhook

    Admin->>Dashboard: Clicks "Upgrade to Growth" or "Cancel Subscription"
    Dashboard->>PluginAPI: POST { action, targetPlan }
    PluginAPI->>Billing: POST /api/v1/tenant/subscription (HMAC Signed)
    Billing->>Valkey: Update bunyaan:rt:entitlement:{tenantId}
    Billing-->>PluginAPI: Returns updated { plan, status }
    Billing->>Webhook: POST signed event (subscription.upgraded / canceled)
    Webhook->>Webhook: Verify X-Bunyaan-Billing-Signature
    Webhook->>PluginAPI: Update NotificationSettings global + fire Admin Alert
```

### How Canceled Access Is Revoked Immediately:
1. **Valkey Entitlement Cache Updated (`status: 'canceled'`):** `bunyaan.io` updates `bunyaan:rt:entitlement:{tenantId}` immediately on cancellation webhooks.
2. **Signed Inbound Webhook (`POST /api/ws/billing/webhook`):** Updates `NotificationSettings.saasStatus = 'canceled'` and posts a warning to Admin `alerts`.
3. **Runtime Guards Block New Activity:**
   - `handlePostAuth` (`/api/ws/auth`) rejects new private/presence Soketi channel authorizations with `403 Forbidden`.
   - `getNotificationClientConfigAction()` returns `null` for `mode === 'saas' && saasStatus === 'canceled'`.
   - `dispatchEvent()`, `dispatchViaSaasGateway()`, `dispatchPush()`, and `dispatchApprise()` refuse to dispatch (`403`) until the tenant resumes or re-subscribes.
