'use client'

import React, { useState } from 'react'
import {
  Landmark,
  Copy,
  CheckCheck,
  Info,
} from 'lucide-react'
import { useLocale } from '@/ui'
import { AsaasButton } from '@/ui'
import { processOfflineCheckout } from '../offlineCheckout.action'

interface BankTransferInfoProps {
  bankName?: string | null
  accountName?: string | null
  iban?: string | null
  swiftCode?: string | null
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

const CopyButton: React.FC<{ value: string }> = ({ value }) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <AsaasButton
      onClick={handleCopy}
      aria-label="Copy"
      backgroundColor=""
      textColor=""
      className="flex h-7 w-7 !p-0 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary/20"
      label={copied ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    />
  )
}

interface FieldRowProps {
  label: string
  value: string
  copyable?: boolean
  mono?: boolean
}

const FieldRow: React.FC<FieldRowProps> = ({ label, value, copyable = false, mono = false }) => (
  <div className="flex items-center justify-between gap-4 border-b border-border/60 py-3.5 last:border-0">
    <div className="min-w-0 flex-1">
      <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={`break-all text-sm font-medium text-foreground ${mono ? 'font-mono tracking-wide' : ''}`}
      >
        {value}
      </p>
    </div>
    {copyable && <CopyButton value={value} />}
  </div>
)

export const BankTransferInfo: React.FC<BankTransferInfoProps> = ({
  bankName,
  accountName,
  iban,
  swiftCode,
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

  const hasAnyField = bankName || accountName || iban || swiftCode

  if (!hasAnyField) {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 px-5 py-8 text-center">
        <p className="text-sm text-muted-foreground">{t('paymentBlock.noBankDetails')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t('paymentBlock.bankTransferDesc')}</p>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Landmark className="h-4 w-4" />
          </div>
          <span className="font-semibold text-foreground">{t('paymentBlock.bankDetails')}</span>
        </div>

        <div className="px-5">
          {bankName && <FieldRow label={t('paymentBlock.bankName')} value={bankName} />}
          {accountName && <FieldRow label={t('paymentBlock.accountName')} value={accountName} />}
          {iban && <FieldRow label={t('paymentBlock.iban')} value={iban} copyable mono />}
          {swiftCode && (
            <FieldRow label={t('paymentBlock.swiftCode')} value={swiftCode} copyable mono />
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-relaxed text-foreground/80">
          {t('paymentBlock.bankTransferNotice')}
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
            paymentGateway: 'bank_transfer',
            paymentMethod: 'bank',
            metadata: metadata || {},
            isSubscription,
            subscriptionInterval,
          })
          setIsSubmitting(false)

          if (result.success && result.transactionId) {
            onSuccess?.(String(result.transactionId))
          } else {
            onError?.(new Error(result.error || 'Failed to process bank transfer checkout'))
          }
        }}
        disabled={disabled || isSubmitting || !hasAnyField}
        label={isSubmitting ? t('general.loading') : t('paymentBlock.confirmPayment')}
      />
    </div>
  )
}
