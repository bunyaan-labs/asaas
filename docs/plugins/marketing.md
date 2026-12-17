← [Back to Documentation](../README.md)

---

# @bunyaan/payload-marketing

Marketing tools: newsletters, announcements, countdown timers, and subscriber management.

## Installation

```bash
pnpm add @bunyaan/payload-marketing
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { marketingPlugin } from '@bunyaan/payload-marketing'

export default buildConfig({
  plugins: [
    marketingPlugin({
      newsletters: true,
      announcements: true,
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  marketing: {
    newsletters: {
      provider: 'resend',
      apiKey: process.env.RESEND_API_KEY,
    },
    announcements: true,
    countdownTimers: true,
  },
})
```

## Plugin Options

```typescript
interface MarketingOptions {
  // Email newsletter campaigns
  newsletters?: boolean | NewsletterOptions
  
  // Site-wide announcements
  announcements?: boolean
  
  // Countdown timer blocks
  countdownTimers?: boolean
  
  // Popup/modal campaigns
  popups?: boolean
  
  // Disable the plugin
  disabled?: boolean
}

interface NewsletterOptions {
  provider: 'resend' | 'sendgrid' | 'mailchimp'
  apiKey: string
  fromAddress?: string
  fromName?: string
}
```

## Collections

The plugin adds these collections:

| Collection | Purpose |
|------------|---------|
| `subscribers` | Email subscribers |
| `newsletters` | Newsletter campaigns |
| `announcements` | Site announcements |
| `newsletter-templates` | Email templates |

## Newsletters

### NewsletterForm Component

Subscription form for collecting emails.

```tsx
import { NewsletterForm } from '@bunyaan/asaas/marketing'

export function Footer() {
  return (
    <footer>
      <h3>Subscribe to our newsletter</h3>
      <NewsletterForm
        placeholder="Enter your email"
        buttonText="Subscribe"
        successMessage="Thanks for subscribing!"
      />
    </footer>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `placeholder` | `string` | Input placeholder text |
| `buttonText` | `string` | Submit button text |
| `successMessage` | `string` | Message after subscribe |
| `listId` | `string` | Optional subscriber list ID |
| `className` | `string` | Additional CSS classes |

### Send Newsletter (Server)

```typescript
import { sendNewsletter } from '@bunyaan/payload-marketing'

// Send to all subscribers
await sendNewsletter({
  newsletterId: 'newsletter-123',
})

// Send to specific segment
await sendNewsletter({
  newsletterId: 'newsletter-123',
  segment: {
    tags: ['premium'],
    subscriptionDate: { after: '2024-01-01' },
  },
})
```

### Subscriber Management

```typescript
import { 
  addSubscriber, 
  removeSubscriber,
  updateSubscriber,
} from '@bunyaan/payload-marketing'

// Add subscriber
await addSubscriber({
  email: 'user@example.com',
  name: 'John Doe',
  tags: ['newsletter', 'promotions'],
})

// Update preferences
await updateSubscriber('user@example.com', {
  tags: ['newsletter'], // Remove 'promotions'
})

// Unsubscribe
await removeSubscriber('user@example.com')
```

## Announcements

### AnnouncementBar Component

Site-wide announcement banner.

```tsx
import { AnnouncementBar } from '@bunyaan/asaas/marketing'

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnnouncementBar position="top" />
      <main>{children}</main>
    </>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `position` | `'top' \| 'bottom'` | Bar position |
| `dismissible` | `boolean` | Allow user to close |
| `storeDismissal` | `boolean` | Remember dismissal |

### Create Announcement (Admin)

```typescript
// In admin panel: Announcements collection
{
  title: 'Holiday Sale',
  message: 'Get 20% off all products with code HOLIDAY20',
  type: 'promotion',
  link: {
    url: '/products',
    text: 'Shop Now',
  },
  schedule: {
    startDate: '2024-12-01',
    endDate: '2024-12-31',
  },
  targeting: {
    pages: ['/', '/products/*'],
    userTypes: ['guest', 'customer'],
  },
}
```

## Countdown Timers

### CountdownTimer Block

Add to page builder:

```typescript
// In page template layout
{
  blockType: 'countdownTimer',
  title: 'Sale Ends In',
  endDate: '2024-12-31T23:59:59',
  style: 'boxes', // or 'inline', 'minimal'
  showLabels: true,
  expiredMessage: 'Sale has ended',
}
```

### CountdownTimer Component

Use directly in code:

```tsx
import { CountdownTimer } from '@bunyaan/asaas/marketing'

export function SaleBanner() {
  return (
    <div>
      <h2>Flash Sale Ends In</h2>
      <CountdownTimer
        endDate="2024-12-31T23:59:59"
        style="boxes"
        onExpire={() => console.log('Sale ended')}
      />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `endDate` | `string \| Date` | Target date/time |
| `style` | `'boxes' \| 'inline' \| 'minimal'` | Display style |
| `showLabels` | `boolean` | Show D/H/M/S labels |
| `expiredMessage` | `string` | Message when expired |
| `onExpire` | `() => void` | Callback when expired |

## Popups

### MarketingPopup Component

```tsx
import { MarketingPopup } from '@bunyaan/asaas/marketing'

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <MarketingPopup
        trigger="exit_intent"
        delay={5000}
      />
    </>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `popupId` | `string` | Specific popup ID |
| `trigger` | `'immediate' \| 'delay' \| 'scroll' \| 'exit_intent'` | When to show |
| `delay` | `number` | Delay in ms (for delay trigger) |
| `scrollPercent` | `number` | Scroll % (for scroll trigger) |

### Create Popup (Admin)

```typescript
// In admin panel: Popups collection
{
  title: 'Newsletter Signup Popup',
  content: {
    heading: 'Get 10% Off Your First Order',
    body: 'Subscribe to our newsletter and receive a discount code.',
    image: mediaId,
  },
  cta: {
    type: 'newsletter_form',
    buttonText: 'Subscribe',
    successMessage: 'Check your email for your code!',
  },
  display: {
    trigger: 'exit_intent',
    frequency: 'once_per_session',
    pages: ['/', '/products/*'],
  },
}
```

## Hooks

### useAnnouncement

```tsx
'use client'
import { useAnnouncement } from '@bunyaan/asaas/marketing'

export function CustomAnnouncementBar() {
  const { 
    announcement, 
    isVisible, 
    dismiss,
  } = useAnnouncement()
  
  if (!isVisible || !announcement) return null
  
  return (
    <div className="bg-primary-600 text-white p-2 text-center">
      <span>{announcement.message}</span>
      <button onClick={dismiss}>×</button>
    </div>
  )
}
```

### useCountdown

```tsx
'use client'
import { useCountdown } from '@bunyaan/asaas/marketing'

export function CustomCountdown({ endDate }: { endDate: string }) {
  const { days, hours, minutes, seconds, isExpired } = useCountdown(endDate)
  
  if (isExpired) return <span>Offer expired</span>
  
  return (
    <span>
      {days}d {hours}h {minutes}m {seconds}s
    </span>
  )
}
```

## Email Templates

### Create Template

```typescript
// In admin panel: Newsletter Templates collection
{
  slug: 'weekly_digest',
  name: 'Weekly Digest',
  subject: 'This Week at {{siteName}}',
  preheader: 'The latest updates from our store',
  body: `
    <h1>Hey {{subscriberName}},</h1>
    <p>Here's what's new this week:</p>
    {{#each featuredProducts}}
      <div>
        <img src="{{this.image}}" alt="{{this.title}}" />
        <h3>{{this.title}}</h3>
        <p>{{this.price}}</p>
      </div>
    {{/each}}
  `,
}
```

### Send Templated Newsletter

```typescript
import { sendNewsletter } from '@bunyaan/payload-marketing'

await sendNewsletter({
  templateSlug: 'weekly_digest',
  data: {
    siteName: 'My Store',
    featuredProducts: [
      { title: 'Product 1', price: '$99', image: '...' },
      { title: 'Product 2', price: '$149', image: '...' },
    ],
  },
})
```

## Directory Structure

```
plugins/marketing/src/
├── index.ts                    # Plugin factory
├── collections/
│   ├── Subscribers.ts
│   ├── Newsletters.ts
│   ├── Announcements.ts
│   ├── NewsletterTemplates.ts
│   └── Popups.ts
├── components/
│   ├── NewsletterForm.tsx
│   ├── AnnouncementBar.tsx
│   ├── CountdownTimer.tsx
│   └── MarketingPopup.tsx
├── blocks/
│   └── countdown-timer/
├── hooks/
│   ├── useAnnouncement.ts
│   ├── useCountdown.ts
│   └── usePopup.ts
├── services/
│   ├── newsletter.service.ts
│   └── subscriber.service.ts
└── client.ts                   # Client exports
```

---

← [Back to Documentation](../README.md)
