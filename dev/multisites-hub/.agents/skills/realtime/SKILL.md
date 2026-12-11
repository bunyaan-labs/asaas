---
name: realtime
description: Comprehensive architectural guide and developer manual for multichannel real-time notifications (Email, SMS, WebSockets, Soketi, Apprise, Push, Telegram, WhatsApp) in the Asaas Foundation ecosystem.
---

# Real-Time Notifications — AI Agent Developer Guide & Skill

> **Read this skill before designing, implementing, configuring, or extending notification workflows in Asaas.**
> It provides definitive, production-grade patterns for multichannel notification dispatching (Email, SMS, WebSockets/Soketi, Push, Telegram, WhatsApp) using `@bunyaan/payload-realtime` and `@bunyaan/asaas/notifications`.

---

## 1. Architectural Philosophy & Zero-Blocking Mandate

### The Zero-Blocking Mandate (CRITICAL ARCHITECTURAL RULE)
Notification dispatching must **NEVER** block primary request threads, database mutations, or checkout pipelines.

- **Rule**: If an external transport (Soketi, Twilio, Apprise, SMTP server) is slow, times out, or fails completely, the user's primary action (e.g. order checkout, booking reservation, comment creation) **MUST NOT** fail or experience latency.
- **Pattern**:
  - All collection hooks (`afterChange`, `afterDelete`) must fire notification dispatching asynchronously in the background.
  - Wrap async dispatching in `setImmediate()` or unhandled rejection catchers (`notify(...).catch(err => payload.logger.error(...))`).
  - Do not await external network dispatches in synchronous database transactions.

### Package Topology & Subpath Exports

```
@bunyaan/payload-realtime/
├── . (main)             → realtimePlugin, notify, dispatchEvent, presets, factories
├── ./react              → NotificationProvider, useNotifications, usePresence, useTypingIndicator (ZERO Payload dependency)
├── ./client             → NotificationDashboard, AdminLiveToast (Payload Admin components)
├── ./admin              → NotificationBellAction, AlertsPageView, AlertsPagination, AlertsSkeleton, AlertsWidget, AlertCard
└── ./server             → Server-only utilities and dispatchers
```

In downstream consumer applications built on Asaas, everything is re-exported under:
```ts
import {
  notify,
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  sendEmailForAdmins,
  createAfterChangeHook,
} from '@bunyaan/asaas/notifications'
```

### The Three Function Tiers: Dispatchers vs. Presets vs. Server Actions

| Tier | Environment | Client-Callable (`'use client'`) | Primary Responsibility | Examples |
| :--- | :--- | :---: | :--- | :--- |
| **Dispatcher** | Server-Only | ❌ No | Low-level transmission engine across channels (WebSockets, Email, SMS, DB). | `notify()`, `dispatchEvent()`, `dispatchAlert()` |
| **Preset** | Server-Only | ❌ No | Pre-configured business scenarios with bilingual copy and channel routing. | `notifyOrderPlaced()`, `notifyBookingCreated()`, `sendAlertNotification()` |
| **Server Action** | Next.js Server Action | ✅ Yes | Secure RPC bridge; validates sessions via `payload.auth({ headers })` and delegates to presets. | `getUserAlertsAction()`, `markAlertsAsSeenAction()`, `sendAlertNotificationAction()` |

> **CRITICAL RULE**: Never import Presets or Dispatchers into Client Components (`'use client'`). Always expose an action in `src/actions/*.action.ts` (`'use server'`) to bridge client component interactions to server presets. See [`6.1-realtime-architecture.md`](../../../docs/6.1-realtime-architecture.md).

---

## 2. Mounting & Configuration


### Pattern A: Mounted via `@bunyaan/asaas` (Recommended for Asaas Apps)

Inside `src/payload.config.ts`:

```ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      plugins: {
        realtime: {
          usersCollection: 'users',
          settingsGlobal: 'notification-settings',
          adminGroup: { en: 'Notifications', ar: 'الإشعارات' },
          emailTemplate: './src/emails/custom-template.ejs', // file path or custom render function
          channels: {
            email: true,
            sms: true,
            realtime: true,
            database: true,
          },
          endpoints: {
            prefix: '/ws',      // mounts /api/ws/auth, /api/ws/connections, etc.
            connections: true,
            auth: true,
            channels: true,
            webhooks: true,
            adminAlert: true,
          },
          injectCollections: {
            notificationPreferences: true,
            realtimeLogs: true,
          },
          collections: {
            orders: {
              events: ['create', 'update'],
              condition: ({ doc }) => doc.status === 'paid',
              transform: ({ doc }) => ({ orderId: doc.id, total: doc.total, customer: doc.customer }),
              eventName: ({ operation }) => `orders.${operation}`,
            },
            reservations: {
              events: ['create', 'update'],
              condition: ({ doc }) => doc.status === 'confirmed',
            },
          },
        },
      },
    }),
  ],
})
```

### Pattern B: Standalone Mounting (Without Master Platform Plugin)

```ts
import { realtimePlugin } from '@bunyaan/payload-realtime'

export default buildConfig({
  plugins: [
    realtimePlugin({
      // Pass your application's admin role predicate (defaults to 'admin' role only; does not assume 'editor')
      isAdmin: (user: any) => user?.role === 'admin' || user?.roles?.includes('ops-admin'),
      collections: {
        posts: true,
      },
      channels: {
        email: true,
        realtime: true,
      },
    }),
  ],
})
```

---

## 3. Unified Omnichannel Dispatching (`notify`)

The `notify()` function is the unified orchestrator for dispatching events across all channels simultaneously.

### Full API Signature

```ts
import { notify } from '@bunyaan/asaas/notifications'

await notify({
  payload,                          // Payload instance (required for DB & Email)
  event: 'orders.paid',             // Dot-namespaced event name
  recipients: 'admins',             // 'admins' | 'user' | string userId | RecipientInfo | RecipientInfo[]
  channels: ['email', 'realtime', 'database'], // 'email' | 'sms' | 'realtime' | 'database'
  locale: 'ar',                     // 'en' | 'ar' (defaults to 'en')
  subject: 'طلب جديد مؤكد #1042',
  content: 'قام العميل بإتمام عملية الدفع بنجاح.',
  cta: {
    url: 'https://example.com/admin/collections/orders/1042',
    buttonLabel: 'عرض تفاصيل الطلب',
  },
  data: {
    orderNumber: '1042',
    total: 350,
    currency: 'USD',
  },
})
```

### Recipient Resolution Rules

1. `'admins'`: Resolves admin recipients from the configured `usersCollection` via the `isAdmin` predicate configured on `realtimePlugin({ isAdmin })` (`@bunyaan/asaas` automatically wires `getRoleChecks().isAdmin`; standalone installations default strictly to the `'admin'` role with zero `'editor'` assumptions). Checks each resolved admin's preferences in `notification-preferences` and skips anyone who opted out of the event.
2. `'user'`: Resolves to the user specified in `data.userId` or `data.user`.
3. `string`: If it contains `@`, treated as an email address; if digits/plus, treated as a phone number; otherwise treated as a Payload user ID.
4. `{ email?: string, phone?: string, userId?: string }`: Explicit recipient target.
5. `Array<RecipientInfo | string>`: Batch array of recipients.

---

## 4. Built-in Transactional Presets

The plugin provides high-level transactional preset functions with pre-composed, bilingual email copy and administrator alerts:

| Preset Helper | Typical Trigger | Target Channels |
| :--- | :--- | :--- |
| `notifyOrderPlaced(args)` | Checkout completed | Email, Realtime, DB |
| `notifyBookingCreated(args)` | Service reserved | Email, Realtime, DB |
| `notifyRefundRaised(args)` | Customer refund requested | Email, Realtime, DB |
| `notifyBookingRescheduled(args)` | Booking slot changed | Email, Realtime, DB |
| `notifyBookingCancelled(args)` | Booking cancelled | Email, Realtime, DB |
| `sendEmailForAdmins(args)` | Security or system alert | Email to all admins |
| `sendAlertForAdmins(alert, payload)` | System/business alert | In-App Alert to all admins |
| `sendAlertNotification(userId, alert, payload)` | Targeted user notification | In-App Alert to specific user |

### Example: Order Placed Preset

```ts
import { notifyOrderPlaced } from '@bunyaan/asaas/notifications'

await notifyOrderPlaced({
  payload,
  orderNumber: 'ORD-9912',
  customerName: 'Ahmad Al-Mansoor',
  customerEmail: 'ahmad@example.com',
  total: 520,
  currency: 'USD',
  locale: 'ar',
})
```

---

## 5. Email Channel Setup & Branded Email Templating (No Raw `payload.sendEmail()` Boilerplate)

### Mandatory Rule for AI Agents: Use `@bunyaan/asaas/notifications` Over Raw `payload.sendEmail()`
- **DO NOT** write raw `payload.sendEmail({ to, subject, html })` calls with hand-rolled HTML strings or manual `app-settings` lookups in application features.
- **ALWAYS** send emails through `@bunyaan/asaas/notifications` (`sendNotification`, `notify`, `sendEmailNotification`, `sendEmailForAdmins`, or `dispatchEmail`).
- Under the hood, the plugin delegates transport delivery to Payload's configured email adapter (`payload.sendEmail()`), while eliminating all boilerplate by automatically providing:
  1. Responsive EJS + `juice` CSS-inlined HTML layout (`getAsaasEmailTemplate`) with dark mode and RTL/LTR (`ar`/`en`) typography.
  2. Automatic CMS brand resolution (`asaasSiteInfoResolver` resolving site name, logo URL, and contact email from `app-settings`).
  3. Per-user category preference and quiet-hours filtering (`notification-preferences`).
  4. Runtime Admin Panel controls (`NotificationSettings` global: `emailEnabled`, `emailFromAddress`, `emailFromName`).
  5. Zero-blocking silent error recovery with structured `[notifications:email]` warning logs.

### Mail Server Credentials (`.env` & `src/payload.config.ts`) & Admin Overrides
1. **Payload Email Adapter (`src/payload.config.ts` + `.env`)**:
   `src/payload.config.ts` wires `@payloadcms/email-nodemailer` (`nodemailerAdapter`) to `.env`:
   - `SMTP_HOST` — Mail server hostname (e.g. `smtp.resend.com`, `smtp.sendgrid.net`, AWS SES)
   - `SMTP_PORT` — Port (`587` or `465`)
   - `SMTP_USER` — SMTP username
   - `SMTP_PASS` — SMTP password or API key
   - `SMTP_FROM_EMAIL` — Default sender email (`defaultFromAddress`)
   - `SMTP_FROM_NAME` — Default sender name (`defaultFromName`)
   - `SMTP_ALLOW_INSECURE` — `'true'` only for local dev SMTP servers with self-signed certificates
2. **Runtime Overrides (`NotificationSettings` → Email Channel Settings)**:
   - `emailEnabled` (checkbox, default `true`): Toggle outgoing notification emails at runtime.
   - `emailFromAddress` (email): Optional sender address override (`args.from || settings.emailFromAddress`; falls back to `SMTP_FROM_EMAIL`).
   - `emailFromName` (text): Optional sender display name override (`settings.emailFromName || settings.senderName`).

### How the Email Template Pipeline Works
1. **EJS Compilation**: Renders structured HTML with dynamic placeholders (`<%= subject %>`, `<%= content %>`, `<%= branding.brandName %>`).
2. **Juice CSS Inlining**: Inlines all `<style>` rules into inline `style="..."` attributes on every HTML tag.
3. **Dynamic CMS Settings Fallback**:
   - Queries `site-settings` or `email-settings` globals to resolve:
     - `brandName` (e.g. "Asaas Store")
     - `logoUrl` (resolved from CMS media collection)
     - `primaryColor` (e.g. `#10b981`)
     - `footerText` (copyright & legal text)
     - `socialLinks` (Twitter, LinkedIn, Facebook)
4. **Bilingual RTL/LTR Support**:
   - When `locale === 'ar'`, applies `dir="rtl"` and appropriate Arabic typography fonts and alignment.
   - When `locale === 'en'`, applies `dir="ltr"`.

### Customizing Email Templates

#### Option A: Custom EJS File
Set `emailTemplate: './src/emails/custom-email.ejs'` in plugin options:

```html
<!DOCTYPE html>
<html lang="<%= locale %>" dir="<%= locale === 'ar' ? 'rtl' : 'ltr' %>">
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; }
      .card { background-color: #ffffff; border-radius: 8px; padding: 32px; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; }
      .btn { display: inline-block; background-color: <%= branding.primaryColor %>; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; margin-top: 20px; }
      .footer { text-align: center; font-size: 12px; color: #64748b; margin-top: 24px; }
    </style>
  </head>
  <body>
    <div class="card">
      <% if (branding.logoUrl) { %>
        <img src="<%= branding.logoUrl %>" alt="<%= branding.brandName %>" height="40" style="margin-bottom: 24px;" />
      <% } else { %>
        <h2 style="color: <%= branding.primaryColor %>;"><%= branding.brandName %></h2>
      <% } %>
      
      <h1><%= subject %></h1>
      <p style="font-size: 16px; line-height: 1.6; color: #334155;"><%= content %></p>

      <% if (cta && cta.url) { %>
        <a href="<%= cta.url %>" class="btn"><%= cta.buttonLabel %></a>
      <% } %>

      <div class="footer">
        <p><%= branding.footerText %></p>
      </div>
    </div>
  </body>
</html>
```

#### Option B: Programmatic Render Function
```ts
realtime: {
  emailTemplate: ({ subject, content, cta, branding, locale }) => `
    <div dir="${locale === 'ar' ? 'rtl' : 'ltr'}" style="font-family: system-ui; max-width: 600px; margin: 0 auto; padding: 24px;">
      <h1 style="color: ${branding.primaryColor}">${branding.brandName}</h1>
      <h2>${subject}</h2>
      <p>${content}</p>
      ${cta ? `<a href="${cta.url}" style="background: ${branding.primaryColor}; color: #fff; padding: 10px 20px; display: inline-block; border-radius: 4px; text-decoration: none;">${cta.buttonLabel}</a>` : ''}
    </div>
  `,
}
```

---

## 6. Remote Socket Server Integration (Soketi & Pusher-Compatible)

For real-time WebSockets without monthly SaaS costs, the system connects directly to **Soketi** (open-source, Pusher v7 protocol compatible).

### 1. Soketi Docker Deployment (`docker-compose.yml`)

```yaml
version: '3.8'
services:
  soketi:
    image: 'quay.io/soketi/soketi:1.6-16-alpine'
    restart: unless-stopped
    ports:
      - '6001:6001'
    environment:
      SOKETI_DEBUG: '0'
      SOKETI_METRICS_SERVER_PORT: '9601'
      SOKETI_DEFAULT_APP_ID: 'asaas-app'
      SOKETI_DEFAULT_APP_KEY: 'asaas-key'
      SOKETI_DEFAULT_APP_SECRET: 'asaas-secret-change-me'
```

### 2. Payload Configuration

Configure the server via the `notification-settings` global or environment variables:
- `wsHost`: `soketi.internal` (or public domain)
- `wsPort`: `6001`
- `wsAppId`: `asaas-app`
- `wsAppKey`: `asaas-key`
- `wsAppSecret`: `asaas-secret-change-me`

### 3. Server Endpoints
- **Channel Authorization**: `/api/ws/auth` (authenticates private channels `private-*` and presence channels `presence-*` using Payload session cookies or Better Auth headers).
- **Webhooks**: `/api/ws/webhooks` (receives Soketi channel_occupied, channel_vacated, member_added, member_removed events).

### 4. Client Connection Best Practices (CRITICAL)
When initializing `pusher-js` in Next.js frontend code:
- **ALWAYS** set `disableStats: true` (prevents Pusher from attempting to send ping telemetry to `stats.pusher.com`).
- Use `forceTLS: false` for local or internal non-SSL development.

```ts
import Pusher from 'pusher-js'

const pusher = new Pusher(process.env.NEXT_PUBLIC_WS_KEY!, {
  wsHost: process.env.NEXT_PUBLIC_WS_HOST,
  wsPort: Number(process.env.NEXT_PUBLIC_WS_PORT || 6001),
  forceTLS: process.env.NODE_ENV === 'production',
  disableStats: true,
  enabledTransports: ['ws', 'wss'],
  authEndpoint: '/api/ws/auth',
})
```

---

## 7. Remote Apprise Instance (Telegram, WhatsApp, Push)

Apprise provides unified dispatching across 80+ push and chat services without bloating Node.js dependencies.

### 1. Apprise Docker Deployment (`docker-compose.yml`)

```yaml
version: '3.8'
services:
  apprise:
    image: 'caronc/apprise:latest'
    restart: unless-stopped
    ports:
      - '8000:8000'
```

### 2. Payload Configuration
In `notification-settings` global:
- `appriseUrl`: `http://apprise:8000/notify`
- `appriseBearerToken`: optional security token

### 3. Service URL Schemes
Pass URLs via Apprise configuration or recipient tags:
- **Telegram**: `tgram://bot_token/chat_id`
- **WhatsApp**: `whatsapp://...`
- **Discord**: `discord://webhook_id/webhook_token`
- **Slack**: `slack://TokenA/TokenB/TokenC`
- **Pushover**: `pover://user_key@token`
- **Gotify**: `gotify://hostname/token`

---

## 8. Frontend React Hooks & Components

Frontend real-time capabilities are imported directly from `@bunyaan/payload-realtime/react`. This package has **zero dependency on Payload CMS**, requiring only React and `pusher-js`.

### 1. Root Layout Provider (`<NotificationProvider>`)

Wrap your frontend root layout:

```tsx
// src/app/(frontend)/layout.tsx
'use client'

import { NotificationProvider } from '@bunyaan/payload-realtime/react'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        <NotificationProvider
          wsKey={process.env.NEXT_PUBLIC_WS_KEY!}
          wsHost={process.env.NEXT_PUBLIC_WS_HOST}
          wsPort={Number(process.env.NEXT_PUBLIC_WS_PORT || 6001)}
        >
          {children}
        </NotificationProvider>
      </body>
    </html>
  )
}
```

### 2. In-App Notifications Hook (`useNotifications`)

```tsx
'use client'

import { useNotifications } from '@bunyaan/payload-realtime/react'

export function UserNotificationCenter({ userId }: { userId: string }) {
  const {
    messages,
    clearMessages,
  } = useNotifications({
    channel: `private-user-${userId}`,
  })
  const [unseenCount, setUnseenCount] = useState(0)

  return (
    <div className="relative">
      <button className="relative p-2 text-foreground">
        <span>🔔</span>
        {unseenCount > 0 && (
          <span className="absolute top-0 right-0 bg-red-600 text-white rounded-full text-xs px-1.5 py-0.5">
            {unseenCount}
          </span>
        )}
      </button>

      <div className="dropdown-menu">
        <div className="flex justify-between p-2 border-b">
          <h3>Notifications</h3>
          {unseenCount > 0 && (
            <button onClick={() => setUnseenCount(0)} className="text-xs text-primary">
              Mark all seen
            </button>
          )}
        </div>
        <ul>
          {messages.map((notif: any) => (
            <li
              key={notif.id}
              className={`p-3 border-b ${!notif.seen ? 'bg-muted/50 font-semibold' : ''}`}
            >
              <h4>{notif.title}</h4>
              <p className="text-sm text-muted-foreground">{notif.message}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
```

### 3. Collaboration & Presence (`usePresence`)

```tsx
'use client'

import { usePresence } from '@bunyaan/payload-realtime/react'

export function LiveCollaborators({ docId, currentUser }: { docId: string; currentUser: any }) {
  const { members, count } = usePresence(`presence-doc-${docId}`, {
    id: currentUser.id,
    info: { name: currentUser.name, avatar: currentUser.avatar },
  })

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">{count} viewing</span>
      <div className="flex -space-x-2">
        {members.map((m) => (
          <img
            key={m.id}
            src={m.info.avatar || '/default-avatar.png'}
            title={m.info.name}
            className="w-6 h-6 rounded-full border-2 border-background"
          />
        ))}
      </div>
    </div>
  )
}
```

### 4. Admin Live Toast Alerts (`<AdminLiveToast />`)

Imported from `@bunyaan/payload-realtime/client`. Mounts automatically in the Payload Admin panel to display real-time toast alerts with optional audio chime when high-priority business events occur (new orders, urgent support tickets).

---

## 9. Automated Collection Hooks

Instead of manually invoking `notify()` across every mutation, attach automated notification hooks directly to collection definitions:

```ts
import { createAfterChangeHook, createAfterDeleteHook } from '@bunyaan/asaas/notifications'

export const Invoices: CollectionConfig = {
  slug: 'invoices',
  hooks: {
    afterChange: [
      createAfterChangeHook({
        slug: 'invoices',
        config: {
          events: ['create', 'update'],
          condition: ({ doc }) => doc.status === 'overdue',
          transform: ({ doc }) => ({
            invoiceId: doc.id,
            amountDue: doc.amountDue,
            customerEmail: doc.customerEmail,
          }),
          eventName: () => 'invoices.overdue',
        },
      }),
    ],
  },
  fields: [ ... ],
}
```

---

## 10. Persistent In-App Alerts System, Admin Bell Action & Live Toasts

The persistent alerts engine provides database-backed notification storage (`alerts` collection), interactive admin components, live WebSockets, audio chimes, and server dispatchers for administrators and frontend users.

### Core API: `addAlert` / `dispatchAlert`
Use `addAlert` (or `dispatchAlert`) to send structured notifications to any user:

```ts
import { addAlert } from '@bunyaan/asaas/notifications'

await addAlert(payload, {
  recipient: userId,
  title: 'Appointment Confirmed',
  description: 'Your booking has been scheduled for tomorrow at 4 PM.',
  classification: 'info', // 'info' | 'warning' | 'danger'
  priority: '3',          // '1' (lowest) to '5' (urgent)
  icon: 'Calendar',
  url: `/portal/appointments/${id}`,
  isDismissible: true,
  reference: { relationTo: 'reservations', value: id },
})
```

### Preset Helpers
- **Admin Alerts & Live Toasts**: `sendAlertForAdmins(alert, payload)` — simultaneously writes persistent alert records in the `alerts` collection for all administrators AND broadcasts real-time WebSocket events to channel `'notifications'`.
- **User Alerts**: `sendAlertNotification(userId, alert, payload)` — sends to a specific customer or user.

### Admin Panel Real-Time Live Toast
When an event is received via WebSocket on the Admin Panel:
1. **True Viewport Placement**: Rendered directly to `document.body` via React `createPortal`, fixed cleanly at `bottom: 1.5rem` (`right: 1.5rem` in LTR, `left: 1.5rem` in RTL) without clipping or container coordinate interference.
2. **12-Second Reading Window**: Visible for **12 seconds** with an animated countdown progress bar along the bottom edge.
3. **Hover-to-Pause**: Moving the mouse over the toast immediately pauses the countdown, giving administrators all the time needed to inspect details or click the "View details" link. Moving the mouse away resumes the timer.
4. **Theme Adaptation**: Automatically adopts the active theme palette using CSS variables (`var(--theme-elevation-50, var(--surface))`, `var(--theme-text, var(--text-primary))`, `var(--theme-elevation-200, var(--border))`, and `var(--theme-success-500, var(--primary))`). Never collides with custom light or dark modes.
5. **Web Audio Chime**: Synthesizes a clean dual-tone sound (587.33Hz + 880Hz) on incoming events with zero external audio assets.
6. **Reactive Badge Count**: Increments the notification bell count pill immediately without requiring a page reload.

### Client-Safe Server Actions (`'use server'`)
Exposed for frontend Client Components (`'use client'`) with automatic session authentication:
- `getUserAlertsAction(options)` — retrieves current user's alerts.
- `getDropdownAlertsAction({ page, limit, status })` — paginated dropdown alerts list.
- `getUnseenAlertsCountAction()` — counts unseen alerts for current user badge.
- `markAlertsAsSeenAction(alertIds?)` — marks alert(s) as seen for current user.
- `markAlertAsSeenAction(alertId)` — marks a single alert as seen for current user.
- `dismissAlertAction(alertId)` — dismisses an alert for current user.
- `getNotificationClientConfigAction()` — safely exposes public WebSocket credentials (`wsHost`, `wsPort`, `wsAppKey`, `forceTLS`) to the browser without leaking secrets.

### Frontend Real-Time Hooks & Toasts
Developers can display live toasts on frontend member portal pages:
```tsx
'use client'
import { NotificationProvider, useNotifications } from '@bunyaan/asaas/notifications'
// Wrap layout with <NotificationProvider config={wsConfig}>
// In components: const { messages } = useNotifications({ channel: `user-${userId}` })
```

### UI Components
- **Header Bell (`NotificationBellAction`)**: Auto-injected in `admin.components.actions`. Shows unseen count pill badge, audio chime, popover dropdown with pagination, bottom live toast banner, and mark-all-seen action.
- **Alerts Page (`AlertsPageView`)**: Custom view at `/admin/my-alerts` with priority filters, search, batch actions, 10-per-page pagination, and skeleton loading.
- **Modular Pagination (`AlertsPagination`)**: Standalone pagination controls bar (`@bunyaan/payload-realtime/admin`) with range display, smart ellipsis, and bidirectional RTL/LTR support.
- **Skeleton Loader (`AlertsSkeleton`)**: Gentle shimmer skeleton placeholder (`AlertsSkeleton` / `SkeletonAlertCard`) matching `AlertCard` layout during loading states.
- **Dashboard Widget (`AlertsWidget`)**: Overview card for active urgent alerts on the dashboard.

---

## 11. Developer Checklist & Quality Gates

When implementing notification features in an Asaas project, verify:
- [ ] **Zero-blocking confirmed**: No `await notify(...)` inside blocking HTTP handlers without proper detached error boundaries.
- [ ] **Dynamic CMS settings tested**: Email templates test both light/dark branding and fallback properly when no custom logo is uploaded.
- [ ] **Bilingual copy verified**: Arabic strings are tested with `dir="rtl"` and English strings with `dir="ltr"`.
- [ ] **Soketi flags configured**: `disableStats: true` is explicitly provided in all client `pusher-js` options.
- [ ] **Admin preferences respected**: Notification preference checks are not bypassed for system alert events.
- [ ] **No raw `payload.sendEmail()` boilerplate**: All application emails are dispatched through `@bunyaan/asaas/notifications` (`sendNotification`, `notify`, `sendEmailNotification`, or `sendEmailForAdmins`) rather than calling `payload.sendEmail()` directly.
- [ ] **Subpaths respected**: Imports use `@bunyaan/asaas/notifications` for backend services and `@bunyaan/payload-realtime/react` for client hooks.
