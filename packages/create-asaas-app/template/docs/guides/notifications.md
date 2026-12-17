# Notifications & Realtime

[← Back to Feature Guides](../README.md#-feature-guides)

Send emails, SMS, push notifications, and realtime alerts in your Asaas application.

---

## Powered by Industry-Standard Services

Asaas notifications integrate with best-in-class providers:

| Channel | Provider | Purpose |
|---------|----------|---------|
| **Email** | [Resend](https://resend.com/) / SMTP | Transactional email delivery |
| **SMS** | [Twilio](https://www.twilio.com/) | Text message delivery |
| **WebSocket** | [Soketi](https://soketi.app/) / [Pusher](https://pusher.com/) | Realtime communication |
| **Push** | Web Push API (VAPID) | Browser push notifications |

You can use Bunyaan Managed Cloud (zero configuration) or connect your own provider accounts.

---

## What's Included Out-of-the-Box

Asaas includes a complete multi-channel notification system:

| Channel | Description | Configuration |
|---------|-------------|---------------|
| **Email** | Transactional & marketing emails | SMTP or Bunyaan Managed |
| **SMS** | Text messages | Twilio or Bunyaan Managed |
| **WebSocket** | Realtime in-app updates | Soketi/Pusher or Bunyaan Managed |
| **Push Notifications** | Browser push | VAPID keys or Bunyaan Managed |
| **Telegram** | Telegram bot messages | Bunyaan Managed (zero setup) |
| **WhatsApp** | WhatsApp Business messages | Bunyaan Managed |
| **In-App Alerts** | Persistent notification bell | Built-in (no config) |

**Additional features:**
- **Custom Events** — Define your own notification triggers
- **Template Overrides** — Customize email templates per event
- **Multi-Channel Sending** — One API call, multiple channels
- **Automatic Events** — Order confirmation, booking reminders, etc.

**To configure:** Admin → Globals → Notification Settings, or set environment variables

**To extend:** Register custom events with `createNotificationEvent()`, override templates

**To disable:** Remove individual channels in settings, or set `plugins.realtime: false`

---

## Quick Start: Zero Configuration

**Asaas notifications work out of the box with Bunyaan Managed Cloud.**

When no SMTP or WebSocket credentials are configured, Asaas automatically uses the Bunyaan Managed Notification Service. Simply connect from the admin panel:

1. Go to `/admin` → **Globals** → **Notification Settings**
2. Click **Connect to Bunyaan Cloud**
3. Start sending notifications immediately

No server setup needed. WebSockets, push notifications, and Telegram work instantly.

---

## Notification Channels

Asaas supports multiple notification channels:

| Channel | Description | Configuration |
|---------|-------------|---------------|
| **Email** | Transactional & marketing emails | SMTP or Bunyaan Managed |
| **SMS** | Text messages | Twilio or Bunyaan Managed |
| **WebSocket** | Realtime in-app updates | Soketi/Pusher or Bunyaan Managed |
| **Push** | Browser push notifications | VAPID keys or Bunyaan Managed |
| **Telegram** | Telegram bot messages | Bunyaan Managed (zero setup) |
| **WhatsApp** | WhatsApp Business messages | Bunyaan Managed |
| **In-App Alerts** | Persistent notification bell | Built-in (no config) |

---

## Sending Notifications

### Basic Notification

```typescript
import { notify } from '@bunyaan/asaas/notifications'

// Send a simple email
await notify({
  channel: 'email',
  to: 'customer@example.com',
  subject: 'Welcome!',
  template: 'welcome',
  data: {
    name: 'John',
  },
})
```

### Multi-Channel Notification

```typescript
import { sendNotification } from '@bunyaan/asaas/notifications'

// Send to multiple channels at once
await sendNotification({
  event: 'order.confirmed',
  userId: customer.id,
  channels: ['email', 'push', 'realtime'],
  data: {
    orderNumber: order.id,
    total: order.total,
    items: order.items,
  },
})
```

### Realtime Events

```typescript
import { dispatchRealtime } from '@bunyaan/asaas/notifications'

// Send realtime update to a specific user
await dispatchRealtime({
  userId: 'user-123',
  event: 'order.status',
  data: {
    orderId: '12345',
    status: 'shipped',
  },
})

// Broadcast to all users with a role
await dispatchRealtime({
  role: 'admin',
  event: 'new.order',
  data: { orderId: '12345' },
})
```

### In-App Alerts

```typescript
import { dispatchAlert, dispatchAdminAlert } from '@bunyaan/asaas/notifications'

// Alert a specific user
await dispatchAlert({
  userId: 'user-123',
  title: 'Payment Received',
  message: 'Your payment of $99.00 has been processed.',
  type: 'success',
  priority: 'normal',
})

// Alert all admins
await dispatchAdminAlert({
  title: 'Low Stock Warning',
  message: 'Product "Widget Pro" has only 5 items left.',
  type: 'warning',
  priority: 'high',
})
```

### Push Notifications

```typescript
import { dispatchPush } from '@bunyaan/asaas/notifications'

await dispatchPush({
  userId: 'user-123',
  title: 'New Message',
  body: 'You have a new message from Support.',
  icon: '/icons/message.png',
  url: '/account/messages',
})
```

### SMS Messages

```typescript
import { dispatchSMS } from '@bunyaan/asaas/notifications'

await dispatchSMS({
  to: '+1234567890',
  message: 'Your verification code is: 123456',
})
```

### Telegram Messages

```typescript
import { dispatchTelegram } from '@bunyaan/asaas/notifications'

// Requires user to have connected Telegram in their preferences
await dispatchTelegram({
  userId: 'user-123',
  message: 'Your order #12345 has shipped!',
})
```

---

## Registering Custom Notification Events

Define custom events that can be triggered throughout your application:

```typescript
// src/notifications/events.ts
import { registerNotificationEvent } from '@bunyaan/asaas/notifications'

// Register a custom event
registerNotificationEvent({
  name: 'appointment.reminder',
  label: 'Appointment Reminder',
  description: 'Sent 24 hours before an appointment',
  defaultChannels: ['email', 'sms', 'push'],
  
  // Define available template variables
  variables: {
    appointmentDate: 'Date and time of appointment',
    serviceName: 'Name of the service',
    providerName: 'Name of the service provider',
    location: 'Appointment location',
  },
  
  // Default template content
  templates: {
    email: {
      subject: 'Reminder: {{serviceName}} tomorrow',
      body: `
        Hi {{customerName}},
        
        This is a reminder for your {{serviceName}} appointment
        tomorrow at {{appointmentDate}} with {{providerName}}.
        
        Location: {{location}}
      `,
    },
    sms: {
      message: 'Reminder: {{serviceName}} tomorrow at {{appointmentDate}}',
    },
    push: {
      title: 'Appointment Tomorrow',
      body: '{{serviceName}} with {{providerName}} at {{appointmentDate}}',
    },
  },
})

// Trigger the event
import { dispatchEvent } from '@bunyaan/asaas/notifications'

await dispatchEvent('appointment.reminder', {
  userId: booking.customerId,
  data: {
    appointmentDate: booking.date,
    serviceName: booking.service.name,
    providerName: booking.provider.name,
    location: booking.location,
  },
})
```

### Registering Multiple Events

```typescript
import { registerNotificationEvents } from '@bunyaan/asaas/notifications'

registerNotificationEvents([
  {
    name: 'review.submitted',
    label: 'New Review',
    defaultChannels: ['email', 'realtime'],
    // ...
  },
  {
    name: 'review.approved',
    label: 'Review Approved',
    defaultChannels: ['email', 'push'],
    // ...
  },
])
```

---

## Overriding Built-in Notifications

Asaas sends automatic notifications for common events. You can override any of them:

### Built-in Events

| Event | Description | Default Channels |
|-------|-------------|------------------|
| `order.placed` | Order confirmation | Email |
| `order.paid` | Payment received | Email |
| `order.shipped` | Order shipped | Email, SMS |
| `order.delivered` | Order delivered | Email |
| `booking.confirmed` | Booking confirmation | Email, SMS |
| `booking.reminder` | Appointment reminder | Email, SMS, Push |
| `booking.cancelled` | Booking cancelled | Email |
| `auth.welcome` | Welcome email | Email |
| `auth.password-reset` | Password reset link | Email |
| `auth.email-verification` | Email verification | Email |
| `auth.two-factor` | 2FA code | Email, SMS |

### Override Templates

```typescript
import { registerNotificationTemplates } from '@bunyaan/asaas/notifications'

// Override the order confirmation email
registerNotificationTemplates({
  'order.placed': {
    email: {
      subject: '🎉 Order Confirmed - {{orderNumber}}',
      body: `
        Thank you for your order, {{customerName}}!
        
        Order #{{orderNumber}}
        Total: {{total}}
        
        We'll notify you when it ships.
        
        — The {{siteName}} Team
      `,
    },
  },
  
  // Override booking reminder
  'booking.reminder': {
    email: {
      subject: 'See you tomorrow! - {{serviceName}}',
      body: `
        Hi {{customerName}},
        
        Just a friendly reminder about your appointment:
        
        📅 {{appointmentDate}}
        🏥 {{serviceName}}
        👨‍⚕️ {{providerName}}
        📍 {{location}}
        
        Need to reschedule? Reply to this email.
      `,
    },
    sms: {
      message: 'Reminder: {{serviceName}} tomorrow at {{appointmentTime}}. Reply CANCEL to reschedule.',
    },
  },
})
```

### Override Channels

Change which channels an event uses:

```typescript
import { registerNotificationEvent } from '@bunyaan/asaas/notifications'

// Make booking confirmations also send push notifications
registerNotificationEvent({
  name: 'booking.confirmed',
  defaultChannels: ['email', 'sms', 'push', 'telegram'],
  // ... other config
})
```

---

## Email Templates

### Custom Email Layout

Create a branded email wrapper for all notifications:

```typescript
// src/emails/layout.ts
import { registerDefaultEmailLayout } from '@bunyaan/asaas/notifications'

// Option 1: HTML string with EJS placeholders
registerDefaultEmailLayout(`
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; }
    .header { background: #0066cc; color: white; padding: 20px; }
    .content { padding: 20px; }
    .footer { background: #f5f5f5; padding: 20px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <img src="<%= logoUrl %>" alt="<%= siteName %>" height="40">
  </div>
  <div class="content">
    <%- body %>
  </div>
  <div class="footer">
    © <%= new Date().getFullYear() %> <%= siteName %>
    <br>
    <a href="<%= unsubscribeUrl %>">Unsubscribe</a>
  </div>
</body>
</html>
`)

// Option 2: Path to EJS file
registerDefaultEmailLayout('src/emails/layout.ejs')

// Option 3: Function for dynamic layouts
registerDefaultEmailLayout((data) => {
  if (data.type === 'marketing') {
    return marketingLayout
  }
  return transactionalLayout
})
```

### Template Files

Create template files in `src/emails/`:

```
src/emails/
├── layout.ejs              # Base layout
├── order-confirmation.ejs  # Order emails
├── booking-reminder.ejs    # Booking emails
└── welcome.ejs            # Welcome email
```

```ejs
<!-- src/emails/order-confirmation.ejs -->
<h1>Order Confirmed!</h1>

<p>Hi <%= customerName %>,</p>

<p>Thank you for your order. Here's what you ordered:</p>

<table>
  <% items.forEach(item => { %>
  <tr>
    <td><%= item.name %></td>
    <td><%= item.quantity %> × <%= item.price %></td>
  </tr>
  <% }) %>
</table>

<p><strong>Total: <%= total %></strong></p>

<a href="<%= orderUrl %>" class="button">View Order</a>
```

### React Email Templates

Use React components for complex templates:

```tsx
// src/emails/OrderConfirmation.tsx
import { Html, Head, Body, Container, Text, Button } from '@react-email/components'

export function OrderConfirmationEmail({ orderNumber, items, total, orderUrl }) {
  return (
    <Html>
      <Head />
      <Body>
        <Container>
          <Text>Order #{orderNumber} Confirmed</Text>
          {items.map(item => (
            <Text key={item.id}>{item.name} × {item.quantity}</Text>
          ))}
          <Text>Total: {total}</Text>
          <Button href={orderUrl}>View Order</Button>
        </Container>
      </Body>
    </Html>
  )
}
```

---

## Realtime WebSocket Configuration

### Option 1: Bunyaan Managed (Recommended)

Zero configuration required. Connect from admin panel and get:
- Managed Soketi WebSocket cluster
- Automatic scaling
- Global CDN
- Usage analytics

### Option 2: Self-Hosted Soketi

Run your own Soketi server:

```env
# .env
PUSHER_APP_ID=your-app-id
PUSHER_KEY=your-public-key
PUSHER_SECRET=your-secret-key
PUSHER_HOST=soketi.yourdomain.com
PUSHER_PORT=443
PUSHER_USE_TLS=true
PUSHER_CLUSTER=mt1
```

### Option 3: Pusher

Use Pusher's hosted service:

```env
PUSHER_APP_ID=123456
PUSHER_KEY=abc123
PUSHER_SECRET=xyz789
PUSHER_CLUSTER=us2
```

### Client-Side Connection

```tsx
'use client'
import { useNotifications } from '@bunyaan/asaas/notifications'

function NotificationListener() {
  const { 
    notifications, 
    unreadCount, 
    markAsRead,
    isConnected 
  } = useNotifications()
  
  return (
    <div>
      {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
      <span>({unreadCount} unread)</span>
    </div>
  )
}
```

---

## Email & SMS Configuration

### SMTP (Bring Your Own)

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=user@example.com
SMTP_PASS=password
SMTP_FROM_EMAIL=noreply@example.com
SMTP_FROM_NAME="My App"
```

### Resend

```env
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@yourdomain.com
```

### Twilio SMS

```env
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1234567890
```

### Telnyx SMS

```env
TELNYX_API_KEY=KEY...
TELNYX_PHONE_NUMBER=+1234567890
```

---

## Push Notifications

### VAPID Keys

Generate keys for Web Push:

```typescript
import { generateVapidKeys } from '@bunyaan/asaas/notifications'

const { publicKey, privateKey } = generateVapidKeys()
console.log('VAPID_PUBLIC_KEY=' + publicKey)
console.log('VAPID_PRIVATE_KEY=' + privateKey)
```

```env
VAPID_PUBLIC_KEY=BEl62...
VAPID_PRIVATE_KEY=UUxI4...
VAPID_SUBJECT=mailto:admin@yourdomain.com
```

### Subscribe Users

```tsx
'use client'
import { usePushSubscription } from '@bunyaan/asaas/notifications'

function PushSettings() {
  const { 
    isSubscribed, 
    subscribe, 
    unsubscribe, 
    isSupported 
  } = usePushSubscription()
  
  if (!isSupported) return <p>Push not supported</p>
  
  return (
    <button onClick={isSubscribed ? unsubscribe : subscribe}>
      {isSubscribed ? 'Disable' : 'Enable'} Push Notifications
    </button>
  )
}
```

---

## User Notification Preferences

Let users control their notifications:

```tsx
import { NotificationPreferencesForm } from '@bunyaan/asaas/notifications'

function SettingsPage() {
  return (
    <div>
      <h2>Notification Preferences</h2>
      <NotificationPreferencesForm />
    </div>
  )
}
```

Users can toggle:
- Email notifications by category
- SMS notifications
- Push notifications
- Marketing communications
- Quiet hours

### Programmatic Access

```typescript
import { resolveAllowedChannels } from '@bunyaan/asaas/notifications'

// Check which channels a user has enabled for an event
const channels = await resolveAllowedChannels({
  userId: user.id,
  event: 'order.shipped',
  requestedChannels: ['email', 'sms', 'push'],
})
// Returns only channels the user has enabled
```

---

## Notification Bell Component

Built-in header notification bell:

```tsx
import { NotificationBellAction } from '@bunyaan/asaas/notifications'

function Header() {
  return (
    <header>
      {/* ... */}
      <NotificationBellAction />
    </header>
  )
}
```

The bell shows:
- Unread notification count
- Dropdown with recent alerts
- Link to full alerts page

---

## Admin Notification Dashboard

Access notification analytics and settings:

1. Go to `/admin` → **Globals** → **Notification Settings**
2. View delivery statistics
3. Configure channel settings
4. Test notification delivery

---

## Bunyaan Managed Cloud

For zero-configuration notifications with enterprise features, use Bunyaan Managed Cloud.

### Features

| Feature | Free | Starter ($15/mo) | Growth ($49/mo) | Pro ($129/mo) |
|---------|------|------------------|-----------------|---------------|
| WebSocket events | 100K/mo | 10M/mo | 50M/mo | 250M/mo |
| Push notifications | 5K/mo | 100K/mo | 1M/mo | 5M/mo |
| Telegram messages | 500/mo | 25K/mo | 100K/mo | 500K/mo |
| WhatsApp messages | — | 1K/mo | 5K/mo | 25K/mo |
| Rate limit | 60/min | 600/min | 3K/min | 10K/min |

### Benefits

- **Zero Configuration**: No SMTP, no Twilio, no Soketi setup
- **Global Infrastructure**: Distributed WebSocket servers worldwide
- **Usage Analytics**: Real-time delivery metrics and insights
- **Telegram Zero-Setup**: Users connect via bot without you managing bots
- **WhatsApp Business**: Send WhatsApp messages without Business API complexity
- **Unified Dashboard**: Manage all notifications from one place

### Connect to Bunyaan Cloud

```typescript
// No code needed! Connect from admin panel:
// Admin → Notification Settings → Connect to Bunyaan Cloud
```

Or set environment variables:

```env
BUNYAAN_NOTIFICATIONS_SITE_ID=your-site-id
BUNYAAN_NOTIFICATIONS_SECRET=your-secret
```

> **💚 Supporting Asaas Development**
>
> Using Bunyaan Managed Cloud directly supports the ongoing development of Asaas. Revenue from managed services funds new features, bug fixes, documentation, and community support.
>
> [Sign up for Early Access →](https://bunyaan.io/early-access)

---

## Collection Hooks

Automatically send notifications on collection events:

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    realtime: {
      collectionHooks: {
        orders: {
          afterChange: {
            channels: ['email', 'realtime'],
            condition: ({ doc, previousDoc }) => 
              doc.status === 'shipped' && previousDoc?.status !== 'shipped',
            event: 'order.shipped',
          },
        },
        bookings: {
          afterChange: {
            channels: ['email', 'sms'],
            condition: ({ doc, operation }) => 
              operation === 'create' && doc.status === 'confirmed',
            event: 'booking.confirmed',
          },
        },
      },
    },
  },
})
```

---

## Best Practices

1. **Respect user preferences**: Always check notification preferences before sending
2. **Don't spam**: Batch similar notifications, use appropriate frequency
3. **Include unsubscribe**: Required for marketing emails
4. **Test all channels**: Verify delivery in development
5. **Use appropriate urgency**: Match priority to actual importance
6. **Provide value**: Every notification should be useful to the recipient

---

## Troubleshooting

**Emails not sending**
- Check SMTP credentials in environment variables
- Verify `SMTP_FROM_EMAIL` is authorized for your domain
- Check spam folder

**WebSocket not connecting**
- Verify Pusher/Soketi credentials
- Check browser console for connection errors
- Ensure CORS is configured correctly

**Push notifications not received**
- Verify VAPID keys are set
- Check browser has granted notification permission
- Ensure service worker is registered

**SMS not delivered**
- Verify Twilio credentials
- Check phone number format (E.164: +1234567890)
- Review Twilio logs for delivery status

---

## Related Documentation

- [Bookings Guide](./bookings.md) — Booking notification events
- [E-commerce Guide](./ecommerce.md) — Order notification events
- [Authentication Guide](./authentication.md) — Auth notification events
