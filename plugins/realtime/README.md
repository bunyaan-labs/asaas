# @bunyaan/payload-realtime

[![npm version](https://img.shields.io/npm/v/@bunyaan/payload-realtime.svg)](https://www.npmjs.com/package/@bunyaan/payload-realtime)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Payload CMS 3.x](https://img.shields.io/badge/Payload%20CMS-3.x-blue.svg)](https://payloadcms.com)
[![Next.js 16](https://img.shields.io/badge/Next.js-16%20App%20Router-black.svg)](https://nextjs.org)

A stateless, production-grade, zero-blocking omnichannel and real-time notification engine for **Payload CMS 3.x** and **Next.js 16 (App Router)**.

Dispatch real-time WebSocket events, Web Push notifications, transactional emails with CSS inlining, SMS alerts, and chat messages (Telegram, WhatsApp, Slack, Discord) — using either a managed SaaS gateway or a self-hosted Soketi/Sockudo + Apprise stack.

---

## Table of Contents

- [Features](#features)
- [Code Architecture](#code-architecture)
  - [System Topology](#system-topology)
  - [Server Execution Pipeline & Zero-Blocking Guarantee](#server-execution-pipeline--zero-blocking-guarantee)
  - [Frontend Client Decoupling & Tree-Shaking](#frontend-client-decoupling--tree-shaking)
  - [Request-Safe Runtime Configuration](#request-safe-runtime-configuration)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Recipient Targeting (Email, SMS, WhatsApp, Telegram, Push & Alerts)](#recipient-targeting-email-sms-whatsapp-telegram-push--alerts)
- [In-App Real-Time Notifications](#in-app-real-time-notifications)
  - [Automatic Collection Hooks](#automatic-collection-hooks)
  - [Programmatic Omnichannel Dispatch (`sendNotification` & `notify`)](#programmatic-omnichannel-dispatch-sendnotification--notify)
  - [Frontend Provider & Subscription Hooks](#frontend-provider--subscription-hooks)
  - [Admin Panel Live Toasts & Header Notification Bell](#admin-panel-live-toasts--header-notification-bell)
  - [Persistent In-App Alerts & Notification Bell](#persistent-in-app-alerts--notification-bell)
  - [Collaborative Presence & Typing Indicators](#collaborative-presence--typing-indicators)
- [Push Notifications](#push-notifications)
  - [Native Web Push vs. Apprise Push](#native-web-push-vs-apprise-push)
  - [Native Web Push Setup (PWA & Desktop Browsers)](#native-web-push-setup-pwa--desktop-browsers)
  - [Apprise Push Routing (Pushover, Gotify, ntfy)](#apprise-push-routing-pushover-gotify-ntfy)
- [Email Notifications](#email-notifications)
  - [1. Provider Routing (Payload Adapter, BYO Resend, Apprise & SaaS)](#1-provider-routing-payload-adapter-byo-resend-apprise--saas)
  - [2. Configuring the Payload Email Adapter & Credentials (.env)](#2-configuring-the-payload-email-adapter--credentials-env)
  - [3. Admin Panel Runtime Overrides (NotificationSettings Global)](#3-admin-panel-runtime-overrides-notificationsettings-global)
  - [Unified notify() & sendNotification() Email Dispatch](#unified-notify--sendnotification-email-dispatch)
  - [Role-Based Admin Targeting & isAdmin Callback](#role-based-admin-targeting--isadmin-callback)
  - [Transactional Presets (Orders, Bookings, Refunds)](#transactional-presets-orders-bookings-refunds)
  - [Direct Email Dispatcher](#direct-email-dispatcher)
- [Email Templates & Custom Branding](#email-templates--custom-branding)
  - [Template Compilation Engine (EJS + Juice)](#template-compilation-engine-ejs--juice)
  - [Automatic Brand Identity Resolution from CMS](#automatic-brand-identity-resolution-from-cms)
  - [Method 1: Custom EJS Template File](#method-1-custom-ejs-template-file)
  - [Method 2: Custom Render Function (React-Email / JSX)](#method-2-custom-render-function-react-email--jsx)
  - [Method 3: Per-Dispatch Template Overrides](#method-3-per-dispatch-template-overrides)
- [WhatsApp & Telegram Notifications](#whatsapp--telegram-notifications)
  - [Zero-Setup Managed SaaS Mode (Master Telegram Bot & WhatsApp Hub)](#zero-setup-managed-saas-mode-master-telegram-bot--whatsapp-hub)
  - [One-Click User Telegram Linking (`<ConnectTelegramButton />`)](#one-click-user-telegram-linking-connecttelegrambutton-)
  - [Telegram via Apprise (Self-Hosted)](#telegram-via-apprise-self-hosted)
  - [WhatsApp via Apprise (Self-Hosted Twilio & Green API)](#whatsapp-via-apprise-self-hosted-twilio--green-api)
  - [Custom Direct Dispatcher in Payload Hooks](#custom-direct-dispatcher-in-payload-hooks)
- [SMS Notifications](#sms-notifications)
  - [Provider Routing (Twilio, Telnyx, Payload sendSMS, Apprise & SaaS)](#provider-routing-twilio-telnyx-payload-sendsms-apprise--saas)
  - [Native SMS via Payload (Twilio Adapter)](#native-sms-via-payload-twilio-adapter)
  - [Self-Hosted SMS via Apprise](#self-hosted-sms-via-apprise)
  - [Unified SMS Dispatch Examples](#unified-sms-dispatch-examples)
- [Connecting to Remote Socket Server (Soketi / Pusher)](#connecting-to-remote-socket-server-soketi--pusher)
  - [What is Soketi?](#what-is-soketi)
  - [Docker Compose Deployment for Soketi](#docker-compose-deployment-for-soketi)
  - [Payload Server Configuration & HMAC Signing](#payload-server-configuration--hmac-signing)
  - [Frontend Client Connection](#frontend-client-connection)
  - [Private & Presence Channel Authentication](#private--presence-channel-authentication)
  - [Webhook Ingestion & Audit Logging](#webhook-ingestion--audit-logging)
- [Connecting to Remote Instance of Apprise](#connecting-to-remote-instance-of-apprise)
  - [What is Apprise?](#what-is-apprise)
  - [Docker Compose Deployment for Apprise](#docker-compose-deployment-for-apprise)
  - [Multi-Service Configuration (apprise.yml)](#multi-service-configuration-appriseyml)
  - [Connecting Payload CMS to Apprise](#connecting-payload-cms-to-apprise)
  - [Tag-Based Multi-Channel Routing](#tag-based-multi-channel-routing)
- [Managed Cloud, Billing Portal & Usage Analytics](#managed-cloud-billing-portal--usage-analytics)
- [Plugin Options Reference](#plugin-options-reference)
- [Built-In REST Endpoints](#built-in-rest-endpoints)
- [User Preferences & Audit Trail](#user-preferences--audit-trail)
- [Subpath Exports](#subpath-exports)
- [Documentation & Architecture Guides](#documentation--architecture-guides)
- [License](#license)

---

## Features

- ⚡ **Zero-Setup Managed SaaS & Hybrid Mode**: Auto-enrolls Free Tier SaaS credentials in `onInit`, auto-generates browser Web Push VAPID keys if missing, proxies `/api/ws/auth` to the SaaS Gateway, and enables hybrid BYO Email/SMS alongside managed Sockets, Push, Telegram, and WhatsApp.
- 🏷️ **Automatic Subscriber Brand Identity**: `resolveBrandIdentity()` inherits `brandName`, `NEXT_PUBLIC_SERVER_URL`, `domain`, `logoUrl`, `iconUrl`, and `contactEmail` from `@bunyaan/asaas` Website Settings (or a custom `siteInfoResolver`) plus `NotificationSettings` Brand Identity Overrides, branding emails, push icons, Apprise headers, and SaaS Gateway payloads.
- ⚡ **Zero-Blocking Architecture**: All collection hooks and dispatches execute fire-and-forget. Slow gateways, rate limits, or offline remote servers never block Payload database writes.
- 📡 **WebSockets & Real-Time Feeds**: Pusher-compatible WebSocket dispatching on `create`, `update`, `delete`, with connection monitoring, `getNotificationClientConfigAction()`, and automatic reconnects.
- 🔔 **Omnichannel Engine**: One unified `notify()` API routes to WebSockets, In-App Alerts, Web Push, Email, SMS, WhatsApp, Telegram, and Database audit logs.
- 🤖 **Zero-Setup Telegram & WhatsApp**: Subscribers never create Telegram bots or WhatsApp Business apps. Built-in `<ConnectTelegramButton />` + `useTelegramConnection()` deep-links end users to the centralized Master Bot and persists `telegramChatId` automatically.
- 🔑 **Bring-Your-Own (BYO) Email & SMS Hub**: Centralize **Payload SMTP/Adapter**, **Resend HTTP API**, **Twilio REST API**, **Telnyx v2 API**, **Payload `sendSMS`**, **Apprise**, or **Managed SaaS** inside `NotificationSettings`.
- ✉️ **Branded Transactional Emails**: EJS templates with automated CSS inlining via `juice`, dark mode support, and CMS branding resolution.
- 👥 **Presence & Typing Indicators**: React hooks (`usePresence()`, `useTypingIndicator()`) operating entirely over WebSockets with zero database load.
- ⚙️ **User Notification Preferences**: Auto-injected `notification-preferences` collection supporting per-user, per-event channel opt-ins, quiet hours, `telegramChatId`, and `whatsappNumber`.
- 📈 **Usage & Analytics Admin View**: Dedicated **Usage & Analytics** sidebar view under **Notifications** tracking sent, delivered, failed, and throttled metrics across all 6 channels, live active Soketi connections, 8 time windows (`live`, `today`, `yesterday`, `thisWeek`, `lastWeek`, `thisMonth`, `thisYear`, `overall`), and SVG trend graphs for Managed Cloud subscribers.
- 📊 **Audit Trail**: Read-only `realtime-logs` collection documenting channel traffic and authenticated webhook events.
- 🌐 **i18n & RTL/LTR**: Built-in English and Arabic dictionaries with bidirectional email template layouts.

---

## Code Architecture

The plugin is structured across two distinct execution boundaries, ensuring that database logic remains independent from real-time network operations.

### System Topology

```mermaid
graph TB
    subgraph Server ["Payload CMS Backend (Server Boundary)"]
        Hook["Collection Hook (afterChange / afterDelete)"] --> Dispatch["dispatchEvent() / notify()"]
        Action["Server Action / Business Service"] --> Dispatch
        Dispatch -->|"Read Global Settings"| Settings[("NotificationSettings Global")]
        Dispatch -->|"Fire-and-Forget HTTP"| NetOut["Outbound Dispatcher"]
    end

    subgraph Infrastructure ["Delivery Infrastructure"]
        NetOut -->|"HTTPS POST (HMAC Signed)"| Soketi["Soketi / WebSocket Server (:6001)"]
        NetOut -->|"HTTPS POST (Bearer Token)"| Apprise["Apprise Gateway (:8000)"]
        NetOut -->|"HTTPS POST"| SaaSGateway["Bunyaan Managed SaaS Gateway"]
        NetOut -->|"payload.sendEmail()"| SMTP["SMTP / Resend / Nodemailer"]
        NetOut -->|"payload.sendSMS()"| Twilio["Twilio SMS Gateway"]

        Apprise -->|"Telegram API"| Telegram["Telegram Bot / Channel"]
        Apprise -->|"WhatsApp API"| WhatsApp["WhatsApp Client"]
        Apprise -->|"Webhook / Push"| Pushover["Pushover / Gotify / Slack"]
    end

    subgraph Client ["Consumer Application (Client Boundary)"]
        Provider["<NotificationProvider>"] -->|"WebSocket (pusher-js)"| Soketi
        Provider --> Context["NotificationContext"]
        Context --> HookNotif["useNotifications()"]
        Context --> HookPresence["usePresence()"]
        Context --> HookTyping["useTypingIndicator()"]
        Context --> HookStatus["useConnectionStatus()"]
        AdminToast["AdminLiveToast"] -->|"WebSocket"| Soketi
    end

    style Server fill:#1e293b,stroke:#334155,stroke-width:2px,color:#f8fafc
    style Infrastructure fill:#0f172a,stroke:#38bdf8,stroke-width:2px,color:#f8fafc
    style Client fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#f8fafc
```

### Server Execution Pipeline & Zero-Blocking Guarantee

Every database mutation in Payload must execute with maximum speed and database transaction safety. The plugin guarantees zero-blocking execution:

```mermaid
flowchart TD
    A["Mutation Event (Document Saved / Deleted)"] --> B["Collection Hook Factory"]
    B --> C{"Event Opted-in?"}
    C -->|"No"| D["Return doc (Skip)"]
    C -->|"Yes"| E{"Evaluate condition(doc)?"}
    E -->|"false / throws"| D
    E -->|"true"| F["Execute transform(doc)"]
    F --> G["Resolve Event Name"]
    G --> H["Invoke dispatchEvent(payload, event)"]
    H --> I["payload.findGlobal('notification-settings')"]
    I --> J{"enabled == true?"}
    J -->|"No"| D
    J -->|"Yes"| K["Resolve Targets (Soketi HMAC / Apprise / SaaS)"]
    K --> L["void fetch(target.url, { method: 'POST', body })"]
    L --> M["catch(fetchError) => log in development only"]
    M --> D

    style D fill:#15803d,color:#fff
    style L fill:#0284c7,color:#fff
    style M fill:#b91c1c,color:#fff
```

1. **Fire-and-Forget (`void fetch`)**: Network calls to Soketi, Apprise, or the SaaS gateway are detached from the hook execution using the JavaScript `void` operator. The hook resolves immediately without awaiting the HTTP response.
2. **Double Try-Catch Isolation**: Even if a network socket fails, an endpoint returns 500, or the database global cannot be read, errors are swallowed in production with warnings emitted in development mode.
3. **Stateless Hooks**: Hooks never hold long-lived socket connections. They act strictly as event publishers emitting standard HTTP POST requests.

### Frontend Client Decoupling & Tree-Shaking

To prevent server code (Payload CMS Local API, database drivers, Lexical, Node crypto) from leaking into client bundles:

- Client hooks and providers are published under dedicated subpaths: `@bunyaan/payload-realtime/react` and `@bunyaan/payload-realtime/client`.
- Every client module is built with the `'use client'` directive.
- Frontend bundles only import React and `pusher-js`.

### Request-Safe Runtime Configuration

The plugin avoids module-scoped singletons that cause race conditions in serverless or multi-tenant environments. All configuration options are stored in `payload.config.custom.notificationsPluginOptions` and accessed through request-safe helpers:

```typescript
import {
  getNotificationsConfig,
  getUsersCollectionFromPayload,
  getSettingsGlobalFromPayload,
  getEventRegistryFromPayload,
} from '@bunyaan/payload-realtime'

// Inside any Server Action, Route Handler, or Payload Hook
export async function myAction(payload: Payload) {
  const config = getNotificationsConfig(payload)
  const usersSlug = getUsersCollectionFromPayload(payload)
  const registry = getEventRegistryFromPayload(payload)
}
```

---

## Installation

```bash
pnpm add @bunyaan/payload-realtime pusher-js
# or
npm install @bunyaan/payload-realtime pusher-js
```

### Peer Dependencies

- `payload@^3.97.0`, `@payloadcms/next@^3.97.0`, `@payloadcms/ui@^3.97.0`, `next@^16.5.3`, `react@^19.3.1`, `react-dom@^19.3.1`

---

## Quick Start

### 1. Register the Plugin Standalone in Any Payload CMS Project

`@bunyaan/payload-realtime` is completely standalone — it has **zero dependency on Asaas** and works in any Payload CMS 3.x + Next.js App Router project.

When added to `payload.config.ts`, the plugin automatically:

- Registers collections & globals under the **Notifications** (`الإشعارات`) sidebar group:
  - **Notification Settings** (`/admin/globals/notification-settings`) — defaults to **Self-Hosted (`self-hosted`)** for Email/SMS/Soketi/Apprise/Web Push, or switch to **Managed Cloud (`saas` — Early Access)** to manage keys/tiers.
  - **Usage & Analytics** (`/admin/globals/notification-analytics` and `/admin/usage-analytics`) — real-time & historical analytics dashboard (enabled for Managed Cloud subscribers).
  - **Alerts** (`alerts` + `/admin/my-alerts`), **Notification Preferences** (`notification-preferences`), **Realtime Logs** (`realtime-logs`), and behind-the-scenes **Push Subscriptions** (`push-subscriptions`).
- Injects **NotificationBellAction** (live header bell + toast notifications) in the Admin top bar.
- Auto-generates a Web Push VAPID keypair during `onInit` if none exists (and only attempts Free Tier Managed Cloud auto-enrollment when `mode === 'saas'` without keys).

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload'
import { realtimePlugin } from '@bunyaan/payload-realtime'

export default buildConfig({
  // Required in Payload 3 so Payload resolves '@bunyaan/payload-realtime/*'
  // when you run `payload generate:importmap`
  plugins: [
    realtimePlugin({
      // Match your auth collection slug (default: 'users')
      usersCollection: 'users',

      // Optional: customize who counts as a notification admin (default: role includes 'admin')
      isAdmin: (user: any) => user?.role === 'admin' || user?.roles?.includes('admin'),

      // Optional: resolve brand identity for emails, push icons, Telegram & WhatsApp messages
      siteInfoResolver: async () => ({
        brandName: 'Acme Store',
        siteName: 'Acme Store',
        serverUrl: process.env.NEXT_PUBLIC_SERVER_URL || 'https://acme.example.com',
        logoUrl: 'https://acme.example.com/logo.png',
        iconUrl: 'https://acme.example.com/icon-192.png',
        contactEmail: 'support@acme.example.com',
      }),

      // Register templates for your application's events & channels
      templates: {
        ORDER_PAID: {
          category: 'orders',
          email: ({ data }) => ({
            subject: `Order #${data?.orderRef} Confirmed`,
            content: `<p>Thank you for your order of ${data?.total}.</p>`,
            cta: { url: `/orders/${data?.id}`, buttonLabel: 'View Order' },
          }),
          sms: ({ data }) => `Order #${data?.orderRef} is confirmed!`,
          push: ({ data }) => ({
            title: 'Order Confirmed',
            body: `Order #${data?.orderRef} is now being prepared.`,
            url: `/orders/${data?.id}`,
          }),
          whatsapp: ({ data }) => `Hi! Your order #${data?.orderRef} is confirmed.`,
          telegram: ({ data }) => `New Order #${data?.orderRef} (${data?.total})`,
          realtime: { title: 'Order Paid', body: 'A new order was completed.' },
        },
      },

      // Attach automatic create/update/delete WebSocket hooks to any Payload collections
      collections: {
        posts: true,
        orders: {
          events: ['create', 'update'],
          condition: ({ doc }) => doc.status === 'paid',
          transform: ({ doc }) => ({ id: doc.id, orderRef: doc.orderRef, total: doc.total }),
        },
      },
    }),
  ],
})
```

> **Admin Import Map**: Because the plugin injects Admin React components (`NotificationBellAction`, `NotificationDashboard`, `AlertsPageViewServer`, `UsageAnalyticsPageView`, etc.), run `pnpm payload generate:importmap` after adding `@bunyaan/payload-realtime` to `payload.config.ts` so Next.js resolves all admin views cleanly.

### 2. Configure Runtime Settings in Admin Panel

Open **Notifications → Notification Settings** in the Payload Admin Panel:

- **Self-Hosted (`self-hosted` — Default, Free & Unlimited)**: Enter your own **Soketi / Sockudo** host & keys, **Apprise URL**, **Telegram Bot Token / Chat ID**, **Resend / SMTP**, **Twilio / Telnyx**, or **VAPID** keys.
- **Managed Cloud (`saas` — Early Access)** _(Zero-Setup)_: Uses centralized **Soketi** (WebSockets), **Web Push**, and **Apprise** (**Telegram** & **WhatsApp**) out of the box, with plan metering & analytics. You can still attach your own **Resend** / **Payload SMTP** for Email and **Twilio** / **Telnyx** for SMS right in the same panel.

### 3. Wrap Frontend in NotificationProvider

You can initialize `<NotificationProvider />` with static environment variables **or** load the active Managed/Self-Hosted WebSocket settings dynamically via `getNotificationClientConfigAction()`:

**Option A — Dynamic Config from Payload Settings (Recommended):**

```tsx
// app/(frontend)/layout.tsx (Server Component)
import { getNotificationClientConfigAction } from '@bunyaan/payload-realtime/actions/alerts'
import { FrontendNotificationsShell } from './FrontendNotificationsShell'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const clientConfig = await getNotificationClientConfigAction()

  return (
    <html lang="en">
      <body>
        <FrontendNotificationsShell clientConfig={clientConfig}>
          {children}
        </FrontendNotificationsShell>
      </body>
    </html>
  )
}
```

```tsx
// app/(frontend)/FrontendNotificationsShell.tsx
'use client'
import { NotificationProvider } from '@bunyaan/payload-realtime/react'
import type { NotificationClientConfig } from '@bunyaan/payload-realtime/actions/alerts'

export function FrontendNotificationsShell({
  clientConfig,
  children,
}: {
  clientConfig: NotificationClientConfig | null
  children: React.ReactNode
}) {
  if (!clientConfig) return <>{children}</>

  return (
    <NotificationProvider
      config={{
        appKey: clientConfig.wsAppKey,
        wsHost: clientConfig.wsHost,
        wsPort: clientConfig.wsPort,
        wssPort: clientConfig.wsPort,
        forceTLS: clientConfig.forceTLS,
        cluster: clientConfig.cluster,
        authEndpoint: clientConfig.authEndpoint,
        disableStats: true,
      }}
    >
      {children}
    </NotificationProvider>
  )
}
```

**Option B — Manual Environment Config:**

```tsx
// app/(frontend)/layout.tsx
import { NotificationProvider } from '@bunyaan/payload-realtime/react'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <NotificationProvider
          config={{
            appKey: process.env.NEXT_PUBLIC_WS_APP_KEY || 'app-key',
            wsHost: process.env.NEXT_PUBLIC_WS_HOST || 'localhost',
            wsPort: 6001,
            forceTLS: false,
            disableStats: true,
            authEndpoint: '/api/ws/auth',
          }}
        >
          {children}
        </NotificationProvider>
      </body>
    </html>
  )
}
```

### 4. Consume in Client Components

```tsx
'use client'
import { useNotifications, useConnectionStatus } from '@bunyaan/payload-realtime/react'

export function LiveOrdersFeed() {
  const status = useConnectionStatus()
  const { messages } = useNotifications<{ id: string; total: number }>({
    channel: 'orders',
    events: ['orders.created', 'orders.updated'],
  })

  return (
    <div className="p-4 border rounded-xl">
      <div className="flex items-center gap-2 mb-4">
        <span
          className={`w-3 h-3 rounded-full ${status === 'connected' ? 'bg-green-500' : 'bg-red-500'}`}
        />
        <span className="font-semibold text-sm">Status: {status}</span>
      </div>

      <div className="space-y-2">
        {messages.map((msg, idx) => (
          <div key={idx} className="p-3 bg-muted rounded-lg text-sm">
            Order #{msg.data.id} updated — Total: ${msg.data.total}
          </div>
        ))}
      </div>
    </div>
  )
}
```

---

## Recipient Targeting (Email, SMS, WhatsApp, Telegram, Push & Alerts)

When calling `notify()` or `sendNotification()`, you tell the plugin **who** should receive the notification using the `recipients` parameter (`RecipientInfo`, shorthand string, array, or `'admins'`).

### How Each Channel Resolves Its Target

| Target Channel                                                 | Field Checked on `RecipientInfo`                             | Fallback & Automatic Enrichment                                                                                                                                                                                                                                         |
| :------------------------------------------------------------- | :----------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Email** (`email`)                                            | `email`                                                      | If omitted and `userId` is passed, fetched automatically from `users.email`.                                                                                                                                                                                            |
| **SMS** (`sms`)                                                | `phone`                                                      | If omitted and `userId` is passed, fetched from `users.phone \|\| users.phoneNumber`.                                                                                                                                                                                   |
| **WhatsApp** (`whatsapp`)                                      | `whatsappNumber` or `phone`                                  | If omitted and `userId` is passed, checks `users.whatsappNumber`, `users.phone \|\| users.phoneNumber`, then `notification-preferences.whatsappNumber`. Falls back to `NotificationSettings.whatsappTargetUrl` (or Apprise tag) when no recipient phone is given.       |
| **Telegram** (`telegram`)                                      | `telegramChatId` (or top-level `notify({ telegramChatId })`) | If omitted and `userId` is passed, checks `users.telegramChatId` and `notification-preferences.telegramChatId` (populated automatically when the user links via `<ConnectTelegramButton />`). Falls back to `NotificationSettings.telegramChatId` / `TELEGRAM_CHAT_ID`. |
| **Web Push** (`push`)                                          | `userId`                                                     | Queries active browser endpoints in `push-subscriptions` matching `user: { in: userIds }`.                                                                                                                                                                              |
| **In-App Alerts** (`alert`) & **Private Sockets** (`realtime`) | `userId`                                                     | Creates persistent `alerts` rows for each `userId` and pushes to `private-user-<userId>` WebSocket channels.                                                                                                                                                            |
| **Apprise Fan-Out** (`apprise`)                                | `appriseUrls`                                                | Optional dynamic Apprise service URLs merged alongside configured `appriseTags`.                                                                                                                                                                                        |

### 1. Pass Explicit Targets (Email, Phone Number, WhatsApp & Telegram ID)

Pass a `RecipientInfo` object (or array of objects) whenever you already have the contact details (for example from a checkout form, guest order, webhook payload, or CRM lead):

```typescript
import { notify } from '@bunyaan/payload-realtime'

await notify({
  payload,
  event: 'ORDER_PAID',
  channels: ['email', 'sms', 'whatsapp', 'telegram'],
  recipients: {
    userId: order.customerId, // Optional: enables Push, In-App Alerts, and DB enrichment
    email: 'customer@example.com', // Target Email address
    phone: '+971501234567', // Target SMS phone number (also fallback for WhatsApp)
    whatsappNumber: '+971501234567', // Explicit WhatsApp number in E.164 format
    telegramChatId: '987654321', // Explicit Telegram numeric chat ID
  },
  data: { orderRef: order.orderRef, total: order.total },
  locale: 'en',
})
```

> **Tip (`telegramChatId` in Managed SaaS vs. Self-Hosted):** Always include `telegramChatId` and `whatsappNumber` (or `phone`) inside `recipients` when sending targeted user notifications so **both** Managed SaaS (`POST /v1/notify`) and Self-Hosted dispatchers receive the exact per-recipient targets.

### 2. Target by Payload User ID (Recommended — Auto-Enrichment & Opt-Outs)

If your recipient is a registered Payload user, just pass their `userId` (either as a string `'user_123'` or `{ userId: 'user_123' }`):

```typescript
await notify({
  payload,
  event: 'ORDER_PAID',
  channels: ['email', 'sms', 'whatsapp', 'telegram', 'push', 'in-app'],
  recipients: [order.userId], // Automatically resolves email, phone, whatsappNumber & telegramChatId
  data: order,
})
```

When a `userId` is provided, `notify()` automatically:

1. Reads the user document from your configured `usersCollection` (`email`, `phone || phoneNumber`, `telegramChatId`, `whatsappNumber`).
2. Reads the user's `notification-preferences` document to fill in linked `telegramChatId` and `whatsappNumber`, check per-event/per-category opt-outs, and enforce quiet hours (unless `critical: true` is passed for security/OTP messages).

### 3. Shorthand Strings (`normalizeRecipient`)

Passing plain strings inside `recipients` (or `recipients: 'user@example.com'`) automatically maps based on format:

- Contains `@` (`'buyer@example.com'`) → `{ email: 'buyer@example.com' }`
- Starts with `+` or is 8+ numeric/phone characters (`'+971501234567'`) → `{ phone: '+971501234567' }` (used for **SMS** & **WhatsApp**)
- Any other string (`'672a1f...'`) → `{ userId: '672a1f...' }` (triggers automatic DB enrichment)

```typescript
await notify({
  payload,
  event: 'OTP_CODE',
  channels: ['email', 'sms', 'whatsapp'],
  recipients: ['buyer@example.com', '+971501234567'],
  critical: true, // Bypass quiet hours / marketing opt-outs
  content: 'Your verification code is 492018.',
})
```

### 4. Broadcast to All Admins (`recipients: 'admins'`)

```typescript
await notify({
  payload,
  event: 'NEW_SUPPORT_TICKET',
  recipients: 'admins',
  channels: ['email', 'realtime', 'alert', 'telegram', 'whatsapp'],
  subject: 'New Support Ticket #402',
  content: 'A customer opened a high-priority ticket.',
})
```

Resolves all users matching `realtimePlugin({ isAdmin })` (or role `'admin'` by default), respects their `notification-preferences`, and dispatches across all requested channels.

### 5. `sendNotification()` Shorthand vs. Direct Channel Functions

If you use `sendNotification(event, channels, options)`, you can pass either `recipients` or the convenience `to` / `phone` / `userId` fields:

```typescript
import {
  sendNotification,
  dispatchEmail,
  dispatchSMS,
  dispatchWhatsApp,
  dispatchTelegram,
  sendEmailNotification,
  sendSMSNotification,
} from '@bunyaan/payload-realtime'

// 1. sendNotification convenience shortcuts (`to` -> email, `phone` -> sms/whatsapp, `userId`)
await sendNotification('ORDER_PAID', ['email', 'sms', 'whatsapp'], {
  to: 'buyer@example.com',
  phone: '+971501234567',
  userId: order.userId, // Also supplies telegramChatId from notification-preferences
  data: order,
  payload,
})

// 2. Or pass full `recipients` when passing explicit telegramChatId / whatsappNumber:
await sendNotification('ORDER_PAID', ['email', 'sms', 'whatsapp', 'telegram'], {
  recipients: [{ email: 'buyer@example.com', phone: '+971501234567', telegramChatId: '987654321' }],
  data: order,
  payload,
})

// 3. Direct single-channel helpers (bypass templates/preferences):
await dispatchEmail({ payload, to: 'buyer@example.com', subject: 'Invoice', html: '<p>Paid</p>' })
await dispatchSMS({ payload, to: '+971501234567', body: 'Your code is 492018' })
await dispatchWhatsApp({
  payload,
  to: '+971501234567',
  title: 'Order Paid',
  body: 'Order #102 confirmed!',
})
await dispatchTelegram({
  payload,
  chatId: '987654321',
  title: 'Order Paid',
  body: 'Order #102 confirmed!',
})

// 4. Template-powered single-channel helpers:
await sendEmailNotification('ORDER_PLACED', 'buyer@example.com', '', payload, { data: order })
await sendSMSNotification('OTP_CODE', '+971501234567', 'Code: 492018', payload)
```

---

## In-App Real-Time Notifications

### Automatic Collection Hooks

Attach automated real-time dispatchers to any collection by specifying hook rules in the plugin options:

```typescript
realtimePlugin({
  collections: {
    orders: {
      events: ['create', 'update'],
      condition: ({ doc, operation }) => {
        // Only broadcast when an order is completed or paid
        return doc.status === 'paid' || doc.status === 'completed'
      },
      transform: ({ doc }) => ({
        id: doc.id,
        reference: doc.reference,
        amount: doc.total,
        itemCount: doc.items?.length || 0,
      }),
      eventName: ({ operation }) => `order.${operation}`, // e.g. "order.create"
    },
  },
})
```

You can also attach hooks manually to individual collection definitions:

```typescript
import { createAfterChangeHook, createAfterDeleteHook } from '@bunyaan/payload-realtime'
import type { CollectionConfig } from 'payload'

export const Invoices: CollectionConfig = {
  slug: 'invoices',
  hooks: {
    afterChange: [
      createAfterChangeHook({
        slug: 'invoices',
        config: {
          events: ['create'],
          transform: ({ doc }) => ({ id: doc.id, total: doc.amount }),
        },
      }),
    ],
    afterDelete: [createAfterDeleteHook({ slug: 'invoices' })],
  },
  fields: [],
}
```

### Programmatic Omnichannel Dispatch (`sendNotification` & `notify`)

Use `sendNotification(event, [channels], options)` from anywhere on your server (Server Actions, hooks, API routes) to send an event across any combination of channels (`email`, `sms`, `realtime`, `socket`, `in-app`, `alert`, `push`, `whatsapp`, `telegram`, `apprise`, `database`):

```typescript
'use server'
import { sendNotification, notify, dispatchRealtime } from '@bunyaan/payload-realtime'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export async function announceOrderPaid(order: {
  id: string
  orderRef: string
  email: string
  phone: string
  userId: string
}) {
  const payload = await getPayload({ config: configPromise })

  // Option A: Primary developer API — event name + array of channels
  await sendNotification(
    'ORDER_PAID',
    ['email', 'sms', 'socket', 'in-app', 'push', 'whatsapp', 'telegram'],
    {
      to: order.email,
      phone: order.phone,
      userId: order.userId,
      data: order,
      locale: 'en',
      payload,
    },
  )

  // Option B: Advanced explicit notify() API
  await notify({
    event: 'PROMOTION_ANNOUNCED',
    channels: ['realtime', 'push'],
    recipients: [order.userId],
    subject: 'Flash Sale Started',
    content: '20% off ends tonight!',
    payload,
  })
}
```

> **Graceful Degradation & Structured Warnings**: All settings for every channel live in the `NotificationSettings` global. If a channel (Email, SMS, Soketi WebSocket, Web Push VAPID, WhatsApp, Telegram, or Apprise) is disabled, missing credentials, or temporarily unreachable, the dispatcher **never throws or blocks your application workflow** — it skips or fails silently and logs an actionable structured warning (`[notifications:<channel>] ...`) in Payload's server logger.

### Frontend Provider & Subscription Hooks

The `useNotifications` hook provides a reactive API to subscribe to channels:

```tsx
'use client'
import { useNotifications } from '@bunyaan/payload-realtime/react'

export function NotificationsDrawer({ currentUserId }: { currentUserId: string }) {
  // Listen to specific events on a public channel
  const { messages: orderAlerts } = useNotifications({
    channel: 'orders',
    events: ['orders.created', 'orders.updated'],
  })

  // Listen to ALL events on a private user channel
  const { messages: userAlerts, clearMessages } = useNotifications({
    channel: `private-user-${currentUserId}`,
    enabled: Boolean(currentUserId),
  })

  return (
    <div>
      <button onClick={clearMessages}>Clear</button>
      {userAlerts.map((msg, i) => (
        <p key={i}>
          {msg.event}: {JSON.stringify(msg.data)}
        </p>
      ))}
    </div>
  )
}
```

### Admin Panel Live Toasts & Header Notification Bell

Whenever a real-time notification or admin alert occurs, the Admin Panel automatically receives a live WebSocket event and renders a responsive toast banner:

1. **True Viewport Placement**: Rendered directly to `document.body` via React `createPortal`, fixed cleanly at `bottom: 1.5rem` (`right: 1.5rem` in LTR, `left: 1.5rem` in RTL) without clipping or container coordinate interference.
2. **12-Second Reading Window**: Visible for **12 seconds** with an animated countdown progress bar along the bottom edge.
3. **Hover-to-Pause**: Moving the mouse over the toast immediately pauses the countdown, giving administrators all the time needed to inspect details or click the "View details" link. Moving the mouse away resumes the timer.
4. **Theme Adaptation**: Automatically adopts the active theme palette using CSS variables (`var(--theme-elevation-50, var(--surface))`, `var(--theme-text, var(--text-primary))`, `var(--theme-elevation-200, var(--border))`, and `var(--theme-success-500, var(--primary))`). Never collides with custom light or dark modes.
5. **Web Audio Chime**: Synthesizes a clean dual-tone sound (587.33Hz + 880Hz) on incoming events with zero external audio assets.
6. **Reactive Badge Count**: Increments the notification bell count pill immediately without requiring a page reload.

```typescript
// src/payload.config.ts — NotificationBellAction is auto-injected by default:
export default buildConfig({
  admin: {
    components: {
      actions: ['@bunyaan/payload-realtime/admin#NotificationBellAction'],
    },
  },
})
```

You can trigger an admin alert programmatically from the server:

```typescript
import { sendAlertForAdmins } from '@bunyaan/payload-realtime'

await sendAlertForAdmins(
  {
    title: 'New Contact Form Submission: Jane Doe',
    description: 'Inquiry regarding Enterprise License — "We would like to request a demo..."',
    classification: 'info', // 'info' | 'warning' | 'danger'
    priority: '3', // '1' (critical) to '5' (low)
    icon: 'Mail',
    url: `/admin/collections/contacts/${contactDoc.id}`,
    alertType: 'CONTACT_SUBMITTED',
    reference: { relationTo: 'contacts', value: contactDoc.id },
  },
  payload,
)
```

Or from an authenticated admin client / service (requires an admin session cookie or admin Payload API key; `private-*` and `presence-*` channel names are rejected):

```typescript
// From authenticated admin client or service:
await fetch('/api/admin-alert', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: 'Storage threshold exceeded 90%!',
    collection: 'system',
  }),
})
```

### Persistent In-App Alerts & Notification Bell

The plugin includes a complete database-backed persistent alerts engine (`alerts` collection) paired with UI action buttons, an interactive header bell dropdown with an unseen badge counter, a dedicated `/admin/my-alerts` page, and a dashboard widget.

#### Creating / Dispatching Alerts

You can dispatch alerts programmatically using `addAlert()` (or `dispatchAlert()`), `sendAlertForAdmins()`, or `sendAlertNotification()`:

```typescript
import { addAlert, sendAlertForAdmins, sendAlertNotification } from '@bunyaan/payload-realtime'

// 1. Dispatch alert to a specific customer / frontend user:
await addAlert(payload, {
  recipient: userId,
  title: 'Order Shipped',
  description: 'Your package is on its way via DHL Express.',
  classification: 'info', // 'info' | 'warning' | 'danger'
  priority: '3', // '1' (lowest) to '5' (urgent)
  icon: 'Package',
  url: `/account/orders/${orderId}`,
  isDismissible: true,
})

// 2. Convenience helper for user alerts:
await sendAlertNotification(
  userId,
  {
    title: 'Booking Confirmed',
    description: 'Your appointment is confirmed for tomorrow.',
    classification: 'info',
    icon: 'Calendar',
  },
  payload,
)

// 3. Broadcast an alert to all administrators:
await sendAlertForAdmins(
  {
    title: 'Urgent: Low Inventory',
    description: 'SKU #9012 is out of stock.',
    classification: 'warning',
    priority: '4',
    icon: 'AlertTriangle',
    url: '/admin/collections/products/9012',
    isDismissible: false, // Cannot be manually dismissed until resolved
  },
  payload,
)
```

#### Admin UI Integrations

- **Header Notification Bell (`NotificationBellAction`)**: Injected into `admin.components.actions` by default. Features a live unseen count pill, instant audio chime, popover dropdown with pagination, bottom live toast banner, and mark-all-seen action.
- **Admin Alerts Page (`AlertsPageView`)**: Custom view accessible at `/admin/my-alerts` for searching, filtering by priority/classification, and batch management.
- **Admin Dashboard Widget (`AlertsWidget`)**: Overview card displaying unresolved high-priority alerts on the dashboard.

For full architectural details, see [6.2 Realtime Alerts System Guide](../../packages/create-asaas-app/template/docs/6.2-realtime-alerts-system.md).

### Collaborative Presence & Typing Indicators

Enable real-time collaboration with zero database writes:

```tsx
'use client'
import { usePresence, useTypingIndicator, LiveIndicator } from '@bunyaan/payload-realtime/react'

export function CollaborativeDocument({ docId, currentUser }: { docId: string; currentUser: any }) {
  // 1. Live presence (who is currently viewing this document)
  const { members, count } = usePresence(`presence-document-${docId}`)

  // 2. Typing indicators (throttled broadcasts, auto-cleans stale states)
  const { isTyping, typingUsers, startTyping, stopTyping } = useTypingIndicator(
    `presence-document-${docId}`,
    currentUser.name,
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <LiveIndicator />
        <span className="text-sm">{count} active collaborators</span>
        <div className="flex -space-x-2">
          {Object.entries(members).map(([id, info]) => (
            <div
              key={id}
              className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-xs"
            >
              {info.name?.[0] || 'U'}
            </div>
          ))}
        </div>
      </div>

      <textarea
        onKeyDown={startTyping}
        onBlur={stopTyping}
        placeholder="Type collaboratively..."
        className="w-full p-3 border rounded-lg"
      />

      {isTyping && (
        <p className="text-xs text-muted-foreground animate-pulse">
          {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
        </p>
      )}
    </div>
  )
}
```

---

## Push Notifications

### Native Web Push vs. Apprise Push

| Feature              | Native Web Push (W3C Push API)                                                 | Apprise Push Services                                                   |
| :------------------- | :----------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| **Destination**      | Desktop & Mobile Web Browsers (Chrome, Safari, Firefox, Edge, Android/iOS PWA) | Personal & Team Push Apps (Pushover, Gotify, ntfy, Pushbullet)          |
| **Requires App**     | ❌ No app required — works natively in the browser                             | ✅ User must install target app (e.g. Pushover app)                     |
| **Target Audience**  | **End customers** (e-commerce orders, booking reminders, flight updates)       | **Admins & Developers** (server down, high-value order, security alert) |
| **Delivery Trigger** | Service worker receives push message even when tab/browser is closed           | Apprise posts to vendor gateway APIs                                    |
| **Setup Cost**       | Free (browser vendors host push endpoints)                                     | Free (Gotify/ntfy self-hosted) or one-time license (Pushover)           |

### Native Web Push Setup (PWA & Desktop Browsers)

#### 1. Zero-Setup Auto-VAPID Keys (or Manual Override)

When `injectCollections.pushSubscriptions !== false` (the default), `@bunyaan/payload-realtime` **automatically generates** an RFC 8292 P-256 ECDSA VAPID keypair during Payload startup (`onInit`) and stores `vapidPublicKey` & `vapidPrivateKey` in **Notification Settings** (`overrideAccess: true`) whenever no keys are present in settings, plugin options, or environment variables.

If you prefer to supply your own keys explicitly (e.g., to share keys across multiple environments), generate a keypair using the built-in helper:

```typescript
import { generateVapidKeys } from '@bunyaan/payload-realtime'
const { publicKey, privateKey } = generateVapidKeys()
```

Save them in **Notification Settings** (`vapidPublicKey`, `vapidPrivateKey`, `vapidSubject`, toggle `pushEnabled: true`) or set environment fallbacks:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BLk...
VAPID_PRIVATE_KEY=y8...
VAPID_SUBJECT=mailto:admin@example.com
```

> All RFC 8291 (`aes128gcm`) payload encryption and RFC 8292 ES256 VAPID JWT signing run natively on `node:crypto` with zero external Web Push dependencies. When `vapidPublicKey` + `vapidPrivateKey` exist locally, Web Push dispatches directly from your server even in Managed SaaS mode, defaulting notification `icon` and `badge` to your resolved subscriber brand icon (`brand.iconUrl`).

#### 2. Service Worker (`public/sw.js`)

Create a service worker file in your Next.js `public/` directory:

```javascript
// public/sw.js
self.addEventListener('push', function (event) {
  if (!event.data) return

  const data = event.data.json()
  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/badge.png',
    data: { url: data.url || '/' },
  }

  event.waitUntil(self.registration.showNotification(data.title, options))
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  const targetUrl = event.notification.data.url

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus()
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl)
    }),
  )
})
```

#### 3. Built-In Client Hook & Toggle Component

Use the ready-made `<PushNotificationToggle />` component or `usePushSubscription()` hook (defaults `apiBase` to `'/api/ws'`, automatically calls `/api/ws/push/vapid-public-key`, registers `/sw.js`, and persists subscriptions via `/api/ws/push/subscribe`):

```tsx
'use client'
import { PushNotificationToggle } from '@bunyaan/payload-realtime/components/PushNotificationToggle'
import { NotificationPreferencesForm } from '@bunyaan/payload-realtime/components/NotificationPreferencesForm'
import { NotificationBell } from '@bunyaan/payload-realtime/components/NotificationBell'

export function NotificationSettingsPanel() {
  return (
    <div className="space-y-6">
      <NotificationBell />
      <PushNotificationToggle />
      <NotificationPreferencesForm />
    </div>
  )
}
```

### Apprise Push Routing (Pushover, Gotify, ntfy)

To deliver instant push alerts to admin phones without setting up browser service workers, use Apprise:

1. In the Payload Admin UI, go to **Notification Settings** and select **Self-Hosted**.
2. Configure **Apprise URL** (`http://localhost:8000`) and set **Apprise Tags** to `push`.
3. In your Apprise configuration (`apprise.yml`), register your push app URLs:

```yaml
urls:
  # Pushover (instant iOS & Android push notifications)
  - pover://user_key@app_token?tag=push

  # Gotify (open-source self-hosted push server)
  - gotify://gotify.example.com/app_token?tag=push

  # ntfy.sh (HTTP-based pub-sub push)
  - ntfy://my_secret_admin_topic?tag=push
```

Now, any event sent through the plugin will automatically trigger mobile push notifications to the registered device.

---

## Email Notifications

### 1. Provider Routing (Payload Adapter, BYO Resend, Apprise & SaaS)

`@bunyaan/payload-realtime` lets you centralize email dispatch for your entire application — even in **Managed SaaS Mode** (`Hybrid BYO + SaaS Routing`) — using the **`emailProvider`** field in **Notification Settings**:

| `emailProvider`         | Delivery Mechanism                                                                                                               | Use Case                                                             |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| `'payload'` _(default)_ | Invokes `payload.sendEmail(...)` (auto-falls back to **Resend** if `RESEND_API_KEY` is configured and no Payload adapter exists) | Self-hosted SMTP (`nodemailerAdapter`) or any Payload email adapter  |
| `'resend'`              | Calls Resend REST API (`POST https://api.resend.com/emails`) directly with `resendApiKey` / `RESEND_API_KEY`                     | Zero-adapter Resend BYO account configured right inside the Admin UI |
| `'apprise'`             | Sends HTML payload via configured Apprise URL tagged `email`                                                                     | Routing transactional email through a self-hosted Apprise stack      |
| `'saas'`                | Forwards rendered email to your Managed SaaS Gateway (`/v1/notify`)                                                              | Turnkey managed email when infrastructure email is enabled           |

> **Hybrid BYO + SaaS Routing:** In `mode: 'saas'`, if you configure local SMTP or Resend (`emailProvider: 'payload' | 'resend'`) or Apprise (`'apprise'`), `notify()` executes Email **locally** with your own credentials and sender reputation while routing Real-time Sockets, Telegram, and WhatsApp through the Managed SaaS Hub! Set `emailProvider: 'saas'` when you want the Managed SaaS Hub to send email too.

### 2. Configuring the Payload Email Adapter & Credentials (.env)

When using `emailProvider: 'payload'`, `@bunyaan/payload-realtime` delegates email delivery directly to **Payload's configured email adapter** via `payload.sendEmail(...)` (`src/channels/email.ts`).

Configure `@payloadcms/email-nodemailer` in `src/payload.config.ts` using your SMTP environment variables:

```typescript
import { buildConfig } from 'payload'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import nodemailer, { type TransportOptions } from 'nodemailer'

export default buildConfig({
  email: nodemailerAdapter({
    defaultFromAddress: process.env.SMTP_FROM_EMAIL || '',
    defaultFromName: process.env.SMTP_FROM_NAME || '',
    transport: nodemailer.createTransport({
      service: 'SMTP',
      host: process.env.SMTP_HOST as string,
      port: parseInt(process.env.SMTP_PORT as string, 10),
      auth: {
        user: process.env.SMTP_USER as string,
        pass: process.env.SMTP_PASS as string,
      },
      tls: {
        rejectUnauthorized: process.env.SMTP_ALLOW_INSECURE === 'true' ? false : true,
      },
    } as TransportOptions) as any,
  }),
})
```

Provide your mail server credentials and sender identity in `.env`:

```dotenv
SMTP_HOST=smtp.resend.com          # Mail server hostname (e.g. Resend, SendGrid, AWS SES, Mailgun, or custom SMTP)
SMTP_PORT=587                      # 587 (STARTTLS) or 465 (TLS)
SMTP_USER=resend                   # SMTP username
SMTP_PASS=re_xxxxxxxxxxxx          # SMTP password or provider API key
SMTP_FROM_EMAIL=noreply@domain.com # Default "From" email address
SMTP_FROM_NAME="My Store"          # Default "From" display name
SMTP_ALLOW_INSECURE=false          # Set to "true" only for local dev (e.g. Mailpit or self-signed certificates)
```

> **Alternative Payload Adapters:** Because `dispatchEmail()` invokes `payload.sendEmail()`, any Payload email adapter (such as `@payloadcms/email-resend`) works out of the box if you prefer an HTTP API over SMTP.

### 3. Admin Panel Runtime Overrides (NotificationSettings Global)

In the Payload Admin panel under **Notification Settings → Email Channel Settings** (`src/globals/NotificationSettings.ts`), you can select providers and override sender behavior at runtime without restarting the server:

| Field                             | Key                | Default                       | Behavior                                                                                                                                             |
| :-------------------------------- | :----------------- | :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Enable Email Channel**          | `emailEnabled`     | `true`                        | Enables or disables outgoing notification emails at runtime.                                                                                         |
| **Email Provider**                | `emailProvider`    | `'payload'`                   | Selects `'payload'` (SMTP/Adapter), `'resend'` (HTTP API), `'apprise'`, or `'saas'`.                                                                 |
| **Resend API Key (BYO)**          | `resendApiKey`     | `RESEND_API_KEY`              | Used when `emailProvider` is `'resend'` (or when no Payload email adapter is mounted).                                                               |
| **From Email Address (Override)** | `emailFromAddress` | Resolved `brand.contactEmail` | Optional sender email override (`args.from \|\| settings.emailFromAddress \|\| brand.contactEmail`). Falls back to `SMTP_FROM_EMAIL` / `EMAIL_FROM`. |
| **From Name (Override)**          | `emailFromName`    | Resolved `brand.name`         | Combined with `emailFromAddress` as `"Name <email@domain.com>"` when both are set.                                                                   |
| **Reply-To Email**                | `emailReplyTo`     | —                             | Sets `replyTo` / Resend `reply_to` header for customer replies.                                                                                      |

### Unified notify() & sendNotification() Email Dispatch

The `notify()` API provides automated recipient resolution, user preference filtering, and HTML compilation:

```typescript
'use server'
import { notify } from '@bunyaan/payload-realtime'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export async function sendWelcomeEmail(userEmail: string, userName: string) {
  const payload = await getPayload({ config: configPromise })

  await notify({
    event: 'WELCOME_USER',
    channels: ['email'],
    recipients: [{ email: userEmail }],
    subject: `Welcome to our platform, ${userName}!`,
    content: `<p>We are thrilled to have you with us. Explore your account dashboard below:</p>`,
    cta: { url: 'https://example.com/account', buttonLabel: 'Go to Dashboard' },
    payload,
  })
}
```

### Role-Based Admin Targeting & `isAdmin` Callback

Passing `recipients: 'admins'` resolves admin recipients from the configured `usersCollection` using the `isAdmin` predicate supplied to `realtimePlugin({ isAdmin })` (falling back to users with the `'admin'` role when `isAdmin` is omitted — no hardcoded `'editor'` or framework-specific role assumptions are made), checks their channel preferences in `notification-preferences`, and dispatches notifications concurrently:

```typescript
await notify({
  event: 'CONTACT_SUBMITTED',
  recipients: 'admins',
  channels: ['email', 'realtime'],
  subject: 'New Contact Form Submission',
  content: `<p><strong>Jane Doe</strong> submitted an inquiry from the website.</p>`,
  cta: { url: '/admin/collections/contacts', buttonLabel: 'View in Admin Panel' },
  payload,
})
```

### Transactional Presets (Orders, Bookings, Refunds)

Pre-built, responsive, branded email templates covering standard transactional flows:

```typescript
import {
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  notifyBookingRescheduled,
  notifyBookingCancelled,
} from '@bunyaan/payload-realtime'

// 1. Order Confirmation Email
await notifyOrderPlaced({
  orderId: 'ord_98765',
  reference: 'REF-2026-001',
  customerName: 'Ahmad Al-Mansoor',
  customerEmail: 'ahmad@example.com',
  amount: 249.5,
  currency: 'USD',
  paymentMethod: 'Credit Card (Stripe)',
  items: [
    { title: 'Bunyaan Cloud Subscription', quantity: 1, price: 199.5 },
    { title: 'Priority Support Addon', quantity: 1, price: 50.0 },
  ],
  shippingAddress: {
    recipientName: 'Ahmad Al-Mansoor',
    address: 'King Fahd Road, Al Olaya',
    city: 'Riyadh',
    postalCode: '12211',
    phone: '+966 50 123 4567',
  },
  payload,
})

// 2. Booking Confirmed Email
await notifyBookingCreated({
  bookingId: 'bk_112233',
  serviceName: 'Technical Architecture Consultation',
  serviceDuration: 60,
  resourceName: 'Dr. Tarek Zaid',
  startTime: '2026-11-15T10:00:00Z',
  customerName: 'Sara Smith',
  customerEmail: 'sara@example.com',
  amountPaid: 150.0,
  remainingBalance: 0,
  payload,
})
```

### Direct Email Dispatcher

If you already have pre-compiled HTML and want to bypass the unified registry:

```typescript
import { dispatchEmail } from '@bunyaan/payload-realtime'

const result = await dispatchEmail({
  payload,
  to: 'client@example.com',
  subject: 'Monthly Account Statement',
  html: '<h1>Your statement</h1><p>...</p>',
})

if (result.success) {
  console.log('Dispatched message ID:', result.messageId)
}
```

---

## Email Templates & Custom Branding

### Template Compilation Engine (EJS + Juice)

The email template pipeline guarantees universal compatibility across email clients (Outlook, Apple Mail, Gmail, Yahoo):

1. **Dynamic Token Interpolation**: EJS injects headlines, localized copy, action buttons, and dynamic metadata.
2. **Automated CSS Inlining**: [juice](https://github.com/Automattic/juice) parses the `<style>` block and inlines all CSS properties directly onto HTML elements before dispatch.
3. **Responsive Design**: Includes media queries for mobile devices and high-contrast dark mode support (`prefers-color-scheme: dark`).

### Automatic Brand Identity Resolution from CMS

`@bunyaan/payload-realtime` exposes `resolveBrandIdentity(payload, { locale, req, settings })`, which merges:

1. **`siteInfoResolver`** (passed to `realtimePlugin({ siteInfoResolver })` or registered globally via `registerSiteInfoResolver()`). When using `@bunyaan/asaas`, **`asaasSiteInfoResolver` is automatically registered**, resolving:
   - `brandName` / `siteName` from Website Settings (`brandName`, `siteName`, `siteTitle`)
   - `serverUrl` from `NEXT_PUBLIC_SERVER_URL` / request host and `domain`
   - `logoUrl` (Settings `logo` media resolved to an absolute URL)
   - `iconUrl` (Settings `favicon` / `icon` or `/favicon.ico?v=...` fallback)
   - `contactEmail` from Website Settings
2. **Notification Settings → Brand Identity Overrides**: `brandDomain`, `brandLogoUrl`, `brandIconUrl`, `senderName`, `emailFromName`, and `emailFromAddress`.

Resolved `BrandIdentity` (`{ name, domain, serverUrl, logoUrl, iconUrl, contactEmail }`) automatically brands transactional emails, Web Push `icon`/`badge`, Apprise `[BrandName • domain]` headers, and SaaS Gateway `/notify` payloads (`brand` JSON object + `X-Brand-Name` / `X-Brand-Domain` headers).

### Method 1: Custom EJS Template File

Create your branded template file at `src/emails/branded-email.ejs`:

```html
<!doctype html>
<html
  lang="en"
  dir="<%= typeof locale !== 'undefined' && locale.startsWith('ar') ? 'rtl' : 'ltr' %>"
>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title><%= headline %></title>
    <style type="text/css">
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif;
        background-color: #f1f5f9;
        margin: 0;
        padding: 24px;
        color: #0f172a;
      }
      .email-card {
        max-width: 600px;
        margin: 0 auto;
        background: #ffffff;
        border-radius: 16px;
        border: 1px solid #e2e8f0;
        overflow: hidden;
      }
      .header-band {
        background: #0f172a;
        padding: 32px;
        text-align: center;
      }
      .header-logo {
        max-height: 44px;
        width: auto;
      }
      .content-area {
        padding: 36px 32px;
      }
      .headline {
        font-size: 24px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 20px;
        line-height: 1.3;
      }
      .body-copy {
        font-size: 16px;
        line-height: 1.6;
        color: #334155;
      }
      .action-container {
        text-align: center;
        margin: 32px 0;
      }
      .action-button {
        display: inline-block;
        background-color: #0284c7;
        color: #ffffff !important;
        padding: 14px 28px;
        border-radius: 8px;
        text-decoration: none;
        font-weight: 600;
        font-size: 15px;
      }
      .footer-band {
        background-color: #f8fafc;
        border-top: 1px solid #e2e8f0;
        padding: 24px 32px;
        text-align: center;
        font-size: 13px;
        color: #64748b;
      }
    </style>
  </head>
  <body>
    <div class="email-card">
      <div class="header-band">
        <% if (typeof logoUrl !== 'undefined' && logoUrl) { %>
        <img src="<%= logoUrl %>" alt="Logo" class="header-logo" />
        <% } else { %>
        <h2 style="color: #ffffff; margin: 0;">
          <%= typeof siteName !== 'undefined' ? siteName : 'My App' %>
        </h2>
        <% } %>
      </div>
      <div class="content-area">
        <h1 class="headline"><%= headline %></h1>
        <div class="body-copy"><%- content %></div>
        <% if (typeof cta !== 'undefined' && cta && cta.url && cta.buttonLabel) { %>
        <div class="action-container">
          <a href="<%= cta.url %>" class="action-button"><%= cta.buttonLabel %></a>
        </div>
        <% } %>
      </div>
      <div class="footer-band">
        © <%= new Date().getFullYear() %> <%= typeof siteName !== 'undefined' ? siteName : '' %>.
        All rights reserved.
      </div>
    </div>
  </body>
</html>
```

Pass the template path in your `payload.config.ts`:

```typescript
realtimePlugin({
  emailTemplate: './src/emails/branded-email.ejs',
})
```

### Method 2: Custom Render Function (React-Email / JSX)

Pass a renderer function that receives the email data and returns an HTML string:

```typescript
realtimePlugin({
  emailTemplate: (data) => {
    return `
      <!DOCTYPE html>
      <html>
        <head><style>body { font-family: sans-serif; }</style></head>
        <body>
          <div style="background: #111; color: #fff; padding: 20px;">
            <img src="${data.logoUrl || '/logo.png'}" height="32" />
          </div>
          <div style="padding: 24px;">
            <h2>${data.headline}</h2>
            <div>${data.content}</div>
            ${data.cta ? `<a href="${data.cta.url}" style="background: #0070f3; color: #fff; padding: 10px 20px; border-radius: 6px; text-decoration: none;">${data.cta.buttonLabel}</a>` : ''}
          </div>
        </body>
      </html>
    `
  },
})
```

### Method 3: Per-Dispatch Template Overrides

Override template parameters for individual dispatches:

```typescript
await notify({
  event: 'SECURITY_ALERT',
  channels: ['email'],
  recipients: ['security@example.com'],
  subject: 'New Login from Unknown Device',
  content: '<p>A login occurred from IP 192.168.1.1.</p>',
  templateOptions: {
    siteName: 'Security Center',
    logoUrl: 'https://example.com/security-badge.png',
  },
  payload,
})
```

---

## WhatsApp & Telegram Notifications

### Zero-Setup Managed SaaS Mode (Master Telegram Bot & WhatsApp Hub)

When **Delivery Mode** is set to `'saas'` (`mode: 'saas'`), subscribers get instant **Telegram** and **WhatsApp** notifications with **zero bot creation, zero Meta WhatsApp Cloud API approval, and zero external configuration**:

1. **Automatic Brand Identity Envelope**: `@bunyaan/payload-realtime` resolves the subscriber's `BrandIdentity` (`name`, `domain`, `serverUrl`, `logoUrl`, `iconUrl`) from `@bunyaan/asaas` Website Settings (or custom `siteInfoResolver` + `NotificationSettings` overrides) and attaches `brand` + `X-Brand-Name` / `X-Brand-Domain` headers to every `/v1/notify` and `/v1/dispatch` payload.
2. **Master Telegram Bot + Signed `/start` Onboarding**: Subscribers share the platform's centralized Master Bot (`@YourPlatformBot`), while messages and buttons display the subscriber's own store name and domain.
3. **Master WhatsApp Business Template Hub**: Multi-tenant approved templates inject `[BrandName]` (`{{1}}`), localized message copy (`{{2}}`), and storefront URL (`{{3}}`), or route through Dokploy Apprise with branded envelopes (`[BrandName • domain]`).

### One-Click User Telegram Linking (`<ConnectTelegramButton />`)

Drop the built-in `<ConnectTelegramButton />` React component (or `useTelegramConnection()` hook) into any storefront Account/Profile page so end users can link their Telegram chat in one click:

```tsx
'use client'
import { ConnectTelegramButton } from '@bunyaan/payload-realtime/components/ConnectTelegramButton'

export function AccountNotificationsCard({ userId }: { userId?: string }) {
  return (
    <ConnectTelegramButton
      apiBase="/api/ws"
      userId={userId}
      connectLabel="Get Updates on Telegram"
      connectedLabel="Telegram Connected"
      disconnectLabel="Disconnect"
    />
  )
}
```

How it works under the hood:

- `POST /api/ws/telegram/connect`: Mints a signed HMAC `/start tk_<b64>.<sig>` deep-link URL via the Managed SaaS Gateway (`POST /v1/telegram/connect-link`) or fallback `telegramBotUsername`.
- `POST /api/ws/webhooks/inbound/telegram`: Receives either SaaS Gateway callbacks (`{ userId, telegramChatId, telegramUsername }`) or direct Telegram Bot API `/start tk_...` updates (verified via `x-telegram-bot-api-secret-token` or `x-bunyaan-signature`) and persists `telegramChatId` / `telegramUsername` onto `notification-preferences`.
- `notify()` automatically enriches recipients with `telegramChatId` and `whatsappNumber` from `notification-preferences` before dispatching!

### Direct / Explicit Telegram & WhatsApp Targeting Examples

```typescript
import { notify, dispatchTelegram, dispatchWhatsApp } from '@bunyaan/payload-realtime'

// Option A: Omnichannel notify() targeting explicit WhatsApp number & Telegram chat ID
await notify({
  payload,
  event: 'BOOKING_REMINDER',
  channels: ['whatsapp', 'telegram'],
  recipients: [
    {
      whatsappNumber: '+971501234567', // or `phone: '+971501234567'`
      telegramChatId: '987654321',
    },
  ],
  whatsappText: 'Reminder: Your booking is tomorrow at 10:00 AM.',
  telegramText: 'Reminder: Booking tomorrow at 10:00 AM.',
})

// Option B: Target a registered user (reads `telegramChatId` & `whatsappNumber` from DB/preferences)
await notify({
  payload,
  event: 'BOOKING_REMINDER',
  channels: ['whatsapp', 'telegram'],
  recipients: [booking.userId],
})

// Option C: Direct channel helpers
await dispatchWhatsApp({
  payload,
  to: '+971501234567',
  title: 'Booking Reminder',
  body: 'Your session starts in 1 hour.',
})

await dispatchTelegram({
  payload,
  chatId: '987654321',
  title: 'Booking Reminder',
  body: 'Your session starts in 1 hour.',
})
```

### Telegram via Apprise (Self-Hosted)

#### 1. Create a Telegram Bot

1. Open Telegram and message **@BotFather**.
2. Run `/newbot` and follow the prompts to get your bot token (e.g. `123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ`).
3. Create a Telegram Channel or Group, add your bot as an administrator.
4. Get your chat or channel ID (for channels, it usually looks like `-1001234567890`; for direct messages, message **@userinfobot** to get your user ID).
5. Optionally set `telegramBotUsername` in **Notification Settings** (`TELEGRAM_BOT_USERNAME`) so `<ConnectTelegramButton />` also generates deep links in self-hosted mode.

#### 2. Configure in Apprise

In your `apprise.yml`:

```yaml
urls:
  # Telegram channel broadcast
  - tgram://123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ/-1001234567890?tag=telegram

  # Telegram direct message to admin
  - tgram://123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ/987654321?tag=admin-telegram
```

#### 3. Trigger from Payload

Configure `NotificationSettings` Global with `appriseTags: 'telegram'` or dispatch directly:

```typescript
await notify({
  event: 'NEW_ORDER_ALERT',
  channels: ['realtime'], // Routes via Apprise when self-hosted
  data: { orderId: '1024', total: 499.0, customer: 'Khalid' },
  payload,
})
```

### WhatsApp via Apprise (Self-Hosted Twilio & Green API)

#### Option A: WhatsApp via Twilio

Use your Twilio WhatsApp Business credentials:

```yaml
urls:
  # Syntax: whatsapp://AccountSid:AuthToken@FromNumber/ToNumber
  - whatsapp://AC1234567890abcdef:auth_token_here@+14155238886/+966501234567?tag=whatsapp
```

#### Option B: WhatsApp via Green API

[Green API](https://green-api.com/) is an easy-to-use WhatsApp gateway:

```yaml
urls:
  # Syntax: greenapi://InstanceId:ApiTokenInstance@ChatId
  - greenapi://1101234567:a1b2c3d4e5f6g7h8@79991234567?tag=whatsapp
```

### Custom Direct Dispatcher in Payload Hooks

If you prefer to dispatch to Telegram directly from a Payload collection hook without Apprise:

```typescript
import type { CollectionAfterChangeHook } from 'payload'

export const sendTelegramOnNewPost: CollectionAfterChangeHook = async ({ doc, operation }) => {
  if (operation !== 'create') return

  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!botToken || !chatId) return

  const text = `🚀 *New Post Published*: ${doc.title}\nRead more: https://example.com/posts/${doc.slug}`

  void fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  }).catch(() => {})
}
```

---

## SMS Notifications

### Provider Routing (Twilio, Telnyx, Payload sendSMS, Apprise & SaaS)

`@bunyaan/payload-realtime` centralizes your SMS accounts in **Notification Settings** via **`smsProvider`** (`'payload' | 'twilio' | 'telnyx' | 'apprise' | 'saas'`):

- **Twilio REST API (`twilio`)**: Enter your own `twilioAccountSid`, `twilioAuthToken`, and `twilioFromNumber` (or set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`). Dispatches directly via Twilio REST API — works in both Self-Hosted and Hybrid SaaS mode!
- **Telnyx v2 REST API (`telnyx`)**: Enter `telnyxApiKey` and `telnyxFromNumber` (or `TELNYX_API_KEY`, `TELNYX_FROM_NUMBER`). Dispatches directly via `https://api.telnyx.com/v2/messages`.
- **Payload `sendSMS` Adapter (`payload`)**: Delegates to `(payload as any).sendSMS({ to, body })`, automatically falling back to configured Twilio/Telnyx/Apprise credentials if `payload.sendSMS` is absent.
- **Apprise (`apprise`)**: Routes SMS tagged `sms` through your Apprise container.
- **Managed SaaS (`saas`)**: Sends SMS through the Managed SaaS Gateway (`/v1/notify`). In `mode: 'saas'`, if you configure BYO Twilio/Telnyx/`sendSMS`, `notify()` uses your own SMS account locally unless `smsProvider` is explicitly set to `'saas'`.

### Native SMS via Payload (Twilio Adapter)

If your Payload instance is configured with an SMS provider (such as Twilio), the plugin dispatches SMS messages directly:

```typescript
import { dispatchSMS } from '@bunyaan/payload-realtime'

await dispatchSMS({
  payload,
  to: '+1234567890',
  body: 'Your verification code is 492018. Valid for 10 minutes.',
})
```

To configure `sendSMS` on the Payload instance:

```typescript
// src/payload.config.ts
export default buildConfig({
  onInit: async (payload) => {
    const twilio = (await import('twilio')).default(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN,
    )

    // Attach sendSMS method to the Payload instance
    ;(payload as any).sendSMS = async ({ to, body }: { to: string; body: string }) => {
      return twilio.messages.create({
        to,
        from: process.env.TWILIO_FROM_PHONE,
        body,
      })
    }
  },
})
```

### Self-Hosted SMS via Apprise

Apprise supports numerous SMS providers out-of-the-box in `apprise.yml`:

```yaml
urls:
  # Twilio SMS
  - twilio://AccountSid:AuthToken@FromPhone/+1234567890?tag=sms

  # AWS SNS (Worldwide SMS)
  - sns://AccessKey:SecretKey@Region/+1234567890?tag=sms

  # MessageBird
  - msgbird://ApiKey/SenderName/+1234567890?tag=sms

  # Vonage / Nexmo
  - nexmo://ApiKey:ApiSecret@SenderId/+1234567890?tag=sms
```

### Unified SMS Dispatch Examples

```typescript
import { notify, sendSMSNotification } from '@bunyaan/payload-realtime'

// Option A: Unified notify() API
await notify({
  event: 'APPOINTMENT_REMINDER',
  channels: ['sms'],
  recipients: [{ phone: '+966501234567' }],
  subject: 'Reminder',
  content: 'Your appointment is scheduled for tomorrow at 2:00 PM.',
  payload,
})

// Option B: Generic SMS Helper
await sendSMSNotification(
  'TRANSACTION_COMPLETED',
  '+966501234567',
  'Your order #1024 was paid successfully.',
  payload,
)
```

---

## Connecting to Remote Socket Server (Soketi / Pusher)

### What is Soketi?

[Soketi](https://github.com/soketi/soketi) is an open-source, ultra-fast, Pusher-compatible WebSocket server written in Node.js on top of **uWebSockets.js**. It provides:

- Drop-in replacement for Pusher with 100% API compatibility.
- Extremely low memory footprint and high connection density (50,000+ connections per node).
- Self-hostable via Docker with zero recurring costs.

### Docker Compose Deployment for Soketi

Here is a production-grade `docker-compose.yml`:

```yaml
version: '3.8'

services:
  soketi:
    image: quay.io/soketi/soketi:1.6.1-16-debian
    container_name: soketi-server
    restart: always
    ports:
      - '6001:6001' # WebSocket & HTTP REST API
      - '9601:9601' # Prometheus Metrics
    environment:
      SOKETI_DEBUG: '0'
      SOKETI_HOST: '0.0.0.0'
      SOKETI_PORT: '6001'
      SOKETI_DEFAULT_APP_ID: 'my-app-id'
      SOKETI_DEFAULT_APP_KEY: 'my-app-key'
      SOKETI_DEFAULT_APP_SECRET: 'my-app-secret-super-secure'
      SOKETI_DEFAULT_APP_MAX_CONCURRENCY: '10000'
      # Webhooks configuration back to Payload CMS
      SOKETI_WEBHOOKS_0_URL: 'http://payload:3000/api/ws/webhooks'
      SOKETI_WEBHOOKS_0_EVENTS: 'channel_occupied,channel_vacated,member_added,member_removed'
```

### Payload Server Configuration & HMAC Signing

In the Payload Admin panel, open **Notification Settings** and enter:

- **Delivery Mode**: `Self-Hosted`
- **WebSocket Host**: `soketi.example.com` (or IP / localhost)
- **WebSocket Port**: `6001` (or `443` if behind SSL reverse proxy)
- **WebSocket App ID**: `my-app-id`
- **WebSocket App Key**: `my-app-key`
- **WebSocket App Secret**: `my-app-secret-super-secure`

#### How Server-to-Server Signing Works:

When Payload CMS dispatches an event, `src/dispatcher/dispatchEvent.ts` computes an **HMAC-SHA256 signature** compliant with the Pusher HTTP REST API v1.0 specification:

```
POST\n/apps/:appId/events\nauth_key=...&auth_timestamp=...&auth_version=1.0&body_md5=...
```

The request is posted directly to Soketi. Soketi verifies the signature using `appSecret` and broadcasts the event instantly over active WebSocket connections.

### Frontend Client Connection

In your consumer Next.js application, configure `<NotificationProvider>`:

```tsx
// app/(frontend)/layout.tsx
import { NotificationProvider } from '@bunyaan/payload-realtime/react'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        <NotificationProvider
          config={{
            appKey: process.env.NEXT_PUBLIC_WS_APP_KEY || 'my-app-key',
            wsHost: process.env.NEXT_PUBLIC_WS_HOST || 'soketi.example.com',
            wsPort: 6001,
            wssPort: 443,
            forceTLS: process.env.NODE_ENV === 'production',
            disableStats: true, // Prevents pinging third-party Pusher stats servers!
            authEndpoint: '/api/ws/auth', // Private channel auth endpoint
          }}
        >
          {children}
        </NotificationProvider>
      </body>
    </html>
  )
}
```

### Private & Presence Channel Authentication

When subscribing to private (`private-*`) or presence (`presence-*`) channels, Pusher requires a server authentication handshake. The plugin automatically registers the endpoint `/api/ws/auth`.

When a client calls `client.subscribe('private-user-123')` or `client.subscribe('private-admin-notifications')`:

1. The client browser POSTs `socket_id` and `channel_name` to `/api/ws/auth`.
2. The endpoint verifies the logged-in user via `req.user` (or `req.payload.auth({ headers })`), ensures `private-user-<id>` matches `user.id`, and validates `private-admin-*` / `presence-admin-*` channels via the configured `isAdmin(user)` predicate.
3. The endpoint signs the `socket_id:channel_name` with `wsAppSecret` and returns `{ auth: "key:signature" }`.

### Webhook Ingestion & Audit Logging

Soketi can post lifecycle events back to Payload CMS at `/api/ws/webhooks`.

- The endpoint verifies the `x-pusher-signature` header using `wsAppSecret`.
- Events (`channel_occupied`, `channel_vacated`, `member_added`, `member_removed`) are recorded into the read-only `realtime-logs` collection for security and auditing.

---

## Connecting to Remote Instance of Apprise

### What is Apprise?

[Apprise](https://github.com/caronc/apprise) allows sending notifications to almost every popular messaging platform available today:

- **Chat**: Telegram, WhatsApp, Slack, Discord, Microsoft Teams, Mattermost, Matrix, Rocket.Chat.
- **Push**: Pushover, Gotify, ntfy, Pushbullet, SimplePush.
- **Email & SMS**: AWS SES, SendGrid, Twilio, MessageBird, Clickatell.
- **Custom**: Raw Webhooks, MQTT, Home Assistant, XMPP.

### Docker Compose Deployment for Apprise

```yaml
version: '3.8'

services:
  apprise:
    image: caronc/apprise:latest
    container_name: apprise-api
    restart: always
    ports:
      - '8000:8000'
    volumes:
      - ./apprise/config:/config # Persistent storage for apprise.yml
```

### Multi-Service Configuration (apprise.yml)

Create a configuration file mounted to the container (or configured via Apprise Web UI at `/cfg/apprise`):

```yaml
# config/apprise.yml
urls:
  # DevOps Slack Alert Channel
  - slack://TokenA/TokenB/TokenC?tag=devops

  # Telegram Bot
  - tgram://123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11/-1001234567890?tag=telegram,alerts

  # Discord Webhook
  - discord://webhook_id/webhook_token?tag=discord

  # Pushover mobile push
  - pover://user_key@app_token?tag=push

  # Email via SMTP
  - mailto://user:password@smtp.example.com?to=ops@example.com&tag=email
```

### Connecting Payload CMS to Apprise

In Payload CMS, open **Notification Settings**:

- **Delivery Mode**: `Self-Hosted`
- **Apprise Base URL**: `http://localhost:8000` (or `https://apprise.example.com`)
- **Apprise Config Key**: `apprise` (matches the `/notify/:key` endpoint on your Apprise server)
- **Apprise Bearer Token**: Optional bearer token if your Apprise instance is protected
- **Apprise Tags**: Comma-separated list of services to receive alerts (e.g. `devops,telegram,push`)

### Tag-Based Multi-Channel Routing

When an event triggers `dispatchEvent()` or `notify()`:

1. Payload sends an HTTP POST request to `{appriseUrl}/notify/{appriseConfigKey}`:
   ```json
   {
     "title": "orders.created",
     "body": "{\"orderId\": \"1024\", \"amount\": 199.99}",
     "tags": "telegram,devops"
   }
   ```
2. Apprise reads the `tags` field and fans out the notification exclusively to endpoints tagged with `telegram` or `devops` in `apprise.yml`.

---

## Managed Cloud, Billing Portal & Usage Analytics

### 1. Notification Settings & Billing Management

Open **Notifications → Notification Settings** (`/admin/globals/notification-settings`) in the Payload Admin Panel:

- **Managed Cloud (`saas`)** renders the embedded `NotificationDashboard` component, showing your Tenant ID, active plan (`Free`, `Starter`, `Growth`, `Pro`), live Valkey/Redis quota bars, threshold warnings (`80%` / `100%`), daily/monthly usage history, and in-panel tier controls (`Subscribe`, `Upgrade`, `Downgrade`, `Cancel`, `Resume`, or open the `https://bunyaan.io` Billing Portal).
- **Hybrid Email & SMS**: Even in `mode: 'saas'`, configuring BYO Resend / Payload SMTP or Twilio / Telnyx routes Email and SMS through your own provider accounts while still metering and displaying them in **Usage & Analytics**.

### 2. Usage & Analytics Admin View

The plugin injects a dedicated **Usage & Analytics** view in the Payload Admin sidebar under **Notifications** (`/admin/globals/notification-analytics` and `/admin/usage-analytics`):

- **Managed Service Gate**: When **Delivery Mode** is `self-hosted`, unconnected, or canceled, the view displays:
  > _"This is only available to managed service, subscribe to one of our services to enable tracking usage and analytics in admin panel"_
  > with direct buttons to configure **Notification Settings** or open the billing portal.
- **Active Analytics Dashboard**: When on an active Managed Cloud subscription (`active` or `trialing`), administrators can inspect:
  - **All 6 Channels**: WebSockets (Soketi), Web Push Notifications, Telegram, WhatsApp, Email, and SMS.
  - **8 Time Windows**: `Live Tracking` (last 5 minutes + real-time Soketi connection & channel counts), `Today`, `Yesterday`, `This Week`, `Last Week`, `This Month`, `This Year`, and `Overall`.
  - **Delivery & Resource Metrics**: Active socket connections, burst rate (`req/min`), sent, delivered, failed, throttled, delivery rate %, monthly quota utilization & warnings, registered Web Push devices, linked Telegram/WhatsApp users, and unread in-app alerts.
  - **Interactive Charts**: 30-day multi-channel/outcome stacked bar chart (`daily30d`), selected-period channel share donut, and 12-month delivery vs. failure comparison (`monthly12m`).

---

## Plugin Options Reference

```typescript
export interface PluginOptions {
  /** Collections that should have real-time notification hooks attached */
  collections?: Partial<Record<CollectionSlug, true | CollectionHookConfig>>

  /** Master kill-switch. When true, collections are injected for migration consistency but runtime hooks are skipped */
  disabled?: boolean

  /** Override the SaaS gateway URL @default 'https://bunyaan.io/api/v1' */
  saasGatewayUrl?: string

  /** Slug of the users collection used for relationships @default 'users' */
  usersCollection?: string

  /**
   * Custom predicate returning true when an authenticated user holds admin
   * notification privileges (authorizes `private-admin-*` WebSocket channels,
   * `recipients: 'admins'` broadcasts, and collection/global admin access).
   *
   * @default Checks `user.role` / `user.roles` for `'admin'` only.
   */
  isAdmin?: (user: unknown) => boolean

  /** Slug of the notification settings global @default 'notification-settings' */
  settingsGlobal?: string

  /** Admin group label for plugin collections and globals @default { en: 'Notifications', ar: 'الإشعارات' } */
  adminGroup?: { en: string; ar: string } | string

  /** Custom email template. Pass a file path string (EJS) or a render function */
  emailTemplate?: string | ((data: RenderEmailTemplateOptions) => string)

  /** Override notification templates globally or per-locale */
  templates?: NotificationTemplatesMap | Record<string, NotificationTemplatesMap>

  /** Custom site branding resolver (brandName, siteName, logoUrl, iconUrl, serverUrl, domain, contactEmail) */
  siteInfoResolver?: (
    payload: Payload,
    locale?: string,
  ) => Promise<SiteInfoResolution> | SiteInfoResolution

  /** Web Push options */
  push?: {
    enabled?: boolean
    subscriptionsSlug?: string // @default 'push-subscriptions'
    vapidPublicKey?: string
    vapidPrivateKey?: string
    vapidSubject?: string
    showInAdmin?: boolean // @default false (hidden behind-the-scenes collection)
  }

  /** Persistent In-App Alerts collection, /admin/my-alerts view & header bell */
  alerts?: {
    enabled?: boolean
    relatedCollections?: string[]
    slug?: string // @default 'alerts'
    view?: boolean | { path?: string; Component?: string }
    bell?: boolean | { Component?: string }
  }

  /** Outbound & inbound HMAC-SHA256 webhooks */
  webhooks?: {
    outboundUrl?: string
    outboundSecret?: string
    inboundSecret?: string
  }

  /** Control which REST API endpoints are registered */
  endpoints?: {
    prefix?: string // @default '/ws'  → /api/ws/auth, /api/ws/connections, etc.
    connections?: boolean // @default true
    auth?: boolean // @default true
    channels?: boolean // @default true
    webhooks?: boolean // @default true
    adminAlert?: boolean // @default true
  }

  /** Control which notification channels are active */
  channels?: {
    email?: boolean // @default true
    sms?: boolean // @default true
    realtime?: boolean // @default true
    push?: boolean // @default true
    whatsapp?: boolean // @default true
    telegram?: boolean // @default true
    apprise?: boolean // @default true
    database?: boolean // @default true
    alert?: boolean // @default true
  }

  /** Control which collections and admin analytics views are injected */
  injectCollections?: {
    notificationPreferences?: boolean // @default true
    realtimeLogs?: boolean // @default true
    alerts?: boolean // @default true
    pushSubscriptions?: boolean // @default true
    notificationAnalytics?: boolean // @default true
  }
}
```

---

## Built-In REST Endpoints

Endpoints mount under `/api{prefix}` (default prefix: `/ws`):

| Method   | Path                               | Description                                                                                                                        |
| :------- | :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/ws/connections`              | Admin-only: retrieve subscription count and occupied status for a validated channel                                                 |
| `POST`   | `/api/ws/auth`                     | Authenticate private/presence WebSocket channels with strict Pusher `socket_id`/`channel_name` validation (local HMAC or SaaS proxy)|
| `GET`    | `/api/ws/channels`                 | Admin-only: list active occupied channels (validates `filter_by_prefix`)                                                            |
| `POST`   | `/api/ws/webhooks`                 | Receive and verify Pusher/Soketi lifecycle webhooks (constant-time HMAC verified)                                                   |
| `POST`   | `/api/admin-alert`                 | Admin-only broadcast gateway (rejects `private-*` / `presence-*` channel names and invalid payloads)                                |
| `GET`    | `/api/ws/alerts/unread-count`      | Return `{ unreadCount, criticalCount }` for the current user                                                                       |
| `PATCH`  | `/api/ws/alerts/mark-all-read`     | Bulk-mark unread user alerts as read                                                                                               |
| `GET`    | `/api/ws/push/vapid-public-key`    | Return public VAPID key (auto-generated on `onInit` if absent) for browser push subscription                                       |
| `POST`   | `/api/ws/push/subscribe`           | Save/update a browser `PushSubscription` in `push-subscriptions`                                                                   |
| `DELETE` | `/api/ws/push/unsubscribe`         | Deactivate a browser push subscription                                                                                             |
| `GET`    | `/api/ws/telegram/status`          | Check whether the current user has a linked `telegramChatId`                                                                       |
| `POST`   | `/api/ws/telegram/connect`         | Mint a signed one-click `https://t.me/<Bot>?start=tk_...` onboarding URL                                                           |
| `DELETE` | `/api/ws/telegram/disconnect`      | Unlink the current user's Telegram chat from `notification-preferences`                                                            |
| `POST`   | `/api/ws/webhooks/inbound/:source` | HMAC-SHA256 / `x-telegram-bot-api-secret-token` verified inbound webhook listener (Telegram linking, Twilio, Resend, Stripe, etc.) |
| `GET`    | `/api/ws/billing/status`           | Admin-only Managed Cloud billing status, monthly usage, warnings, and plan history                                                 |
| `GET`    | `/api/ws/billing/analytics`        | Admin-only 6-channel / 8-period Usage & Analytics telemetry (returns gate payload when Managed Cloud is inactive)                  |
| `POST`   | `/api/ws/billing/connect`          | Admin-only connect/verify SaaS API key, Secret Key, and Tenant ID with `bunyaan.io`                                                |
| `POST`   | `/api/ws/billing/subscription`     | Admin-only subscribe, upgrade, downgrade, cancel, resume, or open Billing Portal session                                           |
| `POST`   | `/api/ws/billing/webhook`          | HMAC-signed (`x-bunyaan-billing-signature`) webhook receiver syncing plan upgrades, cancellations & quota alerts                   |

Legacy routes `/api/soketi/*` are preserved for backward compatibility.

---

## User Preferences & Audit Trail

### Notification Preferences

The plugin automatically injects the `notification-preferences` collection. Each user can configure their individual notification preferences across events:

- Relationship to `users` collection.
- Boolean flags for registered events (`appointmentReminder`, `orderPlaced`, `newsletters`).
- In `notify()`, if a user has explicitly disabled an event, the dispatcher automatically skips delivery for that recipient.

### Realtime Logs Audit Trail

The plugin injects the `realtime-logs` collection:

- Read-only audit log storing all webhook events received from the WebSocket server (`channel_occupied`, `member_added`, `member_removed`).
- Stores raw JSON payloads, socket IDs, user IDs, and timestamps.

---

## Subpath Exports

| Export Subpath                                               | Target Environment      | Contents                                                                                                                                                                                                            |
| :----------------------------------------------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@bunyaan/payload-realtime`                                  | Server                  | Plugin factory (`realtimePlugin`), `sendNotification()`, `notify()`, `resolveBrandIdentity()`, `registerNotificationTemplates()`, `dispatchEvent()`, hook factories, Telegram onboarding helpers, analytics helpers |
| `@bunyaan/payload-realtime/react`                            | Client (`'use client'`) | `NotificationProvider`, `useNotifications`, `usePresence`, `useTypingIndicator`, `useConnectionStatus`, `usePushSubscription`, `useTelegramConnection`, `ConnectTelegramButton`, `LiveIndicator`                    |
| `@bunyaan/payload-realtime/client`                           | Client (`'use client'`) | `AdminLiveToast`, `NotificationDashboard`, `NotificationBell`, `NotificationPreferencesForm`, `PushNotificationToggle`, `ConnectTelegramButton`, `useTelegramConnection`, `UsageAnalyticsPageView`                  |
| `@bunyaan/payload-realtime/components/ConnectTelegramButton` | Client (`'use client'`) | Standalone `ConnectTelegramButton` component & `useTelegramConnection()` hook                                                                                                                                       |
| `@bunyaan/payload-realtime/admin`                            | Client (`'use client'`) | `NotificationBellAction`, `AlertsWidget`, `AlertsPageView`, `AlertsPagination`, `AlertsSkeleton`, `AlertCard`, `UserPickerField`, `UsageAnalyticsPageView`                                                          |
| `@bunyaan/payload-realtime/admin/AlertsPageViewServer`       | Server                  | Payload Admin `<DefaultTemplate>` wrapper for `/admin/my-alerts`                                                                                                                                                    |
| `@bunyaan/payload-realtime/admin/UsageAnalyticsViewServer`   | Server                  | Payload Admin `<DefaultTemplate>` wrapper for `/admin/usage-analytics`                                                                                                                                              |
| `@bunyaan/payload-realtime/globals/NotificationAnalytics`    | Server                  | `createNotificationAnalyticsGlobal()` sidebar view global (`notification-analytics`)                                                                                                                                |
| `@bunyaan/payload-realtime/services/managedQuota`            | Server                  | Valkey/Redis quota & rate-limit metering, `recordManagedChannelOutcome()`, `getManagedUsageAnalytics()`, HMAC signing                                                                                               |
| `@bunyaan/payload-realtime/channels/push`                    | Server                  | Native RFC 8291 Web Push `dispatchPush()`, `generateVapidKeys()`                                                                                                                                                    |
| `@bunyaan/payload-realtime/channels/apprise`                 | Server                  | `dispatchApprise()`, `dispatchWhatsApp()`, `dispatchTelegram()`                                                                                                                                                     |
| `@bunyaan/payload-realtime/collections/PushSubscriptions`    | Server                  | `PushSubscriptions` collection config                                                                                                                                                                               |
| `@bunyaan/payload-realtime/services/channelRouter`           | Server                  | `resolveAllowedChannels()`, `isWithinQuietHours()`                                                                                                                                                                  |
| `@bunyaan/payload-realtime/dispatcher/saasGateway`           | Server                  | `dispatchViaSaasGateway()`                                                                                                                                                                                          |
| `@bunyaan/payload-realtime/webhooks/outboundWebhook`         | Server                  | HMAC-signed `dispatchOutboundWebhook()`                                                                                                                                                                             |
| `@bunyaan/payload-realtime/collections/Alerts`               | Server                  | `Alerts` persistent in-app collection config & `alerts` helpers                                                                                                                                                     |
| `@bunyaan/payload-realtime/channels/alerts`                  | Server                  | Persistent in-app alerts dispatcher (`addAlert`, `dispatchAlert`)                                                                                                                                                   |
| `@bunyaan/payload-realtime/actions/alerts`                   | Server                  | Alerts & `getNotificationClientConfigAction()` Next.js Server Actions                                                                                                                                               |
| `@bunyaan/payload-realtime/dispatcher/notify`                | Server                  | Unified `notify()` omnichannel dispatcher                                                                                                                                                                           |
| `@bunyaan/payload-realtime/dispatcher/dispatchEvent`         | Server                  | Low-level `dispatchEvent()` & `dispatchEventAsync()` Socket/Apprise dispatcher                                                                                                                                      |
| `@bunyaan/payload-realtime/channels/email`                   | Server                  | Direct `dispatchEmail()` channel dispatcher                                                                                                                                                                         |
| `@bunyaan/payload-realtime/channels/sms`                     | Server                  | Direct `dispatchSMS()` channel dispatcher (Twilio REST / Telnyx / Payload / Apprise)                                                                                                                                |
| `@bunyaan/payload-realtime/channels/realtime`                | Server                  | Direct `dispatchRealtime()` channel dispatcher                                                                                                                                                                      |
| `@bunyaan/payload-realtime/channels/database`                | Server                  | Direct `dispatchDatabase()` channel dispatcher                                                                                                                                                                      |
| `@bunyaan/payload-realtime/templates/compiler`               | Server                  | `renderEmailTemplate()`, `registerDefaultEmailLayout()`, `registerSiteInfoResolver()`                                                                                                                               |
| `@bunyaan/payload-realtime/presets`                          | Server                  | Generic helpers: `sendNotification()`, `sendAlertForAdmins()`, `sendEmailForAdmins()`, `escapeHtml()`                                                                                                               |
| `@bunyaan/payload-realtime/utils/config`                     | Server                  | `getNotificationsConfig()`, `getUsersCollectionFromPayload()`, `getIsAdminFromPayload()`, `resolveAdminUsers()`                                                                                                     |

> **Collections & Globals Registered**: `notification-preferences`, `realtime-logs`, `alerts`, `push-subscriptions` _(hidden behind-the-scenes collection by default; pass `push: { showInAdmin: true }` to inspect it in Admin)_, `notification-settings` (global), and `notification-analytics` (sidebar global & `/admin/usage-analytics` custom view).

---

## Documentation & Architecture Guides

### Platform-Wide Documentation (`packages/create-asaas-app/template/docs`)

- 📖 **[Master Documentation Index](../../packages/create-asaas-app/template/docs/index.md)**
- 🔔 **[6.0 Notifications & In-App Alerts Guide](../../packages/create-asaas-app/template/docs/6.0-notifications-and-alerts.md)**
- 🏗️ **[6.1 Realtime Notifications Architecture, Tiers & Server Actions](../../packages/create-asaas-app/template/docs/6.1-realtime-architecture.md)**
- 🚨 **[6.2 Persistent In-App Alerts System](../../packages/create-asaas-app/template/docs/6.2-realtime-alerts-system.md)**
- 🚀 **[6.3 Realtime Notifications Deployment (Soketi, Apprise & Managed Gateway)](../../packages/create-asaas-app/template/docs/6.3-realtime-deployment.md)**
- 🏛️ **[1.1 Platform Architecture Overview](../../packages/create-asaas-app/template/docs/1.1-architecture.md)**

### Local Plugin Operations & Gateway Specs

- 🚀 **[Managed Service Implementation Plan](./docs/managed-service-implementation-plan.md)**
- ⚡ **[Socket Service Lifecycle](./docs/socket-service-lifecycle.md)**
- 🌐 **[SaaS Gateway Setup](./docs/saas-gateway-setup.md)**
- 💳 **[SaaS Gateway Monetization Guide](./docs/saas-gateway-monetization-guide.md)**
- 📋 **[Implementation Log](./docs/implementation-log.md)**

---

## License

MIT © [Bunyaan](https://github.com/levantX)
