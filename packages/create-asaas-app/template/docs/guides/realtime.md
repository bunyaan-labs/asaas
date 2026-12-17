# Realtime Architecture

This guide covers Asaas's realtime notification system, including WebSocket connections, Server-Sent Events, Web Push, and the notification preference system.

**Powered by:** `@bunyaan/payload-realtime` - A standalone Payload CMS plugin for omnichannel notifications.

## Out-of-the-Box

Asaas includes a complete realtime notification infrastructure:

- **WebSocket connections** for instant in-app notifications
- **Server-Sent Events (SSE)** as a fallback transport
- **Web Push notifications** for browser alerts when offline
- **Per-category preferences** so users control what they receive
- **Quiet hours** to suppress disruptive notifications at night
- **Multi-channel dispatch** to email, SMS, WhatsApp, Telegram simultaneously

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Notification Flow                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  App Code / Hooks                                                │
│  sendNotification(event, channels, opts)                         │
│         │                                                        │
│         ▼                                                        │
│  ┌─────────────────┐                                             │
│  │ Unified         │                                             │
│  │ Orchestrator    │                                             │
│  └────────┬────────┘                                             │
│           │                                                      │
│           ▼                                                      │
│  ┌─────────────────┐    ┌─────────────────────────────────────┐ │
│  │ Channel Router  │───▶│ User Preferences + Quiet Hours      │ │
│  │ (category +     │    │ + Critical Override                 │ │
│  │  preferences)   │    └─────────────────────────────────────┘ │
│  └────────┬────────┘                                             │
│           │                                                      │
│           ▼                                                      │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                   Dispatch Channels                        │ │
│  │  ┌─────┐ ┌─────┐ ┌──────┐ ┌─────┐ ┌───────┐ ┌──────────┐  │ │
│  │  │Email│ │ SMS │ │ Push │ │ WS  │ │In-App │ │WhatsApp/ │  │ │
│  │  │     │ │     │ │      │ │     │ │Alert  │ │Telegram  │  │ │
│  │  └─────┘ └─────┘ └──────┘ └─────┘ └───────┘ └──────────┘  │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Package Structure

The realtime plugin has strict bundle separation:

| Import Path | Environment | Exports |
|-------------|-------------|---------|
| `@bunyaan/payload-realtime` | Server only | `realtimePlugin`, `sendNotification`, dispatch functions |
| `@bunyaan/payload-realtime/react` | Client | Hooks and providers |
| `@bunyaan/payload-realtime/client` | Client | UI components |

## Server-Side: Sending Notifications

### Basic Usage

```typescript
import { sendNotification } from '@bunyaan/payload-realtime'

// Send a notification
await sendNotification({
  event: 'order.confirmed',
  recipient: userId,
  channels: ['email', 'push', 'inApp'],
  data: {
    orderId: order.id,
    orderNumber: order.orderNumber,
    total: order.total,
  },
})
```

### Available Channels

| Channel | Description | User Preference |
|---------|-------------|-----------------|
| `email` | Email via configured provider | ✅ Respects |
| `sms` | SMS via Twilio/provider | ✅ Respects |
| `push` | Browser Web Push | ✅ Respects |
| `inApp` | In-app alert (persisted) | ✅ Respects |
| `realtime` | WebSocket instant toast | ✅ Respects |
| `whatsapp` | WhatsApp Business API | ✅ Respects |
| `telegram` | Telegram Bot API | ✅ Respects |

### Critical Notifications

Critical notifications bypass user preferences and quiet hours:

```typescript
await sendNotification({
  event: 'security.password_changed',
  recipient: userId,
  channels: ['email', 'sms', 'push'],
  data: { ... },
  critical: true,  // Bypasses all user settings
})
```

**Automatically critical events:**
- OTP codes
- Password reset links
- Security alerts
- Payment confirmations

## Client-Side: Receiving Notifications

### NotificationProvider

Wrap your app in the notification provider:

```tsx
// src/app/(frontend)/layout.tsx
import { NotificationProvider } from '@bunyaan/payload-realtime/react'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <NotificationProvider
      config={{
        appKey: process.env.NEXT_PUBLIC_WS_APP_KEY || '',
        wsHost: process.env.NEXT_PUBLIC_WS_HOST || 'localhost',
        wsPort: 6001,
        forceTLS: process.env.NODE_ENV === 'production',
      }}
    >
      {children}
    </NotificationProvider>
  )
}
```

> Note: `AsaasLayout` includes this provider automatically.

### useNotifications Hook

```tsx
'use client'

import { useNotifications } from '@bunyaan/payload-realtime/react'

export function NotificationCenter() {
  const {
    notifications,     // Array of recent notifications
    unreadCount,       // Number of unread
    markAsRead,        // Mark single as read
    markAllAsRead,     // Mark all as read
    dismiss,           // Dismiss a notification
    isConnected,       // WebSocket connection status
  } = useNotifications()

  return (
    <div>
      <span>Unread: {unreadCount}</span>
      {notifications.map((notif) => (
        <div key={notif.id} onClick={() => markAsRead(notif.id)}>
          <h4>{notif.title}</h4>
          <p>{notif.description}</p>
        </div>
      ))}
    </div>
  )
}
```

### Pre-built UI Components

```tsx
import { 
  NotificationBell,
  NotificationPreferencesForm,
  PushNotificationToggle,
} from '@bunyaan/payload-realtime/client'

// Header notification bell with dropdown
<NotificationBell />

// User preference management form
<NotificationPreferencesForm />

// Web Push opt-in toggle
<PushNotificationToggle />
```

## User Preferences

The `notification-preferences` collection stores per-user settings:

### Categories

Users can toggle notifications per category:

| Category | Examples |
|----------|----------|
| `orders` | Order confirmations, shipping updates |
| `bookings` | Booking confirmations, reminders |
| `security` | Password changes, login alerts |
| `marketing` | Promotions, newsletters |
| `social` | Likes, comments, reviews |
| `gamification` | Badge earned, level up |
| `system` | Maintenance, feature updates |

### Channels per Category

For each category, users control:
- `inApp` - In-app notifications
- `email` - Email notifications  
- `push` - Browser push
- `sms` - SMS messages
- `whatsapp` - WhatsApp messages
- `telegram` - Telegram messages

### Quiet Hours

Users can set quiet hours to suppress disruptive notifications:

```typescript
{
  quietHours: {
    enabled: true,
    startHour: 22,      // 10 PM
    endHour: 7,         // 7 AM
    timezoneOffsetMinutes: -300  // EST
  }
}
```

**During quiet hours:**
- `push`, `sms`, `whatsapp`, `telegram` are suppressed
- `email`, `inApp` still deliver
- `critical: true` notifications bypass quiet hours

## Web Push Notifications

### Setup

1. **Generate VAPID keys:**

```bash
npx web-push generate-vapid-keys
```

2. **Configure environment:**

```env
VAPID_PUBLIC_KEY=BNxD...
VAPID_PRIVATE_KEY=your-private-key
VAPID_SUBJECT=mailto:admin@example.com
```

3. **Add service worker:**

Ensure `public/sw.js` exists (included in Asaas template):

```javascript
// public/sw.js
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || '/icon-192.png',
      badge: data.badge || '/badge.png',
      data: data.url ? { url: data.url } : undefined,
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  if (event.notification.data?.url) {
    event.waitUntil(clients.openWindow(event.notification.data.url))
  }
})
```

### Client Integration

```tsx
'use client'

import { usePushSubscription } from '@bunyaan/payload-realtime/react'

export function PushSettings() {
  const { 
    isSupported,      // Browser supports push
    isSubscribed,     // User has subscribed
    subscribe,        // Request permission & subscribe
    unsubscribe,      // Remove subscription
  } = usePushSubscription()

  if (!isSupported) {
    return <p>Push notifications not supported</p>
  }

  return (
    <button onClick={isSubscribed ? unsubscribe : subscribe}>
      {isSubscribed ? 'Disable' : 'Enable'} Push Notifications
    </button>
  )
}
```

## In-App Alerts Collection

The `alerts` collection stores persistent notifications:

| Field | Type | Description |
|-------|------|-------------|
| `title` | text | Alert title |
| `description` | text | Alert body |
| `classification` | select | `info`, `warning`, `danger` |
| `priority` | number | 1-5 (5 = highest) |
| `icon` | text | Icon identifier |
| `url` | text | Click action URL |
| `reference` | relationship | Polymorphic reference |
| `isDismissible` | boolean | Can user dismiss |
| `isRead` | boolean | Has been read |
| `isDismissed` | boolean | Has been dismissed |
| `expiresAt` | date | Auto-expire date |

### API Endpoints

```typescript
// Get unread count
GET /api/alerts/unread-count
// Response: { unreadCount: 5, criticalCount: 1 }

// Mark all as read
POST /api/alerts/mark-all-read
```

## Admin Panel Components

The realtime plugin adds these to the Payload admin:

- **Header Bell** - Live badge with notification dropdown
- **Live Toast** - Fixed viewport banner for new notifications
- **Dashboard Widget** - Recent alerts summary
- **Alerts Inbox** - Full notification management at `/admin/my-alerts`

## Notification Templates

Define templates for each event and channel:

```typescript
// In plugin configuration
realtimePlugin({
  templates: {
    'order.confirmed': {
      en: {
        email: {
          subject: 'Order Confirmed - #{orderNumber}',
          body: 'Your order #{orderNumber} has been confirmed...',
        },
        push: {
          title: 'Order Confirmed',
          body: 'Order #{orderNumber} is on its way!',
        },
        inApp: {
          title: 'Order Confirmed',
          description: 'Your order has been confirmed',
        },
      },
      ar: {
        email: {
          subject: 'تم تأكيد الطلب - #{orderNumber}',
          body: 'تم تأكيد طلبك رقم #{orderNumber}...',
        },
        // ...
      },
    },
  },
})
```

### Template Variables

Use `#{variable}` syntax in templates:

```typescript
await sendNotification({
  event: 'order.confirmed',
  recipient: userId,
  channels: ['email', 'push'],
  data: {
    orderNumber: 'ORD-12345',  // Available as #{orderNumber}
    customerName: 'John',      // Available as #{customerName}
    total: '$99.00',           // Available as #{total}
  },
})
```

## Connection Status

Monitor WebSocket connection state:

```tsx
'use client'

import { useConnectionStatus } from '@bunyaan/payload-realtime/react'

export function ConnectionIndicator() {
  const { isConnected, isReconnecting } = useConnectionStatus()

  if (isReconnecting) {
    return <span className="text-yellow-500">Reconnecting...</span>
  }

  return (
    <span className={isConnected ? 'text-green-500' : 'text-red-500'}>
      {isConnected ? 'Connected' : 'Disconnected'}
    </span>
  )
}
```

## Deployment Modes

### Self-Hosted

Run your own WebSocket server:

```env
# .env
NOTIFICATION_MODE=self-hosted
WS_HOST=your-domain.com
WS_PORT=6001
```

### SaaS Mode

Use managed notification infrastructure:

```env
# .env
NOTIFICATION_MODE=saas
SAAS_GATEWAY_URL=https://notifications.example.com
SAAS_API_KEY=your-api-key
```

**SaaS tiers:**

| Tier | WebSockets/mo | Push/mo | Email/mo | SMS/mo |
|------|---------------|---------|----------|--------|
| Free | 100 | 10 | 50 | — |
| Starter ($19) | 10,000 | 1,000 | 1,000 | 100 |
| Growth ($49) | 100,000 | 10,000 | 10,000 | 1,000 |
| Enterprise | Unlimited | Unlimited | Volume | Volume |

## Environment Variables

```env
# WebSocket Configuration
NEXT_PUBLIC_WS_APP_KEY=your-app-key
NEXT_PUBLIC_WS_HOST=localhost
WS_PORT=6001

# Web Push (VAPID)
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:admin@example.com

# Optional: SaaS Mode
NOTIFICATION_MODE=self-hosted  # or 'saas'
SAAS_GATEWAY_URL=...
SAAS_API_KEY=...
```

## Best Practices

1. **Use categories consistently** - Map all notifications to appropriate categories for user control
2. **Mark critical appropriately** - Only security and transactional notifications should be critical
3. **Provide fallbacks** - Always include email channel for important notifications
4. **Respect preferences** - Let the router handle preference filtering, don't bypass it
5. **Test quiet hours** - Verify notifications respect user timezone settings
6. **Handle disconnections** - The provider automatically reconnects and replays missed messages

## Related Guides

- [Notifications](./notifications.md) - Email, SMS, and messaging setup
- [Authentication](./authentication.md) - User sessions for notification routing
- [Privacy & Compliance](./privacy-compliance.md) - Notification consent requirements
