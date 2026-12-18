# API Routes & Server Actions

This guide documents all HTTP API routes, webhooks, and server actions available in Asaas applications.

## Out-of-the-Box

Asaas provides a comprehensive API layer built on Payload CMS and Next.js:

- **REST API**: Auto-generated endpoints for all collections and globals
- **GraphQL API**: Full query and mutation support
- **Server Actions**: Type-safe RPC for client components
- **Webhooks**: Payment provider integrations with signature verification
- **SSE Streams**: Real-time notification delivery

## REST & Route Handlers

### Core Payload APIs

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/[...slug]` | ANY | Payload | Auto-generated REST API for all collections & globals |
| `/api/graphql` | POST | Payload | GraphQL queries and mutations |
| `/api/graphql-playground` | GET | Dev only | Interactive GraphQL IDE |

### Authentication

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/auth/[...all]` | ANY | Better Auth | Sign-in, sign-up, OAuth callbacks, passkey registration |

### Search

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/search` | GET | Public | Full-text search across indexed content |

### Payments

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/stripe-webhook` | POST | Stripe Sig | Stripe Direct & Connect webhooks |
| `/api/mollie-webhook` | POST | HMAC Sig | Mollie payment & subscription webhooks |
| `/api/stripe/connect/start` | POST | User | Initiates Stripe Connect merchant onboarding |
| `/api/stripe/connect/callback` | GET | User | Handles Stripe OAuth return |
| `/api/stripe/connect/disconnect` | POST | User | Deauthorizes connected merchant account |

### Gamification

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/gamification/register` | POST | User | Records activity and evaluates badge progress |
| `/api/gamification/user/[userId]` | GET | User | Returns badge progress and activity log |

### Inline Editing

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/inline-edit` | POST | Editor | Saves in-place text edits on page blocks |
| `/api/inline-edit-image` | POST | Editor | Saves in-place image replacements |

### Notifications

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/notifications/stream` | GET | User | Server-Sent Events (SSE) live stream |
| `/api/notifications/preferences` | GET/POST | User | Read/update notification preferences |

### Marketing

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/newsletter/subscribe` | POST | Public | Subscribe with double opt-in |
| `/api/newsletter/unsubscribe` | GET/POST | Token | RFC 8058 one-click unsubscribe |

### System

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/upload-favicon` | POST | Admin | Replace website favicon |
| `/api/maintenance-status` | GET | Public | Maintenance mode state for service workers |

## Webhook Security

### Stripe Webhook

The Stripe webhook handler at `/api/stripe-webhook`:

1. **Signature Verification**: Validates `stripe-signature` header against `STRIPE_CONNECT_WEBHOOK_SECRET` first, then falls back to `STRIPE_WEBHOOK_SECRET`
2. **Idempotency**: Checks if `stripePaymentIntentId` exists in `transactions` before processing—duplicates return `200 OK` immediately

```typescript
// Handled automatically by Asaas
// Environment variables required:
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CONNECT_WEBHOOK_SECRET=whsec_...  // For Connect accounts
```

### Mollie Webhook

The Mollie webhook handler at `/api/mollie-webhook`:

1. **HMAC Verification**: Checks `mollie-signature` header using `crypto.timingSafeEqual`
2. **Idempotency**: Checks for existing `molliePaymentId` before mutations

```typescript
// Environment variable required:
MOLLIE_WEBHOOK_SECRET=...
```

## Server Actions

Server Actions provide type-safe RPC from client components with automatic CSRF protection and session context.

### Payment Actions

```typescript
import { 
  refundTransaction,
  cancelSubscription,
  offlineCheckout 
} from '@bunyaan/asaas/actions'

// Admin-only: Issue refund
await refundTransaction({
  transactionId: 'txn_123',
  amount: 5000,  // Optional partial amount in smallest unit
  reason: 'Customer request'
})

// User: Cancel subscription at period end
await cancelSubscription({
  subscriptionId: 'sub_123'
})

// User: Create offline payment
await offlineCheckout({
  method: 'bank_transfer',  // or 'money_transfer', 'cash'
  items: cartItems,
  customerDetails: { ... }
})
```

### Booking Actions

```typescript
import { 
  createBookingAction,
  cancelBookingAction 
} from '@bunyaan/asaas/actions'

// Create a booking
await createBookingAction({
  serviceId: 'svc_123',
  date: '2024-03-15',
  timeSlot: '10:00',
  customerDetails: {
    name: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890'
  }
})

// Cancel a booking
await cancelBookingAction({
  bookingId: 'booking_123'
})
```

### E-commerce Actions

```typescript
import { 
  addToCartAction,
  processCheckoutAction 
} from '@bunyaan/asaas/actions'

// Add item to cart
await addToCartAction({
  productId: 'prod_123',
  variantId: 'var_456',  // Optional
  quantity: 2
})

// Process checkout
await processCheckoutAction({
  items: cartItems,
  shippingAddress: { ... },
  gatewayId: 'stripe'
})
```

### Gamification Actions

```typescript
import { 
  registerGamificationActivityAction,
  handleDailyLoginActivityAction,
  handleShareContentActivityAction 
} from '@bunyaan/asaas/actions'

// Register custom activity
await registerGamificationActivityAction({
  activity: 'completed_profile',
  metadata: { completionPercent: 100 }
})

// Daily login (auto-fired on account mount)
await handleDailyLoginActivityAction()

// Share content
await handleShareContentActivityAction({
  url: 'https://example.com/post/123',
  contentType: 'post'
})
```

## When to Use Route Handlers vs Server Actions

| Scenario | Route Handler | Server Action |
|----------|:-------------:|:-------------:|
| External webhooks (Stripe, Mollie, Twilio) | ✅ | ❌ |
| OAuth callbacks (Better Auth, Stripe Connect) | ✅ | ❌ |
| Real-time streaming (SSE, WebSocket) | ✅ | ❌ |
| Public static URLs (sitemap, RSS, robots.txt) | ✅ | ❌ |
| UI form submissions & mutations | ❌ | ✅ |
| In-app button click triggers | ❌ | ✅ |
| Cart & checkout operations | ❌ | ✅ |

## Creating Custom Route Handlers

### Basic Route Handler

```typescript
// src/app/api/custom-endpoint/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'

export async function GET(req: NextRequest) {
  const payload = await getPayload({ config })
  
  // Access authenticated user
  const { user } = await payload.auth({ headers: req.headers })
  
  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    )
  }

  // Your logic here
  const data = await payload.find({
    collection: 'products',
    where: { status: { equals: 'published' } },
    limit: 10,
  })

  return NextResponse.json(data)
}
```

### Protected Route with CAPTCHA

```typescript
// src/app/api/protected-form/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { 
  verifyRecaptcha, 
  isRecaptchaConfigured 
} from '@bunyaan/asaas/services'

export async function POST(req: NextRequest) {
  // Verify CAPTCHA if configured
  const captchaActive = await isRecaptchaConfigured()
  if (captchaActive) {
    const token = req.headers.get('x-recaptcha-token')
    const isValid = await verifyRecaptcha(token, 'submit')
    
    if (!isValid) {
      return NextResponse.json(
        { error: 'CAPTCHA verification failed' },
        { status: 400 }
      )
    }
  }

  const body = await req.json()
  // Process form...

  return NextResponse.json({ success: true })
}
```

## Creating Custom Server Actions

```typescript
// src/actions/custom.action.ts
'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { headers } from 'next/headers'

export async function customAction(input: { 
  itemId: string 
  quantity: number 
}) {
  const payload = await getPayload({ config })
  const headersList = await headers()
  
  // Get authenticated user
  const { user } = await payload.auth({ headers: headersList })
  
  if (!user) {
    throw new Error('Authentication required')
  }

  // Validate input
  if (input.quantity < 1 || input.quantity > 100) {
    throw new Error('Invalid quantity')
  }

  // Perform action
  const result = await payload.update({
    collection: 'cart-items',
    id: input.itemId,
    data: { quantity: input.quantity },
    user,
  })

  return { success: true, item: result }
}
```

Using the action in a client component:

```tsx
'use client'

import { customAction } from '@/actions/custom.action'

export function QuantityButton({ itemId }: { itemId: string }) {
  const handleClick = async () => {
    try {
      const result = await customAction({ 
        itemId, 
        quantity: 5 
      })
      console.log('Updated:', result)
    } catch (error) {
      console.error('Failed:', error)
    }
  }

  return <button onClick={handleClick}>Update Quantity</button>
}
```

## Payload REST API Reference

Payload auto-generates REST endpoints for all collections:

### Collection Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/{collection}` | Find documents (with query params) |
| GET | `/api/{collection}/{id}` | Get single document |
| POST | `/api/{collection}` | Create document |
| PATCH | `/api/{collection}/{id}` | Update document |
| DELETE | `/api/{collection}/{id}` | Delete document |

### Query Parameters

```
GET /api/products?
  where[status][equals]=published&
  sort=-createdAt&
  limit=10&
  page=1&
  depth=2&
  locale=en
```

### Global Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/globals/{slug}` | Get global document |
| POST | `/api/globals/{slug}` | Update global document |

## GraphQL API

Access the GraphQL endpoint at `/api/graphql`:

```graphql
query GetProducts {
  Products(
    where: { status: { equals: published } }
    limit: 10
    sort: "-createdAt"
  ) {
    docs {
      id
      title
      price
      slug
    }
    totalDocs
    hasNextPage
  }
}

mutation CreateContact($data: mutationContactInput!) {
  createContact(data: $data) {
    id
    name
    email
  }
}
```

## Troubleshooting

### Webhook Returns 401

- Check webhook signing secrets match provider dashboard
- Ensure raw body is preserved (not parsed as JSON)
- Verify HTTPS is used in production

### Webhook Returns 400

- Check request body format
- Verify signature header is present
- Check server logs for detailed error

### Server Action Fails with CSRF Error

- Ensure action is called from a client component
- Check the `'use server'` directive is present
- Verify the action file extension is `.ts` not `.tsx`

## Related Guides

- [Authentication](./authentication.md) - Auth flows and session management
- [CAPTCHA & Security](./captcha-security.md) - Bot prevention
- [Payments](./payments.md) - Payment integration details
- [Notifications](./notifications.md) - Notification system
- [SDK Reference](./sdk-reference.md) - Client and server APIs
