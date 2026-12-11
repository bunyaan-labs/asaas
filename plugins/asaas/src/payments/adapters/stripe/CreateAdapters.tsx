'use client'

import { CreditCard, Wallet } from 'lucide-react'
import { StripeProvider } from './StripeProvider'
import { stripeCreateIntent } from './stripeCreateIntent'
import type { PaymentAdapter, RenderFormArgs } from '../../types'
import type { StripeAdapterConfig } from '../../types'
import { stripeVerifyAndRecord } from './verifyStripePayment'

/**
 * Creates a PaymentAdapter for Stripe card payments (credit/debit).
 *
 * Works in both Direct and Connect mode:
 *   - Direct mode:  config.connectedAccountId is null → standard Stripe Elements
 *   - Connect mode: config.connectedAccountId is set → Elements scoped to the merchant account
 */
export function createStripeCardAdapter(config: StripeAdapterConfig): PaymentAdapter {
  return {
    id: 'stripe-card',
    labelKey: 'paymentBlock.tabCard',
    icon: <CreditCard className="h-4 w-4" />,
    requiresIntent: true,

    createIntent: stripeCreateIntent,
    verifyAndRecord: stripeVerifyAndRecord,

    renderForm: (args: RenderFormArgs) => (
      <StripeProvider
        publishableKey={config.publishableKey!}
        connectedAccountId={config.connectedAccountId}
        amount={args.amount}
        currency={args.currency}
        label={args.label}
        metadata={args.metadata}
        successUrl={args.successUrl}
        mode="card"
        onSuccess={args.onSuccess}
        onError={args.onError}
        onBeforePay={args.onBeforePay}
        disabled={args.disabled}
        termsNode={args.termsNode}
        createIntent={stripeCreateIntent}
        geoBlocked={config.geoBlocked}
        isSubscription={args.isSubscription}
        subscriptionInterval={args.subscriptionInterval}
      />
    ),
  }
}

/**
 * Creates a PaymentAdapter for Stripe wallet payments (Apple Pay / Google Pay).
 *
 * Works in both Direct and Connect mode — same config shape as card adapter.
 */
export function createStripeWalletAdapter(config: StripeAdapterConfig): PaymentAdapter {
  return {
    id: 'stripe-wallet',
    labelKey: 'paymentBlock.tabWallet',
    icon: <Wallet className="h-4 w-4" />,
    requiresIntent: true,

    createIntent: stripeCreateIntent,
    verifyAndRecord: stripeVerifyAndRecord,

    renderForm: (args: RenderFormArgs) => (
      <StripeProvider
        publishableKey={config.publishableKey!}
        connectedAccountId={config.connectedAccountId}
        amount={args.amount}
        currency={args.currency}
        label={args.label}
        metadata={args.metadata}
        successUrl={args.successUrl}
        mode="wallet"
        onSuccess={args.onSuccess}
        onError={args.onError}
        onBeforePay={args.onBeforePay}
        disabled={args.disabled}
        termsNode={args.termsNode}
        createIntent={stripeCreateIntent}
        geoBlocked={config.geoBlocked}
        isSubscription={args.isSubscription}
        subscriptionInterval={args.subscriptionInterval}
      />
    ),
  }
}
