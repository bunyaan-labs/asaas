'use client'

import React, { useState } from 'react'
import { Truck, Info } from 'lucide-react'
import { useLocale } from '@/ui'
import { AsaasButton } from '@/ui'
import { processOfflineCheckout } from '../offlineCheckout.action'
import { PaymentInstructions } from '../../components/PaymentInstructions'

interface CashOnDeliveryInfoProps {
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

export const CashOnDeliveryInfo: React.FC<CashOnDeliveryInfoProps> = ({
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

  const handlePlaceOrder = async () => {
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
        paymentType: 'cash_on_delivery',
        orderStatus: 'pending',
      }

      const result = await processOfflineCheckout({
        amount,
        currency,
        paymentGateway: 'cash',
        paymentMethod: 'cash_on_delivery',
        metadata: enrichedMetadata,
        isSubscription,
        subscriptionInterval,
      })

      setIsSubmitting(false)

      if (result.success && result.transactionId) {
        onSuccess?.(String(result.transactionId))
      } else {
        onError?.(new Error(result.error || 'Failed to process Cash on Delivery order'))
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
          {t('paymentBlock.cashOnDeliveryDesc') ||
            (dir === 'rtl'
              ? 'ادفع نقداً عند استلام طلبك على باب منزلك.'
              : 'Pay in cash when your order is delivered to your doorstep.')}
        </p>
      </div>

      {/* COD Summary Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Truck className="h-4 w-4" />
          </div>
          <div>
            <span className="font-semibold text-foreground">
              {t('paymentBlock.tabCashOnDelivery') ||
                (dir === 'rtl' ? 'الدفع عند الاستلام' : 'Cash on Delivery (COD)')}
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                {dir === 'rtl' ? 'الدفع عند الوصول' : 'Pay Upon Delivery'}
              </span>
            </div>
          </div>
        </div>

        {/* Admin custom instructions if configured */}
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

      {/* Pending status notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-900 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="text-xs leading-relaxed">
          {t('paymentBlock.codPendingNotice') ||
            (dir === 'rtl'
              ? 'سيتم إنشاء طلبك بحالة قيد الانتظار (Pending) حتى يتم التوصيل واستلام المبلغ نقداً.'
              : 'Your order will be placed with Pending status and confirmed upon cash collection and delivery.')}
        </p>
      </div>

      {termsNode}

      <AsaasButton
        className="w-full justify-center"
        onClick={handlePlaceOrder}
        disabled={disabled || isSubmitting}
        label={
          isSubmitting
            ? t('general.loading')
            : t('paymentBlock.confirmCodOrder') ||
              (dir === 'rtl' ? 'تأكيد الطلب (الدفع عند الاستلام)' : 'Place Cash on Delivery Order')
        }
      />
    </div>
  )
}

export default CashOnDeliveryInfo
