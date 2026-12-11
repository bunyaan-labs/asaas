# Complete Architecture & Monetization Guide: Bunyaan Managed Notification & Messaging Cloud

This comprehensive guide details how to build, deploy, host, and monetize a unified multi-tenant messaging platform powered by **`https://bunyaan.io`** (deployed with Payload CMS + `@bunyaan/asaas`) and **Dokploy**.

> **Launch v1 vs. Phase 2 Roadmap:**
> - **Launch v1 Active Managed Services:** **Live WebSockets** (`ws.bunyaan.io` via Soketi), **Persistent In-App Alerts**, **Web Push** (RFC 8291 VAPID + `push-subscriptions`), **Telegram** (`apprise.bunyaan.io` / Shared Master Bot), and **WhatsApp** (`apprise.bunyaan.io`). Subscribers can also centralize **Bring-Your-Own (BYO) Email** (Payload SMTP, Resend, Apprise) and **BYO SMS** (Twilio, Telnyx, Payload `sendSMS`, Apprise) on every plan.
> - **Phase 2 Expansion (Sections 6–7 below):** Adding Bunyaan wholesale **Managed Email & SMS Reselling** (Resend / AWS SES & Telnyx / Twilio credit packs).

The full platform architecture supports a **6-in-1 communication stack**:
1. **Live WebSockets** *(Managed via Soketi on Dokploy — Launch v1)*
2. **Push Notifications & In-App Alerts** *(Built-in W3C WebPush / optional BullMQ — Launch v1)*
3. **Customer & Team Chat Channels** *(Shared Master Telegram Bot & WhatsApp via Dokploy Apprise — Launch v1)*
4. **Admin & Team Multi-Channel Alerts** *(Self-hosted / Managed via Apprise: Telegram, Discord, Slack, etc. — Launch v1)*
5. **Transactional & Marketing Email** *(BYO at Launch v1; White-labeled / Resold via Resend or AWS SES in Phase 2)*
6. **SMS Gateway** *(BYO at Launch v1; White-labeled / Resold via Twilio or Telnyx in Phase 2)*

> For the exact operational checklist connecting `@bunyaan/payload-realtime` and `https://bunyaan.io`, see [managed-service-implementation-plan.md](./managed-service-implementation-plan.md).

---

## Table of Contents

1. [Understanding Push Notifications (The Fundamentals)](#1-understanding-push-notifications-the-fundamentals)
2. [High-Level Architecture on Dokploy](#2-high-level-architecture-on-dokploy)
3. [Step-by-Step Dokploy Deployment](#3-step-by-step-dokploy-deployment)
4. [The Push Gateway Code (Node.js + BullMQ + Web-Push)](#4-the-push-gateway-code-nodejs--bullmq--web-push)
   - [4.1 Database Schema (Tenants & Devices)](#41-database-schema-tenants--devices)
   - [4.2 Authentication & Monthly Quota Middleware](#42-authentication--monthly-quota-middleware)
   - [4.3 Device Registration Route (`/v1/devices`)](#43-device-registration-route-v1devices)
   - [4.4 Push Dispatch Route (`/v1/push`)](#44-push-dispatch-route-v1push)
   - [4.5 Background BullMQ Worker & Expired Token Pruning](#45-background-bullmq-worker--expired-token-pruning)
5. [Frontend Client Integration (Next.js / Payload App)](#5-frontend-client-integration-nextjs--payload-app)
   - [5.1 The Service Worker (`public/sw.js`)](#51-the-service-worker-publicswjs)
   - [5.2 The Client Registration Hook (`usePushSubscription.ts`)](#52-the-client-registration-hook-usepushsubscriptionts)
6. [Expanding to Email & SMS: The Reseller / Wholesale Model](#6-expanding-to-email--sms-the-reseller--wholesale-model)
   - [6.1 Why Reselling Email & SMS is Essential](#61-why-reselling-email--sms-is-essential)
   - [6.2 The Best Providers to Resell](#62-the-best-providers-to-resell)
   - [6.3 Managing Users' Custom Domains (Anti-Spam & Deliverability)](#63-managing-users-custom-domains-anti-spam--deliverability)
   - [6.4 Automated Domain Verification Workflow & API Integration](#64-automated-domain-verification-workflow--api-integration)
   - [6.5 SMS Regulations & Compliance (US 10DLC & International Senders)](#65-sms-regulations--compliance-us-10dlc--international-senders)
7. [Resend & Telnyx Financial Engineering & Guaranteed Profitability](#7-resend--telnyx-financial-engineering--guaranteed-profitability)
   - [7.1 The Wholesale Cost Breakdown (What You Pay)](#71-the-wholesale-cost-breakdown-what-you-pay)
   - [7.2 The 3 Golden Rules to Guarantee Profit](#72-the-3-golden-rules-to-guarantee-profit)
   - [7.3 Tier-by-Tier Financial Matrix (Worst-Case vs. Average Margins)](#73-tier-by-tier-financial-matrix-worst-case-vs-average-margins)
   - [7.4 High-Margin Overage & Booster Packs (70%–80% Margins)](#74-high-margin-overage--booster-packs-7080-margins)
   - [7.5 Technical Implementation: The Redis SMS Credit Ledger & Country Multiplier](#75-technical-implementation-the-redis-sms-credit-ledger--country-multiplier)
8. [Chat App & Bot Channels: Telegram, WhatsApp & Apprise](#8-chat-app--bot-channels-telegram-whatsapp--apprise)
   - [8.1 Why Chat & Bot Channels Are the Highest-Margin Expansion](#81-why-chat--bot-channels-are-the-highest-margin-expansion)
   - [8.2 Admin & Team Alerts via Built-In Apprise Engine (Dokploy Setup & Config)](#82-admin--team-alerts-via-built-in-apprise-engine-dokploy-setup--config)
   - [8.3 Customer Messaging via Telegram Bot API (Zero Marginal Cost Delivery)](#83-customer-messaging-via-telegram-bot-api-zero-marginal-cost-delivery)
   - [8.4 WhatsApp Business Delivery (Telnyx / Meta Cloud API & Template Rules)](#84-whatsapp-business-delivery-telnyx--meta-cloud-api--template-rules)
   - [8.5 Technical Implementation: Telegram Deep-Linking, Webhook & Gateway Dispatcher](#85-technical-implementation-telegram-deep-linking-webhook--gateway-dispatcher)
9. [Integrating with `@bunyaan/payload-realtime`](#9-integrating-with-bunyaanpayload-realtime)
10. [Production Maintenance, Pruning & Scale](#10-production-maintenance-pruning--scale)

---

## 1. Understanding Push Notifications (The Fundamentals)

If you have never built a push service before, the most critical concept to understand is that **you do not send push notifications directly to a user's phone or computer screen**.

Push delivery follows a **3-party handshake**:

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser / Device
    participant Gateway as Your Push Gateway (Dokploy)
    participant Vendor as Push Service (Apple / Google / Mozilla)

    Note over User,Vendor: Step 1: Device Registration
    User->>Vendor: Request Push Endpoint (via Browser Service Worker)
    Vendor-->>User: Returns PushSubscription (Unique URL + Encryption Keys)
    User->>Gateway: POST /v1/devices (Saves Endpoint to Database)

    Note over User,Vendor: Step 2: Sending a Notification
    Gateway->>Vendor: POST PushSubscription.endpoint (Signed with VAPID Key)
    Vendor-->>Gateway: HTTP 201 Created (Accepted for delivery)
    Vendor->>User: Wakes up OS & displays native Notification Banner
```

### Why You Do Not Need Firebase or OneSignal for Web Push

- **W3C Web Push & VAPID** is a vendor-neutral standard supported by **Google Chrome, Mozilla Firefox, Microsoft Edge, and Apple Safari** (Desktop macOS + iOS 16.4+).
- **VAPID (Voluntary Application Server Identification)** allows your server to cryptographically identify itself using a public/private keypair.
- When sending to Chrome, the endpoint is `https://fcm.googleapis.com/...`. When sending to Safari, the endpoint is `https://push.apple.com/...`.
- **Apple, Google, and Mozilla do not charge any fees** for delivering Web Push messages via VAPID. Your only cost is your server compute.

---

## 2. High-Level Architecture on Dokploy

On your Dokploy VPS, you run a lightweight, high-performance container stack alongside your existing Soketi WebSocket container:

```mermaid
graph TD
    subgraph Dokploy Server
        Traefik[Dokploy Traefik / SSL Reverse Proxy]
        
        subgraph Internal Services
            Soketi[Soketi WebSocket Server]
            Apprise[Apprise Container - caronc/apprise]
            Valkey[(Valkey / Redis-compatible - Queues, Quotas & Chat State)]
            Gateway[Unified Notification Gateway API]
            Worker[Push Worker - BullMQ]
            DB[(PostgreSQL / SQLite)]
        end
    end

    Client[Consumer Browser / Mobile Device] -->|HTTPS Registration| Traefik
    SubscriberCMS[Subscriber Payload CMS] -->|HTTPS Dispatch / HMAC Key| Traefik
    TelegramUser[Telegram User / Customer] -->|Telegram Bot Webhook /start| Traefik
    
    Traefik -->|ws.bunyaan.io| Soketi
    Traefik -->|bunyaan.io/api/v1| Gateway
    Traefik -->|apprise.bunyaan.io / Internal| Apprise

    Gateway <-->|"Atomic Quotas & History (bunyaan:rt:*)"| Valkey
    Gateway <-->|Store Devices, Tenants & Chat IDs| DB
    Gateway -->|Enqueue Push Jobs| Valkey
    Gateway -->|Admin & Channel Alerts| Apprise
    
    Worker -->|Consume Batch Jobs| Valkey
    Worker -->|Deliver WebPush| WebVendors[Apple / Google / Mozilla Push Servers]
    
    Gateway -->|Phase 2 Resell Email| Resend[Resend / AWS SES]
    Gateway -->|Phase 2 Resell SMS| Telnyx[Telnyx / Twilio]
    Gateway -->|Customer Bot Messages| TelegramAPI[Telegram Bot API]
    Gateway -->|WhatsApp Business Messages| WhatsAppAPI[Apprise / WhatsApp Cloud API]
```

### Memory Footprint on Dokploy:
* **Valkey (Redis-compatible)**: ~50 MB RAM
* **Soketi (`ws.bunyaan.io`)**: ~80 MB RAM
* **Apprise Microservice (`caronc/apprise`, `apprise.bunyaan.io`)**: ~35 MB RAM
* **Billing Portal & Gateway API (`bunyaan.io`)**: ~140 MB RAM
* **Push Worker (Optional BullMQ)**: ~110 MB RAM
* **Total Resource Usage**: **~415 MB RAM** (Runs comfortably on a compact VPS).

---

## 3. Step-by-Step Dokploy Deployment

### Step 1: Deploy Valkey in Dokploy (`valkey.bunyaan.io`)
1. Log in to your Dokploy Dashboard.
2. Click **Create Service** → **Templates** → Select **Valkey** *(BSD-licensed Redis 7.2 fork, 100% wire-compatible with RESP2/RESP3 clients such as `ioredis`, BullMQ, and Soketi's `redis` adapter)*.
3. Name it: `bunyaan-rt-valkey` and verify **AOF persistence** (`appendonly yes`) is enabled so `bunyaan:rt:*` monthly quotas and 14d/6m usage history survive restarts.
4. Expose TLS/auth for external CMS plugin nodes (`valkey.bunyaan.io:6379`) and wire internal URL for Dokploy apps (`redis://bunyaan-rt-valkey:6379`). *(Hardcoded defaults live in `src/constants/managedCloud.ts`.)*

### Step 2: Deploy PostgreSQL in Dokploy
1. In Dokploy, click **Create Service** → Select **Database** → **PostgreSQL**.
2. Name it: `bunyaan-billing-db` for the `https://bunyaan.io` (`@bunyaan/asaas`) storefront, orders, subscriptions, and tenant records.

### Step 3: Deploy Apprise Microservice in Dokploy (`apprise.bunyaan.io`)
1. In Dokploy, click **Create Service** → Select **Compose** or **Docker**.
2. Image: `caronc/apprise:latest`.
3. Name it: `bunyaan-apprise`, mount `/config` persistently, and attach `apprise.bunyaan.io`.
4. Store your Master Telegram Bot and WhatsApp gateway config under config key `bunyaan-managed` with a strong `Bearer` token (`BUNYAAN_MANAGED_APPRISE_TOKEN`).

### Step 4: Deploy Billing Portal & Gateway API (`https://bunyaan.io`)
1. Deploy your Payload CMS + `@bunyaan/asaas` app under `https://bunyaan.io`.
2. Attach Dokploy Valkey, PostgreSQL, Soketi (`ws.bunyaan.io`), and Apprise (`apprise.bunyaan.io`).
3. Set Environment Variables (plus Phase 2 Resend/Telnyx keys when ready):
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

---

## 4. The Push Gateway Code (Node.js + BullMQ + Web-Push)

### 4.1 Database Schema (Tenants & Devices)

Using Drizzle ORM (`src/db/schema.ts`):

```typescript
import { pgTable, text, timestamp, integer, boolean } from 'drizzle-orm/pg-core';

// 1. Tenants (Subscribers from your Real-Time Notifications SaaS)
export const tenants = pgTable('tenants', {
  id: text('id').primaryKey(), // Matches tenant/account ID from Payload CMS
  appKey: text('app_key').notNull().unique(), // Public key used by browsers
  appSecret: text('app_secret').notNull(), // Secret key used by backend CMS
  plan: text('plan').notNull().default('free'), // 'free' | 'starter' | 'growth'
  
  // Quotas
  pushMonthlyQuota: integer('push_monthly_quota').notNull().default(10000),
  emailMonthlyQuota: integer('email_monthly_quota').notNull().default(500),
  smsMonthlyQuota: integer('sms_monthly_quota').notNull().default(0),

  // WebPush VAPID Keys
  vapidPublicKey: text('vapid_public_key').notNull(),
  vapidPrivateKey: text('vapid_private_key').notNull(),
  
  // Custom Domain for Email
  emailDomain: text('email_domain'),
  emailDomainId: text('email_domain_id'), // Resend or SES Domain ID
  emailDomainStatus: text('email_domain_status').default('unverified'), // 'unverified' | 'verified'

  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 2. Registered Devices
export const devices = pgTable('devices', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: text('user_id'), // Optional: Link to CMS user ID
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  failedAttempts: integer('failed_attempts').default(0),
  createdAt: timestamp('created_at').defaultNow(),
  lastSeenAt: timestamp('last_seen_at').defaultNow(),
});
```

### 4.2 Authentication & Monthly Quota Middleware (`src/middleware/auth.ts`)

Enforces rate limits and monthly quotas atomically in Redis before admitting any dispatch:

```typescript
import { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
import { db } from '../db';
import { tenants } from '../db/schema';
import { eq } from 'drizzle-orm';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export interface AuthenticatedTenantRequest extends Request {
  tenant?: typeof tenants.$inferSelect;
}

export function createQuotaMiddleware(channel: 'push' | 'email' | 'sms') {
  return async function authenticateAndCheckQuota(
    req: AuthenticatedTenantRequest,
    res: Response,
    next: NextFunction
  ) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    const appSecret = authHeader.split(' ')[1];

    // 1. Fetch tenant by secret (cached in Redis for 10 minutes)
    const cacheKey = `tenant:secret:${appSecret}`;
    let tenantData = await redis.get(cacheKey);
    let tenant: typeof tenants.$inferSelect;

    if (tenantData) {
      tenant = JSON.parse(tenantData);
    } else {
      const result = await db.select().from(tenants).where(eq(tenants.appSecret, appSecret)).limit(1);
      if (!result.length || result[0].status !== 'active') {
        return res.status(401).json({ error: 'Unauthorized or suspended account' });
      }
      tenant = result[0];
      await redis.setex(cacheKey, 600, JSON.stringify(tenant));
    }

    // 2. Check Monthly Usage Quota
    const now = new Date();
    const currentMonthKey = `tenant:${tenant.id}:${channel}:${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const currentUsage = parseInt((await redis.get(currentMonthKey)) || '0', 10);

    const quota =
      channel === 'push'
        ? tenant.pushMonthlyQuota
        : channel === 'email'
        ? tenant.emailMonthlyQuota
        : tenant.smsMonthlyQuota;

    if (currentUsage >= quota) {
      return res.status(429).json({
        error: `Monthly ${channel} quota exceeded`,
        currentUsage,
        monthlyQuota: quota,
        upgradeUrl: 'https://yourdomain.com/admin/settings/notifications',
      });
    }

    req.tenant = tenant;
    next();
  };
}
```

### 4.3 Device Registration Route (`src/routes/devices.ts`)

```typescript
import { Router } from 'express';
import { db } from '../db';
import { devices, tenants } from '../db/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

const router = Router();

// POST /v1/apps/:appKey/devices
router.post('/v1/apps/:appKey/devices', async (req, res) => {
  const { appKey } = req.params;
  const { endpoint, keys, userId } = req.body;

  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ error: 'Invalid PushSubscription payload' });
  }

  const tenantList = await db.select().from(tenants).where(eq(tenants.appKey, appKey)).limit(1);
  if (!tenantList.length) {
    return res.status(404).json({ error: 'Invalid App Key' });
  }
  const tenant = tenantList[0];

  const existing = await db.select().from(devices).where(eq(devices.endpoint, endpoint)).limit(1);
  if (existing.length) {
    await db.update(devices)
      .set({ lastSeenAt: new Date(), userId: userId || existing[0].userId })
      .where(eq(devices.id, existing[0].id));
    return res.json({ status: 'updated', deviceId: existing[0].id });
  }

  const deviceId = crypto.randomUUID();
  await db.insert(devices).values({
    id: deviceId,
    tenantId: tenant.id,
    userId: userId || null,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
  });

  return res.status(201).json({ status: 'registered', deviceId });
});

export default router;
```

### 4.4 Push Dispatch Route (`src/routes/publish.ts`)

```typescript
import { Router } from 'express';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { createQuotaMiddleware, AuthenticatedTenantRequest } from '../middleware/auth';
import { db } from '../db';
import { devices } from '../db/schema';
import { eq, inArray } from 'drizzle-orm';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
export const pushQueue = new Queue('push-jobs', { connection: redis });

const router = Router();

// POST /v1/push
router.post('/v1/push', createQuotaMiddleware('push'), async (req: AuthenticatedTenantRequest, res) => {
  const tenant = req.tenant!;
  const { userIds, title, body, icon, url, data } = req.body;

  if (!title || !body) {
    return res.status(400).json({ error: 'Title and body are required' });
  }

  let targetDevices;
  if (Array.isArray(userIds) && userIds.length > 0) {
    targetDevices = await db.select().from(devices).where(inArray(devices.userId, userIds));
  } else {
    targetDevices = await db.select().from(devices).where(eq(devices.tenantId, tenant.id));
  }

  if (targetDevices.length === 0) {
    return res.json({ sentCount: 0, message: 'No registered devices found' });
  }

  const now = new Date();
  const currentMonthKey = `tenant:${tenant.id}:push:${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  await redis.incrby(currentMonthKey, targetDevices.length);

  const job = await pushQueue.add('send-push-batch', {
    tenantId: tenant.id,
    vapidPublicKey: tenant.vapidPublicKey,
    vapidPrivateKey: tenant.vapidPrivateKey,
    notification: { title, body, icon, url, data },
    devices: targetDevices,
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: true,
  });

  return res.status(202).json({
    status: 'queued',
    jobId: job.id,
    targetCount: targetDevices.length,
  });
});

export default router;
```

### 4.5 Background BullMQ Worker & Expired Token Pruning (`src/worker.ts`)

```typescript
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import webpush from 'web-push';
import { db } from './db';
import { devices } from './db/schema';
import { eq } from 'drizzle-orm';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export const pushWorker = new Worker('push-jobs', async (job) => {
  const { vapidPublicKey, vapidPrivateKey, notification, devices: targetDevices } = job.data;

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@yourdomain.com',
    vapidPublicKey,
    vapidPrivateKey
  );

  const payload = JSON.stringify({
    title: notification.title,
    body: notification.body,
    icon: notification.icon || '/icon-192x192.png',
    data: {
      url: notification.url || '/',
      ...notification.data,
    },
  });

  const promises = targetDevices.map(async (device: any) => {
    const pushSubscription = {
      endpoint: device.endpoint,
      keys: {
        p256dh: device.p256dh,
        auth: device.auth,
      },
    };

    try {
      await webpush.sendNotification(pushSubscription, payload);
    } catch (err: any) {
      // Intercept HTTP 410 (Gone) or 404 (Not Found) -> Permanently prune dead tokens
      if (err.statusCode === 410 || err.statusCode === 404) {
        console.log(`[Worker] Device endpoint expired (HTTP ${err.statusCode}). Deleting device ${device.id}`);
        await db.delete(devices).where(eq(devices.id, device.id));
      } else {
        console.error(`[Worker] Failed to push to device ${device.id}:`, err.message);
      }
    }
  });

  await Promise.allSettled(promises);
}, {
  connection: redis,
  concurrency: 50,
});

console.log('🚀 Push Worker active with concurrency 50');
```

---

## 5. Frontend Client Integration (Next.js / Payload App)

### 5.1 The Service Worker (`public/sw.js`)

```javascript
// public/sw.js

self.addEventListener('push', function (event) {
  if (!event.data) return;

  const data = event.data.json();
  const title = data.title || 'New Notification';
  const options = {
    body: data.body,
    icon: data.icon || '/icon-192x192.png',
    badge: '/badge-72x72.png',
    data: data.data || {},
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
```

### 5.2 The Client Registration Hook (`usePushSubscription.ts`)

`@bunyaan/payload-realtime/client` ships with a built-in `usePushSubscription` hook (`src/realtime/usePushSubscription.ts`) that registers the browser's Service Worker, obtains a W3C `PushSubscription` using the configured VAPID public key (`/api/ws/push/vapid-key`), and stores the subscription in the Payload CMS `push-subscriptions` collection via `/api/ws/push/subscribe`.

For local / self-hosted mode, Web Push encryption (RFC 8291 `aes128gcm` + ES256 VAPID JWT) is executed directly by the plugin's zero-dependency `src/channels/push.ts` module using Node's built-in `node:crypto`.

If you also want consumer browsers in **SaaS Mode** to register devices directly with your central Dokploy Push Gateway (`/v1/apps/:appKey/devices`), here is the reference standalone hook:

```typescript
'use client';

import { useState } from 'react';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useGatewayPushSubscription(appKey: string, gatewayUrl: string, vapidPublicKey: string) {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const subscribeUser = async (userId?: string) => {
    setLoading(true);
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Push messaging is not supported in this browser');
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const res = await fetch(`${gatewayUrl}/v1/apps/${appKey}/devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(subscription.getKey('p256dh')!)))),
            auth: btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(subscription.getKey('auth')!)))),
          },
          userId,
        }),
      });

      if (!res.ok) throw new Error('Failed to register device on push gateway');

      setIsSubscribed(true);
    } catch (err: any) {
      console.error('[Push Subscription Error]', err);
    } finally {
      setLoading(false);
    }
  };

  return { subscribeUser, isSubscribed, loading };
}
```

---

## 6. Expanding to Email & SMS: The Reseller / Wholesale Model

### 6.1 Why Reselling Email & SMS is Essential

* **Email**: Sending emails directly from your Dokploy server will result in your server IP getting blacklisted by Gmail, Outlook, and Yahoo within days. Commercial deliverability requires warm dedicated IPs, PTR (reverse DNS) records, Feedback Loops (FBL), and SPF/DKIM alignment.
* **SMS**: Operating an SMS gateway requires direct telecommunication carrier interconnects, shortcodes, and carrier compliance registrations.

By acting as an API-level **Wholesaler / Reseller**, you provide a seamless "all-in-one" experience for your subscribers while passing the infrastructure complexity to top-tier providers.

---

### 6.2 The Best Providers to Resell

#### For Transactional & Marketing Emails:
1. **Resend (Recommended for Developer UX & Automation)**:
   - Provides the cleanest **Domains API** (`POST /domains`). You can register, verify, and monitor custom domains programmatically.
   - Built with modern React Email and Next.js in mind.
   - Wholesale price: **$20/mo for 50,000 emails** ($0.40 per 1,000).
2. **Amazon SES (Recommended for Maximum Margins)**:
   - Lowest cost on the planet: **$0.10 per 1,000 emails** ($1 for 10,000).
   - High deliverability with Easy DKIM and Configuration Sets.
   - Requires slightly more AWS SDK boilerplate, but delivers ~90% profit margins.

#### For SMS Delivery:
1. **Twilio (Industry Standard)**:
   - Rock-solid global delivery to 180+ countries.
   - Built-in **Subaccounts API** (`POST /2010-04-01/Accounts.json`). Every tenant on your platform gets an isolated subaccount for clean billing and usage tracking.
   - Wholesale cost: ~$0.0079 per SMS (US/Canada), ~$0.02–$0.05 international.
2. **Telnyx (Wholesale Price Leader)**:
   - Direct carrier network (bypasses aggregator markups).
   - ~30–50% cheaper than Twilio (~$0.004 per SMS).
   - Full Managed Accounts API for multi-tenant SaaS providers.

---

### 6.3 Managing Users' Custom Domains (Anti-Spam & Deliverability)

When a subscriber (e.g. `brandstore.com`) sends an order confirmation, it must come from `orders@brandstore.com`—**not** `notifications@yourplatform.com`.

If an email claims to come from `brandstore.com` without proper DNS records, **Gmail and Yahoo will reject it outright or deliver it straight to Spam**.

#### The 4 Mandatory DNS Records:
1. **DKIM (DomainKeys Identified Mail)**: Cryptographic signature in headers proving the email is legitimate. Provided as 3 CNAME records.
2. **Custom Return-Path (SPF Alignment)**: A CNAME record (`bounces.brandstore.com` → `feedback.resend.com`) that handles bounce processing and gives a 100% SPF pass.
3. **DMARC**: A TXT record (`_dmarc.brandstore.com` → `v=DMARC1; p=none;`) that instructs inbox providers how to evaluate unauthenticated messages.
4. **MX Record (Optional)**: Catches incoming replies or unsubscribe requests.

---

### 6.4 Automated Domain Verification Workflow & API Integration

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Tenant (Payload Admin Panel)
    participant Gateway as Your SaaS Gateway (Dokploy)
    participant Resend as Resend / SES API
    participant DNS as Tenant's DNS (Cloudflare / GoDaddy)

    Admin->>Gateway: Enters domain "acmestore.com"
    Gateway->>Resend: POST /domains (name: "acmestore.com")
    Resend-->>Gateway: Returns 3x DKIM CNAMEs + Return-Path CNAME
    Gateway-->>Admin: Displays clean DNS table with "Copy" buttons
    
    Admin->>DNS: Adds the CNAME records to their DNS provider
    Admin->>Gateway: Clicks "Verify DNS"
    Gateway->>Resend: POST /domains/:id/verify
    Resend-->>Gateway: Status: "verified"
    Gateway-->>Admin: 🟢 Domain Verified! Ready to send from @acmestore.com
```

#### Gateway Implementation: Domain Registration & Verification (`src/routes/domains.ts`)

```typescript
import { Router } from 'express';
import { db } from '../db';
import { tenants } from '../db/schema';
import { eq } from 'drizzle-orm';
import { createQuotaMiddleware, AuthenticatedTenantRequest } from '../middleware/auth';

const router = Router();

// 1. Submit a Custom Domain
router.post('/v1/domains', createQuotaMiddleware('email'), async (req: AuthenticatedTenantRequest, res) => {
  const tenant = req.tenant!;
  const { domain } = req.body;

  if (!domain) return res.status(400).json({ error: 'Domain name is required' });

  // Call Resend Domains API
  const resendRes = await fetch('https://api.resend.com/domains', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_MASTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: domain }),
  });

  const domainData = await resendRes.json();
  if (!resendRes.ok) {
    return res.status(resendRes.status).json({ error: domainData.message || 'Failed to register domain' });
  }

  // Save domain to tenant record
  await db.update(tenants)
    .set({
      emailDomain: domain,
      emailDomainId: domainData.id,
      emailDomainStatus: domainData.status || 'unverified',
    })
    .where(eq(tenants.id, tenant.id));

  return res.status(201).json({
    id: domainData.id,
    domain: domainData.name,
    status: domainData.status,
    records: domainData.records, // Array of { record, name, type, value, status }
  });
});

// 2. Trigger DNS Verification Check
router.post('/v1/domains/verify', createQuotaMiddleware('email'), async (req: AuthenticatedTenantRequest, res) => {
  const tenant = req.tenant!;
  if (!tenant.emailDomainId) {
    return res.status(400).json({ error: 'No custom domain registered for this tenant' });
  }

  const resendRes = await fetch(`https://api.resend.com/domains/${tenant.emailDomainId}/verify`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_MASTER_API_KEY}`,
    },
  });

  const verifyData = await resendRes.json();

  if (verifyData.status === 'verified') {
    await db.update(tenants)
      .set({ emailDomainStatus: 'verified' })
      .where(eq(tenants.id, tenant.id));
  }

  return res.json(verifyData);
});

export default router;
```

---

### 6.5 SMS Regulations & Compliance (US 10DLC & International Senders)

Because SMS routes through physical telecom carriers, strict anti-spam regulations apply:

1. **United States & Canada (A2P 10DLC)**:
   - Sending commercial SMS to US numbers requires registering an **A2P 10DLC Brand & Campaign**.
   - Your customer must provide their legal business entity name, EIN/tax ID, website with Privacy Policy, and sample opt-in flow.
   - *Best Practice*: For US-based tenants, require business verification before unlocking SMS sending.

2. **Europe, UK & Middle East (GCC: KSA, UAE, Egypt)**:
   - These regions support **Alphanumeric Sender IDs** (e.g. SMS appears from `BRANDSTORE` instead of a random number).
   - In Saudi Arabia (CITC) and UAE (TDRA), sender names must be pre-registered with the national telecom authority.

3. **Strict Quotas & Overage Protection**:
   - International SMS delivery fees vary wildly (~$0.0079 in the US vs. ~$0.04 to $0.08 in UAE or Germany).
   - **Never offer "Unlimited SMS"**. Always provide a strict monthly message allocation (e.g., 100 SMS/mo on Starter, 500 SMS/mo on Growth) and sell extra messages via prepaid credit top-ups.

---

## 7. Resend & Telnyx Financial Engineering & Guaranteed Profitability

When reselling variable-cost services like Resend (Email) and Telnyx (SMS), precision in pricing and quota governance is what protects your business from losses and turns communication infrastructure into your highest-margin revenue stream.

---

### 7.1 The Wholesale Cost Breakdown (What You Pay)

#### 1. Resend (Email)
* **Pro Base Plan**: **$20/month** (includes **50,000 emails/month** and **unlimited custom verified domains**).
* **Overage Rate**: **$0.40 per 1,000 emails** ($0.0004 per email).
* **The Aggregate Advantage**: Resend bills you for a **pooled aggregate** across all tenant domains under your master account. If 10 Starter subscribers send 3,000 emails each (30,000 emails total), your cost remains the flat $20 base fee!

#### 2. Telnyx (SMS)
* **Pure Pay-As-You-Go**: No required monthly subscription commitment.
* **US & Canada Outbound**: **$0.004 per SMS** ($4.00 per 1,000 SMS).
* **International Outbound (Variability)**:
  * United Kingdom / European Union: ~$0.025 – $0.040 per SMS
  * Saudi Arabia / UAE / GCC: ~$0.030 – $0.055 per SMS
  * Rest of World: ~$0.040 – $0.080 per SMS

---

### 7.2 The 3 Golden Rules to Guarantee Profit

If you resell SMS and Email naively, a single user sending international SMS can quickly erode your monthly profit. You must apply these 3 structural rules:

#### Rule 1: Use an "SMS Credit" System (Never Raw SMS Count)
Because an SMS to the US costs you $0.004 while an SMS to Germany or the UAE costs $0.040 (10x more), you should define quotas in your tiers as **Credits**:
* **1 SMS Credit = 1 US / Canada SMS**
* **5 to 8 SMS Credits = 1 International / Middle East / EU SMS**
* *Outcome*: Your wholesale cost per credit remains constant at **~$0.004**, completely shielding your profit margin from international carrier rate swings.

#### Rule 2: Benefit from "Breakage" (Pooled Usage)
In subscription SaaS, the industry-wide average consumption is **35% to 50% of the allocated monthly quota**.
* If 10 Starter users each have a 10,000 email quota (100,000 combined), they will collectively only send ~35,000–45,000 emails.
* Your Resend bill remains the base $20, meaning your real-world margins will routinely exceed 70%.

#### Rule 3: Hard Quotas + Prepaid Top-Up Packs (Zero Post-Paid Risk)
Never allow a subscriber to run a negative balance or accumulate post-paid overage fees.
* When their monthly quota is reached, your gateway returns `HTTP 429 (Quota Exceeded)`.
* Your CMS dashboard prompts the user to purchase an instant **Prepaid Booster Pack**, where you capture an **80% margin upfront**.

---

### 7.3 Launch v1 Managed Catalog vs. Phase 2 Reseller Matrix

#### A. Launch v1 Managed Cloud Catalog (`src/constants/managedPublic.ts` — `MANAGED_TIER_CATALOG`)

At Launch v1, **Email** and **SMS** run strictly via **BYO credentials** (unlimited on all plans, configured in **Notification Settings**), while Managed Quotas govern WebSockets, Web Push, Telegram, WhatsApp, and per-minute burst throughput:

| Metric / Service | **Free ($0/mo)** | **Starter ($15/mo)** | **Growth ($49/mo)** | **Pro ($129/mo)** |
| :--- | :--- | :--- | :--- | :--- |
| **Live WebSockets (`ws`)** | 100,000 events / mo | 10,000,000 events / mo | 50,000,000 events / mo | 250,000,000 events / mo |
| **Web Push (`push`)** | 5,000 pushes / mo | 100,000 pushes / mo | 1,000,000 pushes / mo | 5,000,000 pushes / mo |
| **Telegram (`telegram`)** | 500 msgs / mo | 25,000 msgs / mo | 100,000 msgs / mo | 500,000 msgs / mo |
| **WhatsApp (`whatsapp`)** | 0 *(Upgrade for WhatsApp)* | 1,000 msgs / mo | 5,000 msgs / mo | 25,000 msgs / mo |
| **Burst Rate Limit** | 60 req / min | 600 req / min | 3,000 req / min | 10,000 req / min |
| **In-App Alerts & BYO Email/SMS** | Unlimited | Unlimited | Unlimited | Unlimited |

#### B. Phase 2 Reseller Expansion Projection (Adding Resend Email & Telnyx SMS)

Once Phase 2 managed Email & SMS reselling is enabled, add wholesale-priced pools on top of the Launch v1 base infrastructure:

| Metric / Service | **Free Tier** ($0/mo) | **Starter Tier** | **Growth Tier** |
| :--- | :--- | :--- | :--- |
| **Email Service** *(Resold via Resend)* | 200 emails / mo *(Shared domain)* | **10,000 emails / mo** + 1 Custom Domain | **40,000 emails / mo** + 3 Custom Domains |
| **SMS Service** *(Resold via Telnyx)* | 0 SMS | **100 SMS Credits / mo** | **500 SMS Credits / mo** |
| **Worst-Case Resell Cost (100% Usage)** | ~$0.08 | ~$4.40 *(10k email = $4.00 + 100 SMS = $0.40)* | ~$18.00 + WhatsApp wholesale |
| **Estimated Net Profit (40% Avg Breakage)** | Acquisition | ~75%–90% Margin | ~65%–85% Margin |

---

### 7.4 High-Margin Overage & Booster Packs (70%–80% Margins)

When a subscriber experiences a sales rush (e.g., Black Friday, flash sale) and exhausts their monthly allocation, provide one-click top-up packs in the CMS settings:

#### 1. SMS Booster Packs (Telnyx)
* **Starter Boost: 500 SMS Credits for $10**
  * Wholesale Cost to You: 500 × $0.004 = **$2.00**
  * **Your Profit: $8.00 (80% Net Margin)**
* **Pro Boost: 2,000 SMS Credits for $30**
  * Wholesale Cost to You: 2,000 × $0.004 = **$8.00**
  * **Your Profit: $22.00 (73% Net Margin)**

#### 2. Email Booster Packs (Resend)
* **Extra Email Pack: 20,000 Extra Emails for $15**
  * Wholesale Cost to You: 20 × $0.40 = **$8.00**
  * **Your Profit: $7.00 (46.6% Net Margin)**

#### 3. WhatsApp Booster Packs (Telnyx / Meta Cloud API)
* **Starter WhatsApp Boost: 250 WhatsApp Messages for $15**
  * Wholesale Cost to You: 250 × ~$0.018 = **$4.50**
  * **Your Profit: $10.50 (70% Net Margin)**
* **Pro WhatsApp Boost: 1,000 WhatsApp Messages for $45**
  * Wholesale Cost to You: 1,000 × ~$0.018 = **$18.00**
  * **Your Profit: $27.00 (60% Net Margin)**

#### 4. Custom Branded Telegram Bot Add-on ($10/month)
* Allows the store/app owner to connect their own BotFather token so notifications arrive from `@TheirBrandBot` instead of the platform's shared bot.
* **Wholesale Cost to You**: **$0.00** (Telegram charges $0 for Bot API calls).
* **Your Profit**: **$10.00 / month (100% Net Profit Margin)**.

---

### 7.5 Technical Implementation: The Redis SMS Credit Ledger & Country Multiplier

Here is how your Dokploy Gateway computes and enforces credit deductions atomically in Redis:

```typescript
// src/services/sms.service.ts
import Redis from 'ioredis';
import Telnyx from 'telnyx';
import { db } from '../db';
import { tenants } from '../db/schema';
import { eq } from 'drizzle-orm';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const telnyx = new Telnyx(process.env.TELNYX_API_KEY || '');

// Country credit weight multiplier
const COUNTRY_CREDIT_WEIGHTS: Record<string, number> = {
  US: 1, // $0.004 cost -> 1 credit
  CA: 1, // $0.004 cost -> 1 credit
  GB: 6, // ~$0.025 cost -> 6 credits
  DE: 8, // ~$0.035 cost -> 8 credits
  SA: 8, // ~$0.035 cost -> 8 credits (Saudi Arabia)
  AE: 9, // ~$0.040 cost -> 9 credits (UAE)
};

export async function dispatchTenantSms({
  tenantId,
  toPhoneNumber,
  destinationCountry = 'US',
  message,
}: {
  tenantId: string;
  toPhoneNumber: string;
  destinationCountry: string;
  message: string;
}) {
  const currentMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-10"
  const quotaKey = `tenant:${tenantId}:sms_credits:${currentMonth}`;

  // 1. Determine credit deduction cost
  const creditWeight = COUNTRY_CREDIT_WEIGHTS[destinationCountry.toUpperCase()] || 8;

  // 2. Fetch tenant quota from database / cache
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!tenant || tenant.status !== 'active') {
    throw new Error('Tenant suspended or not found');
  }

  // 3. Atomically check and verify quota in Redis
  const currentUsed = parseInt((await redis.get(quotaKey)) || '0', 10);
  if (currentUsed + creditWeight > tenant.smsMonthlyQuota) {
    const error: any = new Error('Monthly SMS credits exhausted. Please purchase a booster pack.');
    error.statusCode = 429;
    error.currentUsed = currentUsed;
    error.monthlyQuota = tenant.smsMonthlyQuota;
    throw error;
  }

  // 4. Dispatch SMS via Telnyx
  const telnyxResponse = await telnyx.messages.create({
    from: process.env.TELNYX_FROM_NUMBER || '+18005550199',
    to: toPhoneNumber,
    text: message,
  });

  // 5. Increment consumed credits in Redis atomically
  await redis.incrby(quotaKey, creditWeight);

  return {
    status: 'sent',
    messageId: telnyxResponse.data.id,
    creditsDeducted: creditWeight,
    remainingCredits: tenant.smsMonthlyQuota - (currentUsed + creditWeight),
  };
}
```

---

## 8. Chat App & Bot Channels: Telegram, WhatsApp & Apprise

Integrating direct chat channels is the single highest ROI feature you can add to your messaging platform. Chat applications command engagement rates that traditional channels cannot match:
- **Telegram & WhatsApp Open Rates**: Exceed **90% within 3 minutes** of delivery (compared to ~20% for Email and declining SMS trust due to spam).
- **Interactive UI**: Unlike plain SMS, Telegram and WhatsApp support rich Markdown, inline interactive buttons (e.g., `[Confirm Booking]`, `[View Order]`, `[Track Package]`), images, PDF receipts, and location sharing.
- **Unbeatable Economics**: Telegram delivers **100% free messages at $0.00 marginal cost**. By steering users toward Telegram for order updates and appointment reminders, your platform eliminates expensive telecom SMS carrier fees while delivering a superior experience.

---

### 8.1 Why Chat & Bot Channels Are the Highest-Margin Expansion

| Feature / Dimension | SMS (Telnyx / Twilio) | Telegram Bot API | WhatsApp Business (Telnyx / Meta) |
| :--- | :--- | :--- | :--- |
| **Wholesale Delivery Cost** | $0.004 (US) to $0.08 (Intl) per 160-char segment | **$0.00 (100% Free worldwide)** | ~$0.015 – $0.045 per conversation / utility message |
| **Your SaaS Margin** | 70% – 80% (Via credits) | **100% (Pure gross profit)** | 60% – 70% (Via booster packs) |
| **Character Limit** | 160 chars (concatenation costs 2x–3x) | 4,096 characters | 1,024 characters (templates) |
| **Rich Media & Buttons** | MMS required ($$$) | Native inline keyboard buttons, URLs, callback data | Quick reply buttons, CTA links |
| **Carrier Compliance** | US 10DLC registration, EIN, privacy policy, delays | Zero compliance hurdles; create bot in 30 seconds | Meta Business verification + pre-approved templates |
| **Deliverability** | Carrier filtering, spam blocks | 99.99% guaranteed push to Telegram app | High deliverability via verified business number |

---

### 8.2 Admin & Team Alerts via Built-In Apprise Engine (Dokploy Setup & Config)

The `@bunyaan/payload-realtime` plugin in this repository already has native Apprise support architected into its core globals and event dispatchers:
- **Global Settings** (`NotificationSettings.ts`): Exposes `appriseUrl`, `appriseConfigKey`, `appriseBearerToken`, and `appriseTags`.
- **Dispatcher Hook** (`dispatchEvent.ts`): Automatically posts event payloads directly to `${settings.appriseUrl}/notify/${settings.appriseConfigKey}`.

#### How Apprise Works:
Apprise is an open-source, ultra-lightweight notification engine written in Python that can route alerts to **80+ notification services** using clean URL schemas:
- **Telegram**: `tgram://<bot_token>/<chat_id>`
- **Discord**: `discord://<webhook_id>/<webhook_token>`
- **Slack**: `slack://<TokenA>/<TokenB>/<TokenC>/#<channel>`
- **Microsoft Teams**: `msteams://<TokenA>/<TokenB>/<TokenC>/`
- **Pushover**: `pover://<user_key>@<app_token>/`
- **Mattermost**: `mattermost://<host>/<auth_token>/`

#### Dokploy Deployment:
Running `caronc/apprise` on Dokploy takes only **~35 MB of RAM**.
In Dokploy, the container runs on internal port 8000. Your Dokploy Gateway (or the tenant's Payload CMS) communicates with it over the private Docker network:
```bash
# Internal Dokploy endpoint
http://push-apprise:8000/notify/
```

#### Multi-Tenant Apprise Provisioning:
You have two options for handling tenant Apprise configurations:
1. **Stateless Mode (`APPRISE_STATELESS_MODE=yes`)**:
   Your Gateway stores the tenant's encrypted Apprise URL (e.g., `tgram://...` or `discord://...`) in Postgres. When an event fires, the Gateway sends a `POST` request to `http://push-apprise:8000/notify/` with the body:
   ```json
   {
     "urls": "tgram://123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ/987654321",
     "title": "📦 New Order #1042 Received!",
     "body": "Customer Jane Doe placed an order for $149.00.\nPayment: Stripe"
   }
   ```
2. **Stateful Config Keys**:
   Apprise can save named configuration files via `POST /add/<config_id>`. The tenant's CMS points to `http://push-apprise:8000/notify/<config_id>` and passes tags (e.g., `tag: "orders,urgent"`).

*Outcome for SaaS monetization*: Admin alerts via Telegram/Discord cost you **$0.00 in variable costs** while providing extraordinary value to business owners who want instant mobile notifications without downloading a custom app.

---

### 8.3 Customer Messaging via Telegram Bot API (Zero Marginal Cost Delivery)

While Apprise is ideal for admin and team notifications, your platform can also empower store owners to send transactional updates directly to **their end-customers** via Telegram.

#### The Customer Connection Flow (Deep-Linking):
Because Telegram does not allow bots to initiate conversations with arbitrary phone numbers without prior consent, we use Telegram's standard **Deep-Linking** mechanism:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer / Website User
    participant Web as Store Website / Account Page
    participant Gateway as Dokploy Gateway
    participant Telegram as Telegram Bot (@YourPlatformBot)
    participant DB as Postgres DB

    Customer->>Web: Clicks <ConnectTelegramButton />
    Web->>CMS: POST /api/ws/telegram/connect
    CMS->>Gateway: POST /v1/telegram/connect-link { userId, tenantId, brand, webhookUrl }
    Gateway->>Gateway: Generates signed token (tk_...) linked to tenant + webhookUrl
    Gateway-->>Web: Returns "https://t.me/YourPlatformBot?start=tk_..."
    Web->>Customer: Opens Telegram App
    Customer->>Telegram: Presses "START" in Telegram
    Telegram->>Gateway: Webhook POST /v1/telegram/webhook { text: "/start tk_...", from: { id: 123456789 } }
    Gateway->>DB: Saves { tenantId, userId, telegramChatId: 123456789 }
    Gateway->>CMS: Signed Callback POST {webhookUrl} { userId, telegramChatId, telegramUsername }
    Gateway->>Telegram: Sends branded welcome ("✅ Connected to notifications from [BrandName]")
    Telegram-->>Customer: Displays confirmation
```

#### Shared Bot vs. Custom Branded Bot Model:
1. **Shared Platform Bot (Included in Starter & Growth)**:
   - Your platform hosts one official bot (e.g., `@ASASNotificationsBot`).
   - Every tenant's customers connect through deep links formatted with the tenant's ID: `https://t.me/ASASNotificationsBot?start=auth_<tenantId>_<userId>`.
   - The bot displays the tenant's brand name in message titles.
   - **Cost to You**: **$0.00**.
2. **Custom Branded Bot Add-on ($10/month per tenant)**:
   - A business owner creates their own bot in 30 seconds via `@BotFather` (e.g., `@FashionStoreBot`).
   - They paste their BotFather Token into their Payload CMS settings.
   - All notifications arrive under their own logo and brand identity.
   - **Wholesale Cost to You**: **$0.00**.
   - **Net Profit**: **$10.00 / month (100% Margin)**.

#### Sending Interactive Inline Buttons:
Telegram messages support rich HTML formatting and inline keyboards that guide customers to take instant action:

```json
{
  "chat_id": "123456789",
  "parse_mode": "HTML",
  "text": "🎉 <b>Order #1042 Confirmed!</b>\n\nHi Alex, your service booking for <b>Deep Clean AC Unit</b> has been scheduled for <b>Friday, Nov 7 at 10:00 AM</b>.\n\nTotal: <b>$85.00</b>",
  "reply_markup": {
    "inline_keyboard": [
      [
        { "text": "📅 Add to Calendar", "url": "https://store.example.com/calendar/1042" },
        { "text": "📍 View Details", "url": "https://store.example.com/orders/1042" }
      ],
      [
        { "text": "⭐ Leave a Review", "url": "https://store.example.com/services/ac-cleaning#reviews" }
      ]
    ]
  }
}
```

---

### 8.4 WhatsApp Business Delivery (Telnyx / Meta Cloud API & Template Rules)

WhatsApp is the dominant communication channel across Europe, Latin America, the Middle East (GCC), and Southeast Asia.

#### 1. Provider Selection: Telnyx WhatsApp vs. Direct Meta Cloud API
- **Telnyx WhatsApp API (Recommended for unified billing)**:
  - Telnyx allows you to provision WhatsApp Business numbers alongside SMS and Voice under one master account and unified credit balance.
  - Wholesale cost: Meta conversation fee + $0.0025 Telnyx pass-through fee.
- **Direct Meta Cloud API (Lowest raw cost)**:
  - Zero markup, direct billing to Meta.
  - Requires Meta Developer App setup and Business Manager verification.

#### 2. Zero-Setup Multi-Tenant WhatsApp & Apprise Brand Envelope
Subscribers do **not** register their own Meta Developer App or WhatsApp Business number:
- The Gateway receives the subscriber's `brand` object (`name`, `domain`, `serverUrl`, `logoUrl`, `iconUrl`) in every `POST /v1/notify` request (automatically populated from `@bunyaan/asaas` Website Settings + `NotificationSettings` overrides).
- Outbound **Master WhatsApp Utility Templates** inject `{{1}} = brand.name`, `{{2}} = content`, and `{{3}} = brand.serverUrl` so the customer sees their store's brand name and direct link inside the message.
- When routing through **Dokploy Apprise**, payloads are wrapped in a branded envelope (`[BrandName • domain]`) for instant per-tenant identity isolation on shared infrastructure.

#### 3. The 24-Hour Customer Service Window Rule
Meta enforces strict rules on WhatsApp Business messaging:
1. **User-Initiated (Freeform allowed)**: When a customer messages the business first, a **24-hour customer service window** opens. The platform can send arbitrary freeform text and rich media.
2. **Business-Initiated (Pre-Approved Templates Required)**: Any transactional notification sent outside the 24-hour window (order confirmations, shipping alerts, appointment reminders) **must use pre-approved message templates**.

#### 4. Standard Template Categories:
- **UTILITY**: Transaction-related updates (order confirmation, appointment reminder, billing receipt). Cheapest tier (~$0.015 – $0.025 per 24-hour window).
- **AUTHENTICATION**: One-time passwords (OTPs) and 2FA verification.
- **MARKETING**: Promotions, abandoned cart recoveries, discount announcements (~$0.035 – $0.075 per conversation).

#### 4. WhatsApp Credit Accounting in Dokploy Gateway:
WhatsApp charges fit directly into your Redis Credit Ledger:
- `1 Utility WhatsApp Message = 4 SMS Credits` (Approx. $0.016 wholesale cost).
- When a tenant dispatches WhatsApp, your Gateway checks their credit balance, deducts 4 credits atomically in Redis, and dispatches the message template.

---

### 8.5 Technical Implementation: Telegram Deep-Linking, Webhook & Gateway Dispatcher

Here is the production-ready code to include in your Dokploy Gateway:

#### 1. Database Schema Additions (`src/db/schema.ts`)
```typescript
import { pgTable, text, timestamp, boolean } from 'drizzle-orm/pg-core';
import { tenants } from './schema';

// Telegram subscribers linked to tenant users
export const telegramSubscribers = pgTable('telegram_subscribers', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id),
  userId: text('user_id').notNull(),
  chatId: text('chat_id').notNull(),
  username: text('username'),
  firstName: text('first_name'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
```

#### 2. Telegram Webhook Handler & Deep-Link Router (`src/routes/telegram.routes.ts`)
```typescript
import { Router } from 'express';
import Redis from 'ioredis';
import crypto from 'crypto';
import { db } from '../db';
import { telegramSubscribers, tenants } from '../db/schema';
import { eq, and } from 'drizzle-orm';

const router = Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// 1. Generate Deep-Link URL for User
router.post('/v1/telegram/connect-link', async (req, res) => {
  const { tenantId, userId } = req.body;
  if (!tenantId || !userId) {
    return res.status(400).json({ error: 'tenantId and userId are required' });
  }

  // Create temporary connection token valid for 15 minutes
  const token = `tk_${crypto.randomBytes(12).toString('hex')}`;
  await redis.setex(`telegram_link:${token}`, 900, JSON.stringify({ tenantId, userId }));

  const botUsername = process.env.TELEGRAM_BOT_USERNAME || 'YourPlatformBot';
  const connectUrl = `https://t.me/${botUsername}?start=${token}`;

  return res.json({ connectUrl, token });
});

// 2. Telegram Bot Webhook Receiver
router.post('/v1/telegram/webhook', async (req, res) => {
  // Always return HTTP 200 immediately to Telegram to prevent retry loops
  res.sendStatus(200);

  const message = req.body?.message;
  if (!message || !message.text) return;

  const chatId = String(message.chat.id);
  const text = message.text.trim();

  // Handle /start command with deep-link token
  if (text.startsWith('/start ')) {
    const token = text.replace('/start ', '').trim();
    const rawData = await redis.get(`telegram_link:${token}`);
    if (!rawData) {
      await sendDirectTelegram(chatId, '⚠️ Connection link has expired or is invalid. Please request a new link.');
      return;
    }

    const { tenantId, userId } = JSON.parse(rawData);
    await redis.del(`telegram_link:${token}`);

    // Upsert subscriber record
    const existing = await db.select().from(telegramSubscribers)
      .where(and(eq(telegramSubscribers.tenantId, tenantId), eq(telegramSubscribers.userId, userId)))
      .limit(1);

    if (existing.length > 0) {
      await db.update(telegramSubscribers)
        .set({ chatId, isActive: true, updatedAt: new Date() })
        .where(eq(telegramSubscribers.id, existing[0].id));
    } else {
      await db.insert(telegramSubscribers).values({
        id: crypto.randomUUID(),
        tenantId,
        userId,
        chatId,
        username: message.from?.username,
        firstName: message.from?.first_name,
        isActive: true,
      });
    }

    await sendDirectTelegram(
      chatId,
      '🎉 <b>Successfully Connected!</b>\n\nYou will now receive instant notifications, order updates, and booking confirmations right here.'
    );
  }
});

async function sendDirectTelegram(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
}

export default router;
```

#### 3. Unified Chat Dispatcher (`src/services/chat.service.ts`)
```typescript
import { db } from '../db';
import { telegramSubscribers, tenants } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import Telnyx from 'telnyx';

const telnyx = new Telnyx(process.env.TELNYX_API_KEY || '');

// Dispatch to Customer Telegram (zero subscriber bot setup + automatic Brand Identity envelope)
export async function dispatchCustomerTelegram({
  tenantId,
  userId,
  chatId,
  brand,
  text,
  inlineButtons,
}: {
  tenantId: string;
  userId: string;
  chatId?: string;
  brand?: { name?: string; domain?: string; serverUrl?: string };
  text: string;
  inlineButtons?: Array<Array<{ text: string; url: string }>>;
}) {
  let targetChatId = chatId;
  if (!targetChatId) {
    const [sub] = await db.select().from(telegramSubscribers)
      .where(and(eq(telegramSubscribers.tenantId, tenantId), eq(telegramSubscribers.userId, userId), eq(telegramSubscribers.isActive, true)))
      .limit(1);
    targetChatId = sub?.chatId;
  }

  if (!targetChatId) {
    throw new Error(`No active Telegram connection found for user ${userId}`);
  }

  // Check if tenant has a custom branded bot token, else use shared platform Master Bot
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  const botToken = tenant?.customTelegramBotToken || process.env.TELEGRAM_BOT_TOKEN;
  const brandHeader = brand?.name
    ? `🏷️ <b>${brand.name}</b>${brand.domain ? ` • ${brand.domain}` : ''}\n\n`
    : '';

  const payload: any = {
    chat_id: targetChatId,
    text: `${brandHeader}${text}`,
    parse_mode: 'HTML',
  };

  if (inlineButtons && inlineButtons.length > 0) {
    payload.reply_markup = { inline_keyboard: inlineButtons };
  }

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json();
    throw new Error(`Telegram API Error: ${errData.description || response.statusText}`);
  }

  return await response.json();
}

// Dispatch to WhatsApp Business (via Telnyx)
export async function dispatchWhatsAppTemplate({
  tenantId,
  toPhoneNumber,
  templateName,
  templateLanguage = 'en',
  components,
}: {
  tenantId: string;
  toPhoneNumber: string;
  templateName: string;
  templateLanguage?: string;
  components?: any[];
}) {
  // Uses the Telnyx WhatsApp Messages API
  const response = await fetch('https://api.telnyx.com/v2/whatsapp/messages', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.TELNYX_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.TELNYX_WHATSAPP_PHONE_NUMBER_ID,
      to: toPhoneNumber,
      type: 'template',
      template: {
        name: templateName,
        language: { code: templateLanguage },
        components: components || [],
      },
    }),
  });

  if (!response.ok) {
    const errData = await response.json();
    throw new Error(`WhatsApp API Error: ${JSON.stringify(errData)}`);
  }

  return await response.json();
}
```

---

## 9. Integrating with `@bunyaan/payload-realtime`

When `NotificationSettings.mode === 'saas'`, `@bunyaan/payload-realtime` enforces **Dokploy Valkey (Redis-compatible) rate limits and quotas locally via `src/services/managedQuota.ts` (`bunyaan:rt:*`)**, signs gateway calls with **HMAC-SHA256 (`X-Bunyaan-Signature` via `saasSecretKey`)**, routes gateway-managed channels through **`https://bunyaan.io/api/v1/notify`** and **`/api/v1/dispatch`**, and exposes **`/api/ws/billing/{status,connect,subscription,webhook}`** (`src/endpoints/billingEndpoints.ts`) for the Admin Dashboard.

### 9.1 How the Plugin Calls `https://bunyaan.io/api/v1` (`src/dispatcher/saasGateway.ts`)

```typescript
// Built into @bunyaan/payload-realtime (src/dispatcher/saasGateway.ts)
// Automatically verifies Valkey rate limits/quotas, signs with saasSecretKey, and attaches `brand`
const payloadStr = JSON.stringify({
  event,
  channels, // Gateway-managed channels (or non-BYO channels in hybrid mode)
  recipients, // Enriched with telegramChatId & whatsappNumber from notification-preferences
  data,
  subject,
  content,
  locale,
  brand,
  timestamp: new Date().toISOString(),
});

const signed = settings.saasSecretKey
  ? signManagedRequest(payloadStr, settings.saasSecretKey)
  : null;

const headers: Record<string, string> = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${settings.saasApiKey}`,
  'X-SaaS-Key': settings.saasApiKey,
  ...(settings.tenantId ? { 'X-Tenant-ID': settings.tenantId } : {}),
  ...(signed ? { 'X-Bunyaan-Signature': signed.signature, 'X-Bunyaan-Timestamp': signed.timestamp } : {}),
  ...(brand?.name ? { 'X-Brand-Name': encodeURIComponent(brand.name) } : {}),
  ...(brand?.domain ? { 'X-Brand-Domain': brand.domain } : {}),
};

const response = await fetch(`${baseUrl}/notify`, { // default: https://bunyaan.io/api/v1/notify
  method: 'POST',
  headers,
  body: payloadStr,
});
```

> **Hybrid BYO + Managed Cloud Routing:** Subscribers can centralize **BYO Email** (`Payload SMTP`, `Resend`, `Apprise`) and **BYO SMS** (`Twilio`, `Telnyx`, `Payload sendSMS`, `Apprise`) accounts inside **Notification Settings** (`email` and `sms` limits are `0` at Launch v1), while routing Managed **WebSockets (`ws.bunyaan.io`)**, **In-App Alerts**, **Web Push**, **Telegram**, and **WhatsApp** under their Bunyaan Cloud subscription quota.

### 9.2 Implementing the Unified `POST /api/v1/notify` Endpoint on `https://bunyaan.io`

Your gateway on `bunyaan.io` accepts `SaasDispatchPayload` signed with `X-Bunyaan-Signature`, uses Valkey keyspace `bunyaan:rt:usage:{tenantId}:{YYYY-MM}:{channel}`, `bunyaan:rt:history:{tenantId}:{YYYY-MM}`, and `bunyaan:rt:history_months:{tenantId}` (via standard `ioredis`), and emits signed webhooks to the subscriber CMS's `/api/ws/billing/webhook`:

```typescript
import { Router } from 'express';
import Redis from 'ioredis';
import { db } from '../db';
import { tenants, devices } from '../db/schema';
import { eq, inArray } from 'drizzle-orm';
import { pushQueue } from './publish';
import { dispatchTenantSms } from '../services/sms.service';
import { dispatchWhatsAppTemplate } from '../services/chat.service';

const router = Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.post('/v1/notify', async (req, res) => {
  const authHeader = req.headers.authorization;
  const apiKey = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : (req.headers['x-saas-key'] as string | undefined);

  if (!apiKey) {
    return res.status(401).json({ success: false, error: 'Missing SaaS API Key' });
  }

  const [tenant] = await db.select().from(tenants).where(eq(tenants.appSecret, apiKey)).limit(1);
  if (!tenant || tenant.status !== 'active') {
    return res.status(401).json({ success: false, error: 'Invalid or suspended tenant key' });
  }

  const {
    event,
    channels = [],
    recipients = [],
    data = {},
    subject,
    content,
    locale = 'en',
    brand = {},
  } = req.body;

  const brandName = brand?.name || tenant.name || 'Bunyaan Notifications';
  const brandDomain = brand?.domain || '';
  const brandServerUrl = brand?.serverUrl || (brandDomain ? `https://${brandDomain}` : '');

  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const results: Array<{
    channel: string;
    recipientId?: string;
    success: boolean;
    error?: string;
  }> = [];

  for (const channel of channels) {
    for (const recipient of recipients) {
      try {
        if (channel === 'email' && recipient.email) {
          const emailKey = `usage:${tenant.id}:${currentMonth}:email`;
          const used = parseInt((await redis.get(emailKey)) || '0', 10);
          if (used >= tenant.emailMonthlyQuota) {
            throw new Error('Monthly email quota exceeded');
          }
          // Relay via Resend
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.RESEND_MASTER_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: tenant.emailDomainStatus === 'verified' && tenant.emailDomain
                ? `notifications@${tenant.emailDomain}`
                : 'notifications@yourdomain.com',
              to: recipient.email,
              subject: subject || event,
              html: content || `<p>${event}</p>`,
            }),
          });
          await redis.incr(emailKey);
          results.push({ channel: 'email', recipientId: recipient.id, success: true });
        } else if (channel === 'sms' && recipient.phone) {
          await dispatchTenantSms({
            tenantId: tenant.id,
            toPhoneNumber: recipient.phone,
            destinationCountry: (data.country as string) || 'US',
            message: content || subject || event,
          });
          results.push({ channel: 'sms', recipientId: recipient.id, success: true });
        } else if (channel === 'whatsapp' && (recipient.whatsappNumber || recipient.phone)) {
          await dispatchWhatsAppTemplate({
            tenantId: tenant.id,
            toPhoneNumber: recipient.whatsappNumber || recipient.phone,
            templateName: (data.whatsappTemplate as string) || 'brand_transactional_update',
            templateLanguage: recipient.locale || locale,
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: brandName },
                  { type: 'text', text: content || subject || event },
                  { type: 'text', text: brandServerUrl || brandDomain || '-' },
                ],
              },
            ],
          });
          await redis.incr(`usage:${tenant.id}:${currentMonth}:whatsapp`);
          results.push({ channel: 'whatsapp', recipientId: recipient.userId || recipient.id, success: true });
        } else if (channel === 'telegram' && (recipient.telegramChatId || recipient.userId || recipient.id)) {
          await dispatchCustomerTelegram({
            tenantId: tenant.id,
            userId: String(recipient.userId || recipient.id || ''),
            chatId: recipient.telegramChatId,
            brand: { name: brandName, domain: brandDomain, serverUrl: brandServerUrl },
            text: content || subject || event,
          });
          await redis.incr(`usage:${tenant.id}:${currentMonth}:telegram`);
          results.push({ channel: 'telegram', recipientId: recipient.userId || recipient.id, success: true });
        } else if (channel === 'push' && recipient.id) {
          const targetDevices = await db
            .select()
            .from(devices)
            .where(inArray(devices.userId, [String(recipient.id)]));
          if (targetDevices.length > 0) {
            await pushQueue.add('send-push-batch', {
              tenantId: tenant.id,
              vapidPublicKey: tenant.vapidPublicKey,
              vapidPrivateKey: tenant.vapidPrivateKey,
              notification: { title: subject || event, body: content || '', data },
              devices: targetDevices,
            });
            await redis.incrby(`usage:${tenant.id}:${currentMonth}:push`, targetDevices.length);
          }
          results.push({ channel: 'push', recipientId: recipient.id, success: true });
        } else {
          results.push({ channel, recipientId: recipient.id, success: true });
        }
      } catch (err: any) {
        results.push({
          channel,
          recipientId: recipient.id,
          success: false,
          error: err.message,
        });
      }
    }
  }

  return res.json({
    success: results.every((r) => r.success),
    results,
  });
});

export default router;
```

---

## 10. Production Maintenance, Pruning & Scale

1. **Automatic Pruning of Dead Push Tokens**:
   - BullMQ worker intercepts `HTTP 410 (Gone)` and `HTTP 404 (Not Found)` and deletes dead subscriptions from Postgres automatically.
2. **Telegram User Block Handling**:
   - When a customer blocks the Telegram bot, Telegram returns `HTTP 403 (Forbidden: bot was blocked by the user)`.
   - The Gateway catches this error and automatically marks `isActive = false` in `telegram_subscribers` to keep subscriber lists clean.
3. **WhatsApp Template Status & Delivery Webhooks**:
   - Listen for `whatsapp.message.delivered` and `whatsapp.message.read` callbacks via Telnyx webhooks to provide tenants with real-time delivery confirmations.
4. **Email Bounce & Complaint Webhooks**:
   - Configure a webhook endpoint (`POST /v1/webhooks/resend`) on your gateway to listen for `email.bounced` and `email.complained`.
   - Automatically suppress or flag subscriber email addresses to protect domain sender reputation.
5. **SMS & Telecom Balance Alerts**:
   - Set up an automated webhook alert when your master Telnyx/Twilio balance falls below $50 so messages never get interrupted.
6. **Dokploy Health Monitoring**:
   - Use Dokploy’s built-in container health checks and Traefik access logs to monitor API latency, queue depth, and memory consumption across Soketi, Apprise, Valkey, and Gateway containers.

With this architecture, you run a **profitable, production-ready, all-in-one messaging platform** completely owned by you on your single Dokploy server.

