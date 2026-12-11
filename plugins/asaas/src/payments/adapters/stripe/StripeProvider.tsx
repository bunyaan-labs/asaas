'use client'

import React, { useRef } from 'react'
import { Elements } from '@stripe/react-stripe-js'
import { loadStripe, type Stripe } from '@stripe/stripe-js'

import { StripeCardForm } from './StripeCardForm'
import { StripeWalletPay } from './StripeWalletPay'
import { AlertCircle } from 'lucide-react'
import { useLocale } from '@/ui'

export type CreateStripeIntentFn = (args: {
  amount: number
  currency: string
  label?: string
  metadata?: Record<string, string>
  isSubscription?: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
}) => Promise<{ success: boolean; clientSecret?: string; error?: string }>

interface StripeProviderProps {
  publishableKey: string
  /**
   * Connect mode only: the connected Express account ID (acct_...).
   * Passed to loadStripe so Stripe.js scopes Elements to the merchant's account.
   * Leave undefined / null in direct mode.
   */
  connectedAccountId?: string | null
  amount: number
  currency: string

  label?: string
  metadata?: Record<string, string>
  successUrl?: string
  mode: 'card' | 'wallet'
  onSuccess?: (paymentIntentId?: string) => void
  onError?: (error: Error) => void
  onBeforePay?: () => Promise<boolean>
  disabled?: boolean
  geoBlocked?: boolean
  termsNode?: React.ReactNode
  isSubscription?: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  createIntent: CreateStripeIntentFn
}

// Keyed by `${publishableKey}|${connectedAccountId}` to avoid stale promises
const stripePromiseCache = new Map<string, Promise<Stripe | null>>()
const getStripePromise = (key: string, connectedAccountId?: string | null) => {
  const cacheKey = connectedAccountId ? `${key}|${connectedAccountId}` : key
  if (!stripePromiseCache.has(cacheKey)) {
    stripePromiseCache.set(
      cacheKey,
      loadStripe(key, connectedAccountId ? { stripeAccount: connectedAccountId } : undefined),
    )
  }
  return stripePromiseCache.get(cacheKey)!
}

/**
 * Stripe Elements provider using the official Stripe Deferred Intent Flow:
 * - Mounts `<Elements>` immediately with `mode: 'payment' | 'subscription'` without creating
 *   orphan incomplete PaymentIntents or Subscriptions on page load.
 * - `createIntent` is invoked only on form submit / wallet confirm after validation passes,
 *   guaranteeing guest email, shipping, and final totals are always included.
 */
export const StripeProvider: React.FC<StripeProviderProps> = ({
  publishableKey,
  connectedAccountId,
  amount,
  currency,
  label,
  metadata,
  successUrl,
  mode,
  onSuccess,
  onError,
  onBeforePay,
  disabled,
  geoBlocked = false,
  termsNode,
  createIntent,
  isSubscription,
  subscriptionInterval,
}) => {
  const { t } = useLocale()
  const isValid = amount > 0 && !!publishableKey && !!currency

  // Keep initial Elements mount options stable across delivery/amount changes;
  // child forms call `elements.update({ amount })` dynamically.
  const initialAmountRef = useRef(Math.max(1, Math.round(amount || 1)))

  if (geoBlocked) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-4"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <p className="text-sm font-medium text-foreground">
            {t('paymentBlock.stripeGeoUnavailableTitle')}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t('paymentBlock.stripeGeoUnavailableDesc')}
          </p>
        </div>
      </div>
    )
  }

  if (!isValid) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-4">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div>
          <p className="text-sm font-medium text-destructive">{t('paymentBlock.setupError')}</p>
          <p className="mt-0.5 text-xs text-destructive/80">{t('paymentBlock.invalidParams')}</p>
        </div>
      </div>
    )
  }

  const normalizedCurrency = currency.toLowerCase()
  const elementsMode = isSubscription === true ? 'subscription' : 'payment'

  const appearance = {
    theme: 'stripe' as const,
    variables: {
      borderRadius: '12px',
      fontFamily: 'inherit',
    },
  }

  return (
    <Elements
      key={`${elementsMode}-${normalizedCurrency}-${publishableKey}`}
      stripe={getStripePromise(publishableKey, connectedAccountId)}
      options={{
        mode: elementsMode,
        amount: initialAmountRef.current,
        currency: normalizedCurrency,
        appearance,
      }}
    >
      {mode === 'card' && (
        <StripeCardForm
          amount={amount}
          currency={currency}
          label={label}
          metadata={metadata}
          isSubscription={isSubscription}
          subscriptionInterval={subscriptionInterval}
          createIntent={createIntent}
          successUrl={successUrl}
          onSuccess={onSuccess}
          onError={onError}
          onBeforePay={onBeforePay}
          disabled={disabled}
          termsNode={termsNode}
        />
      )}
      {mode === 'wallet' && (
        <StripeWalletPay
          amount={amount}
          currency={currency}
          label={label}
          metadata={metadata}
          isSubscription={isSubscription}
          subscriptionInterval={subscriptionInterval}
          createIntent={createIntent}
          successUrl={successUrl}
          onSuccess={onSuccess}
          onError={onError}
          onBeforePay={onBeforePay}
          disabled={disabled}
          termsNode={termsNode}
        />
      )}
    </Elements>
  )
}
