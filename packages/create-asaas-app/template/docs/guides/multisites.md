[← Back to Feature Guides](../README.md#-feature-guides)

---

# Multisites (Fleet Management)

Monitor and manage multiple Asaas websites from a single control plane.

---

## Powered by Bunyaan Multisites Plugin

Asaas fleet management is built on [`@bunyaan/payload-multisites`](https://github.com/bunyaan-labs/payload-multisites), a Payload plugin providing:
- **Hub-and-Spoke architecture**: Central control over distributed sites
- **Secure communication**: HMAC-SHA256 signed inter-site requests
- **Real-time monitoring**: Health checks, KPIs, and incident detection
- **SSO integration**: Secure single sign-on across the fleet

---

## What's Included Out-of-the-Box

Asaas includes a complete Hub-and-Spoke fleet management system:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Hub Dashboard** | Central control panel for all sites | `/admin/multisites` |
| **Spoke Agent** | Lightweight agent on managed sites | `role: 'agent'` |
| **Health Monitoring** | Uptime, latency, SSL certificate tracking | Automatic |
| **Live KPIs** | Real-time orders, bookings, visitors | Via Bunyaan Realtime |
| **Security Audits** | 13 security posture checks | Automatic |
| **Incident Detection** | 7 real-time attack detectors | Automatic |
| **Admin SSO** | One-click login to any spoke site | POST-only secure tickets |
| **Version Tracking** | Monitor package drift across sites | Automatic |
| **Bilingual UI** | English LTR / Arabic RTL support | Built-in |

**To configure:** Set `plugins.multisites: { role: 'hub' }` or `role: 'agent'` in `asaasPlugin`

**To connect:** Pair spoke sites via admin panel or environment variables

**To disable:** Set `plugins.multisites: false` in `asaasPlugin` config

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Multisites Architecture                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   [Spoke Site A]  ──┐                                                        │
│   (role: 'agent')   │                                                        │
│                     │     Signed HTTPS      ┌──────────────────────────┐    │
│   [Spoke Site B]  ──┼────────────────────►  │      Hub Site            │    │
│   (role: 'agent')   │     (HMAC-SHA256)     │   (role: 'hub')          │    │
│                     │                        │                          │    │
│   [Spoke Site C]  ──┘                        │   • Dashboard            │    │
│   (role: 'agent')                            │   • Site Registry        │    │
│                                              │   • Event Feed           │    │
│                                              │   • Security Incidents   │    │
│                                              └───────────┬──────────────┘    │
│                                                          │                   │
│                                                          ▼                   │
│                                              ┌──────────────────────────┐    │
│                                              │  Bunyaan Realtime Cloud  │    │
│                                              │     (Optional)           │    │
│                                              │                          │    │
│                                              │  • Live WebSocket KPIs   │    │
│                                              │  • Push Notifications    │    │
│                                              │  • Telegram/WhatsApp/SMS │    │
│                                              └──────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Key points:**
- Each website has its own database and storage (not shared-DB multi-tenancy)
- Spokes send signed HTTPS requests to Hub (no WebSocket config needed on spokes)
- Only the Hub connects to Bunyaan Realtime Cloud for live updates
- Works with both `@bunyaan/asaas` and plain Payload CMS v3

---

## Deployment Options

### Option A: Self-Hosted Hub

Deploy your own Hub site to manage your fleet:

| Pros | Cons |
|------|------|
| Full control over data | You manage the infrastructure |
| No external dependencies | Realtime requires Bunyaan Cloud subscription |
| Custom security policies | More setup required |

### Option B: Bunyaan Cloud Hub (`hub.bunyaan.io`)

Use the managed Hub service (Early Access):

| Pros | Cons |
|------|------|
| Zero setup | Subscription required |
| Realtime included | Data on Bunyaan servers |
| Automatic updates | Less customization |

---

## Setting Up a Self-Hosted Hub

### Step 1: Create the Hub Site

Create a dedicated Payload/Asaas app to serve as your Hub:

```bash
pnpm create @bunyaan/asaas-app my-hub
cd my-hub
```

### Step 2: Configure Hub Role

```typescript
// payload.config.ts (Hub Site)
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        // Optional: Enable realtime for live updates
        realtime: true,
        
        multisites: {
          role: 'hub',
          
          // Poll spokes every 5 minutes
          pollIntervalMinutes: 5,
          
          // IMPORTANT: Keep false in production for SSRF protection
          allowPrivateNetworks: process.env.NODE_ENV !== 'production',
          
          // Realtime settings (requires Bunyaan Cloud)
          realtime: {
            coalesceWindowMs: 1000,
            enablePresence: true,
          },
          
          // Who can access the Hub dashboard
          canManageMultisites: ({ req }) => {
            return req.user?.role === 'admin'
          },
        },
      },
    }),
  ],
})
```

### Step 3: Regenerate Import Map

```bash
pnpm payload generate:importmap
```

### Step 4: Set Environment Variables

```env
# Required
NODE_ENV=production
NEXT_PUBLIC_SERVER_URL=https://hub.youragency.com
PAYLOAD_SECRET=<random-32+-chars>
BETTER_AUTH_SECRET=<random-32+-chars>
CRON_SECRET=<random-24+-chars>

# Strongly recommended (64 hex chars for AES-256-GCM encryption)
# Generate with: openssl rand -hex 32
FIELD_ENCRYPTION_KEY=<64-hex-chars>

# Optional version metadata
APP_VERSION=1.0.0
GIT_COMMIT_SHA=abc1234
```

### Step 5: Schedule Hub Jobs

Set up a cron job to poll sites every 5 minutes:

```bash
# Every 5 minutes
*/5 * * * * curl -fsS -X POST "https://hub.youragency.com/api/payload-jobs/run?queue=multisites-hub" \
  -H "Authorization: Bearer $CRON_SECRET"
```

### Hub Admin Views

Once configured, you'll have these admin views:

| Path | Description |
|------|-------------|
| `/admin/multisites` | Fleet dashboard with all sites |
| `/admin/multisites/sites/[siteId]` | Individual site inspector |
| `/admin/multisites/events` | Cross-site event feed |
| `/admin/multisites/security` | Security incidents and audits |

### Hub Collections

The Hub automatically creates these collections:

| Collection | Purpose |
|------------|---------|
| `multisites-sites` | Registry of connected sites |
| `multisites-health-checks` | Health check history |
| `multisites-events` | Operational events feed |
| `multisites-security-incidents` | Security findings and incidents |
| `multisites-audit-logs` | SSO launches and admin activity |

---

## Setting Up Spoke Sites

### Step 1: Configure Agent Role

On each website you want to monitor:

```typescript
// payload.config.ts (Spoke Site)
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        multisites: {
          role: 'agent',
          
          // Use database config for pairing (default)
          useDbConfig: true,
          
          // Send heartbeats every 5 minutes
          heartbeatIntervalMinutes: 5,
          
          // Admin SSO settings
          sso: {
            enabled: true,
            // IMPORTANT: Restrict which Hub admins can SSO
            allowedEmails: ['owner@youragency.com', 'admin@youragency.com'],
          },
          
          // Optional: Add custom metrics
          collectMetrics: async ({ payload }) => ({
            openTickets: (await payload.count({ collection: 'tickets' })).totalDocs,
          }),
        },
      },
    }),
  ],
})
```

### Step 2: Schedule Heartbeat Jobs

```bash
# Every 5 minutes on each spoke
*/5 * * * * curl -fsS -X POST "https://spoke-site.com/api/payload-jobs/run?queue=multisites-agent" \
  -H "Authorization: Bearer $CRON_SECRET"
```

---

## Pairing Spokes to Hub

### Method 1: Interactive Pairing (Admin Panel)

**On the Hub:**

1. Go to **Admin → Network → Managed Sites** (`/admin/collections/multisites-sites`)
2. Click **Create New**
3. Fill in:
   - **Name**: e.g., "Acme Storefront"
   - **Site ID**: unique slug, e.g., `acme-store`
   - **URL**: e.g., `https://acme.com`
   - **Environment**: `production`, `staging`, or `development`
4. Save the document
5. Generate a pairing token:
   ```bash
   curl -X POST https://hub.youragency.com/api/multisites/hub/sites/acme-store/pairing-token \
     -H "Cookie: <hub-admin-session-cookie>"
   ```
   This returns a `ms_pair_...` token valid for 10 minutes.

**On the Spoke:**

1. Go to **Admin → Network → Multisites Agent** (`/admin/globals/multisites-agent-settings`)
2. Enter the Hub URL and pairing token
3. Click **Connect**

Or via API:
```bash
curl -X POST https://acme.com/api/multisites/pair \
  -H "Content-Type: application/json" \
  -H "Cookie: <spoke-admin-session-cookie>" \
  -d '{"hubUrl":"https://hub.youragency.com","pairingToken":"ms_pair_..."}'
```

### Method 2: Environment Variables (Docker/CI)

Set these variables on the spoke container:

```env
MULTISITES_HUB_URL=https://hub.youragency.com
MULTISITES_SITE_ID=acme-store
MULTISITES_SIGNING_SECRET=ms_sec_...
```

Environment variables take precedence over database settings.

---

## Connecting to Bunyaan Cloud Hub

If using the managed Hub at `hub.bunyaan.io`:

1. Request Early Access at [hub.bunyaan.io](https://hub.bunyaan.io)
2. Add your website URL to get a pairing token
3. On your spoke site's admin panel, go to **Network → Multisites Agent**
4. Select the **Bunyaan Cloud Hub** tab
5. Paste your `ms_pair_...` token and click **Connect**

**Benefits of Bunyaan Cloud Hub:**
- Realtime WebSocket updates included
- Push, Telegram, WhatsApp, SMS alerts included
- Zero Hub infrastructure to manage

---

## Enabling Realtime on Self-Hosted Hub

For live dashboard updates and omnichannel alerts:

### Step 1: Enable Realtime Plugin

```typescript
asaasPlugin({
  plugins: {
    realtime: true, // Required for live updates
    multisites: { role: 'hub', /* ... */ },
  },
})
```

### Step 2: Connect to Bunyaan Realtime Cloud

1. Go to **Admin → Notifications → Notification Settings**
2. Click **Connect to bunyaan.io**
3. Sign in and activate a subscription

### Step 3: Configure Alert Channels

Go to **Network → Network Settings** (`multisites-hub-settings`):

| Setting | Description |
|---------|-------------|
| `notifyOnOffline` | Alert when site goes offline (critical) |
| `notifyOnRecovery` | Alert when site recovers |
| `notifyOnSslExpiring` | Alert before SSL expires |
| `notifyOnCriticalIncident` | Alert on security incidents |
| `notifyOnHighValueOrder` | Alert on large orders |

Available channels: `email`, `push`, `telegram`, `whatsapp`, `sms`

---

## Admin SSO (Single Sign-On)

Jump into any spoke's admin panel with one click:

### How It Works

1. Hub Super Admin clicks **Login** on a spoke in the dashboard
2. Hub generates a 30-second single-use signed ticket
3. Browser POSTs the ticket to the spoke's callback URL
4. Spoke verifies the ticket and matches the email to a **local admin user**
5. Session is created on the spoke

### Security Rules

- Tickets are valid for 30 seconds only
- Tickets can only be used once
- POST-only submission (never in URL)
- **User must already exist on the spoke** (no auto-creation)
- Restrict allowed emails in spoke config:

```typescript
sso: {
  enabled: true,
  allowedEmails: ['owner@youragency.com'],
}
```

### Deep Linking

SSO supports deep links to specific admin pages:

```typescript
// From Hub, generate SSO to a specific order
const { callbackUrl } = await generateSsoTicket({
  siteId: 'acme-store',
  targetPath: '/admin/collections/orders/order_123',
})
```

---

## Security Posture Audits

The Hub automatically runs 13 security checks on each spoke:

### Core Checks (6)

| Code | Severity | Description |
|------|----------|-------------|
| `SEC_NO_HTTPS_URL` | Critical | Site not using HTTPS |
| `SEC_MISSING_FIELD_ENCRYPTION_KEY` | High | No encryption key set |
| `SEC_WEAK_CORE_SECRETS` | High | Weak PAYLOAD_SECRET or BETTER_AUTH_SECRET |
| `SEC_MISSING_CRON_SECRET` | Medium | No CRON_SECRET for scheduled jobs |
| `SEC_EXCESSIVE_ADMINS` | Medium | Too many admin users |
| `SEC_PAYLOAD_VERSION_MISMATCH` | Low | Different Payload version than Hub |

### Asaas-Specific Checks (5)

| Code | Severity | Description |
|------|----------|-------------|
| `SEC_DEFAULT_SEED_ADMIN_ACTIVE` | Critical | Demo admin account still active |
| `SEC_OPEN_REG_NO_VERIFY` | High | Open registration without email verification |
| `SEC_CAPTCHA_DISABLED` | Medium | No CAPTCHA protection |
| `SEC_NO_CLOUD_STORAGE` | Medium | No S3/R2 configured |
| `SEC_DEBUG_ENABLED_PROD` | Medium | Debug mode in production |

### Hub-Level Checks (2)

| Code | Severity | Description |
|------|----------|-------------|
| `SEC_SSL_EXPIRING` | High/Critical | SSL certificate expiring soon |
| `SEC_PACKAGE_ADVISORY` | Varies | Known CVE in dependencies |

---

## Real-Time Incident Detection

7 auto-wired detectors catch attacks as they happen:

| Code | Trigger |
|------|---------|
| `INC_LOGIN_BRUTE_FORCE` | Multiple failed login attempts |
| `INC_ADMIN_PRIVILEGE_ESCALATION` | Unauthorized role elevation |
| `INC_BULK_DELETION_BURST` | Mass deletion activity |
| `INC_RATE_LIMIT_FLOOD` | Excessive rate limit hits |
| `INC_CSRF_REJECTION_SPIKE` | CSRF validation failures |
| `INC_WEBHOOK_SIGNATURE_FAILURES` | Invalid webhook signatures |
| `INC_MULTISITES_AUTH_FAILURE` | Failed Hub authentication |

Incidents are deduplicated by fingerprint with cooldown protection.

---

## Custom Metrics and Events

### Add Custom Metrics to a Spoke

```typescript
// In spoke config
multisites: {
  role: 'agent',
  collectMetrics: async ({ payload }) => ({
    // These appear in Hub dashboard
    activeStudents: (await payload.count({ collection: 'enrollments' })).totalDocs,
    pendingReviews: (await payload.count({ 
      collection: 'reviews', 
      where: { status: { equals: 'pending' } } 
    })).totalDocs,
  }),
}
```

### Emit Custom Events

```typescript
import { emitNetworkEvent } from '@bunyaan/asaas/multisites'

// Send event to Hub
await emitNetworkEvent(payload, {
  category: 'custom',
  eventType: 'subscription.upgraded',
  severity: 'notice',
  title: 'Enterprise plan activated',
  description: 'Customer upgraded to Enterprise',
  deepLinkPath: '/admin/collections/subscriptions/sub_123',
  metricsDelta: { 
    custom: { mrrUsd: 199 } 
  },
})
```

### Register Custom Security Checks

```typescript
import { registerSecurityCheck } from '@bunyaan/asaas/multisites'

registerSecurityCheck({
  code: 'SEC_CUSTOM_API_KEY',
  run: async () => {
    if (!process.env.CRM_API_KEY) {
      return {
        code: 'SEC_CUSTOM_API_KEY',
        kind: 'posture',
        severity: 'high',
        title: 'CRM API key missing',
        description: 'Integration with CRM will not work.',
        recommendation: 'Set CRM_API_KEY environment variable.',
      }
    }
    return null
  },
})
```

---

## Multi-Replica Setup (Redis)

If running multiple replicas behind a load balancer:

```typescript
// src/server.ts or similar
import Redis from 'ioredis'
import { 
  createRedisNonceStore, 
  setDefaultNonceStore 
} from '@bunyaan/payload-multisites/server'

const redis = new Redis(process.env.REDIS_URL!)
setDefaultNonceStore(createRedisNonceStore(redis))
```

This ensures nonces and SSO tickets work correctly across replicas.

---

## Production Checklist

### Hub

- [ ] Set unique `PAYLOAD_SECRET` (32+ chars)
- [ ] Set unique `BETTER_AUTH_SECRET` (32+ chars)
- [ ] Set `FIELD_ENCRYPTION_KEY` (64 hex chars)
- [ ] Set `CRON_SECRET` for scheduled jobs
- [ ] Configure S3/R2 for media storage
- [ ] Keep `allowPrivateNetworks: false`
- [ ] Schedule `multisites:poll-sites` cron job
- [ ] Connect Bunyaan Realtime Cloud for live updates

### Each Spoke

- [ ] Set unique secrets (same as Hub)
- [ ] Configure `sso.allowedEmails` restrictively
- [ ] Schedule `multisites:heartbeat` cron job
- [ ] Disable demo/seed admin accounts
- [ ] Enable CAPTCHA protection
- [ ] Configure cloud storage

---

## Local Development Demo

Test Hub + Spoke locally with self-monitoring mode:

```bash
# Windows PowerShell
$env:ENABLE_MULTISITES_DEMO="true"
pnpm --filter @asaas/asaas-demo dev

# macOS / Linux
ENABLE_MULTISITES_DEMO=true pnpm --filter @asaas/asaas-demo dev
```

Then visit `/admin/multisites` to see the self-registered local site.

---

## API Reference

### Agent Endpoints (Spoke)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/multisites/health` | HMAC | Health check |
| `GET` | `/api/multisites/summary` | HMAC | Full metrics summary |
| `POST` | `/api/multisites/audit` | HMAC | Run security audit |
| `POST` | `/api/multisites/pair` | Local Admin | Exchange pairing token |
| `POST` | `/api/multisites/sso/callback` | POST Ticket | SSO callback |

### Hub Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/multisites/hub/heartbeat` | HMAC | Receive heartbeat |
| `POST` | `/api/multisites/hub/events` | HMAC | Receive events |
| `POST` | `/api/multisites/hub/incidents` | HMAC | Receive incidents |
| `POST` | `/api/multisites/hub/sites/:id/pairing-token` | Super Admin | Generate pairing token |
| `POST` | `/api/multisites/hub/sites/:id/sso` | Super Admin | Generate SSO ticket |
| `GET` | `/api/multisites/hub/live-snapshot` | Super Admin | Get dashboard data |

---

## Related

- [Notifications Guide](./notifications.md) — Realtime alerts and channels
- [Authentication Guide](./authentication.md) — User management
- [Features & Visibility](./features-visibility.md) — Enable/disable modules

---

[← Back to Feature Guides](../README.md#-feature-guides)
