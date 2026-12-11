'use client'

import React, { useState } from 'react'
import { Button, useLocale } from '@/ui'
import { createMollieCheckout } from './mollieCheckout.action'

interface MollieButtonProps {
  amount: number
  currency: string
  label?: string
  disabled?: boolean
  termsNode?: React.ReactNode
  isSubscription?: boolean
  onBeforePay?: () => Promise<boolean>
}

export const MollieButton: React.FC<MollieButtonProps> = ({
  amount,
  currency,
  label,
  disabled,
  termsNode,
  isSubscription,
  onBeforePay,
}) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useLocale()

  const handleCheckout = async () => {
    try {
      if (onBeforePay) {
        setLoading(true)
        const canProceed = await onBeforePay()
        if (!canProceed) {
          setLoading(false)
          return
        }
      }

      setLoading(true)
      setError(null)
      const res = await createMollieCheckout({
        amount,
        currency,
        label,
        isSubscription,
      })
      if (res.error) {
        setError(res.error)
      } else if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during Mollie checkout')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mollie-checkout space-y-4">
      <p className="text-sm text-muted-foreground">
        Pay securely via Mollie. You will be redirected to Mollie to complete your payment.
      </p>
      {termsNode && <div>{termsNode}</div>}
      {error && <div className="text-sm text-destructive">{error}</div>}
      <Button
        onClick={handleCheckout}
        disabled={disabled || loading}
        className="w-full h-12 text-base"
      >
        {loading
          ? t('paymentBlock.processing') || 'Processing...'
          : `Pay ${amount / 100} ${currency.toUpperCase()}`}
      </Button>
    </div>
  )
}
