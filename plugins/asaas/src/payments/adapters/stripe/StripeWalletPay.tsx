'use client'

import React, { useState, useEffect } from 'react'
import { useStripe, useElements, ExpressCheckoutElement } from '@stripe/react-stripe-js'
import type {
  StripeExpressCheckoutElementConfirmEvent,
  StripeExpressCheckoutElementReadyEvent,
  StripeExpressCheckoutElementClickEvent,
} from '@stripe/stripe-js'
import { Smartphone, ShieldCheck } from 'lucide-react'
import { useLocale } from '@/ui'
import type { CreateStripeIntentFn } from './StripeProvider'

interface StripeWalletPayProps {
  amount: number
  currency: string
  label?: string
  metadata?: Record<string, string>
  isSubscription?: boolean
  subscriptionInterval?: 'day' | 'week' | 'month' | 'year'
  createIntent: CreateStripeIntentFn
  successUrl?: string
  onSuccess?: (paymentIntentId?: string) => void
  onError?: (msg: Error) => void
  onBeforePay?: () => Promise<boolean>
  disabled?: boolean
  termsNode?: React.ReactNode
}

export const StripeWalletPay: React.FC<StripeWalletPayProps> = ({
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
  const [isSupported, setIsSupported] = useState<boolean | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (elements && amount > 0) {
      elements.update({ amount: Math.max(1, Math.round(amount)) })
    }
  }, [elements, amount])

  // Safety fallback: if Stripe Elements doesn't fire ready within 8s, mark as unsupported
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSupported((prev) => (prev === null ? false : prev))
    }, 8000)
    return () => clearTimeout(timer)
  }, [])

  const handleReady = (event: StripeExpressCheckoutElementReadyEvent) => {
    const methods = event.availablePaymentMethods
    if (!methods) {
      setIsSupported(false)
      return
    }
    // Check if any supported wallet is available (googlePay, applePay, or link)
    const hasAvailable = Boolean(methods.googlePay || methods.applePay || methods.link)
    setIsSupported(hasAvailable)
  }

  const handleClick = (event: StripeExpressCheckoutElementClickEvent) => {
    if (disabled) {
      event.reject()
      return
    }
    event.resolve()
  }

  const handleConfirm = async (event: StripeExpressCheckoutElementConfirmEvent) => {
    if (!stripe || !elements) {
      event.paymentFailed({ reason: 'fail' })
      return
    }

    if (disabled) {
      event.paymentFailed({ reason: 'fail' })
      return
    }

    if (onBeforePay) {
      const canProceed = await onBeforePay()
      if (!canProceed) {
        event.paymentFailed({ reason: 'fail' })
        return
      }
    }

    setErrorMessage(null)

    const { error: submitError } = await elements.submit()
    if (submitError) {
      event.paymentFailed({ reason: 'fail' })
      const msg = submitError.message ?? t('paymentBlock.paymentFailed')
      setErrorMessage(msg)
      onError?.(new Error(msg))
      return
    }

    const intentRes = await createIntent({
      amount,
      currency,
      label,
      metadata,
      isSubscription: isSubscription === true,
      subscriptionInterval: isSubscription === true ? subscriptionInterval : undefined,
    })

    if (!intentRes.success || !intentRes.clientSecret) {
      event.paymentFailed({ reason: 'fail' })
      const msg = intentRes.error ?? t('paymentBlock.intentFailed')
      setErrorMessage(msg)
      onError?.(new Error(msg))
      return
    }

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      clientSecret: intentRes.clientSecret,
      confirmParams: {
        return_url: successUrl ? `${window.location.origin}${successUrl}` : window.location.href,
      },
      redirect: 'if_required',
    })

    if (error) {
      event.paymentFailed({ reason: 'fail' })
      const msg = error.message ?? t('paymentBlock.paymentFailed')
      setErrorMessage(msg)
      onError?.(new Error(msg))
      return
    }

    if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
      onSuccess?.(paymentIntent.id)
      if (!onSuccess && successUrl) {
        window.location.href = successUrl
      }
    }
  }

  return (
    <div className="space-y-4">
      {isSupported === false && (
        <div className="rounded-2xl border border-border bg-muted/40 px-5 py-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <Smartphone className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {t('paymentBlock.walletNotSupported')}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('paymentBlock.walletNotSupportedDesc')}
          </p>
        </div>
      )}

      {isSupported === null && (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
          {t('common.loading')}
        </div>
      )}

      <div
        className={
          isSupported === false
            ? 'hidden'
            : isSupported === null
              ? 'opacity-0 h-0 overflow-hidden pointer-events-none'
              : 'space-y-4'
        }
      >
        {termsNode}

        <div
          className={`overflow-hidden rounded-2xl transition-all duration-200 ${
            disabled ? 'pointer-events-none opacity-50 grayscale' : ''
          }`}
        >
          <ExpressCheckoutElement
            onReady={handleReady}
            onClick={handleClick}
            onConfirm={handleConfirm}
            onLoadError={() => setIsSupported(false)}
            options={{
              buttonHeight: 48,
              buttonTheme: {
                applePay: 'black',
                googlePay: 'black',
              },
              buttonType: {
                applePay: 'check-out',
                googlePay: 'pay',
              },
              paymentMethods: {
                applePay: 'always',
                googlePay: 'always',
                link: 'auto',
                amazonPay: 'never',
                paypal: 'never',
                klarna: 'never',
              },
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
      </div>
    </div>
  )
}
