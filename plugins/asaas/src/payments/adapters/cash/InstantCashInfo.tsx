'use client'

import React, { useState } from 'react'
import { Banknote, ShieldAlert, CheckCircle } from 'lucide-react'
import { useLocale } from '@/ui'
import { AsaasButton } from '@/ui'
import { processOfflineCheckout } from '../offlineCheckout.action'
import { PaymentInstructions } from '../../components/PaymentInstructions'

interface InstantCashInfoProps {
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

export const InstantCashInfo: React.FC<InstantCashInfoProps> = ({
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
  const { t, dir } = useLocale()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleConfirmInstantCash = async () => {
    if (onBeforePay) {
      setIsSubmitting(true)
      const canProceed = await onBeforePay()
      if (!canProceed) {
        setIsSubmitting(false)
        return
      }
    }

    setIsSubmitting(true)

    try {
      const enrichedMetadata: Record<string, string> = {
        ...(metadata || {}),
        paymentType: 'instant_cash',
        adminConfirmed: 'true',
        orderStatus: 'completed',
      }

      const result = await processOfflineCheckout({
        amount,
        currency,
        paymentGateway: 'cash',
        paymentMethod: 'instant_cash',
        metadata: enrichedMetadata,
        isSubscription,
        subscriptionInterval,
      })

      setIsSubmitting(false)

      if (result.success && result.transactionId) {
        onSuccess?.(String(result.transactionId))
      } else {
        onError?.(new Error(result.error || 'Failed to process instant cash checkout'))
      }
    } catch (err: any) {
      setIsSubmitting(false)
      onError?.(err instanceof Error ? err : new Error(String(err)))
    }
  }

  return (
    <div className="space-y-5" dir={dir}>
      <div>
        <p className="text-sm text-muted-foreground">
          {t('paymentBlock.instantCashDesc') ||
            (dir === 'rtl'
              ? 'الدفع نقداً فوراً (مخصص للإدارة).'
              : 'Direct immediate cash collection (Admin only).')}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Banknote className="h-4 w-4" />
          </div>
          <div>
            <span className="font-semibold text-foreground">
              {t('paymentBlock.tabInstantCash') ||
                (dir === 'rtl' ? 'الدفع النقدي الفوري (الإدارة)' : 'Instant Cash (Admin)')}
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-3 w-3 mr-1" />
                {dir === 'rtl' ? 'مكتمل فوراً' : 'Instant Completion'}
              </span>
            </div>
          </div>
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
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-relaxed text-foreground/80">
          {t('paymentBlock.instantCashNotice') ||
            (dir === 'rtl'
              ? 'يتم تسجيل وتأكيد الطلب والمعاملة فوراً كمدفوعة ومكتملة من قبل الإدارة.'
              : 'The transaction and order will be marked as completed immediately upon administrator confirmation.')}
        </p>
      </div>

      {termsNode}

      <AsaasButton
        className="w-full justify-center"
        onClick={handleConfirmInstantCash}
        disabled={disabled || isSubmitting}
        label={
          isSubmitting
            ? t('general.loading')
            : t('paymentBlock.confirmInstantCash') ||
              (dir === 'rtl' ? 'تأكيد استلام النقد الفوري' : 'Confirm Instant Cash Payment')
        }
      />
    </div>
  )
}

export default InstantCashInfo
