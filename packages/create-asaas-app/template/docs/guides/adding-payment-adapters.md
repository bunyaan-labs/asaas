# Adding Custom Payment Adapters

[← Back to Feature Guides](../README.md#-feature-guides) | [Payment Gateway Configuration](./payments.md)

Learn how to add custom payment gateways to your Asaas application using the Payment Adapter pattern.

---

## Overview

Asaas uses a modular **Payment Adapter** pattern that makes it easy to add new payment gateways without modifying core code. Each adapter implements a standard interface and is registered in a central registry.

### When to Add a Custom Adapter

- Integrate a regional payment provider (e.g., Razorpay, Flutterwave, Paymob)
- Add a cryptocurrency payment option
- Implement a custom billing system
- Support a local bank's direct integration

---

## Payment Adapter Interface

Every payment adapter must implement the `PaymentAdapter` interface:

```typescript
interface PaymentAdapter {
  /** Unique stable key (e.g., 'razorpay', 'crypto') */
  readonly id: string

  /** i18n translation key for the tab label */
  readonly labelKey: string

  /** Icon component for the payment tab */
  readonly icon: ReactNode

  /**
   * Whether this adapter requires a server-side payment intent
   * before the form can be displayed.
   * 
   * - true: Stripe-like (needs clientSecret to mount Elements)
   * - false: PayPal-like or offline (form is self-contained)
   */
  readonly requiresIntent: boolean

  /**
   * [SERVER] Creates a payment intent with the upstream gateway.
   * Only required when requiresIntent === true.
   */
  createIntent?(args: AdapterBaseArgs): Promise<CreateIntentResult>

  /**
   * [SERVER] Verifies the payment after the client reports success,
   * then records the transaction in Payload.
   */
  verifyAndRecord?(reference: string, args: AdapterBaseArgs): Promise<VerifyResult>

  /**
   * [CLIENT] Returns the JSX that renders the payment form.
   */
  renderForm(args: RenderFormArgs): JSX.Element
}
```

---

## Step-by-Step: Adding a Custom Adapter

### 1. Create the Adapter Factory

Create a new file for your adapter in `src/payments/adapters/`:

```typescript
// src/payments/adapters/my-gateway/CreateAdapter.tsx
'use client'

import { CreditCard } from 'lucide-react'
import type { PaymentAdapter, RenderFormArgs } from '@bunyaan/asaas/payments'
import { MyGatewayForm } from './MyGatewayForm'

export interface MyGatewayAdapterConfig {
  apiKey: string
  merchantId: string
}

export function createMyGatewayAdapter(config: MyGatewayAdapterConfig): PaymentAdapter {
  return {
    id: 'my-gateway',
    labelKey: 'paymentBlock.tabMyGateway',
    icon: <CreditCard className="h-4 w-4" />,
    requiresIntent: false, // Set true if you need server-side setup first

    renderForm: (args: RenderFormArgs) => (
      <MyGatewayForm
        {...args}
        apiKey={config.apiKey}
        merchantId={config.merchantId}
      />
    ),
  }
}
```

### 2. Create the Payment Form Component

```typescript
// src/payments/adapters/my-gateway/MyGatewayForm.tsx
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { RenderFormArgs } from '@bunyaan/asaas/payments'
import { processMyGatewayPayment } from './myGateway.action'

interface MyGatewayFormProps extends RenderFormArgs {
  apiKey: string
  merchantId: string
}

export function MyGatewayForm({
  amount,
  currency,
  metadata,
  disabled,
  termsNode,
  onSuccess,
  onError,
  onBeforePay,
  apiKey,
  merchantId,
}: MyGatewayFormProps) {
  const [isProcessing, setIsProcessing] = useState(false)

  const handleSubmit = async () => {
    if (onBeforePay) {
      const canProceed = await onBeforePay()
      if (!canProceed) return
    }

    setIsProcessing(true)

    try {
      // Call your payment gateway's SDK or server action
      const result = await processMyGatewayPayment({
        amount,
        currency,
        metadata,
        apiKey,
        merchantId,
      })

      if (result.success) {
        onSuccess(result.reference)
      } else {
        onError(new Error(result.error || 'Payment failed'))
      }
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Payment failed'))
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Your payment form UI */}
      <div className="p-4 border rounded-lg">
        <p className="text-sm text-muted-foreground">
          Pay {(amount / 100).toFixed(2)} {currency.toUpperCase()} via MyGateway
        </p>
      </div>

      {termsNode}

      <Button
        onClick={handleSubmit}
        disabled={disabled || isProcessing}
        className="w-full"
      >
        {isProcessing ? 'Processing...' : 'Pay Now'}
      </Button>
    </div>
  )
}
```

### 3. Create the Server Action (Optional)

If your gateway needs server-side processing:

```typescript
// src/payments/adapters/my-gateway/myGateway.action.ts
'use server'

import { getPayload } from 'payload'
import config from '@payload-config'

interface ProcessPaymentInput {
  amount: number
  currency: string
  metadata: Record<string, string>
  apiKey: string
  merchantId: string
}

export async function processMyGatewayPayment(input: ProcessPaymentInput) {
  const payload = await getPayload({ config })

  try {
    // 1. Call your payment gateway's API
    const gatewayResponse = await fetch('https://api.mygateway.com/payments', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${input.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: input.amount,
        currency: input.currency,
        merchant_id: input.merchantId,
      }),
    })

    const data = await gatewayResponse.json()

    if (!gatewayResponse.ok) {
      return { success: false, error: data.message }
    }

    // 2. Record the transaction in Payload
    const transaction = await payload.create({
      collection: 'transactions',
      data: {
        type: 'charge',
        amount: input.amount / 100, // Convert from smallest unit
        currency: input.currency.toUpperCase(),
        status: 'completed',
        paymentGateway: 'my-gateway',
        paymentMethod: 'card',
        metadata: input.metadata,
      },
    })

    return {
      success: true,
      reference: data.transaction_id,
      transactionId: transaction.id,
    }
  } catch (error) {
    payload.logger.error(`[MyGateway] Payment failed: ${error}`)
    return { success: false, error: 'Payment processing failed' }
  }
}
```

### 4. Register the Adapter

Edit the adapter registry to include your new gateway:

```typescript
// src/payments/adapters/registerAdapters.ts

import type { PaymentAdapter, AdapterRegistryConfig } from '@bunyaan/asaas/payments'
import { createStripeCardAdapter, createStripeWalletAdapter } from './stripe/CreateAdapters'
import { createPayPalAdapter } from './paypal/CreateAdapter'
// ... other imports

// Import your custom adapter
import { createMyGatewayAdapter } from './my-gateway/CreateAdapter'

// Extend the config type
interface ExtendedAdapterRegistryConfig extends AdapterRegistryConfig {
  myGateway?: {
    enabled: boolean
    apiKey: string
    merchantId: string
  }
}

export async function registerAdapters(
  config: ExtendedAdapterRegistryConfig
): Promise<PaymentAdapter[]> {
  const adapters: PaymentAdapter[] = []

  // Existing adapters...
  if (config.stripe?.enabled && config.stripe?.publishableKey) {
    adapters.push(createStripeCardAdapter(config.stripe))
    adapters.push(createStripeWalletAdapter(config.stripe))
  }

  if (config.paypal?.enabled) {
    adapters.push(createPayPalAdapter())
  }

  // Add your custom adapter
  if (config.myGateway?.enabled) {
    adapters.push(createMyGatewayAdapter({
      apiKey: config.myGateway.apiKey,
      merchantId: config.myGateway.merchantId,
    }))
  }

  // ... rest of adapters

  return adapters
}
```

### 5. Add i18n Translations

Add the translation key for your adapter's label:

```json
// locales/en.json
{
  "paymentBlock": {
    "tabMyGateway": "MyGateway"
  }
}
```

### 6. Configure in Payment Settings (Optional)

If you want admin configuration, extend the Payment Settings global:

```typescript
// In your Payload config, extend the payment-settings global
{
  slug: 'payment-settings',
  fields: [
    // ... existing fields
    {
      name: 'myGateway',
      type: 'group',
      fields: [
        { name: 'enabled', type: 'checkbox', defaultValue: false },
        { name: 'apiKey', type: 'text', admin: { condition: (data) => data?.myGateway?.enabled } },
        { name: 'merchantId', type: 'text', admin: { condition: (data) => data?.myGateway?.enabled } },
      ],
    },
  ],
}
```

---

## Adapter Types

### Online Adapter with Intent (Stripe-like)

For gateways that require server-side setup before the payment form:

```typescript
export function createMyGatewayAdapter(config): PaymentAdapter {
  return {
    id: 'my-gateway',
    labelKey: 'paymentBlock.tabMyGateway',
    icon: <CreditCard className="h-4 w-4" />,
    requiresIntent: true, // ← Important!

    // Server-side: Called before form renders
    async createIntent(args) {
      const result = await createMyGatewayIntent({
        amount: args.amount,
        currency: args.currency,
        metadata: args.metadata,
      })
      
      return {
        success: result.success,
        clientSecret: result.clientSecret, // Used by form to initialize SDK
        intentId: result.intentId,
        error: result.error,
      }
    },

    // Server-side: Called after payment completes
    async verifyAndRecord(reference, args) {
      return verifyMyGatewayPayment(reference, args)
    },

    renderForm: (args) => (
      <MyGatewayForm {...args} />
    ),
  }
}
```

### Online Adapter without Intent (PayPal-like)

For gateways with self-contained SDKs:

```typescript
export function createMyGatewayAdapter(): PaymentAdapter {
  return {
    id: 'my-gateway',
    labelKey: 'paymentBlock.tabMyGateway',
    icon: <CreditCard className="h-4 w-4" />,
    requiresIntent: false,
    
    // No createIntent needed
    
    // Optional: Verify after client reports success
    async verifyAndRecord(reference, args) {
      return verifyMyGatewayPayment(reference, args)
    },

    renderForm: (args) => (
      <MyGatewayButton {...args} />
    ),
  }
}
```

### Offline Adapter (Bank Transfer-like)

For manual payment methods:

```typescript
export function createOfflineAdapter(config): PaymentAdapter {
  return {
    id: 'offline-method',
    labelKey: 'paymentBlock.tabOffline',
    icon: <Building className="h-4 w-4" />,
    requiresIntent: false,
    
    // No createIntent
    // No verifyAndRecord (staff confirms manually)

    renderForm: (args) => (
      <OfflineInstructions
        {...args}
        instructions={config.instructions}
      />
    ),
  }
}
```

---

## Type Reference

### AdapterBaseArgs

```typescript
interface AdapterBaseArgs {
  /** Amount in smallest currency unit (cents, halalah, etc.) */
  amount: number
  /** ISO 4217 currency code */
  currency: string
  /** Human-readable description */
  label?: string
  /** Arbitrary key-value pairs for the transaction */
  metadata?: Record<string, string>
  /** Whether this is a subscription */
  isSubscription?: boolean
  /** Billing interval for subscriptions */
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}
```

### CreateIntentResult

```typescript
interface CreateIntentResult {
  success: boolean
  /** Used by client SDK to initialize payment form */
  clientSecret?: string
  /** Gateway's payment reference ID */
  intentId?: string
  /** Error message when success is false */
  error?: string
}
```

### VerifyResult

```typescript
interface VerifyResult {
  success: boolean
  /** Verified payment reference */
  reference?: string
  /** Gateway transaction ID (e.g., Stripe "pi_...") */
  paymentReference?: string
  /** Human-readable order reference */
  orderRef?: string
  /** Payload Order ID */
  orderId?: string
  /** Error message when success is false */
  error?: string
}
```

### RenderFormArgs

```typescript
interface RenderFormArgs extends AdapterBaseArgs {
  /** Called when payment succeeds */
  onSuccess: (reference?: string) => void
  /** Called when an error occurs */
  onError: (error: Error) => void
  /** Pre-flight validation hook */
  onBeforePay?: () => Promise<boolean>
  /** Whether submit should be disabled */
  disabled?: boolean
  /** Terms acceptance checkbox node */
  termsNode?: ReactNode
  /** Redirect URL for some adapters */
  successUrl?: string
}
```

---

## Best Practices

### Security

1. **Never expose secret keys** in client-side code
2. **Verify payments server-side** before marking orders as complete
3. **Validate amounts** against your database to prevent manipulation
4. **Use webhooks** for async payment confirmation when available

### User Experience

1. **Show loading states** during payment processing
2. **Handle errors gracefully** with user-friendly messages
3. **Support the terms checkbox** via `termsNode` prop
4. **Respect the `disabled` prop** for form validation

### Testing

1. Use sandbox/test mode credentials during development
2. Test all error scenarios (declined cards, network errors, etc.)
3. Test the full checkout flow including order creation

---

## Examples in Asaas

Study these existing adapters for reference:

| Adapter | Type | File |
|---------|------|------|
| Stripe Card | Intent-based | `adapters/stripe/CreateAdapters.tsx` |
| PayPal | Self-contained | `adapters/paypal/CreateAdapter.tsx` |
| Bank Transfer | Offline | `adapters/bank-transfer/CreateAdapter.tsx` |
| Cash on Delivery | Offline | `adapters/cash/CreateAdapter.tsx` |
| Money Transfer | Offline | `adapters/money-transfer/CreateAdapter.tsx` |

---

## Related Documentation

- [Payment Gateway Configuration](./payments.md) — All payment options
- [E-commerce Guide](./ecommerce.md) — Products, cart, checkout
- [SDK Reference](./sdk-reference.md) — Full API documentation
