'use client'

import React, { useState } from 'react'
import { SendHorizonal, Info, User } from 'lucide-react'
import { useLocale } from '@/ui'
import { AsaasButton } from '@/ui'
import { processOfflineCheckout } from '../offlineCheckout.action'

interface MoneyTransferInfoProps {
  receiverName?: string | null
  instructions?: string | null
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

export const MoneyTransferInfo: React.FC<MoneyTransferInfoProps> = ({
  receiverName,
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

  const hasAnyField = receiverName || instructions

  if (!hasAnyField) {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 px-5 py-8 text-center">
        <p className="text-sm text-muted-foreground">{t('paymentBlock.noMoneyTransferDetails')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t('paymentBlock.moneyTransferDesc')}</p>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <SendHorizonal className="h-4 w-4" />
          </div>
          <span className="font-semibold text-foreground">
            {t('paymentBlock.moneyTransferDetails')}
          </span>
        </div>

        <div className="px-5">
          {receiverName && (
            <div className="flex items-center gap-4 border-b border-border/60 py-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <User className="h-3.5 w-3.5" />
              </div>
              <div>
                <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('paymentBlock.receiverName')}
                </p>
                <p className="text-sm font-semibold text-foreground">{receiverName}</p>
              </div>
            </div>
          )}

          {instructions && (
            <div className="py-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('paymentBlock.paymentInstructions')}
              </p>
              <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-line">
                {instructions}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-relaxed text-foreground/80">
          {t('paymentBlock.moneyTransferNotice')}
        </p>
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
            paymentGateway: 'moneyTransfer',
            paymentMethod: 'moneyTransfer',
            metadata: metadata || {},
            isSubscription,
            subscriptionInterval,
          })
          setIsSubmitting(false)

          if (result.success && result.transactionId) {
            onSuccess?.(String(result.transactionId))
          } else {
            onError?.(new Error(result.error || 'Failed to process money transfer checkout'))
          }
        }}
        disabled={disabled || isSubmitting || !hasAnyField}
        label={isSubmitting ? t('general.loading') : t('paymentBlock.confirmPayment')}
      />
    </div>
  )
}
