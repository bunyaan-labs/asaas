← [Back to Documentation](../README.md)

---

# @bunyaan/payload-realtime

Real-time push notifications, WebSockets, and multi-channel messaging.

## Installation

```bash
pnpm add @bunyaan/payload-realtime
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { realtimePlugin } from '@bunyaan/payload-realtime'

export default buildConfig({
  plugins: [
    realtimePlugin({
      websockets: true,
      email: true,
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  realtime: {
    websockets: true,
    email: {
      provider: 'resend',
      apiKey: process.env.RESEND_API_KEY,
      fromAddress: 'noreply@example.com',
    },
  },
})
```

## Plugin Options

```typescript
interface RealtimeOptions {
  // Enable WebSocket connections
  websockets?: boolean
  
  // Email notifications
  email?: boolean | EmailOptions
  
  // SMS notifications
  sms?: boolean | SmsOptions
  
  // In-app notifications (drawer)
  inApp?: boolean
  
  // Disable the plugin
  disabled?: boolean
}

interface EmailOptions {
  provider: 'resend' | 'sendgrid' | 'ses'
  apiKey?: string
  fromAddress: string
  fromName?: string
}

interface SmsOptions {
  provider: 'twilio'
  accountSid: string
  authToken: string
  fromNumber: string
}
```

## Collections

The plugin adds these collections:

| Collection | Purpose |
|------------|---------|
| `notifications` | Notification records |
| `notification-templates` | Message templates |
| `notification-preferences` | User preferences |

## Sending Notifications

### Server-Side

```typescript
import { sendNotification } from '@bunyaan/payload-realtime'

// Send to specific user
await sendNotification({
  userId: 'user-123',
  type: 'order_confirmed',
  channels: ['email', 'inApp'],
  data: {
    orderId: 'order-456',
    orderTotal: 99.99,
  },
})

// Send to multiple users
await sendNotification({
  userIds: ['user-1', 'user-2', 'user-3'],
  type: 'announcement',
  channels: ['inApp', 'push'],
  data: {
    title: 'New Feature Available',
    message: 'Check out our new booking system!',
  },
})
```

### Notification Types

Define notification types with templates:

```typescript
// In notification-templates collection
{
  slug: 'order_confirmed',
  name: 'Order Confirmation',
  channels: {
    email: {
      subject: 'Order #{{orderId}} Confirmed',
      body: 'Your order for ${{orderTotal}} has been confirmed.',
    },
    inApp: {
      title: 'Order Confirmed',
      message: 'Your order #{{orderId}} is on its way!',
    },
  },
}
```

## Client Components

### NotificationBell

Shows unread notification count with dropdown.

```tsx
import { NotificationBell } from '@bunyaan/asaas/notifications'

export function Header() {
  return (
    <header>
      <nav>{/* ... */}</nav>
      <NotificationBell />
    </header>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `showCount` | `boolean` | Show unread count badge |
| `maxCount` | `number` | Max number to show (default: 99) |
| `onClick` | `() => void` | Custom click handler |

### NotificationDrawer

Full-page notification list.

```tsx
import { NotificationDrawer } from '@bunyaan/asaas/notifications'

export function NotificationsPage() {
  return (
    <div>
      <h1>Notifications</h1>
      <NotificationDrawer />
    </div>
  )
}
```

### NotificationToast

Toast notifications for real-time alerts.

```tsx
import { NotificationToastProvider } from '@bunyaan/asaas/notifications'

export function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <NotificationToastProvider position="top-right">
      {children}
    </NotificationToastProvider>
  )
}
```

## Hooks

### useNotifications

```tsx
'use client'
import { useNotifications } from '@bunyaan/asaas/notifications'

export function NotificationList() {
  const { 
    notifications, 
    unreadCount,
    markAsRead,
    markAllAsRead,
    isLoading,
  } = useNotifications()
  
  return (
    <div>
      <p>You have {unreadCount} unread notifications</p>
      {notifications.map(n => (
        <NotificationItem 
          key={n.id} 
          notification={n}
          onRead={() => markAsRead(n.id)}
        />
      ))}
    </div>
  )
}
```

### useRealtime

Low-level WebSocket hook.

```tsx
'use client'
import { useRealtime } from '@bunyaan/asaas/notifications'

export function LiveDashboard() {
  const { isConnected, subscribe, unsubscribe } = useRealtime()
  
  useEffect(() => {
    const unsubscribe = subscribe('orders:new', (order) => {
      console.log('New order:', order)
    })
    
    return () => unsubscribe()
  }, [subscribe])
  
  return <div>Connection: {isConnected ? '🟢' : '🔴'}</div>
}
```

## WebSocket Events

### Subscribe to Events

```typescript
// Client-side
const { subscribe } = useRealtime()

// Subscribe to user-specific channel
subscribe(`user:${userId}:notifications`, (notification) => {
  // Handle new notification
})

// Subscribe to global channel
subscribe('announcements', (announcement) => {
  // Handle announcement
})
```

### Emit Events (Server-Side)

```typescript
import { emitRealtimeEvent } from '@bunyaan/payload-realtime'

// Emit to specific user
await emitRealtimeEvent({
  channel: `user:${userId}:notifications`,
  event: 'new_notification',
  data: notification,
})

// Broadcast to all connected clients
await emitRealtimeEvent({
  channel: 'global',
  event: 'announcement',
  data: { message: 'Site maintenance in 10 minutes' },
})
```

## Email Templates

### Create Template

```typescript
// In admin panel: Notification Templates collection
{
  slug: 'welcome_email',
  name: 'Welcome Email',
  channels: {
    email: {
      subject: 'Welcome to {{siteName}}!',
      body: `
        <h1>Hi {{userName}},</h1>
        <p>Welcome to {{siteName}}. Your account is ready.</p>
        <a href="{{accountUrl}}">Go to your account</a>
      `,
    },
  },
}
```

### Send Templated Email

```typescript
import { sendNotification } from '@bunyaan/payload-realtime'

await sendNotification({
  userId: newUser.id,
  type: 'welcome_email',
  channels: ['email'],
  data: {
    siteName: 'My Store',
    userName: newUser.name,
    accountUrl: 'https://mystore.com/account',
  },
})
```

## User Preferences

Users can configure notification preferences:

```typescript
// notification-preferences document
{
  user: 'user-123',
  preferences: {
    order_confirmed: {
      email: true,
      inApp: true,
      sms: false,
    },
    marketing: {
      email: false,
      inApp: false,
      sms: false,
    },
  },
}
```

The `sendNotification` function respects these preferences automatically.

## Directory Structure

```
plugins/realtime/src/
├── index.ts                    # Plugin factory
├── collections/
│   ├── Notifications.ts
│   ├── NotificationTemplates.ts
│   └── NotificationPreferences.ts
├── services/
│   ├── notification.service.ts
│   ├── email.service.ts
│   ├── sms.service.ts
│   └── websocket.service.ts
├── components/
│   ├── NotificationBell.tsx
│   ├── NotificationDrawer.tsx
│   └── NotificationToast.tsx
├── hooks/
│   ├── useNotifications.ts
│   └── useRealtime.ts
└── client.ts                   # Client exports
```

---

← [Back to Documentation](../README.md)
