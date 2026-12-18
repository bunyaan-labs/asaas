# Payment Adapter Architecture

This guide covers the internal architecture of Asaas's payment adapter system for contributors working on the core `@bunyaan/asaas` plugin.

## Overview

The payment system uses a **registry-based adapter pattern** that separates:

1. **Adapter Interface** — Contract all gateways must implement
2. **Adapter Registry** — Central registration and configuration
3. **Adapter Implementations** — Gateway-specific logic
4. **Checkout Integration** — How adapters render in the checkout flow

```
plugins/asaas/src/payments/
├── types.ts                    # PaymentAdapter interface + related types
├── adapters/
│   ├── registerAdapters.ts     # Userland registry (extension point)
│   ├── docToPayableItem.ts     # Converts Payload docs to PayableItem
│   ├── stripe/
│   │   ├── CreateAdapters.tsx  # Stripe Card + Wallet adapters
│   │   ├── stripeCreateIntent.ts
│   │   ├── verifyStripePayment.ts
│   │   ├── StripeCardForm.tsx
│   │   ├── StripeWalletPay.tsx
│   │   ├── stripeProxy.action.ts
│   │   └── web-hooks/          # Webhook handlers
│   ├── paypal/
│   │   ├── CreateAdapter.tsx
│   │   ├── PayPalButton.tsx
│   │   └── paypalOrders.action.ts
│   ├── mollie/
│   │   ├── CreateAdapter.tsx
│   │   ├── MollieButton.tsx
│   │   └── mollieCheckout.action.ts
│   ├── bank-transfer/
│   │   ├── CreateAdapter.tsx
│   │   └── BankTransferInfo.tsx
│   ├── money-transfer/
│   │   ├── CreateAdapter.tsx
│   │   └── MoneyTransferInfo.tsx
│   └── cash/
│       ├── CreateAdapter.tsx
│       ├── CashOnDeliveryInfo.tsx
│       └── InstantCashInfo.tsx
└── utils/
    ├── pricing.ts              # Server-side price verification
    └── notifications.ts        # Payment email notifications
```

## PaymentAdapter Interface

```typescript
// plugins/asaas/src/payments/types.ts

interface PaymentAdapter {
  /** Unique stable key (e.g., 'stripe', 'paypal', 'bank') */
  readonly id: string

  /** i18n translation key for the tab label */
  readonly labelKey: string

  /** Icon ReactNode for the payment tab */
  readonly icon: ReactNode

  /**
   * Whether this adapter requires a server-side payment intent
   * BEFORE the payment form can be displayed.
   *
   * - true  → Stripe-like (needs clientSecret to mount Elements)
   * - false → PayPal, Bank Transfer (form is self-contained)
   */
  readonly requiresIntent: boolean

  /**
   * [SERVER ONLY] Creates a payment intent with the upstream gateway.
   * Only called when requiresIntent === true.
   * Must be a Server Action.
   */
  createIntent?(args: AdapterBaseArgs): Promise<CreateIntentResult>

  /**
   * [SERVER ONLY] Verifies the payment after client reports success,
   * then records the transaction in Payload.
   *
   * Security contract:
   * - Re-fetch payment from upstream using secret key
   * - Compare amount + currency against expected values
   * - Return success: false for ANY mismatch
   */
  verifyAndRecord?(reference: string, args: AdapterBaseArgs): Promise<VerifyResult>

  /**
   * [CLIENT ONLY] Returns JSX for the payment form.
   * Receives callbacks to report success/error to parent.
   */
  renderForm(args: RenderFormArgs): JSX.Element
}
```

### Adapter Categories

| Category | requiresIntent | verifyAndRecord | Examples |
|----------|----------------|-----------------|----------|
| **Intent-based** | `true` | Required | Stripe |
| **Self-contained** | `false` | Optional | PayPal, Mollie |
| **Offline** | `false` | Omitted | Bank Transfer, COD |

## Adapter Registration

### registerAdapters.ts (Userland)

This file is the **extension point** for apps using Asaas. It's intentionally in userland so forks can add/remove gateways without patching core code.

```typescript
// plugins/asaas/src/payments/adapters/registerAdapters.ts

export async function registerAdapters(
  config: AdapterRegistryConfig
): Promise<PaymentAdapter[]> {
  const adapters: PaymentAdapter[] = []

  // Stripe — skip when geo-blocked
  if (config.stripe?.enabled && config.stripe?.publishableKey && !config.stripe?.geoBlocked) {
    adapters.push(createStripeCardAdapter(config.stripe))
    adapters.push(createStripeWalletAdapter(config.stripe))
  }

  // PayPal
  if (config.paypal?.enabled) {
    adapters.push(createPayPalAdapter())
  }

  // Mollie
  if (config.mollie?.enabled) {
    adapters.push(createMollieAdapter())
  }

  // Bank Transfer
  if (config.bankTransfer?.enabled) {
    adapters.push(createBankTransferAdapter({
      bankName: config.bankTransfer.bankName,
      accountName: config.bankTransfer.accountHolderName,
      iban: config.bankTransfer.bic || config.bankTransfer.accountNumber,
      swiftCode: config.bankTransfer.swiftCode,
    }))
  }

  // Money Transfer
  if (config.moneyTransfer?.enabled) {
    adapters.push(createMoneyTransferAdapter({
      receiverName: config.moneyTransfer.serviceName,
      instructions: config.moneyTransfer.instructions,
    }))
  }

  // Cash: COD for all users, Instant Cash for Admin only
  if (config.cash) {
    adapters.push(...createCashAdapters(config.cash))
  }

  return adapters
}
```

### AdapterRegistryConfig

The config object passed to `registerAdapters` comes from Payment Settings and environment variables:

```typescript
interface AdapterRegistryConfig {
  stripe: {
    enabled: boolean
    publishableKey?: string | null
    connectedAccountId?: string | null  // Connect mode
    mode?: 'express' | 'connect' | 'direct'
    geoBlocked?: boolean  // Stripe-prohibited country
  }
  paypal: {
    enabled: boolean
    clientId?: string | null
  }
  mollie: {
    enabled: boolean
  }
  bankTransfer: {
    enabled: boolean
    bankName?: string | null
    accountHolderName?: string | null
    accountNumber?: string | null
    bic?: string | null
    swiftCode?: string | null
  }
  moneyTransfer: {
    enabled: boolean
    serviceName?: string | null
    instructions?: any  // Rich text
  }
  cash: {
    instantCashEnabled: boolean
    cashOnDeliveryEnabled: boolean
    cashOnDeliveryInstructions?: any
    isAdmin?: boolean  // Controls Instant Cash visibility
  }
}
```

## Creating an Adapter

### 1. Create the Factory Function

Factory functions follow the naming convention `create<Name>Adapter`:

```typescript
// adapters/my-gateway/CreateAdapter.tsx
'use client'

import { CreditCard } from 'lucide-react'
import type { PaymentAdapter, RenderFormArgs } from '../../types'
import { MyGatewayForm } from './MyGatewayForm'

export interface MyGatewayAdapterConfig {
  apiKey: string
  webhookSecret?: string
}

export function createMyGatewayAdapter(config: MyGatewayAdapterConfig): PaymentAdapter {
  return {
    id: 'my-gateway',
    labelKey: 'paymentBlock.tabMyGateway',
    icon: <CreditCard className="h-4 w-4" />,
    requiresIntent: true,

    createIntent: async (args) => {
      return myGatewayCreateIntent({
        amount: args.amount,
        currency: args.currency,
        metadata: args.metadata,
      })
    },

    verifyAndRecord: async (reference, args) => {
      return myGatewayVerifyPayment(reference, args)
    },

    renderForm: (args: RenderFormArgs) => (
      <MyGatewayForm {...args} apiKey={config.apiKey} />
    ),
  }
}
```

### 2. Implement Server Actions

```typescript
// adapters/my-gateway/myGatewayIntent.action.ts
'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import type { AdapterBaseArgs, CreateIntentResult } from '../../types'

export async function myGatewayCreateIntent(
  args: AdapterBaseArgs
): Promise<CreateIntentResult> {
  const payload = await getPayload({ config })

  try {
    // Call gateway API
    const response = await fetch('https://api.mygateway.com/intents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.MY_GATEWAY_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: args.amount,
        currency: args.currency,
      }),
    })

    const data = await response.json()

    return {
      success: response.ok,
      clientSecret: data.client_secret,
      intentId: data.id,
      error: !response.ok ? data.message : undefined,
    }
  } catch (error) {
    payload.logger.error(`[MyGateway] Intent creation failed: ${error}`)
    return { success: false, error: 'Failed to create payment intent' }
  }
}
```

### 3. Implement Payment Verification

```typescript
// adapters/my-gateway/verifyMyGatewayPayment.ts
'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import type { AdapterBaseArgs, VerifyResult } from '../../types'
import { ASAAS_SLUGS } from '../asaas/constants'
import { fromSmallestUnit } from '@/core'

export async function myGatewayVerifyPayment(
  reference: string,
  args: AdapterBaseArgs
): Promise<VerifyResult> {
  const payload = await getPayload({ config })
  const headersList = await getHeaders()
  const { user } = await payload.auth({ headers: headersList })

  try {
    // 1. Fetch payment from upstream (NEVER trust client data)
    const response = await fetch(`https://api.mygateway.com/payments/${reference}`, {
      headers: {
        'Authorization': `Bearer ${process.env.MY_GATEWAY_SECRET_KEY}`,
      },
    })

    const payment = await response.json()

    // 2. Verify amount and currency match
    if (payment.amount !== args.amount) {
      payload.logger.error(`[MyGateway] Amount mismatch: expected ${args.amount}, got ${payment.amount}`)
      return { success: false, error: 'Payment amount verification failed' }
    }

    if (payment.currency.toLowerCase() !== args.currency.toLowerCase()) {
      return { success: false, error: 'Payment currency verification failed' }
    }

    if (payment.status !== 'completed') {
      return { success: false, error: 'Payment not completed' }
    }

    // 3. Check for duplicate transaction
    const existing = await payload.find({
      collection: ASAAS_SLUGS.transactions,
      where: { stripePaymentIntentId: { equals: reference } },
      limit: 1,
    })

    if (existing.totalDocs > 0) {
      return { success: true, reference, transactionId: existing.docs[0].id }
    }

    // 4. Record transaction
    const transaction = await payload.create({
      collection: ASAAS_SLUGS.transactions,
      data: {
        user: user?.id,
        type: 'charge',
        amount: fromSmallestUnit(args.amount, args.currency),
        currency: args.currency.toUpperCase(),
        status: 'completed',
        paymentGateway: 'my-gateway',
        paymentMethod: 'card',
        stripePaymentIntentId: reference,  // Reuse field for uniqueness
        metadata: args.metadata,
        processedAt: new Date().toISOString(),
      },
    })

    // 5. Create order if ecommerce is active
    // (See offlineCheckout.action.ts for full order creation logic)

    return {
      success: true,
      reference,
      paymentReference: reference,
      transactionId: transaction.id,
    }
  } catch (error) {
    payload.logger.error(`[MyGateway] Verification failed: ${error}`)
    return { success: false, error: 'Payment verification failed' }
  }
}
```

### 4. Create the Form Component

```typescript
// adapters/my-gateway/MyGatewayForm.tsx
'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import type { RenderFormArgs } from '../../types'

interface MyGatewayFormProps extends RenderFormArgs {
  apiKey: string
  clientSecret?: string  // Provided after createIntent
}

export function MyGatewayForm({
  amount,
  currency,
  disabled,
  termsNode,
  onSuccess,
  onError,
  onBeforePay,
  apiKey,
  clientSecret,
}: MyGatewayFormProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async () => {
    if (onBeforePay) {
      const canProceed = await onBeforePay()
      if (!canProceed) return
    }

    setIsLoading(true)

    try {
      // Use gateway's client SDK with the clientSecret
      const result = await window.MyGateway.confirmPayment(clientSecret)

      if (result.error) {
        onError(new Error(result.error.message))
      } else {
        onSuccess(result.paymentIntent.id)
      }
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Payment failed'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Gateway's embedded form elements */}
      <div id="my-gateway-form" className="min-h-[100px] border rounded-lg p-4" />

      {termsNode}

      <Button
        onClick={handleSubmit}
        disabled={disabled || isLoading || !clientSecret}
        className="w-full"
      >
        {isLoading ? 'Processing...' : `Pay ${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`}
      </Button>
    </div>
  )
}
```

## Offline Adapters

Offline adapters are simpler since they don't process payments programmatically:

```typescript
// adapters/bank-transfer/CreateAdapter.tsx
'use client'

import { Landmark } from 'lucide-react'
import { BankTransferInfo } from './BankTransferInfo'
import type { PaymentAdapter, RenderFormArgs } from '../../types'

export interface BankTransferAdapterConfig {
  bankName?: string | null
  accountName?: string | null
  iban?: string | null
  swiftCode?: string | null
}

export function createBankTransferAdapter(config: BankTransferAdapterConfig): PaymentAdapter {
  return {
    id: 'bank',
    labelKey: 'paymentBlock.tabBank',
    icon: <Landmark className="h-4 w-4" />,
    requiresIntent: false,

    // No createIntent — no server setup needed
    // No verifyAndRecord — staff confirms manually

    renderForm: (args: RenderFormArgs) => (
      <BankTransferInfo
        {...args}
        bankName={config.bankName}
        accountName={config.accountName}
        iban={config.iban}
        swiftCode={config.swiftCode}
      />
    ),
  }
}
```

The info component uses `processOfflineCheckout` server action to create pending orders:

```typescript
// adapters/bank-transfer/BankTransferInfo.tsx
'use client'

import { processOfflineCheckout } from '../offlineCheckout.action'

// Component renders bank details and calls processOfflineCheckout
// with paymentGateway='bank_transfer', paymentMethod='bank'
```

## Checkout Integration

The `PaymentMethodTabs` component in the checkout flow:

1. Calls `registerAdapters()` with current config
2. Renders tabs for each enabled adapter
3. For intent-based adapters, calls `createIntent` before showing form
4. Passes `onSuccess`/`onError` callbacks to each adapter's `renderForm`
5. On success, calls `verifyAndRecord` (if implemented) then redirects to confirmation

## Price Verification

All adapters should use `validatePricingOrFallback` for server-side price verification:

```typescript
import { validatePricingOrFallback } from '../../utils/pricing'

const priceCheck = await validatePricingOrFallback({
  payload,
  user,
  amount: clientAmount,
  currency,
  items: parsedItems,
  deliveryFeeInSmallestUnit: deliveryFee,
  taxAmountInSmallestUnit: taxAmount,
  couponCode: metadata.couponCode,
  voucherCode: metadata.voucherCode,
})

if (!priceCheck.valid) {
  return { success: false, error: priceCheck.error }
}

// Use priceCheck.calculatedAmount (server-verified amount)
```

## Adding a New Built-in Adapter

1. Create adapter directory under `plugins/asaas/src/payments/adapters/`
2. Implement `CreateAdapter.tsx` with factory function
3. Add server actions (`.action.ts` files)
4. Add form component(s)
5. Update `registerAdapters.ts` to include the new adapter
6. Add types to `AdapterRegistryConfig` in `types.ts`
7. Add translation keys to locale files
8. Add tests for server actions
9. Document in both user docs and contributor docs

## Testing

```bash
# Run payment adapter tests
pnpm test -- --testPathPattern=payments/adapters

# Type check
pnpm turbo typecheck --filter=@bunyaan/asaas
```

## Related Files

- `plugins/asaas/src/payments/types.ts` — All payment types
- `plugins/asaas/src/payments/utils/pricing.ts` — Price verification
- `plugins/asaas/src/payments/services/payableLifecycle.service.ts` — Post-payment hooks
- `plugins/asaas/src/payments/utils/notifications.ts` — Email notifications
