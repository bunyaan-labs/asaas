← [Back to Documentation](../README.md)

---

# Lesson 8: Configure Payments

Let's set up Stripe so patients can pay deposits for their appointments.

## Create Stripe Account

If you don't have one:
1. Go to [stripe.com](https://stripe.com)
2. Create an account
3. Complete verification

## Get API Keys

1. Go to Stripe Dashboard
2. Toggle to **Test Mode** (for development)
3. Go to **Developers** → **API Keys**
4. Copy:
   - **Publishable key**: `pk_test_...`
   - **Secret key**: `sk_test_...`

## Set Up Webhook

1. In Stripe, go to **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Enter URL: `https://your-domain.com/api/stripe-webhook`
   - For local testing, use Stripe CLI (see below)
4. Select events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `checkout.session.completed`
5. Click **Add endpoint**
6. Copy the **Signing secret**: `whsec_...`

## Configure Environment

Add to `.env`:

```env
# Stripe
STRIPE_SECRET_KEY=sk_test_your_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
```

Restart the dev server.

## Configure in Admin

1. Go to `/admin` → **Globals** → **Payment Settings**
2. Enable **Stripe**
3. Toggle **Stripe Enabled**: On
4. The API keys are read from environment variables
5. Save

## Test Mode vs. Live Mode

| Mode | Use For | Card Number |
|------|---------|-------------|
| Test | Development | 4242 4242 4242 4242 |
| Live | Production | Real cards |

Always use Test mode during development!

## Test Payment Flow

1. Go to [http://localhost:3030/booking](http://localhost:3030/booking)
2. Select a service with a deposit (e.g., General Consultation - £15)
3. Choose doctor and time slot
4. Enter contact details
5. At payment step:
   - Use test card: `4242 4242 4242 4242`
   - Any future expiry (e.g., 12/34)
   - Any CVC (e.g., 123)
   - Any postal code
6. Click **Pay**
7. Should redirect to confirmation page

## Local Webhook Testing

For webhooks to work locally, use Stripe CLI:

```bash
# Install Stripe CLI
# macOS: brew install stripe/stripe-cli/stripe
# Windows: scoop install stripe

# Login
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:3030/api/stripe-webhook
```

This gives you a temporary webhook secret for local testing.

## Verify Booking Created

After successful payment:

1. Go to `/admin` → **Collections** → **Bookings** (or Reservations)
2. You should see the new booking:
   - Customer details
   - Service booked
   - Date and time
   - Payment status: Paid (deposit)

## Payment Status Reference

| Status | Meaning |
|--------|---------|
| `pending` | Awaiting payment |
| `paid` | Deposit or full amount received |
| `failed` | Payment failed |
| `refunded` | Payment refunded |

## Enable Other Payment Methods (Optional)

Stripe supports:
- Apple Pay / Google Pay
- Klarna (buy now, pay later)
- Bank transfers

Enable in Stripe Dashboard → Settings → Payment Methods.

## Alternative Gateways

Asaas also supports:
- **PayPal**: Add `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`
- **Mollie**: Add `MOLLIE_API_KEY`
- **Bank Transfer**: Configure account details in Payment Settings
- **Cash on Delivery**: Enable for pay-at-clinic option

## What We've Done

✅ Created Stripe account  
✅ Configured API keys  
✅ Set up webhooks  
✅ Enabled Stripe in admin  
✅ Tested complete payment flow  
✅ Verified booking creation

## Common Issues

**Payment fails silently**
- Check browser console for errors
- Verify API keys are correct
- Ensure webhook is configured

**Webhook not receiving events**
- For local dev, run Stripe CLI listener
- Check webhook signing secret matches

**Wrong currency**
- Verify default currency in Website Settings

## Next Step

Let's create a custom block to display our doctors beautifully.

→ [Lesson 9: Create Custom Block](./09-custom-block.md)

---

← [Back to Documentation](../README.md)
