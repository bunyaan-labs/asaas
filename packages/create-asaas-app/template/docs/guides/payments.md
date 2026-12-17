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
| **PayPal** | PayPal payments | Admin → Payment Settings |
| **Mollie** | European payment gateway | API key in settings |
| **Bank Transfer** | Manual bank payments | Configure account details |
| **Cash on Delivery** | COD option | Enable in admin |
| **Webhook Handling** | Automatic payment status updates | Built-in |
| **Refunds** | Process refunds from admin | Admin → Orders |

**To configure:** Admin → Globals → Payment Settings, or set environment variables

**To extend:** Add custom payment gateways, custom webhook handlers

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

```
┌─────────────────────────────────────────────────────────────────────┐
│                 Stripe Express Environment Detection                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   localhost / NODE_ENV=development                                   │
│         │                                                            │
│         └──► TEST MODE (automatic)                                   │
│              • Test card numbers work                                │
│              • No real charges                                       │
│              • Full checkout flow testing                            │
│                                                                      │
│   Production deployment                                              │
│         │                                                            │
│         └──► LIVE MODE (automatic)                                   │
│              • Real payments processed                               │
│              • Funds deposited to your Stripe account                │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

**To test payments in development:**

1. Connect Stripe Express from Admin → Payment Settings
2. Use test card `4242 4242 4242 4242` with any future expiry and CVC
3. Complete checkout — no real charges occur
4. View test transactions in your Stripe Express dashboard

### Platform Fee

> **Supporting Asaas Development**
>
> When using Express mode, Bunyaan collects a **0.5% platform fee** on top of Stripe's standard processing fees. This fee directly supports the ongoing development and maintenance of Asaas as an open-source project.
>
> By using Stripe Express through Bunyaan, you're:
> - Getting a zero-configuration payment setup
> - Supporting open-source development
> - Helping fund new features and improvements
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

```typescript
// payload.config.ts
asaasPlugin({
  modules: {
    payments: true,
  },
})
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

### Test Mode vs Live Mode

```env
# Test mode (for development)
STRIPE_SECRET_KEY=sk_test_51ABC...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51ABC...

# Live mode (for production)
STRIPE_SECRET_KEY=sk_live_51ABC...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_51ABC...
```

Asaas auto-detects test vs live keys and adjusts behavior accordingly.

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

Sellers connect via the `stripe-connected-accounts` collection:

```typescript
// Server action to generate onboarding link
import { createStripeConnectOnboardingLink } from '@bunyaan/asaas/payments'

const { url } = await createStripeConnectOnboardingLink({
  userId: seller.id,
  returnUrl: '/account/stripe/return',
  refreshUrl: '/account/stripe/refresh',
})
```

### Platform Fee Configuration

Set in Payment Settings or per-seller:

```typescript
// Global fee in Payment Settings
// Admin → Payment Settings → Stripe → Platform Fee Percent

// Or per-seller override in stripe-connected-accounts collection
{
  user: sellerId,
  connectedAccountId: 'acct_...',
  platformFeeOverride: 5, // 5% for this seller
}
```

---

## Other Payment Gateways

### PayPal

```env
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_MODE=sandbox  # or 'live'
```

### Mollie

Mollie also supports Express mode (no keys required) or Direct mode:

```env
# Direct mode
MOLLIE_API_KEY=live_...

# Platform mode (marketplace)
MOLLIE_API_KEY=live_...
MOLLIE_CLIENT_ID=...
```

### Offline Methods

Enable in Payment Settings (no API keys needed):
- **Cash on Delivery**: Customer pays on delivery
- **Bank Transfer**: Display account details, manual verification
- **Money Transfer**: Wire transfer instructions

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

### Stripe Express Test Mode (Zero Config)

**No test API keys needed!** Stripe Express automatically uses test mode in development:

1. Run your app locally (`pnpm dev`)
2. Connect Stripe Express from Admin → Payment Settings
3. Use test cards to complete checkouts
4. All transactions are in test mode — no real charges

This is the fastest way to test payments during development.

### Stripe Test Cards

| Card Number | Scenario |
|-------------|----------|
| `4242 4242 4242 4242` | Successful payment |
| `4000 0000 0000 3220` | 3D Secure required |
| `4000 0000 0000 9995` | Declined |
| `4000 0025 0000 3155` | Requires authentication |

Use any future expiry date and any 3-digit CVC.

### Testing Direct Mode

If using Direct Mode with your own Stripe keys, use test keys in development:

```env
# .env.local (development)
STRIPE_SECRET_KEY=sk_test_51ABC...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51ABC...
```

Asaas auto-detects `sk_test_` vs `sk_live_` keys and adjusts behavior accordingly.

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

// Require context (throws if not configured)
const ctx = await requireStripeContext()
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
| Stripe Dashboard access | Limited | Full |
| Platform fee | 0.5% to Bunyaan | 0% |
| Stripe fees | Standard | Standard |
| Support | Bunyaan + Stripe | Stripe only |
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
- Verify no proxy is modifying request body

**Express connection not working**
- Ensure site is accessible from internet (not localhost)
- Check Payment Settings for connection status
- Try disconnecting and reconnecting

---

## Related Documentation

- [E-commerce Guide](./ecommerce.md) — Products, cart, checkout
- [Currency Guide](./currency.md) — Multi-currency pricing
- [Bookings Guide](./bookings.md) — Service payments

---

## 💚 Support Asaas Development

If you find Asaas valuable, consider using **Stripe Express mode**. The 0.5% platform fee helps fund:

- Ongoing development and bug fixes
- New features and integrations
- Documentation and tutorials
- Community support

Every transaction helps keep Asaas free and open-source. Thank you for your support!

Alternatively, you can [sponsor Asaas on GitHub](https://github.com/sponsors/bunyaan) or contribute to the codebase.
