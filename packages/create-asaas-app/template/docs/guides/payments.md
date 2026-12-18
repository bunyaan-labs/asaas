# Payment Gateway Configuration

[← Back to Feature Guides](../README.md#-feature-guides)

Configure payment processing in your Asaas application. Asaas supports multiple payment gateways with zero-configuration defaults.

---

## Powered by Stripe & Payload Stripe Plugin

Asaas payments are built on [Stripe](https://stripe.com/) via the official [`@payloadcms/plugin-stripe`](https://payloadcms.com/docs/plugins/stripe) with additional gateway support:

| Gateway | Purpose | Integration |
|---------|---------|-------------|
| **[Stripe](https://stripe.com/)** | Primary payment processor | Direct, Express, or Connect |
| **[PayPal](https://www.paypal.com/)** | Alternative payment option | PayPal Checkout SDK |
| **[Mollie](https://www.mollie.com/)** | European payment methods | iDEAL, Bancontact, SOFORT |

---

## What's Included Out-of-the-Box

Asaas handles payments with smart defaults and multiple options:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Zero-Config Payments** | Works immediately with Stripe Express | No setup needed |
| **Auto Test Mode** | Localhost/development auto-enables test mode | Automatic |
| **Stripe Express** | Quick setup via Bunyaan Broker (0.5% fee) | Admin → Connect with Stripe |
| **Stripe Direct** | Your own Stripe account, 0% platform fee | `STRIPE_SECRET_KEY` env var |
| **Platform Connect** | Multi-seller marketplace | Add `STRIPE_CONNECT_CLIENT_ID` |
| **Subscriptions** | Recurring billing with Stripe Billing | Mark products as subscription |
| **PayPal** | PayPal payments | Admin → Payment Settings |
| **Mollie** | European payment gateway | API key in settings |
| **Bank Transfer** | Manual bank payments | Configure account details |
| **Cash on Delivery** | COD option | Enable in admin |
| **Money Transfer** | Western Union, etc. | Configure receiver details |
| **Webhook Handling** | Automatic payment status updates | Built-in |
| **Refunds** | Process refunds from admin | Admin → Orders |

**To configure:** Admin → Globals → Payment Settings, or set environment variables

**To extend:** Add custom payment gateways via the adapter pattern

**To disable:** Set `modules.payments: false` in `asaasPlugin` config

---

## Quick Start: Zero Configuration

**Asaas works out of the box with no payment API keys required.**

When you don't provide any Stripe environment variables, Asaas automatically uses **Stripe Express** mode via the Bunyaan Connect Broker. Simply connect your Stripe account from the admin panel:

1. Go to `/admin` → **Globals** → **Payment Settings**
2. Click **Connect with Stripe**
3. Follow the Stripe Express onboarding flow
4. Start accepting payments immediately

No `.env` configuration needed. No Stripe dashboard setup required.

---

## Stripe Operating Modes

Asaas supports three Stripe operating modes, automatically selected based on your environment variables:

| Mode | Environment Variables | Use Case |
|------|----------------------|----------|
| **Express** | None required | Small businesses, quick setup, managed by Bunyaan |
| **Direct** | `STRIPE_SECRET_KEY` only | Your own Stripe account, full control, 0% platform fee |
| **Platform Connect** | `STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID` | Marketplace with multiple sellers |

### Mode Selection Logic

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Stripe Mode Resolution                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   STRIPE_SECRET_KEY set?                                             │
│         │                                                            │
│         ├── No  ──────────────────────► EXPRESS MODE                 │
│         │                               (Bunyaan Broker)             │
│         │                                                            │
│         └── Yes ──► STRIPE_CONNECT_CLIENT_ID set?                    │
│                           │                                          │
│                           ├── No  ────► DIRECT MODE                  │
│                           │             (Your Stripe account)        │
│                           │                                          │
│                           └── Yes ────► PLATFORM CONNECT MODE        │
│                                         (Multi-seller marketplace)   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Express Mode (Default)

**Best for:** Small to medium businesses, quick launches, non-technical users

Express mode uses the Bunyaan Connect Broker to handle all Stripe integration complexity. You connect your Stripe account through a guided flow, and Bunyaan manages the technical details.

### How It Works

1. Admin clicks "Connect with Stripe" in Payment Settings
2. Redirected to Bunyaan Connect (`billing.bunyaan.io/connect`)
3. Complete Stripe Express onboarding
4. Return to your site with Stripe connected
5. Accept payments immediately

### Setup

No environment variables needed. Just enable payments:

```typescript
// payload.config.ts
asaasPlugin({
  modules: {
    payments: true,
  },
})
```

Then connect from the admin panel.

### Features

- ✅ No API keys to manage
- ✅ No webhook configuration
- ✅ Automatic Stripe Express onboarding
- ✅ Card payments, Apple Pay, Google Pay
- ✅ Automatic refund handling
- ✅ Customer portal for subscriptions
- ✅ Works in any country Stripe supports
- ✅ **Test mode works automatically in development**

### Development & Test Mode

**Stripe Express automatically works in test mode during local development.**

When running on `localhost` or with `NODE_ENV=development`, Stripe Express connects in test mode — no Stripe test API keys required. This means:

- Start accepting test payments immediately after connecting
- Use Stripe's test card numbers (`4242 4242 4242 4242`)
- No need to create a Stripe account for testing
- No environment variables needed for development
- Seamless switch to live mode when you deploy

### Platform Fee

> **Supporting Asaas Development**
>
> When using Express mode, Bunyaan collects a **0.5% platform fee** on top of Stripe's standard processing fees. This fee directly supports the ongoing development and maintenance of Asaas as an open-source project.
>
> If you prefer to avoid this fee, you can use [Direct Mode](#direct-mode-your-own-stripe-account) with your own Stripe API keys.

**Example fee breakdown** for a $100 payment:
- Stripe processing: ~$2.90 + $0.30 (2.9% + 30¢)
- Bunyaan platform: $0.50 (0.5%)
- **You receive:** ~$96.30

---

## Direct Mode (Your Own Stripe Account)

**Best for:** Businesses wanting full control, 0% platform fee, custom Stripe configuration

Direct mode uses your own Stripe account with API keys from your Stripe Dashboard. No platform fee, full control over your Stripe settings.

### Setup

```env
# .env
STRIPE_SECRET_KEY=sk_live_51ABC...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_51ABC...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Getting Your Keys

1. Go to [Stripe Dashboard](https://dashboard.stripe.com)
2. Navigate to **Developers** → **API Keys**
3. Copy your **Secret key** and **Publishable key**
4. For webhooks: **Developers** → **Webhooks** → **Add endpoint**
   - URL: `https://yourdomain.com/api/stripe/webhooks`
   - Events: Select all checkout and payment events

### Features

- ✅ Full control over Stripe Dashboard
- ✅ 0% platform fee (only Stripe's fees)
- ✅ Custom webhook handling
- ✅ Access to all Stripe features
- ✅ Direct relationship with Stripe support

---

## Platform Connect Mode (Marketplace)

**Best for:** Marketplaces, multi-vendor stores, platforms with multiple sellers

Platform Connect mode enables a marketplace where multiple sellers can connect their own Stripe accounts and receive payments directly.

### Setup

```env
# .env
STRIPE_SECRET_KEY=sk_live_51ABC...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_51ABC...
STRIPE_CONNECT_CLIENT_ID=ca_ABC123...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### How It Works

1. Platform provides the base Stripe integration
2. Each seller connects their own Stripe account via OAuth
3. Payments go directly to seller's Stripe account
4. Platform collects configurable application fee

### Seller Onboarding

```typescript
import { createStripeConnectOnboardingLink } from '@bunyaan/asaas/payments'

const { url } = await createStripeConnectOnboardingLink({
  userId: seller.id,
  returnUrl: '/account/stripe/return',
  refreshUrl: '/account/stripe/refresh',
})
```

---

## Subscriptions

Asaas supports recurring payments and subscriptions out of the box via Stripe Billing.

### Enabling Subscription Products

In the Admin panel, when creating or editing a product:

1. Enable **"Sell as Subscription"**
2. Select the **billing interval** (daily, weekly, monthly, yearly)
3. Set the **subscription price** (can differ from one-time price)

### Subscription Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Subscription Purchase Flow                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   1. Customer adds subscription product to cart                      │
│         │                                                            │
│         ▼                                                            │
│   2. Checkout detects isSubscription=true                            │
│         │                                                            │
│         ▼                                                            │
│   3. Stripe creates Subscription (not one-time PaymentIntent)        │
│         │                                                            │
│         ▼                                                            │
│   4. Customer completes payment                                      │
│         │                                                            │
│         ▼                                                            │
│   5. Webhook creates/updates Subscription record in Payload          │
│         │                                                            │
│         ▼                                                            │
│   6. Activation email sent with portal link                          │
│         │                                                            │
│         ▼                                                            │
│   7. Automatic renewals handled by Stripe                            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Mixed Carts

Asaas handles carts with both regular products and subscription items:

- Regular items charged as one-time payment
- Subscription items create a recurring billing cycle
- Single checkout flow for both

### Customer Portal

Subscribers can manage their subscriptions via the Stripe Customer Portal:

```typescript
import { createPortalSession } from '@bunyaan/asaas/payments'

// For authenticated users
const { url } = await createPortalSession({
  returnUrl: '/account/subscriptions',
})

// For guest subscribers (using subscriptionKey from email)
const { url } = await requestGuestPortalLink({
  subscriptionKey: 'sk_...',
  returnUrl: '/subscriptions',
})
```

The portal allows customers to:
- View subscription details and billing history
- Update payment methods
- Change plans (upgrade/downgrade)
- Cancel subscriptions

### Subscription Webhooks

Asaas automatically handles these Stripe subscription events:

| Event | Action |
|-------|--------|
| `customer.subscription.created` | Creates Subscription record |
| `customer.subscription.updated` | Updates status, period dates |
| `customer.subscription.deleted` | Marks as canceled |
| `invoice.paid` | Records successful renewal |
| `invoice.payment_failed` | Marks as past_due |

---

## PayPal

PayPal provides an alternative payment option for customers who prefer not to use credit cards directly.

### Setup

```env
# .env
NEXT_PUBLIC_PAYPAL_CLIENT_ID=AaBbCc123...
PAYPAL_CLIENT_SECRET=EeFfGg456...
PAYPAL_ENVIRONMENT=sandbox  # or 'live'
```

### Getting PayPal Credentials

1. Go to [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/)
2. Create or select an app under **My Apps & Credentials**
3. Copy the **Client ID** and **Secret**
4. For testing, use Sandbox credentials; for production, use Live credentials

### How PayPal Works

1. Customer selects PayPal at checkout
2. PayPal button renders via PayPal SDK
3. Customer clicks → PayPal popup opens
4. Server creates PayPal Order (`createPayPalOrder`)
5. Customer approves in PayPal
6. Server captures payment (`capturePayPalOrder`)
7. Transaction recorded, order created

### PayPal Features

- ✅ One-time payments
- ✅ Server-side price verification
- ✅ Coupon and voucher support
- ✅ Automatic transaction recording
- ✅ Sandbox testing mode
- ⚠️ Subscriptions require additional PayPal setup (use Stripe for subscriptions)

---

## Mollie (European Payments)

Mollie provides access to European payment methods including iDEAL (Netherlands), Bancontact (Belgium), SOFORT, and more.

### Setup

```env
# Direct mode
MOLLIE_API_KEY=live_xxxxxxxxxxxxxx

# Test mode
MOLLIE_API_KEY=test_xxxxxxxxxxxxxx
```

### Getting Mollie Credentials

1. Sign up at [Mollie Dashboard](https://www.mollie.com/dashboard/)
2. Go to **Developers** → **API Keys**
3. Copy your **Live API key** or **Test API key**

### Mollie Payment Flow

Mollie redirects customers to the payment provider (bank, iDEAL, etc.), then back to your site:

1. Customer selects Mollie payment method
2. Redirect to Mollie checkout
3. Customer completes payment with their bank
4. Redirect back to your confirmation page
5. Webhook confirms payment status

---

## Offline Payment Methods

Asaas supports several offline payment methods for businesses that need non-card options.

### Bank Transfer

Display your bank account details for customers to make manual transfers.

**Admin Configuration:**
Navigate to Admin → Globals → Payment Settings → Bank Transfer

| Field | Description |
|-------|-------------|
| **Bank Name** | Your bank's name |
| **Account Holder** | Name on the account |
| **IBAN / Account Number** | Bank account number |
| **BIC / SWIFT Code** | International bank code |

**How it works:**
1. Customer selects Bank Transfer at checkout
2. Order created with `pending` status
3. Bank details displayed with order reference
4. Customer transfers funds manually
5. Admin manually marks order as paid

### Money Transfer (Western Union, etc.)

For cash transfer services like Western Union, MoneyGram, or local equivalents.

**Admin Configuration:**
Navigate to Admin → Globals → Payment Settings → Money Transfer

| Field | Description |
|-------|-------------|
| **Service Name** | e.g., "Western Union" |
| **Receiver Name** | Name to send funds to |
| **Instructions** | Rich text with detailed instructions |

**How it works:**
1. Customer selects Money Transfer at checkout
2. Instructions displayed with receiver details
3. Customer sends funds via the transfer service
4. Admin manually confirms receipt and marks order paid

### Cash on Delivery (COD)

Customer pays in cash when the order is delivered.

**Admin Configuration:**
Navigate to Admin → Globals → Payment Settings → Cash

| Field | Description |
|-------|-------------|
| **Enable COD** | Toggle on/off |
| **Instructions** | Optional message for customers |

**How it works:**
1. Customer selects Cash on Delivery
2. Order created with `processing` status
3. Driver collects cash on delivery
4. Order marked `completed` after delivery

### Instant Cash (Admin Only)

For in-person sales where an admin records a cash payment immediately.

**Who can use it:** Only users with Admin or Editor roles.

**How it works:**
1. Admin creates order in admin panel or POS
2. Selects Instant Cash payment
3. Order immediately marked `completed`
4. Transaction recorded with `instant_cash` method

---

## Payment Adapter Pattern

Asaas uses a **Payment Adapter** pattern to support multiple payment gateways with a unified interface. This makes it easy to enable/disable gateways and add custom payment methods.

### How Adapters Work

Each payment gateway implements the `PaymentAdapter` interface:

```typescript
interface PaymentAdapter {
  id: string           // Unique identifier (e.g., 'stripe', 'paypal')
  labelKey: string     // i18n translation key for the tab label
  icon: ReactNode      // Icon for the payment tab
  requiresIntent: boolean  // Does it need server-side setup?
  
  // Server-side: Create payment intent (if requiresIntent=true)
  createIntent?(args): Promise<CreateIntentResult>
  
  // Server-side: Verify payment after completion
  verifyAndRecord?(reference, args): Promise<VerifyResult>
  
  // Client-side: Render the payment form
  renderForm(args: RenderFormArgs): JSX.Element
}
```

### Adapter Types

| Type | requiresIntent | verifyAndRecord | Example |
|------|----------------|-----------------|---------|
| **Online with Intent** | `true` | `yes` | Stripe |
| **Online Self-Contained** | `false` | `yes` | PayPal |
| **Offline Manual** | `false` | `no` | Bank Transfer, COD |

### Adding Custom Payment Adapters

You can add custom payment gateways by creating an adapter and registering it. See the [Adding Payment Adapters](./adding-payment-adapters.md) guide for step-by-step instructions.

---

## Admin Configuration

### Payment Settings Global

Navigate to `/admin` → **Globals** → **Payment Settings**:

| Section | Settings |
|---------|----------|
| **General** | Default currency, enable/disable gateways |
| **Stripe** | Connection status, platform fee, webhook URL |
| **PayPal** | Enable/disable, sandbox mode |
| **Mollie** | Connection status, test mode |
| **Offline** | Cash on delivery, bank transfer details |

### Enabling/Disabling Gateways

```typescript
asaasPlugin({
  modules: {
    payments: {
      stripe: true,     // Enable Stripe
      paypal: false,    // Disable PayPal
      mollie: false,    // Disable Mollie
      cashOnDelivery: true,
      bankTransfer: true,
    },
  },
})
```

---

## Webhooks

### Stripe Webhooks

**Express mode:** Handled automatically by Bunyaan Broker.

**Direct mode:** Configure in Stripe Dashboard:
- Endpoint: `https://yourdomain.com/api/stripe/webhooks`
- Events to subscribe:
  - `checkout.session.completed`
  - `payment_intent.succeeded`
  - `payment_intent.payment_failed`
  - `customer.subscription.*`
  - `invoice.*`

### Verifying Webhook Signatures

```typescript
// Automatic in Asaas - just set the environment variable
STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## Testing Payments

### Stripe Test Cards

| Card Number | Scenario |
|-------------|----------|
| `4242 4242 4242 4242` | Successful payment |
| `4000 0000 0000 3220` | 3D Secure required |
| `4000 0000 0000 9995` | Declined |
| `4000 0025 0000 3155` | Requires authentication |

Use any future expiry date and any 3-digit CVC.

### Testing PayPal

1. Set `PAYPAL_ENVIRONMENT=sandbox`
2. Use PayPal sandbox test accounts from the Developer Dashboard
3. Complete test purchases without real money

---

## Code Examples

### Check Stripe Context

```typescript
import { getStripeContext, requireStripeContext } from '@bunyaan/asaas/payments'

// Get context (returns null if not configured)
const ctx = await getStripeContext()
if (ctx) {
  console.log('Mode:', ctx.mode)        // 'express' | 'direct' | 'connect'
  console.log('Enabled:', ctx.enabled)
}
```

### Create Payment Intent

```typescript
import { createPaymentIntent } from '@bunyaan/asaas/payments'

const intent = await createPaymentIntent({
  amount: 2999,  // $29.99 in cents
  currency: 'usd',
  metadata: {
    orderId: order.id,
  },
})
```

### Process Checkout

```typescript
'use client'
import { useCheckout } from '@bunyaan/asaas/providers'

function CheckoutButton() {
  const { placeOrder, isProcessing } = useCheckout()
  
  return (
    <button onClick={placeOrder} disabled={isProcessing}>
      {isProcessing ? 'Processing...' : 'Pay Now'}
    </button>
  )
}
```

---

## Comparison: Express vs Direct

| Feature | Express Mode | Direct Mode |
|---------|--------------|-------------|
| Setup time | 5 minutes | 15-30 minutes |
| API keys required | No | Yes |
| Test mode in dev | Automatic (zero config) | Requires test keys |
| Webhook config | Automatic | Manual |
| Platform fee | 0.5% to Bunyaan | 0% |
| Best for | Quick launch, testing | Full control |

---

## Troubleshooting

**"Stripe is not configured" error**
- Express mode: Connect Stripe in Admin → Payment Settings
- Direct mode: Verify `STRIPE_SECRET_KEY` is set correctly

**Payments failing in production**
- Check you're using live keys (not test keys)
- Verify webhook endpoint is accessible
- Check Stripe Dashboard for detailed error logs

**Webhook signature verification failing**
- Ensure `STRIPE_WEBHOOK_SECRET` matches Stripe Dashboard
- Check webhook URL is exactly as registered

**Express connection not working**
- Ensure site is accessible from internet (not localhost)
- Check Payment Settings for connection status

---

## Related Documentation

- [E-commerce Guide](./ecommerce.md) — Products, cart, checkout
- [Adding Payment Adapters](./adding-payment-adapters.md) — Custom gateway integration
- [Currency Guide](./currency.md) — Multi-currency pricing
- [Bookings Guide](./bookings.md) — Service payments

---

## 💚 Support Asaas Development

If you find Asaas valuable, consider using **Stripe Express mode**. The 0.5% platform fee helps fund ongoing development, new features, and documentation.

Alternatively, [sponsor Asaas on GitHub](https://github.com/sponsors/bunyaan) or contribute to the codebase.
