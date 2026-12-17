[← Back to Feature Guides](../README.md#-feature-guides)

---

# Analytics System

Track visitor behavior, conversions, and business metrics in your Asaas application.

---

## Built-in Analytics

Asaas includes a privacy-first analytics system that runs entirely on your infrastructure — no third-party tracking scripts required.

**Why built-in analytics?**
- **Privacy compliant**: No cookies for basic tracking, GDPR-friendly
- **No third-party data sharing**: Your data stays on your server
- **Real-time**: See visitors as they browse
- **E-commerce ready**: Revenue, conversion, and funnel tracking
- **Zero configuration**: Works immediately after installation

---

## What's Included Out-of-the-Box

| Feature | Description | Location |
|---------|-------------|----------|
| **Page Views** | Track visits to all pages | Automatic |
| **Unique Visitors** | Count distinct users | Automatic |
| **Session Tracking** | Group pageviews into sessions | Automatic |
| **Referrer Tracking** | Where visitors come from | Automatic |
| **Device Detection** | Desktop, mobile, tablet breakdown | Automatic |
| **Geographic Data** | Country and city (privacy-safe) | Automatic |
| **E-commerce Events** | Add to cart, checkout, purchase | Automatic |
| **Search Tracking** | What users search for | Automatic |
| **Custom Events** | Track any user action | Via API |
| **Real-time Dashboard** | Live visitor activity | Admin panel |
| **Historical Reports** | Daily, weekly, monthly trends | Admin panel |

**To configure:** Admin → Analytics Settings (retention period, sampling, privacy)

**To extend:** Track custom events with `trackEvent()`, create custom reports

**To disable:** Set `plugins.analytics: false` in `asaasPlugin` config

---

## Analytics Dashboard

Access analytics at `/admin` → **Analytics** → **Dashboard**.

### Overview Metrics

| Metric | Description |
|--------|-------------|
| **Visitors** | Unique visitors in period |
| **Page Views** | Total page loads |
| **Sessions** | Visitor sessions |
| **Avg. Session Duration** | Time spent on site |
| **Bounce Rate** | Single-page sessions % |
| **Pages per Session** | Average pages viewed |

### Time Periods

- **Today**: Current day stats
- **Yesterday**: Previous day
- **Last 7 Days**: Week overview
- **Last 30 Days**: Month overview
- **Last 90 Days**: Quarter overview
- **Custom Range**: Select specific dates

---

## Traffic Sources

Track where your visitors come from.

### Source Types

| Source | Description | Examples |
|--------|-------------|----------|
| **Direct** | No referrer | Typed URL, bookmarks |
| **Organic Search** | Search engines | Google, Bing, DuckDuckGo |
| **Social** | Social networks | Facebook, Twitter, LinkedIn |
| **Referral** | Other websites | Blogs, forums, news sites |
| **Email** | Email campaigns | Newsletters, notifications |
| **Paid** | Advertising | Google Ads, Facebook Ads |

### UTM Tracking

Asaas automatically tracks UTM parameters:

```
https://yoursite.com/products?utm_source=facebook&utm_medium=social&utm_campaign=summer_sale
```

| Parameter | Purpose |
|-----------|---------|
| `utm_source` | Traffic source (facebook, google, newsletter) |
| `utm_medium` | Marketing medium (social, email, cpc) |
| `utm_campaign` | Campaign name (summer_sale, black_friday) |
| `utm_term` | Paid search keywords |
| `utm_content` | Differentiate similar content/links |

### View Traffic Sources

```
/admin → Analytics → Traffic Sources
```

Shows:
- Top referrers with visit counts
- Search engine breakdown
- Social network performance
- Campaign effectiveness

---

## E-commerce Analytics

Track your store's performance.

### Revenue Metrics

| Metric | Description |
|--------|-------------|
| **Total Revenue** | Sum of all orders |
| **Average Order Value** | Revenue ÷ Orders |
| **Orders** | Number of completed orders |
| **Conversion Rate** | Purchases ÷ Visitors |
| **Cart Abandonment** | Started checkout but didn't complete |
| **Revenue per Visitor** | Revenue ÷ Visitors |

### Conversion Funnel

Track users through the purchase journey:

```
Viewed Product → Added to Cart → Started Checkout → Completed Purchase
     1,000           250              100                 60
              (25%)         (40%)            (60%)
```

Access at: `/admin → Analytics → Conversion Funnel`

### Product Performance

| Metric | Description |
|--------|-------------|
| **Views** | Product page visits |
| **Add to Cart Rate** | Carts ÷ Views |
| **Purchase Rate** | Purchases ÷ Views |
| **Revenue** | Total product revenue |
| **Units Sold** | Quantity purchased |

### Top Products Report

```
/admin → Analytics → Top Products
```

Shows best performers by:
- Revenue
- Units sold
- Conversion rate
- Views

---

## Booking Analytics

Track appointment and reservation performance.

### Booking Metrics

| Metric | Description |
|--------|-------------|
| **Bookings** | Total appointments |
| **Booking Rate** | Bookings ÷ Service Views |
| **Cancellation Rate** | Cancelled ÷ Total |
| **No-Show Rate** | No-shows ÷ Total |
| **Revenue** | Booking revenue |
| **Avg. Booking Value** | Revenue ÷ Bookings |

### Service Performance

Track each service:
- Booking count
- Revenue
- Popular time slots
- Resource utilization

---

## Real-Time Analytics

See what's happening on your site right now.

### Live Dashboard

Access at: `/admin → Analytics → Real-Time`

Shows:
- **Active Visitors**: Currently on site
- **Active Pages**: Which pages are being viewed
- **Recent Events**: Latest actions (purchases, signups)
- **Live Map**: Geographic visualization

### Real-Time Metrics

| Metric | Updates |
|--------|---------|
| Active visitors | Every 5 seconds |
| Pages being viewed | Every 5 seconds |
| Events stream | Instant |
| Conversion events | Instant |

---

## Custom Event Tracking

Track any user action with custom events.

### Client-Side Tracking

```typescript
import { trackEvent } from '@bunyaan/asaas/analytics'

// Track button click
trackEvent('button_click', {
  button_id: 'cta_hero',
  button_text: 'Get Started',
})

// Track video play
trackEvent('video_play', {
  video_id: 'intro_video',
  video_title: 'Product Introduction',
})

// Track form submission
trackEvent('form_submit', {
  form_name: 'contact_form',
  has_phone: true,
})
```

### Server-Side Tracking

```typescript
import { trackServerEvent } from '@bunyaan/asaas/analytics'

// Track in API route or server action
await trackServerEvent({
  event: 'subscription_created',
  userId: user.id,
  properties: {
    plan: 'pro',
    value: 99,
    currency: 'USD',
  },
})
```

### Automatic E-commerce Events

These events are tracked automatically:

| Event | Trigger |
|-------|---------|
| `product_viewed` | Product page load |
| `product_added_to_cart` | Add to cart action |
| `product_removed_from_cart` | Remove from cart |
| `checkout_started` | Checkout page load |
| `checkout_step_completed` | Each checkout step |
| `purchase_completed` | Successful order |
| `booking_started` | Booking wizard opened |
| `booking_completed` | Appointment confirmed |

---

## Search Analytics

Understand what users are looking for.

### Search Metrics

| Metric | Description |
|--------|-------------|
| **Total Searches** | Number of search queries |
| **Unique Searches** | Distinct search terms |
| **Search Exit Rate** | Left site after searching |
| **Avg. Results** | Results per search |
| **Zero Results** | Searches with no results |

### Top Searches Report

```
/admin → Analytics → Search Analytics
```

Shows:
- Most popular search terms
- Searches with no results (opportunity!)
- Search trends over time
- Click-through from search

### Zero Results Alert

Get notified when users search for things you don't have:

```typescript
asaasPlugin({
  analytics: {
    search: {
      zeroResultsAlert: {
        enabled: true,
        threshold: 10, // Alert after 10 zero-result searches
        email: 'admin@example.com',
      },
    },
  },
})
```

---

## User Behavior

Understand how users interact with your site.

### Session Recording (Optional)

Opt-in session recording for debugging:

```typescript
asaasPlugin({
  analytics: {
    sessionRecording: {
      enabled: true,
      sampleRate: 0.1, // Record 10% of sessions
      maskInputs: true, // Hide sensitive inputs
      excludePages: ['/account', '/checkout'],
    },
  },
})
```

### Heatmaps

Visual representation of clicks and scrolls:

```typescript
asaasPlugin({
  analytics: {
    heatmaps: {
      enabled: true,
      trackClicks: true,
      trackScrolls: true,
      trackMoves: false, // Mouse movement (high data)
    },
  },
})
```

Access at: `/admin → Analytics → Heatmaps`

---

## Reports & Exports

### Scheduled Reports

Receive automated reports via email:

1. Go to `/admin → Analytics → Scheduled Reports`
2. Create report:
   - **Name**: "Weekly Revenue Report"
   - **Metrics**: Revenue, orders, conversion rate
   - **Schedule**: Weekly on Monday
   - **Recipients**: team@example.com

### Export Data

Export analytics data for external analysis:

```typescript
import { exportAnalytics } from '@bunyaan/asaas/analytics'

const data = await exportAnalytics({
  startDate: '2024-01-01',
  endDate: '2024-01-31',
  metrics: ['pageviews', 'visitors', 'revenue'],
  format: 'csv', // or 'json'
})
```

### API Access

Query analytics programmatically:

```typescript
import { getAnalytics } from '@bunyaan/asaas/analytics'

const stats = await getAnalytics({
  metric: 'pageviews',
  period: 'last_30_days',
  groupBy: 'day',
})

// Returns: [{ date: '2024-01-01', value: 1234 }, ...]
```

---

## Privacy & Compliance

### Privacy-First Design

Asaas analytics is designed for privacy:

| Feature | Description |
|---------|-------------|
| **No cookies** (basic) | Fingerprint-free tracking available |
| **IP anonymization** | Last octet removed |
| **Data retention** | Configurable (default 90 days) |
| **User opt-out** | Respect DNT header |
| **No third-party** | Data never leaves your server |

### GDPR Compliance

Configure for GDPR:

```typescript
asaasPlugin({
  analytics: {
    privacy: {
      cookieless: true, // No cookies for basic tracking
      anonymizeIP: true,
      respectDNT: true,
      retentionDays: 90,
    },
  },
})
```

### Cookie Consent Integration

If using cookies, integrate with consent:

```typescript
import { initAnalytics } from '@bunyaan/asaas/analytics'

// Only init after consent
if (hasConsent('analytics')) {
  initAnalytics({ cookies: true })
}
```

---

## Third-Party Integrations

### Google Analytics 4

Send data to GA4 alongside built-in analytics:

```typescript
asaasPlugin({
  analytics: {
    integrations: {
      googleAnalytics: {
        measurementId: 'G-XXXXXXXXXX',
        // Events to forward
        events: ['purchase_completed', 'checkout_started'],
      },
    },
  },
})
```

### Facebook Pixel

```typescript
asaasPlugin({
  analytics: {
    integrations: {
      facebookPixel: {
        pixelId: '1234567890',
        events: ['purchase_completed', 'product_added_to_cart'],
      },
    },
  },
})
```

### Custom Webhook

Send events to any endpoint:

```typescript
asaasPlugin({
  analytics: {
    integrations: {
      webhook: {
        url: 'https://your-analytics.com/events',
        events: ['purchase_completed'],
        headers: {
          'Authorization': 'Bearer xxx',
        },
      },
    },
  },
})
```

---

## Configuration Reference

```typescript
asaasPlugin({
  analytics: {
    // Enable/disable
    enabled: true,
    
    // Data retention
    retentionDays: 90,
    
    // Sampling (for high-traffic sites)
    sampleRate: 1.0, // 1.0 = 100%
    
    // Privacy
    privacy: {
      cookieless: false,
      anonymizeIP: true,
      respectDNT: true,
    },
    
    // Real-time
    realtime: {
      enabled: true,
      refreshInterval: 5000,
    },
    
    // E-commerce
    ecommerce: {
      enabled: true,
      trackCartAbandonment: true,
    },
    
    // Search
    search: {
      enabled: true,
      zeroResultsAlert: {
        enabled: true,
        threshold: 10,
      },
    },
    
    // Integrations
    integrations: {
      googleAnalytics: { /* ... */ },
      facebookPixel: { /* ... */ },
    },
  },
})
```

---

## Best Practices

1. **Set data retention**: Don't keep data longer than needed
2. **Use cookieless mode**: Better privacy, simpler compliance
3. **Monitor zero-results**: Find content gaps
4. **Track conversions**: Understand your funnel
5. **Review weekly**: Make data-driven decisions
6. **Export regularly**: Backup important data

## Related

- [Admin Panel Guide](./admin-panel.md) — Dashboard and live map
- [E-commerce Guide](./ecommerce.md) — Store analytics
- [Privacy & Compliance Guide](./privacy-compliance.md) — GDPR, cookie consent
- [Marketing Guide](./marketing.md) — Campaign tracking

---

[← Back to Feature Guides](../README.md#-feature-guides)
