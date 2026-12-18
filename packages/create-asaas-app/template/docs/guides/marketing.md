[← Back to Feature Guides](../README.md#-feature-guides)

---

# Marketing

Manage newsletters, announcements, and promotional campaigns.

---

## Powered by Bunyaan Marketing Plugin

Asaas marketing features are built on [`@bunyaan/payload-marketing`](https://github.com/bunyaan-labs/payload-marketing), a Payload plugin providing:
- **Newsletter management**: Subscriber collections with double opt-in
- **Announcement system**: Site-wide banners with scheduling
- **Promotional tools**: Countdown timers, coupon codes

---

## Out-of-the-Box Marketing Tools

**Asaas provides complete marketing features with zero coding required.**

Everything is pre-built and works immediately:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Newsletter Subscriptions** | Email capture forms with double opt-in | Built-in |
| **Subscriber Management** | View, export, segment subscribers | Admin panel |
| **Announcement Bars** | Site-wide notification banners | Admin panel |
| **Countdown Timers** | Urgency-creating sale timers | Built-in component |
| **Coupon Codes** | Discount codes for checkout | Admin panel |
| **AdSense Integration** | Google AdSense blocks | Built-in block |
| **UTM Tracking** | Campaign source tracking | Built-in |

**To set up**: Admin → enable marketing features, create announcements, design newsletter forms.

**To customize**: Override subscription forms, add custom coupon logic, integrate external email providers.

**To disable**: Set `plugins.marketing: false` in plugin options.

---

## Overview

Marketing features include:
- Newsletter subscriptions
- Announcement bars
- Countdown timers
- Coupon codes
- AdSense integration

## Enable Marketing

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    marketing: true,
  },
})
```

## Newsletters

### Subscription Form

```tsx
import { SubscriptionForm } from '@bunyaan/asaas/marketing'

function Footer() {
  return (
    <div>
      <h3>Subscribe to our newsletter</h3>
      <SubscriptionForm />
    </div>
  )
}
```

### Subscription Block

Add to any page via admin:

1. Edit a page
2. Add **Subscription Block**
3. Configure heading, description, success message

### Send Newsletter

1. Go to `/admin` → **Collections** → **Newsletters**
2. Click **Create New**
3. Write content (supports rich text)
4. Select audience:
   - All subscribers
   - Specific segments
   - Test (your email only)
5. Schedule or send immediately

### Manage Subscribers

```
/admin → Collections → Subscribers
```

- View all subscribers
- Filter by status (active, unsubscribed)
- Export list
- Manually add subscribers

### Unsubscribe Handling

Asaas automatically:
- Adds unsubscribe link to all emails
- Processes unsubscribe requests
- Shows confirmation page

## Announcements

### Create Announcement

1. Go to `/admin` → **Collections** → **Announcements**
2. Configure:
   - **Message**: Announcement text
   - **Link**: Optional CTA
   - **Schedule**: Start/end dates
   - **Display**: Bar position (top/bottom)

### Announcement Bar

Included automatically in `AsaasLayout`. Customize:

```tsx
import { AnnouncementBar } from '@bunyaan/asaas/marketing'

<AnnouncementBar position="top" />
```

## Countdown Timer

Create urgency with time-limited offers:

```tsx
import { CountdownTimer } from '@bunyaan/asaas/marketing'

function SaleBlock() {
  return (
    <div>
      <h2>Flash Sale Ends In:</h2>
      <CountdownTimer endDate="2024-12-31T23:59:59" />
    </div>
  )
}
```

## Coupon Codes

### Create Coupon

1. Go to `/admin` → **Collections** → **Coupons**
2. Configure:
   - **Code**: e.g., "SUMMER20"
   - **Type**: Percentage or fixed amount
   - **Value**: Discount amount
   - **Min purchase**: Minimum order value
   - **Usage limit**: Total or per-user
   - **Valid dates**: Start/end

### Apply Coupon

```tsx
import { validateCoupon, calculateCouponDiscount } from '@bunyaan/asaas/marketing'

async function applyCoupon(code: string, orderTotal: number) {
  const coupon = await validateCoupon(code)
  
  if (!coupon.valid) {
    return { error: coupon.message }
  }
  
  const discount = calculateCouponDiscount(coupon, orderTotal)
  return { discount }
}
```

### Coupon Input Component

```tsx
import { CouponInput } from '@bunyaan/asaas/marketing'

function CheckoutCoupon({ onApply }) {
  return (
    <CouponInput
      onValidCoupon={(coupon) => {
        onApply(coupon)
      }}
    />
  )
}
```

## AdSense Integration

Display ads on your site:

```tsx
import { AdsenseBlock } from '@bunyaan/asaas/marketing'

function Sidebar() {
  return (
    <AdsenseBlock
      adSlot="1234567890"
      format="auto"
    />
  )
}
```

Configure AdSense in admin:
1. Go to Website Settings
2. Enter AdSense publisher ID

## Email Templates

Customize marketing email templates:

1. Go to `/admin` → **Collections** → **Email Templates**
2. Edit templates:
   - Newsletter template
   - Welcome email
   - Promotional email

## Newsletter Sender

Admin tool for sending newsletters:

```
/admin → Newsletter Sender
```

- Preview before sending
- Send test email
- Track opens and clicks
- View send history

## Analytics

Track marketing performance:

- **Newsletter opens**: Email open rate
- **Click-through rate**: Link clicks
- **Subscriber growth**: New vs. unsubscribed
- **Coupon usage**: Redemption rate

View in admin dashboard.

## Programmatic Access

### Add Subscriber

```typescript
import { subscribeToNewsletter } from '@bunyaan/asaas/marketing'

await subscribeToNewsletter({
  email: 'user@example.com',
  name: 'John Doe',
  preferences: ['products', 'news'],
})
```

### Create Announcement

```typescript
import { payload } from '@/lib/payload'

await payload.create({
  collection: 'announcements',
  data: {
    message: 'Free shipping this weekend!',
    link: '/products',
    startDate: new Date(),
    endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  },
})
```

## Best Practices

1. **Don't spam**: Send valuable, relevant content
2. **Segment audience**: Target specific groups
3. **Test before sending**: Always send a test first
4. **Include unsubscribe**: Required by law
5. **Track metrics**: Optimize based on data
6. **Respect preferences**: Honor opt-out requests

---

## Contact Us & Inquiries

Asaas includes a complete contact form system.

### Contact Form Block

Add to any page via admin:

1. Edit a page
2. Add **Contact Block**
3. Configure fields, recipients, notifications

### Pre-built Contact Fields

| Field | Type | Description |
|-------|------|-------------|
| **Name** | Text | Customer name |
| **Email** | Email | Customer email |
| **Phone** | Phone | Optional phone number |
| **Subject** | Select | Inquiry category |
| **Message** | Textarea | Message body |
| **Company** | Text | Optional company name |
| **Attachments** | File | Optional file uploads |

### Contact Form Configuration

```typescript
asaasPlugin({
  plugins: {
    marketing: {
      contact: {
        // Recipients
        recipients: ['support@example.com', 'sales@example.com'],
        
        // Subject options
        subjects: [
          { label: 'General Inquiry', value: 'general' },
          { label: 'Sales', value: 'sales' },
          { label: 'Support', value: 'support' },
          { label: 'Partnership', value: 'partnership' },
        ],
        
        // Spam protection
        honeypot: true,
        rateLimit: {
          maxPerHour: 5,
          maxPerDay: 20,
        },
        
        // Auto-reply
        autoReply: {
          enabled: true,
          template: 'contact-auto-reply',
        },
      },
    },
  },
})
```

### Contact Submissions

View submissions in admin:

```
/admin → Collections → Contact Submissions
```

Each submission shows:
- Sender details
- Message content
- Timestamp
- Status (new, read, replied)
- Assigned to (staff member)

### Reply to Contacts

1. Open submission
2. Click **Reply**
3. Write response
4. Send (creates email thread)

### Contact Form Component

```tsx
import { ContactForm } from '@bunyaan/asaas/marketing'

function ContactPage() {
  return (
    <div>
      <h1>Contact Us</h1>
      <ContactForm
        subjects={['general', 'sales', 'support']}
        onSuccess={() => {
          toast.success('Message sent!')
        }}
      />
    </div>
  )
}
```

### Programmatic Contact Handling

```typescript
import { submitContact, getContactSubmissions } from '@bunyaan/asaas/marketing'

// Submit programmatically
await submitContact({
  name: 'John Doe',
  email: 'john@example.com',
  subject: 'sales',
  message: 'I would like to learn more about your enterprise plan.',
})

// Get submissions (admin)
const submissions = await getContactSubmissions({
  status: 'new',
  limit: 10,
})
```

---

## GDPR Compliance

Asaas helps with compliance:
- Double opt-in support
- Easy unsubscribe
- Data export
- Consent tracking

## Related

- [Notifications Guide](./notifications.md) — Email delivery
- [E-commerce Guide](./ecommerce.md) — Coupon integration

---

[← Back to Feature Guides](../README.md#-feature-guides)
