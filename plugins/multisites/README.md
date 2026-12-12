# `@bunyaan/payload-multisites`

Open-source **Hub-and-Spoke Fleet Control Plane** for monitoring, auditing, and signing into a network of separate **Payload CMS v3** and **`@bunyaan/asaas`** websites—each with its own installation, database, and cloud storage—from one unified Super Admin panel.

---

## Key Capabilities

- **Dual-Role Architecture (`role: 'hub' | 'agent' | 'both'`)**: Run lightweight **`agent`** mode on every client/managed website (zero Hub database bloat and zero WebSocket configuration needed) and **`hub`** mode on a single control-plane site.
- **Works with Both `@bunyaan/asaas` & Plain Payload v3**: Automatically integrates with Asaas eCommerce, Reservations, Content, Better Auth, Analytics, Payments Webhooks, Rate Limiter, CSRF, and `DeletionLogs` via `@bunyaan/asaas`, while remaining completely standalone-compatible with any Payload v3 app.
- **Live Command Center Powered by `bunyaan.io` Realtime Cloud**: Connect `@bunyaan/payload-realtime` (`mode: 'saas'`) on your Hub to stream live-ticking KPIs, real-time events, teammate presence, audio/toast alerts, and omnichannel paging (Web Push, Email, Telegram, WhatsApp, SMS, Apprise) across all connected sites—with zero Multisites notification caps.
- **Health, Latency & TLS Certificate Monitoring**: Combines scheduled Spoke heartbeats (`multisites:heartbeat`) with Hub active probes + `tls.connect` certificate expiry checks (`multisites:poll-sites`).
- **Version & Dependency Drift Tracking**: Tracks `node`, `next`, `react`, `payload`, database adapters, `@payloadcms/*` lockstep mismatches, `@bunyaan/*` packages, `APP_VERSION`, and `GIT_COMMIT_SHA` against Hub baselines and security advisories.
- **Security Posture Audits (13 Checks) & Live Incident Detectors (7 Auto-Wired Detectors)**: Computes a weighted `0–100` posture score via heartbeats and audits, auto-resolves fixed posture findings, and catches live attack signals with automatic fingerprint deduplication and cooldown protection.
- **One-Click POST-Only Admin SSO**: Jump into any spoke's `/admin` (or deep-link straight to an order/incident) using a 30-second single-use signed ticket submitted via hidden HTML `<form method="POST">` (never exposed in URLs or access logs), matching an **existing local admin user by email only**.
- **Bilingual Admin UI (`EN` LTR / `AR` RTL)**: Styled with Payload Admin theme tokens across `/admin/multisites`, `/admin/multisites/sites/[siteId]`, `/admin/multisites/events` (with event acknowledgement), and `/admin/multisites/security`.

---

## Architecture Overview

```text
  [Spoke Website A (role: 'agent')]  ──┐
  [Spoke Website B (role: 'agent')]  ──┼──► Signed HTTPS (HMAC-SHA256) ──► [Hub Site (role: 'hub')]
  [Spoke Website C (Plain Payload)]  ──┘                                         │
                                                                                 ▼
                                                            [Bunyaan Realtime Cloud (bunyaan.io)]
                                                                   │                     │
                                                                   ▼                     ▼
                                                       Live Hub Browser UI     On-Call Alerts (Push,
                                                       (KPIs, Events, Presence) Telegram, WhatsApp, SMS, Email)
```

- **Not shared-DB multi-tenancy**: Every website stays independently deployed, isolated, and backed by its own database and S3/R2 bucket.
- **Spokes need zero WebSocket config**: Only the Hub connects to Bunyaan Realtime Cloud (`ws.bunyaan.io` + `bunyaan.io/api/v1`) and broadcasts coalesced updates to authenticated Super Admins.

---

## Installation & Subpath Exports

### With `@bunyaan/asaas` (Already Included)

`@bunyaan/asaas` bundles `@bunyaan/payload-multisites` automatically via `plugins.multisites` and re-exports it from `@bunyaan/asaas/multisites`:

- `@bunyaan/asaas/multisites` — Plugin entry, registries, `emitNetworkEvent`, `reportSecurityIncident`, schemas & types
- `@bunyaan/asaas/multisites/client` — React live hooks (`useMultisitesLive`, `useSiteLive`) and UI components
- `@bunyaan/asaas/multisites/admin` — Payload Admin component path constants

### Standalone Payload CMS v3 App

```bash
pnpm add @bunyaan/payload-multisites
```

| Subpath                                       | Environment                 | Exports                                                                                                                                                                                                         |
| :-------------------------------------------- | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bunyaan/payload-multisites`                 | Server / Config             | `multisitesPlugin`, registries (`registerMetricCollector`, `registerSecurityCheck`), `emitNetworkEvent`, `reportSecurityIncident`, detectors, schemas & types                                                   |
| `@bunyaan/payload-multisites/server`          | Server-Only (`only-server`) | Crypto helpers, `signMultisitesRequest`, `verifyMultisitesRequest`, `createRedisNonceStore`, `setDefaultNonceStore`, `assertSafeOutboundUrl`, polling/audit/realtime services                                   |
| `@bunyaan/payload-multisites/client`          | Client (`'use client'`)     | `useMultisitesLive`, `useSiteLive`, `NetworkOverviewWidget`, `LiveConnectionPill`, `LiveTickerValue`, `SiteStatusBadge`, `SecurityScoreGauge`, `SsoLaunchButton`, `ConnectRealtimeCloudBanner`, `SiteThumbnail` |
| `@bunyaan/payload-multisites/admin`           | Config                      | `MULTISITES_*_PATH` component string constants                                                                                                                                                                  |
| `@bunyaan/payload-multisites/testing`         | Tests                       | `createMockMultisitesApp`, `signMultisitesRequest`                                                                                                                                                              |
| `@bunyaan/payload-multisites/multisites.scss` | Admin CSS                   | Optional stylesheet import                                                                                                                                                                                      |

---

## Connecting Your Websites (2 Deployment Options)

You can connect every Spoke website (`role: 'agent'`) to **either**:

### Option A (Open-Source Default) — Self-Hosted Hub (`role: 'hub'`)

Deploy **one** dedicated Payload CMS (or Asaas) app as your own Network Hub:

> **Self-Hosted Notification Policy**:
>
> - **Default (No Active Realtime Subscription)**: A Self-Hosted Hub delivers fleet alerts **only through email using your own configured SMTP server** (`payload.sendEmail`) and updates the dashboard via HTTP polling.
> - **Realtime & Omnichannel Notifications**: To unlock live WebSockets, Admin Bell toasts, Push, Telegram, WhatsApp, or SMS on a Self-Hosted Hub, activate a **Bunyaan Realtime Cloud** subscription (`mode: 'saas'` + active billing status) in **`Notifications → Notification Settings`** — **the exact same flow and subscription used when activating website notifications**.

---

### Option B (Early Access) — Managed Bunyaan Cloud Hub (`https://hub.bunyaan.io`)

Ideal if you want a managed agency control plane with **Bunyaan Realtime notifications included out of the box**:

1. Request Early Access, activate your Hub subscription plan, and add your website URL at **[`https://hub.bunyaan.io`](https://hub.bunyaan.io)** (this mints a single-use 10-minute `ms_pair_...` token).
2. On your Spoke website's Payload Admin panel, open **`Network → Multisites Agent`** (`/admin/globals/multisites-agent-settings`).
3. Choose the **`Bunyaan Cloud Hub (hub.bunyaan.io)`** tab:
   - You can also click **`Request Early Access / Get Token on hub.bunyaan.io ↗`** directly from the Spoke admin panel (`?siteUrl=` is pre-filled automatically, and `?pairingToken=` pre-fills on return).
   - Paste your `ms_pair_...` token and click **`Connect to Bunyaan Hub`**.
4. **Realtime Notifications Included**: Websites managed through `https://hub.bunyaan.io` automatically receive live WebSocket KPI updates, Admin Bell notifications, Email, Push, Telegram, WhatsApp, and SMS alerts under your Bunyaan Hub subscription—zero extra WebSocket configuration needed.

## Step 1 — Setting Up a Self-Hosted Hub (`role: 'hub'`)

Deploy **one** dedicated Payload CMS (or Asaas) app as your Network Hub.

### With `@bunyaan/asaas`

```ts
// src/payload.config.ts (Hub Site)
import { asaasPlugin } from '@bunyaan/asaas'
import { isAdmin } from '@bunyaan/asaas/auth'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        // Optional (recommended): connects to Bunyaan Realtime Cloud for live KPIs & fleet alerts
        realtime: true,
        multisites: {
          role: 'hub',
          pollIntervalMinutes: 5,
          // Keep false in production for SSRF protection unless sites live on a private VPC/Docker network
          allowPrivateNetworks: process.env.NODE_ENV !== 'production',
          realtime: {
            coalesceWindowMs: 1000,
            enablePresence: true,
          },
          // Optional custom Super Admin access guard (defaults to Asaas isAdmin)
          canManageMultisites: ({ req }) => isAdmin(req.user),
        },
      },
    }),
  ],
})
```

### Standalone Payload v3

```ts
// src/payload.config.ts (Plain Payload Hub Site)
import { multisitesPlugin } from '@bunyaan/payload-multisites'

export default buildConfig({
  plugins: [
    multisitesPlugin({
      role: 'hub',
      pollIntervalMinutes: 5,
      allowPrivateNetworks: process.env.NODE_ENV !== 'production',
      canManageMultisites: ({ req }) => (req.user as any)?.role === 'admin',
    }),
  ],
})
```

### Regenerate Payload's Import Map on the Hub

After enabling `role: 'hub'` (or `'both'`), regenerate your Payload Admin import map so the 4 custom Admin views, sidebar links (`NetworkNavLink`), and dashboard widget (`NetworkOverviewWidget`) resolve cleanly:

```bash
pnpm payload generate:importmap
```

### Hub Collections & Global Mounted Automatically

| Slug                                 | Purpose                                                                                                                                    |
| :----------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `multisites-sites`                   | Registry of connected sites, status, latency, SSL expiry, encrypted secrets, version state, security score, and cached KPI summary         |
| `multisites-health-checks`           | Historical health checks (`poll` and `heartbeat`)                                                                                          |
| `multisites-events`                  | Cross-site operational events feed with deep-links back to each site                                                                       |
| `multisites-security-incidents`      | Deduplicated security posture findings & live attack incidents with triage workflow                                                        |
| `multisites-audit-logs`              | Immutable audit log of Admin SSO launches and fleet administrative activity                                                                |
| `multisites-hub-settings` _(Global)_ | Poll interval, offline threshold, SSL warning days, baseline versions, CVE advisory manifest, retention days, realtime & alerting settings |

Admin views are mounted under `/admin/multisites`, `/admin/multisites/sites/[siteId]`, `/admin/multisites/events`, and `/admin/multisites/security`, alongside the native movable/hideable Payload Dashboard Widget (`multisites-network-overview` in `admin.dashboard.widgets`).

---

## Step 2 — Connecting Managed Spoke Websites (`role: 'agent'`)

Install and enable `role: 'agent'` on each website you want to monitor and manage.

### Configuration on a Spoke Site

```ts
// src/payload.config.ts (Spoke Website)
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        multisites: {
          role: 'agent',
          // Optional: env vars (MULTISITES_HUB_URL, MULTISITES_SITE_ID, MULTISITES_SIGNING_SECRET)
          // override DB pairing credentials automatically when set.
          useDbConfig: true, // Default: enables pairing directly via Admin / DB
          heartbeatIntervalMinutes: 5,
          sso: {
            enabled: true,
            // Recommended: restrict Hub Super Admin emails permitted to SSO into this spoke
            allowedEmails: ['owner@youragency.com'],
          },
          // Optional app-specific KPIs merged alongside built-in & Asaas metrics
          collectMetrics: async ({ payload }) => ({
            openSupportTickets: (await payload.count({ collection: 'tickets' })).totalDocs,
          }),
        },
      },
    }),
  ],
})
```

> **SSO Security Rule**: On the spoke site, Admin SSO strictly **matches an existing local `admin` user by email only** (and rejects pending/rejected accounts). Users are never auto-created via JIT provisioning, so make sure your Super Admin email exists with admin privileges on each target spoke where `sso.enabled` is turned on.

### Pairing a Spoke to Your Hub

You have two pairing workflows:

#### Option A — Interactive DB Pairing (Enabled by Default, `useDbConfig: true`)

1. Log into the **Hub Admin Panel** → **`Network → Managed Sites`** (`multisites-sites`) → **Create New**:
   - `name`: e.g. `"Acme Storefront"`
   - `siteId`: unique lowercase slug, e.g. `"acme-store"`
   - `url`: canonical base URL, e.g. `"https://acme.com"`
   - `environment`: `'production' | 'staging' | 'development'`
   - Save the document.
2. Mint a single-use 10-minute pairing token (`ms_pair_*`) for that site by calling (as an authenticated Hub Super Admin):
   ```bash
   curl -X POST https://hub.youragency.com/api/multisites/hub/sites/acme-store/pairing-token \
     -H "Cookie: <hub-admin-session-cookie>"
   ```
3. On the **Spoke site**, trigger pairing as an authenticated local Spoke admin:
   ```bash
   curl -X POST https://acme.com/api/multisites/pair \
     -H "Content-Type: application/json" \
     -H "Cookie: <spoke-admin-session-cookie>" \
     -d '{"hubUrl":"https://hub.youragency.com","pairingToken":"ms_pair_..."}'
   ```
   The spoke exchanges the token once over HTTPS with `/api/multisites/hub/pair/exchange` and stores the AES-256-GCM encrypted `signingSecret` in **`Globals → Multisites Agent`** (`multisites-agent-settings`).

#### Option B — Environment Variables (Docker / Dokploy / IaC)

Set these three variables on the spoke container (**env vars take precedence over DB settings** whenever present):

```env
MULTISITES_HUB_URL=https://hub.youragency.com
MULTISITES_SITE_ID=acme-store
MULTISITES_SIGNING_SECRET=ms_sec_...
# Optional during manual dual-key rotation:
MULTISITES_PREVIOUS_SIGNING_SECRET=
```

_(Note: Generate or update the site's signing secret in `multisites-sites`, or re-pair via a fresh one-time pairing token when rotating credentials.)_

---

## Step 3 — Enabling Realtime Notifications on a Self-Hosted Hub (`bunyaan.io` Realtime Cloud)

Live dashboard stats, event streaming, teammate presence, Admin live toasts, and omnichannel paging (Web Push, WhatsApp, SMS, Telegram, Email, Apprise) are powered by **Bunyaan Realtime Cloud** (`@bunyaan/payload-realtime` in `mode: 'saas'` on `https://bunyaan.io`).

- **Managed Bunyaan Hub (`https://hub.bunyaan.io`)**: Bunyaan Realtime Cloud is **already included** in your Hub subscription.
- **Self-Hosted Hub**:
  - **Without an active Bunyaan Realtime Cloud subscription** (`enabled !== true`, `mode !== 'saas'`, or `saasStatus` is `'unconnected' | 'past_due' | 'canceled'`): the Hub delivers alerts **ONLY through email using your own Payload SMTP server** (`payload.sendEmail`), while live dashboard metrics refresh via HTTP polling. Self-hosted Soketi/WebSockets are never used for Multisites Hub streaming.
  - **With an active Bunyaan Realtime Cloud subscription**: the Self-Hosted Hub receives Realtime notifications in **the exact same way** as website notifications (`NotificationSettings` + `/api/ws/auth` + `notify()` across all connected sites with zero extra per-site Multisites caps).
- **Only the Hub needs `bunyaan.io` Realtime**: Connected spoke sites push signed HTTPS telemetry/events to the Hub; they never need WebSocket keys.

### Setup Steps on a Self-Hosted Hub

1. Ensure `@bunyaan/payload-realtime` is mounted on the Hub (`plugins: { realtime: true }` in `asaasPlugin`, or standalone `realtimePlugin(...)`).
2. Log into the Hub Admin panel and open **`Notifications → Notification Settings`** (`/admin/globals/notification-settings`).
3. Create or sign into your account on **`https://bunyaan.io`** and connect via the 1-click **`bunyaan.io/connect`** flow with an **active subscription** so that:
   - `mode` = `'saas'`
   - `enabled` = `true`
   - `wsEnabled` = `true`
   - `saasStatus` = `'active'` or `'trialing'`
   - `saasApiKey` is set
4. Configure which events trigger alerts in **`Network → Network Settings`** (`multisites-hub-settings` → `alerting`):
   - `notifyOnOffline` (critical, bypasses quiet hours)
   - `notifyOnRecovery`
   - `notifyOnSslExpiring` (critical bypasses quiet hours when `< 5` days remain)
   - `notifyOnCriticalIncident` (critical, bypasses quiet hours)
   - `notifyOnHighIncident`
   - `notifyOnHighValueOrder`
   - `channels` (e.g. `['alert', 'realtime', 'email', 'push', 'telegram', 'whatsapp', 'sms']` when Bunyaan Realtime Cloud is active; otherwise SMTP `email` only)
5. Open **`/admin/multisites`** on the Hub—the header status badge turns green with **`Live · Bunyaan Cloud`**.

### How Live Updates Work Under the Hood

- **Authenticated Channels**: Uses `/api/ws/auth` to authorize Super Admins on `private-admin-multisites`, `private-admin-multisites-site-<siteId>`, `presence-admin-multisites` (showing online teammates), and `private-admin-notifications` (global Admin Bell + Toast + Chime).
- **1-Second Per-Site Delta Coalescing**: Rapid bursts (e.g. multiple orders within a second) merge via `LiveMetricsBroadcaster` into a single `multisites.metrics.delta` WebSocket packet, protecting your Realtime Cloud message quota.
- **Instant Deltas + On-Demand 30s Active-Visitor Pulse**: Domain events (`orders`, `reservations`, `contacts`, `social-reviews`, `alerts`, `users`) push instant KPI deltas. While a Super Admin is viewing `/admin/multisites`, the UI sends `/api/multisites/hub/viewer-ping` every 30s; Hub responses return `liveViewerActive: true`, telling active spokes to pulse `activeVisitors` every 30s and automatically stop pulsing when the Admin closes the dashboard.
- **Reconnect Replay**: Waking a laptop from sleep triggers `/api/multisites/hub/live-snapshot?since=<timestamp>` to reconcile any missed status flips, events, or KPI deltas.

---

## Step 4 — Running in Production (Dokploy / Docker / Serverless)

### 1. Required & Recommended Environment Variables

**Both Hub & Spokes:**

```env
NODE_ENV=production
NEXT_PUBLIC_SERVER_URL=https://your-site-domain.com
PAYLOAD_SECRET=<random-32+-chars>
BETTER_AUTH_SECRET=<random-32+-chars>
# Strongly recommended 64 hex chars (32 bytes) for AES-256-GCM secret encryption:
# Generate with: openssl rand -hex 32
FIELD_ENCRYPTION_KEY=<64-hex-chars>
CRON_SECRET=<random-24+-chars>
# Optional version metadata surfaced in Hub Versions tab:
APP_VERSION=1.2.0
GIT_COMMIT_SHA=abc1234
```

**Additional Production Rules:**

- **SSRF & HTTPS Enforcement**: Keep `allowPrivateNetworks: false` (default in production) so Hub outbound requests validate DNS against private/loopback/link-local/cloud-metadata IP ranges and enforce `https://`. Only set `allowPrivateNetworks: true` if your Hub and Spokes communicate over an isolated private Docker/VPC network.
- **Trusted Proxy Headers**: Ensure your reverse proxy (Traefik/Nginx/Dokploy/Cloudflare) passes accurate `X-Forwarded-For` and `X-Forwarded-Proto: https` headers so rate-limiting, IP masking in security incidents, and `Secure` cookies work accurately.

### 2. Schedule Payload Jobs via Cron

In production containers or serverless deployments, schedule external HTTP cron jobs (e.g. Dokploy Scheduled Tasks, GitHub Actions, or host `crontab`) every 5 minutes using `CRON_SECRET`:

**On the Hub (`multisites:poll-sites` + daily `multisites:prune-history`):**

```bash
# Every 5 minutes (*/5 * * * *)
curl -fsS -X POST "https://hub.youragency.com/api/payload-jobs/run?queue=multisites-hub" \
  -H "Authorization: Bearer $CRON_SECRET"
```

**On Every Managed Spoke (`multisites:heartbeat`):**

```bash
# Every 5 minutes (*/5 * * * *)
curl -fsS -X POST "https://spoke-site.com/api/payload-jobs/run?queue=multisites-agent" \
  -H "Authorization: Bearer $CRON_SECRET"
```

### 3. Multi-Replica Replay Protection (Redis / Valkey)

By default, HMAC nonces and single-use SSO `jti` tokens use an in-memory TTL store (`MemoryNonceStore`). If you run **2+ replicas** behind a load balancer on either the Hub or a Spoke, configure Redis/Valkey once during boot:

```ts
import Redis from 'ioredis'
import { createRedisNonceStore, setDefaultNonceStore } from '@bunyaan/payload-multisites/server'

const redis = new Redis(process.env.REDIS_URL!)
setDefaultNonceStore(createRedisNonceStore(redis))
```

### 4. Production Security Checklist

- [ ] Set a dedicated 64-hex `FIELD_ENCRYPTION_KEY`, unique `PAYLOAD_SECRET` (`>= 32` chars), and strong `CRON_SECRET` on Hub and every Spoke.
- [ ] Configure S3 / Cloudflare R2 object storage env vars on production spokes (`SEC_NO_CLOUD_STORAGE` check).
- [ ] Disable demo/seed admin accounts (`SEC_DEFAULT_SEED_ADMIN_ACTIVE`) and enable Turnstile or reCAPTCHA Enterprise (`SEC_CAPTCHA_DISABLED`).
- [ ] Restrict `sso.allowedEmails` on client spokes to authorized agency Super Admin emails.
- [ ] Rotate spoke signing keys periodically (updating `previousSigningSecret` during zero-downtime rotation windows).

---

## Extensibility API (Custom Collectors, Events & Checks)

```ts
import {
  emitNetworkEvent,
  reportSecurityIncident,
  registerMetricCollector,
  registerSecurityCheck,
} from '@bunyaan/payload-multisites'

// 1. Stream a custom domain event + live KPI delta to the Hub
emitNetworkEvent(payload, {
  category: 'custom',
  eventType: 'subscriptions.upgraded',
  severity: 'notice',
  title: 'Enterprise plan activated',
  deepLinkPath: '/admin/collections/subscriptions/sub_123',
  metricsDelta: { custom: { mrrUsd: 199 } },
})

// 2. Register a site-specific metric collector
registerMetricCollector({
  id: 'lms-metrics',
  collect: async ({ payload }) => ({
    activeStudents: (await payload.count({ collection: 'course-enrollments' })).totalDocs,
  }),
})

// 3. Register a custom security posture check
registerSecurityCheck({
  code: 'SEC_CUSTOM_API_KEY_CHECK',
  run: async () =>
    !process.env.CRM_WEBHOOK_SECRET
      ? {
          code: 'SEC_CUSTOM_API_KEY_CHECK',
          kind: 'posture',
          severity: 'high',
          title: 'CRM webhook secret is missing',
          description: 'Inbound CRM webhooks cannot be verified.',
          recommendation: 'Set CRM_WEBHOOK_SECRET in production.',
        }
      : null,
})
```

---

## Local Single-Server Demo (`dev/asaas-demo`)

For testing Hub + Spoke workflows locally without spinning up two servers, `dev/asaas-demo` includes an opt-in self-monitoring mode (`role: 'both'`):

```powershell
# Windows PowerShell
$env:ENABLE_MULTISITES_DEMO="true"
pnpm.cmd --filter @asaas/asaas-demo dev
```

```bash
# macOS / Linux
ENABLE_MULTISITES_DEMO=true pnpm --filter @asaas/asaas-demo dev
```

Then sign into `/admin` on `dev/asaas-demo` and visit **`/admin/multisites`** to inspect the self-registered local site, view security posture audits, acknowledge events, test POST Admin SSO, and monitor live KPIs. To test live WebSockets locally, connect **`Globals → Notification Settings`** to your `bunyaan.io` Realtime account (`mode: 'saas'`).

---

## Quick Reference Tables

### HTTP Endpoints

#### Agent Endpoints (`role: 'agent' | 'both'`)

| Method | Path                            | Auth                    | Description                                                                                                                  |
| :----- | :------------------------------ | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/multisites/health`        | HMAC (`X-Multisites-*`) | Live health, DB check, maintenance state, uptime, memory, versions                                                           |
| `GET`  | `/api/multisites/summary`       | HMAC (`X-Multisites-*`) | Full summary metrics, versions, security score & posture issue count                                                         |
| `POST` | `/api/multisites/audit`         | HMAC (`X-Multisites-*`) | Execute all core + Asaas + custom security posture checks on demand                                                          |
| `GET`  | `/api/multisites/agent-status`  | Local Spoke Admin       | Inspect current pairing tier, Hub URL, Site ID, and heartbeat status                                                         |
| `POST` | `/api/multisites/heartbeat-now` | Local Spoke Admin       | Trigger an immediate signed heartbeat push to the Hub                                                                        |
| `POST` | `/api/multisites/pair`          | Local Spoke Admin       | Exchange a 10-minute Hub `ms_pair_*` token and store encrypted credentials in `multisites-agent-settings`                    |
| `POST` | `/api/multisites/sso/callback`  | 30s POST Ticket (`jti`) | Verify single-use POST ticket, match existing local admin by email, mint Better Auth / Payload session (`GET` returns `405`) |

#### Hub Endpoints (`role: 'hub' | 'both'`)

| Method  | Path                                          | Auth                    | Description                                                                                     |
| :------ | :-------------------------------------------- | :---------------------- | :---------------------------------------------------------------------------------------------- |
| `POST`  | `/api/multisites/hub/heartbeat`               | HMAC (`X-Multisites-*`) | Ingest spoke periodic heartbeat or 30s active-visitor pulse (`returns liveViewerActive`)        |
| `POST`  | `/api/multisites/hub/events`                  | HMAC (`X-Multisites-*`) | Ingest operational events + `metricsDelta`, update cached summary, queue live broadcast         |
| `PATCH` | `/api/multisites/hub/events/:id`              | Hub Super Admin         | Acknowledge or un-acknowledge a recorded fleet event                                            |
| `POST`  | `/api/multisites/hub/incidents`               | HMAC (`X-Multisites-*`) | Ingest security findings with fingerprint deduplication & realtime alerting                     |
| `PATCH` | `/api/multisites/hub/incidents/:id`           | Hub Super Admin         | Triage incidents (`open`, `investigating`, `resolved`, `muted`, `assignedTo`, `resolutionNote`) |
| `POST`  | `/api/multisites/hub/pair/exchange`           | Pairing Token Hash      | Atomically exchange a valid 10-minute `ms_pair_*` token once for `siteId` + `signingSecret`     |
| `POST`  | `/api/multisites/hub/sites/:id/pairing-token` | Hub Super Admin         | Generate a 10-minute single-use `ms_pair_*` token for an existing managed site                  |
| `GET`   | `/api/multisites/hub/sites/:id/preview`       | Hub Super Admin         | Fetch and sanitize a live sandboxed homepage thumbnail preview (supports `?refresh=1`)          |
| `POST`  | `/api/multisites/hub/viewer-ping`             | Hub Super Admin         | Keep active-viewer lease alive (`45s` TTL) to enable 30s visitor pulses on spokes               |
| `GET`   | `/api/multisites/hub/live-snapshot`           | Hub Super Admin         | Hydrate dashboard / Site Inspector (`?siteId=`) or reconcile missed updates (`?since=`)         |
| `POST`  | `/api/multisites/hub/sites/:id/sso`           | Hub Super Admin         | Mint a 30s single-use SSO ticket + return `callbackUrl` for hidden POST submission              |

### Security Posture Checks (13) & Real-Time Incident Detectors (7 Auto-Wired)

- **Core Posture Checks (6)**: `SEC_NO_HTTPS_URL`, `SEC_MISSING_FIELD_ENCRYPTION_KEY`, `SEC_WEAK_CORE_SECRETS`, `SEC_MISSING_CRON_SECRET`, `SEC_EXCESSIVE_ADMINS`, `SEC_PAYLOAD_VERSION_MISMATCH`.
- **Asaas Posture Checks (5)**: `SEC_DEFAULT_SEED_ADMIN_ACTIVE`, `SEC_OPEN_REG_NO_VERIFY`, `SEC_CAPTCHA_DISABLED`, `SEC_NO_CLOUD_STORAGE`, `SEC_DEBUG_ENABLED_PROD`.
- **Hub Posture Checks (2)**: `SEC_SSL_EXPIRING` (`< 14d` High, `< 5d` Critical, 24h cooldown), `SEC_PACKAGE_ADVISORY`.
- **Real-Time Incident Detectors (7 — all automatically wired non-blockingly in `@bunyaan/asaas`)**: `INC_LOGIN_BRUTE_FORCE`, `INC_ADMIN_PRIVILEGE_ESCALATION`, `INC_BULK_DELETION_BURST`, `INC_RATE_LIMIT_FLOOD`, `INC_CSRF_REJECTION_SPIKE`, `INC_WEBHOOK_SIGNATURE_FAILURES`, `INC_MULTISITES_AUTH_FAILURE`.

---

## Verification & Tests

```powershell
# Run unit, UI, and Hub <-> Spoke integration tests
pnpm.cmd --filter @bunyaan/payload-multisites test

# Typecheck
pnpm.cmd --filter @bunyaan/payload-multisites typecheck
```
