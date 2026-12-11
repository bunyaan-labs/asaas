---
name: multisites
description: Comprehensive architectural guide and developer reference for @bunyaan/payload-multisites (Hub-and-Spoke fleet monitoring, security posture & incident detection, Bunyaan Realtime Cloud live KPIs, and POST-only Admin SSO).
---

# Multisites Fleet Control Plane (`@bunyaan/payload-multisites`) — AI Agent Skill

> **Read this skill whenever working on `@bunyaan/payload-multisites`, `plugins/asaas/src/multisites/`, `dev/multisites-hub/`, or configuring multi-site Hub-and-Spoke monitoring in an Asaas / Payload CMS v3 application.**

---

## 1. Architecture & Roles

`@bunyaan/payload-multisites` (re-exported via `@bunyaan/asaas/multisites`) is an open-source **Hub-and-Spoke Fleet Control Plane** for monitoring, auditing, and signing into multiple independent Payload CMS v3 / Asaas websites — each with its own codebase, database, and cloud storage — from a single Hub Admin Panel or Managed Bunyaan Cloud Hub (`https://hub.bunyaan.io`).

| Role | Purpose | Mounted Artifacts |
| :--- | :--- | :--- |
| **Disabled** (`false` / omitted) | Single-site default (`create-asaas-app`) | Nothing mounted — zero collections, endpoints, hooks, jobs, or UI overhead |
| **`role: 'agent'`** (Spoke) | Monitored website pushing telemetry/events/incidents to a Hub | `multisites-agent-settings` global, HMAC-authenticated health/summary/audit endpoints, pairing endpoint, POST-only SSO callback, `multisites:heartbeat` task, Asaas metric collectors, posture checks & 7 auto-wired real-time incident detectors |
| **`role: 'hub'`** (Hub) | Central command panel monitoring all Spokes | 5 fleet collections (`multisites-sites`, `multisites-health-checks`, `multisites-events`, `multisites-security-incidents`, `multisites-audit-logs`), `multisites-hub-settings` global, Hub API endpoints, `multisites:poll-sites` & `multisites:prune-history` tasks, top **Network Command** sidebar group, movable `multisites-network-overview` dashboard widget, 4 Admin views (`/admin/multisites`, `/admin/multisites/sites/[siteId]`, `/admin/multisites/events`, `/admin/multisites/security`) |
| **`role: 'both'`** | Single-server local testing / self-monitoring | Both Hub and Agent features (`ENABLE_MULTISITES_DEMO=true` in `dev/asaas-demo`) |

---

## 2. Subpath Exports & Strict Client/Server Boundaries

| Subpath | Environment | Primary Exports |
| :--- | :--- | :--- |
| `@bunyaan/payload-multisites` (`@bunyaan/asaas/multisites`) | Server / Config | `multisitesPlugin`, `registerMetricCollector`, `registerSecurityCheck`, `emitNetworkEvent`, `reportSecurityIncident`, incident detectors, Zod schemas & types |
| `@bunyaan/payload-multisites/server` | Server-Only (`only-server`) | `encryptMultisitesSecret`, `decryptMultisitesSecret`, `signMultisitesRequest`, `verifyMultisitesRequest`, `createRedisNonceStore`, `setDefaultNonceStore`, `assertSafeOutboundUrl`, `pollSiteById`, `pollAllManagedSites`, `syncPostureFindingsForSite`, `resetSslAlertCooldowns`, `pruneMultisitesHistory`, `dispatchMultisitesAlert` |
| `@bunyaan/payload-multisites/client` (`@bunyaan/asaas/multisites/client`) | Client (`'use client'`) | `useMultisitesLive`, `useSiteLive`, `NetworkOverviewWidget`, `LiveConnectionPill`, `LiveTickerValue`, `SiteStatusBadge`, `SecurityScoreGauge`, `SsoLaunchButton`, `ConnectRealtimeCloudBanner`, `SiteThumbnail` |
| `@bunyaan/payload-multisites/admin` (`@bunyaan/asaas/multisites/admin`) | Config | `MULTISITES_*_PATH` component string constants for Payload `importMap` |
| `@bunyaan/payload-multisites/multisites.scss` (`@bunyaan/asaas/multisites.scss`) | Admin CSS | Theme-token-driven bilingual RTL/LTR Admin stylesheet |

**Critical Rules**:
- Never import `@bunyaan/payload-multisites/server` into `'use client'` modules.
- Whenever enabling Hub or Agent UI in a consumer app, import `@use '@bunyaan/asaas/multisites.scss';` (or `@use '@bunyaan/payload-multisites/multisites.scss';` in standalone Payload) in `src/app/(payload)/custom.scss` and run `pnpm generate:importmap && pnpm generate:types`.
- Use `hidden: true` to keep endpoints, heartbeats, security monitoring, and SSO operational while hiding all Multisites collections, globals, sidebar links, dashboard widgets, and custom Admin views from `/admin`.

---

## 3. Configuration Patterns

### Inside `asaasPlugin` (`src/payload.config.ts`)

```ts
// Spoke (Agent)
asaasPlugin({
  plugins: {
    multisites: {
      role: 'agent',
      useDbConfig: true,
      heartbeatIntervalMinutes: 5,
      sso: {
        enabled: true,
        allowedEmails: ['superadmin@youragency.com'],
      },
      collectMetrics: async ({ payload }) => ({
        openTickets: (await payload.count({ collection: 'tickets' })).totalDocs,
      }),
    },
  },
})

// Self-Hosted Hub
asaasPlugin({
  plugins: {
    realtime: true, // Optional: enables Bunyaan Realtime Cloud live KPIs & omnichannel alerts
    multisites: {
      role: 'hub',
      hub: {
        pollIntervalMinutes: 5,
        allowPrivateNetworks: process.env.NODE_ENV !== 'production',
        realtime: {
          coalesceWindowMs: 1000,
          enablePresence: true,
        },
      },
    },
  },
})
```

### Scaffolding via CLI

```bash
npx create-asaas-app@latest my-site --multisites agent   # Spoke
npx create-asaas-app@latest my-hub  --multisites hub     # Self-Hosted Hub
```

---

## 4. Security Invariants (MANDATORY)

1. **AES-256-GCM Secret Storage**: Secrets stored in `multisites-sites` and `multisites-agent-settings` are encrypted using `masterKeyOverride ?? FIELD_ENCRYPTION_KEY ?? PAYLOAD_SECRET` (explicitly configure a 64-hex `FIELD_ENCRYPTION_KEY` in production).
2. **Unified Agent Credential Precedence**: `resolveAgentCredentials` uses a single coherent tier (`env` > `db when paired` > `config`) so `hubUrl`, `siteId`, and `signingSecret` never mix across tiers.
3. **HMAC-SHA256 Signed Requests + Replay Protection**: Every Hub↔Spoke request signs `METHOD\nPATHNAME\nTIMESTAMP\nNONCE\nSHA256(BODY)` with `±60s` clock skew and `120s` nonce replay window. Multi-replica deployments MUST call `setDefaultNonceStore(createRedisNonceStore(redis))` at boot.
4. **Full IPv4 & IPv6 SSRF Protection**: Outbound Hub requests validate DNS resolution via `assertSafeOutboundUrl`, blocking loopback, private, link-local, carrier-grade NAT, cloud metadata (`169.254.169.254`), IPv4-mapped/compatible IPv6, NAT64 (`64:ff9b::/96`), 6to4 (`2002::/16`), Teredo (`2001::/32`), ULA (`fc00::/7`), and trailing-dot hostnames (`localhost.`) when `allowPrivateNetworks` is `false`.
5. **POST-Only 30s Admin SSO (No JIT Provisioning)**:
   - Hub mints a 30s single-use ticket (`POST /api/multisites/hub/sites/:id/sso`), checked against BOTH `multisites-hub-settings.sso.enabled` AND `site.ssoEnabled`.
   - Browser submits via ephemeral hidden `<form method="POST">` to `/api/multisites/sso/callback` (`GET` returns `405`).
   - Spoke strictly matches an **existing local admin user** by email in `payload.config.admin.user` (default `'users'`), rejecting pending/rejected or non-admin accounts. Never auto-create users.
6. **Atomic One-Time Pairing**: `POST /api/multisites/hub/pair/exchange` rate-limits by IP and claims the pairing token hash atomically via `NonceStore` before issuing a fresh signing secret.
7. **Paused & SSO Override Preservation**: Spoke heartbeats and Hub active polls never overwrite `status: 'paused'` or a Hub-side `ssoEnabled: false` override.

---

## 5. Security Posture (13 Checks) & Live Incident Detectors (7 Auto-Wired)

- **Core Posture Checks (6)**: `SEC_NO_HTTPS_URL`, `SEC_MISSING_FIELD_ENCRYPTION_KEY`, `SEC_WEAK_CORE_SECRETS`, `SEC_MISSING_CRON_SECRET`, `SEC_EXCESSIVE_ADMINS`, `SEC_PAYLOAD_VERSION_MISMATCH`.
- **Asaas Posture Checks (5)**: `SEC_DEFAULT_SEED_ADMIN_ACTIVE`, `SEC_OPEN_REG_NO_VERIFY`, `SEC_CAPTCHA_DISABLED`, `SEC_NO_CLOUD_STORAGE` (recognizes `S3_BUCKET_NAME`, `S3_BUCKET`, `R2_BUCKET`, `S3_ENDPOINT`), `SEC_DEBUG_ENABLED_PROD`.
- **Hub Posture Checks (2)**: `SEC_SSL_EXPIRING` (with 24h per-site alert cooldown & severity escalation), `SEC_PACKAGE_ADVISORY`.
- **Scoped Auto-Resolution**: `syncPostureFindingsForSite` automatically resolves stale open/investigating posture incidents within the caller's scope (`'hub' | 'spoke' | 'heartbeat' | 'advisories' | 'all'`) when the underlying issue is fixed.
- **7 Real-Time Incident Detectors (All Auto-Wired in `@bunyaan/asaas`, Non-Blocking, Cooldown-Protected)**:
  1. `INC_LOGIN_BRUTE_FORCE` (`authEndpoint.ts` `/sign-in/email` 401/403)
  2. `INC_ADMIN_PRIVILEGE_ESCALATION` (`asaasIncidentHooks.ts` `users` `afterChange`)
  3. `INC_BULK_DELETION_BURST` (`asaasIncidentHooks.ts` `deletion-logs` `afterChange`)
  4. `INC_RATE_LIMIT_FLOOD` (`rateLimiter.ts` observer hook)
  5. `INC_CSRF_REJECTION_SPIKE` (`csrf.ts` observer hook)
  6. `INC_WEBHOOK_SIGNATURE_FAILURES` (`stripeWebhook.ts` & `mollieWebhook.ts`)
  7. `INC_MULTISITES_AUTH_FAILURE` (`verifyHubRequest.ts` & `ssoCallbackEndpoint.ts`)

---

## 6. Notifications & Realtime Policy

- **Managed Bunyaan Cloud Hub (`https://hub.bunyaan.io`)**: Live WebSockets & omnichannel alerts are included automatically.
- **Self-Hosted Hub**:
  - **Without active Bunyaan Realtime Cloud SaaS subscription** (`mode: 'saas'` + `'active' | 'trialing'` + `saasApiKey`): Hub runs in **SMTP Email-Only Mode** (`payload.sendEmail` to admins resolved dynamically from `payload.config.admin.user`) and refreshes UI via visibility-aware HTTP polling.
  - **With active Bunyaan Realtime Cloud subscription**: Live KPI coalescing (`1s`), teammate presence, Admin Bell toasts, and omnichannel alerts fan out via `@bunyaan/payload-realtime` `notify()`, honoring per-site `alertChannelOverrides`.
- **Money Contract Compliance**: `asaasCollectors.ts` and `asaasIncidentHooks.ts` always convert `orders.amount` from smallest minor units to display major units via `fromSmallestUnit(amount, currency)`.

---

## 7. Extensibility API

```ts
import {
  emitNetworkEvent,
  reportSecurityIncident,
  registerMetricCollector,
  registerSecurityCheck,
} from '@bunyaan/asaas/multisites'
```

- **Custom Events & KPI Deltas**: `emitNetworkEvent(payload, { category, eventType, severity, title, deepLinkPath, metricsDelta, notifyAdmins })`
- **Custom Metric Collector**: `registerMetricCollector({ id, collect: async ({ payload }) => ({ ... }) })`
- **Custom Posture Check**: `registerSecurityCheck({ code, run: async ({ payload }) => findingOrNull })`
- **Event Acknowledgement**: `PATCH /api/multisites/hub/events/:id` (`{ acknowledged: true }`); retention job `multisites:prune-history` prunes `multisites-health-checks`, `multisites-events`, and `multisites-audit-logs` by `retentionDays`.
