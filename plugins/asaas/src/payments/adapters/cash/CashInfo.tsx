'use client'

import React, { useState } from 'react'
import { Banknote, Info } from 'lucide-react'
import { useLocale, AsaasButton } from '@/ui'
import { processOfflineCheckout } from '../offlineCheckout.action'
import { PaymentInstructions } from '../../components/PaymentInstructions'

interface CashInfoProps {
  instructions?: any
  amount: number
  currency: string
  label?: string
  metadata?: Record<string, string>
  onSuccess?: (txnId: string) => void
  onError?: (err: Error) => void
  onBeforePay?: () => Promise<boolean>
  disabled?: boolean
  termsNode?: React.ReactNode
  isSubscription?: boolean
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'
}

export const CashInfo: React.FC<CashInfoProps> = ({
  instructions,
  amount,
  currency,
  label,
  metadata,
  onSuccess,
  onError,
  onBeforePay,
  disabled,
  termsNode,
  isSubscription,
  subscriptionInterval,
}) => {
  const { t } = useLocale()
  const [isSubmitting, setIsSubmitting] = useState(false)

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t('paymentBlock.cashDesc')}</p>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Banknote className="h-4 w-4" />
          </div>
          <span className="font-semibold text-foreground">{t('paymentBlock.cashDetails')}</span>
        </div>

        {instructions && (
          <div className="px-5 py-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('paymentBlock.paymentInstructions')}
            </p>
            <div className="text-sm leading-relaxed text-foreground/80">
              <PaymentInstructions data={instructions} />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-relaxed text-foreground/80">{t('paymentBlock.cashNotice')}</p>
      </div>

      {termsNode}

      <AsaasButton
        className="w-full justify-center"
        onClick={async () => {
          if (onBeforePay) {
            setIsSubmitting(true)
            const canProceed = await onBeforePay()
            if (!canProceed) {
              setIsSubmitting(false)
              return
            }
          }

          setIsSubmitting(true)
          const result = await processOfflineCheckout({
            amount,
            currency,
            paymentGateway: 'cash',
            paymentMethod: 'cash',
            metadata: metadata || {},
            isSubscription,
            subscriptionInterval,
          })
          setIsSubmitting(false)

          if (result.success && result.transactionId) {
            onSuccess?.(String(result.transactionId))
          } else {
            onError?.(new Error(result.error || 'Failed to process cash checkout'))
          }
        }}
        disabled={disabled || isSubmitting}
        label={isSubmitting ? t('general.loading') : t('paymentBlock.confirmPayment')}
      />
    </div>
  )
}
