← [Back to Documentation](../README.md)

---

# Notifications

Send emails, SMS, and realtime alerts in your Asaas application.

## Overview

Asaas supports multiple notification channels:
- **Email**: Transactional and marketing emails
- **SMS**: Text messages (via Twilio)
- **Realtime**: In-app toasts and alerts
- **Push**: Browser notifications (optional)

## Admin Configuration

1. Go to `/admin` → **Globals** → **Notification Settings**
2. Configure each channel:
   - Email: SMTP settings
   - SMS: Twilio credentials
   - Realtime: Enable/disable

## Email Setup

### Environment Variables

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=user@example.com
SMTP_PASS=password
SMTP_FROM_EMAIL=noreply@example.com
SMTP_FROM_NAME="My App"
```

### Send Email

```typescript
import { notify } from '@bunyaan/asaas/notifications'

await notify({
  channel: 'email',
  to: 'customer@example.com',
  subject: 'Order Confirmed',
  template: 'order-confirmation',
  data: {
    orderNumber: '12345',
    items: orderItems,
  },
})
```

## SMS Setup

### Environment Variables

```env
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1234567890
```

### Send SMS

```typescript
await notify({
  channel: 'sms',
  to: '+1234567890',
  message: 'Your appointment is confirmed for tomorrow at 10am.',
})
```

## Realtime Notifications

### Client Setup

Notifications are enabled automatically in `AsaasLayout`. Access them:

```tsx
'use client'
import { useNotifications } from '@bunyaan/asaas/notifications'

function NotificationBell() {
  const { unreadCount, notifications, markAsRead } = useNotifications()
  
  return (
    <button>
      🔔 {unreadCount > 0 && <span>{unreadCount}</span>}
    </button>
  )
}
```

### Send Realtime Alert

```typescript
import { dispatchRealtime } from '@bunyaan/asaas/notifications'

await dispatchRealtime({
  userId: 'user-123',
  title: 'New Order',
  message: 'You have a new order #12345',
  type: 'info', // info, success, warning, error
})
```

### Toast Notifications

Show temporary toasts:

```tsx
'use client'
import { useToast } from '@bunyaan/asaas/ui'

function MyComponent() {
  const { toast } = useToast()
  
  const handleSuccess = () => {
    toast({
      title: 'Success',
      description: 'Your changes have been saved.',
      variant: 'success',
    })
  }
}
```

## Built-in Notifications

Asaas sends these automatically:

| Event | Channels | Recipient |
|-------|----------|-----------|
| Order placed | Email | Customer, Admin |
| Payment received | Email | Customer |
| Order shipped | Email | Customer |
| Booking confirmed | Email, SMS | Customer |
| Booking reminder | Email, SMS | Customer |
| Password reset | Email | User |
| Email verification | Email | User |

## Custom Notification Presets

Create reusable notification templates:

```typescript
import { notifyOrderPlaced } from '@bunyaan/asaas/notifications'

// Built-in preset
await notifyOrderPlaced(order)
```

### Create Custom Preset

```typescript
// src/notifications/newReview.ts
import { notify } from '@bunyaan/asaas/notifications'

export async function notifyNewReview(review) {
  await notify({
    channel: 'email',
    to: 'admin@example.com',
    subject: `New Review for ${review.productTitle}`,
    template: 'new-review',
    data: {
      rating: review.rating,
      comment: review.comment,
      customerName: review.customerName,
    },
  })
  
  await dispatchRealtime({
    role: 'admin',
    title: 'New Review',
    message: `${review.customerName} left a ${review.rating}-star review`,
  })
}
```

## Persistent Alerts

For important notifications that persist:

```typescript
import { dispatchAlert } from '@bunyaan/asaas/notifications'

await dispatchAlert({
  userId: 'user-123',
  title: 'Account Suspended',
  message: 'Please contact support.',
  priority: 'high',
  type: 'warning',
})
```

Alerts appear in:
- Notification bell (header)
- Alerts page (`/account/alerts`)

## Notification Preferences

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
- Email notifications
- SMS notifications
- Marketing emails

## Admin Alerts

Send alerts to all admins:

```typescript
import { sendAlertForAdmins } from '@bunyaan/asaas/notifications'

await sendAlertForAdmins({
  title: 'Low Stock Alert',
  message: 'Product "Widget" is running low.',
  priority: 'medium',
})
```

## Email Templates

Customize email templates in `/admin`:
1. Go to **Collections** → **Email Templates** (if enabled)
2. Edit templates for each notification type

Or create templates in code:

```typescript
// src/emails/order-confirmation.tsx
export function OrderConfirmationEmail({ orderNumber, items }) {
  return (
    <div>
      <h1>Order Confirmed</h1>
      <p>Your order #{orderNumber} has been received.</p>
      {/* ... */}
    </div>
  )
}
```

## Webhook Integration

Trigger notifications from webhooks:

```typescript
// src/app/api/webhook/route.ts
import { notify } from '@bunyaan/asaas/notifications'

export async function POST(req: Request) {
  const event = await req.json()
  
  if (event.type === 'payment_received') {
    await notify({
      channel: 'email',
      to: event.customerEmail,
      subject: 'Payment Received',
      // ...
    })
  }
  
  return Response.json({ received: true })
}
```

## Best Practices

1. **Don't spam**: Only send relevant notifications
2. **Respect preferences**: Honor user opt-outs
3. **Include unsubscribe**: For marketing emails
4. **Test all channels**: Verify delivery
5. **Use appropriate urgency**: Match priority to importance

## Related

- [Bookings Guide](./bookings.md) — Booking notifications
- [E-commerce Guide](./ecommerce.md) — Order notifications

---

← [Back to Documentation](../README.md)
