'use client'

import React, { useState, useEffect } from 'react'
import { AlertCircle } from 'lucide-react'
import { Checkbox } from '@/ui'
import { AsaasButton } from '@/ui'
import type { PaymentAdapter } from './types'
import { useLocale } from '@/ui'

export interface PaymentMethodTabsProps {
  /** Ordered list of active adapters built by the registry */
  adapters: PaymentAdapter[]

  amount: number
  currency: string
  label?: string
  metadata?: Record<string, string>
  successUrl?: string

  /** Called when a payment adapter reports success; reference is the gateway ID (e.g. Stripe PI id) */
  onSuccess?: (reference?: string) => void
  /** Called when a payment adapter reports an unrecoverable error */
  onError?: (error: Error) => void
  /** Optional pre-flight validation hook; return false to halt payment */
  onBeforePay?: () => Promise<boolean>
  /** Called when the user switches payment method tab — useful for parent to track active adapter */
  onTabChange?: (adapterId: string) => void

  isSubscription?: boolean
  subscriptionInterval?: 'month' | 'year' | 'week' | 'day'

  /** True when Stripe is enabled on the store but unavailable for the visitor's country/region */
  stripeGeoBlocked?: boolean
  /** Detected ISO-2 country code when Stripe is geo-blocked */
  stripeGeoCountry?: string | null
}

export const PaymentMethodTabs: React.FC<PaymentMethodTabsProps> = ({
  adapters,
  amount,
  currency,
  label,
  metadata,
  successUrl,
  onSuccess,
  onError,
  onBeforePay,
  onTabChange,
  isSubscription,
  subscriptionInterval,
  stripeGeoBlocked = false,
  stripeGeoCountry = null,
}) => {
  const { t } = useLocale()
  const [activeTabId, setActiveTabId] = useState<string>(adapters[0]?.id ?? '')

  useEffect(() => {
    if (!activeTabId && adapters.length > 0) {
      //eslint-disable-next-line
      setActiveTabId(adapters[0].id)
    } else if (activeTabId && !adapters.some((a) => a.id === activeTabId) && adapters.length > 0) {
      setActiveTabId(adapters[0].id)
    }
  }, [adapters, activeTabId])

  const handleTabChange = (id: string) => {
    setActiveTabId(id)
    onTabChange?.(id)
  }
  const [termsAccepted, setTermsAccepted] = useState(false)

  const stripeUnavailableNotice = stripeGeoBlocked ? (
    <div
      role="alert"
      data-testid="stripe-geo-unavailable-notice"
      className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">
          {t('paymentBlock.stripeGeoUnavailableTitle')}
          {stripeGeoCountry ? ` (${stripeGeoCountry})` : ''}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t('paymentBlock.stripeGeoUnavailableDesc')}
        </p>
      </div>
    </div>
  ) : null

  if (adapters.length === 0) {
    return stripeUnavailableNotice ? (
      <div className="space-y-4">{stripeUnavailableNotice}</div>
    ) : (
      <div className="rounded-2xl border border-border bg-muted/30 px-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">{t('paymentBlock.noMethodsAvailable')}</p>
      </div>
    )
  }

  const termsNode = (
    <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/[0.02] hover:bg-primary/[0.04] p-4 transition-all duration-200 shadow-sm">
      <Checkbox
        id="accept-terms"
        checked={termsAccepted}
        onCheckedChange={(checked) => setTermsAccepted(!!checked)}
        className="mt-0.5 border-primary/40 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
      />
      <div className="grid gap-1.5 leading-none">
        <label
          htmlFor="accept-terms"
          className="text-sm font-semibold text-foreground leading-none cursor-pointer select-none"
        >
          {t('paymentBlock.acceptTerms')}
        </label>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('paymentBlock.acceptTermsDesc')}
        </p>
      </div>
    </div>
  )

  const renderArgs = {
    amount,
    currency,
    label,
    metadata,
    successUrl,
    onSuccess: onSuccess ?? (() => {}),
    onError: onError ?? (() => {}),
    onBeforePay,
    disabled: !termsAccepted,
    termsNode,
    isSubscription,
    subscriptionInterval,
  }

  const activeAdapter = adapters.find((a) => a.id === activeTabId)

  return (
    <div className="space-y-6">
      {stripeUnavailableNotice}
      <div
        role="tablist"
        aria-label={t('paymentBlock.selectMethod')}
        className="flex flex-wrap gap-2"
      >
        {adapters.map((adapter) => {
          const isActive = activeTabId === adapter.id
          return (
            <AsaasButton
              key={adapter.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`payment-panel-${adapter.id}`}
              id={`payment-tab-${adapter.id}`}
              onClick={() => handleTabChange(adapter.id)}
              variant={isActive ? 'primary' : 'outline'}
              className="rounded-xl"
              icon={adapter.icon}
              label={t(adapter.labelKey as any)}
            />
          )
        })}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
        {activeAdapter ? (
          <div
            role="tabpanel"
            id={`payment-panel-${activeAdapter.id}`}
            aria-labelledby={`payment-tab-${activeAdapter.id}`}
          >
            {activeAdapter.renderForm(renderArgs)}
          </div>
        ) : null}
      </div>
    </div>
  )
}
