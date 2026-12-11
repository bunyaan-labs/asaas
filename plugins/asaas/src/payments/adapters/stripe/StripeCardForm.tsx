'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js'
import { CreditCard, ShieldCheck } from 'lucide-react'
import { useLocale, AsaasButton } from '@/ui'
import { formatAmount } from '@/core'
import type { CreateStripeIntentFn } from './StripeProvider'

interface StripeCardFormProps {
  amount: number
  currency: string
  label?: string
  metadata?: Record<string, string>
  isSubscription?: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  createIntent: CreateStripeIntentFn
  successUrl?: string
  onSuccess?: (paymentIntentId?: string) => void
  onError?: (error: Error) => void
  onBeforePay?: () => Promise<boolean>
  disabled?: boolean
  termsNode?: React.ReactNode
}

export const StripeCardForm: React.FC<StripeCardFormProps> = ({
  amount,
  currency,
  label,
  metadata,
  isSubscription,
  subscriptionInterval,
  createIntent,
  successUrl,
  onSuccess,
  onError,
  onBeforePay,
  disabled,
  termsNode,
}) => {
  const { t } = useLocale()
  const stripe = useStripe()
  const elements = useElements()
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (elements && amount > 0) {
      elements.update({ amount: Math.max(1, Math.round(amount)) })
    }
  }, [elements, amount])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (isLoading) return
      if (!stripe || !elements) return

      setIsLoading(true)
      setErrorMessage(null)

      if (onBeforePay) {
        const canProceed = await onBeforePay()
        if (!canProceed) {
          setIsLoading(false)
          return
        }
      }

      // 1. Validate PaymentElement fields client-side (official Deferred Intent flow)
      const { error: submitError } = await elements.submit()
      if (submitError) {
        const msg = submitError.message ?? t('paymentBlock.paymentFailed')
        setErrorMessage(msg)
        onError?.(new Error(msg))
        setIsLoading(false)
        return
      }

      // 2. Create PaymentIntent or Stripe Subscription on server with latest email & amount
      const intentRes = await createIntent({
        amount,
        currency,
        label,
        metadata,
        isSubscription: isSubscription === true,
        subscriptionInterval: isSubscription === true ? subscriptionInterval : undefined,
      })

      if (!intentRes.success || !intentRes.clientSecret) {
        const msg = intentRes.error ?? t('paymentBlock.intentFailed')
        setErrorMessage(msg)
        onError?.(new Error(msg))
        setIsLoading(false)
        return
      }

      // 3. Confirm payment using the freshly created clientSecret
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret: intentRes.clientSecret,
        confirmParams: {
          return_url: successUrl ? `${window.location.origin}${successUrl}` : window.location.href,
        },
        redirect: 'if_required',
      })

      if (error) {
        const msg = error.message ?? t('paymentBlock.paymentFailed')
        setErrorMessage(msg)
        onError?.(new Error(msg))
        setIsLoading(false)
        return
      }

      if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
        onSuccess?.(paymentIntent.id)
        if (!onSuccess && successUrl) {
          window.location.href = successUrl
        }
        return
      }

      setIsLoading(false)
    },
    [
      isLoading,
      stripe,
      elements,
      onBeforePay,
      createIntent,
      amount,
      currency,
      label,
      metadata,
      isSubscription,
      subscriptionInterval,
      successUrl,
      t,
      onError,
      onSuccess,
    ],
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-2xl border border-border bg-background p-4">
        <PaymentElement
          options={{
            layout: 'tabs',
            paymentMethodOrder: ['card'],
          }}
        />
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMessage}
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
        {t('paymentBlock.securePayment')}
      </p>

      {termsNode}

      <AsaasButton
        type="submit"
        disabled={disabled || !stripe || !elements}
        loading={isLoading}
        size="large"
        className="w-full justify-center rounded-2xl"
        icon={<CreditCard className="h-4 w-4" />}
        label={
          isLoading
            ? t('paymentBlock.processing')
            : `${t('paymentBlock.payNow')} ${formatAmount(amount, currency)}`
        }
      />
    </form>
  )
}
