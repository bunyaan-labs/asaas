# Socket & Managed Notification Service Lifecycle

This document explains the technical lifecycle of a tenant subscribing to, authenticating with, metering quotas for, and canceling the **Bunyaan Managed Notification Service**.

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

---

## 2. Authentication & Architecture Flow

Two complementary planes of communication:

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

### Server-to-Server Dispatching (Code Mapping)

| Component | Responsibility |
| :--- | :--- |
| `src/services/managedQuota.ts` | Verifies `saasStatus !== 'canceled'`, checks per-minute burst limits, checks monthly channel limits, records 14-day daily + 6-month monthly history hashes |
| `src/dispatcher/dispatchEvent.ts` | When `mode === 'saas'`, meters `websocket` quota (429 block if exhausted), sends HMAC-signed `POST` to `/api/v1/dispatch` |
| `src/dispatcher/saasGateway.ts` & `src/dispatcher/notify.ts` | Sends HMAC-signed `POST` to `/api/v1/notify` with automatic `brand` object |
| `src/channels/push.ts` | Enforces `saasStatus !== 'canceled'` and meters `push` quota |
| `src/channels/apprise.ts` | Enforces `saasStatus !== 'canceled'` and meters `telegram` and `whatsapp` quotas |

**Self-Hosted Mode** (`settings.mode === 'self-hosted'`): Signs requests using local `wsAppKey` + `wsAppSecret` and posts directly to subscriber's own Soketi server without SaaS quota checks.

### Client-to-Server WebSocket Connection (Code Mapping)

| Component | Responsibility |
| :--- | :--- |
| `src/actions/alerts.action.ts` (`getNotificationClientConfigAction`) | Returns `null` for `mode === 'saas' && saasStatus === 'canceled'`. Resolves `wsHost`, `wsPort`, `wsAppKey`, `forceTLS`, `cluster` with fallback to `MANAGED_CLOUD_CONFIG.soketi` |
| `src/index.ts` (`handlePostAuth`) | Validates user/channel ownership. In `mode === 'saas'`, enforces `saasStatus !== 'canceled'` (403) and burst limit (429), then signs or proxies auth |
| `src/realtime/NotificationProvider.tsx` & `useNotifications.ts` | Connects via `pusher-js`, subscribes to channels (`private-user-{userId}`, `private-admin-alerts`, presence channels), feeds live hooks |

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

### Valkey Keys (`src/services/managedQuota.ts`)

| Key | Purpose | TTL |
| :--- | :--- | :--- |
| `bunyaan:rt:ratelimit:{tenantId}:{YYYY-MM-DDTHH:mm}` | Per-minute burst counter (Free: 60 → Pro: 10,000 req/min) | 120s |
| `bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}` | Monthly hard cap per channel (`websocket`, `push`, `telegram`, `whatsapp`) | 400d |
| `bunyaan:rt:throttled:{tenantId}:{YYYY-MM}` | Count of HTTP 429 throttled requests (shown in `ConnectedView`) | 400d |
| `bunyaan:rt:history:{tenantId}:{YYYY-MM}` | Hash `{YYYY-MM-DD}:{channel}` for 14-day daily breakdown | 400d |
| `bunyaan:rt:history_months:{tenantId}` | Hash `{YYYY-MM}:{channel}` for 6-month rollup | 400d |
| `bunyaan:rt:alerted:{tenantId}:{YYYY-MM}:{channel}:{80\|100}` | Deduplication for 80%/100% admin alerts | — |

---

## 4. Subscription Changes, Cancellation & Access Revocation

Administrators can upgrade, downgrade, cancel, or resume via `POST /api/ws/billing/subscription`, or via `https://bunyaan.io`:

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

### How Canceled Access Is Revoked Immediately

1. **Valkey Entitlement Cache Updated**: `bunyaan.io` updates `bunyaan:rt:entitlement:{tenantId}` with `status: 'canceled'` immediately.
2. **Signed Inbound Webhook**: `POST /api/ws/billing/webhook` updates `NotificationSettings.saasStatus = 'canceled'` and posts warning to Admin `alerts`.
3. **Runtime Guards Block New Activity**:

| Component | Guard Behavior |
| :--- | :--- |
| `handlePostAuth` (`/api/ws/auth`) | Rejects new private/presence Soketi channel authorizations with `403 Forbidden` |
| `getNotificationClientConfigAction()` | Returns `null` for `mode === 'saas' && saasStatus === 'canceled'` |
| `dispatchEvent()`, `dispatchViaSaasGateway()`, `dispatchPush()`, `dispatchApprise()` | Refuse to dispatch (403) until tenant resumes or re-subscribes |

---

## 5. `managedQuota.ts` Core Functions

| Function | Purpose |
| :--- | :--- |
| `signManagedRequest()` | Signs outbound requests with HMAC-SHA256 |
| `verifyManagedWebhookSignature()` | Verifies inbound billing webhooks |
| `verifyTenantSubscription()` | Validates tenant credentials against gateway |
| `authenticateAndMeterManagedUsage()` | Burst rate limits → 429, monthly quotas → 429, 80%/100% alerts, history recording |
| `getManagedBillingStatus()` | Returns real-time usage + `UsageHistoryData` + `QuotaWarningItem[]` |
