'use client'

import React, { useEffect, useState, useTransition, useCallback } from 'react'
import {
  Truck,
  Clock as ClockIcon,
  CircleDot,
  Circle as CircleIcon,
  Sparkles,
  Info as InfoIcon,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useCurrency } from '@/essentials/providers/Currency.provider'
import { getDeliveryOptionsAction } from '@/ecommerce/actions/getDeliveryOptions.action'
import type {
  DeliveryOption,
  DeliveryCalculationResult,
} from '@/ecommerce/services/deliveryCalculator.service'
import { formatAmount, getCountryByCode } from '@/core'
import { cn } from '@/core'

export interface CheckoutDeliveryStepProps {
  countryCode?: string
  currency: string
  subtotal: number
  cartItemProductIds?: string[]
  selectedOption: DeliveryOption | null
  onSelectOption: (option: DeliveryOption | null) => void
  onDeliveryAvailabilityChange?: (isAvailable: boolean, message?: string) => void
  disabled?: boolean
  className?: string
}

export const CheckoutDeliveryStep: React.FC<CheckoutDeliveryStepProps> = ({
  countryCode,
  currency: propCurrency,
  subtotal,
  cartItemProductIds = [],
  selectedOption,
  onSelectOption,
  onDeliveryAvailabilityChange,
  disabled = false,
  className,
}) => {
  const { t, dir } = useLocale()
  const { settings } = useAppSettings()
  const { currency: globalCurrency } = useCurrency()

  // Use global currency from useCurrency() hook, falling back to prop if needed
  const currency = globalCurrency || propCurrency

  const defaultCountryCode = React.useMemo(() => {
    const raw = settings?.defaultCountry || 'united_kingdom'
    const matched = getCountryByCode(raw)
    return matched?.flagCode ? matched.flagCode.toUpperCase() : 'GB'
  }, [settings?.defaultCountry])

  const effectiveCountry = countryCode || defaultCountryCode

  const [isPending, startTransition] = useTransition()
  const [calculationResult, setCalculationResult] = useState<DeliveryCalculationResult | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)

  // Memoized fetch function to allow re-fetch on currency change
  const fetchDeliveryOptions = useCallback(
    (activeCurrency: string) => {
      startTransition(async () => {
        try {
          setFetchError(null)
          const res = await getDeliveryOptionsAction({
            countryCode: effectiveCountry,
            currency: activeCurrency,
            subtotal,
            cartItemProductIds,
          })

          if (res.success && res.data) {
            setCalculationResult(res.data)
            const options = res.data.options || []
            const isDigital = res.data.isDigitalOnly
            const noShipping = Boolean(
              res.data.noShippingAvailable || (!isDigital && options.length === 0),
            )

            if (isDigital) {
              onDeliveryAvailabilityChange?.(true)
            } else if (noShipping) {
              onSelectOption(null)
              onDeliveryAvailabilityChange?.(
                false,
                res.data.message ||
                  t('checkout.noShippingToCountryDesc') ||
                  'No shipping method available to your country.',
              )
            } else if (options.length > 0) {
              onDeliveryAvailabilityChange?.(true)
              const stillValid = selectedOption
                ? options.find((o) => o.methodCode === selectedOption.methodCode)
                : null
              if (stillValid) {
                onSelectOption(stillValid)
              } else if (res.data.defaultOption) {
                onSelectOption(res.data.defaultOption)
              } else {
                onSelectOption(options[0])
              }
            }
          } else {
            setFetchError(res.error || 'Failed to load delivery methods')
            onDeliveryAvailabilityChange?.(false, res.error)
          }
        } catch (err: any) {
          setFetchError(err?.message || 'Error loading delivery options')
          onDeliveryAvailabilityChange?.(false, err?.message)
        }
      })
    },
    [
      effectiveCountry,
      subtotal,
      cartItemProductIds,
      selectedOption,
      onSelectOption,
      onDeliveryAvailabilityChange,
      t,
    ],
  )

  // Fetch delivery options when dependencies change
  useEffect(() => {
    let isMounted = true

    if (isMounted) {
      fetchDeliveryOptions(currency)
    }

    return () => {
      isMounted = false
    }
  }, [effectiveCountry, currency, subtotal, cartItemProductIds.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  // Listen to currency-changed events from the global currency switcher
  useEffect(() => {
    const handleCurrencyChange = (event: CustomEvent<{ currency: string }>) => {
      const newCurrency = event.detail?.currency
      if (newCurrency && newCurrency !== currency) {
        // Re-fetch delivery options with the new currency
        fetchDeliveryOptions(newCurrency)
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('currency-changed', handleCurrencyChange as EventListener)
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('currency-changed', handleCurrencyChange as EventListener)
      }
    }
  }, [currency, fetchDeliveryOptions])

  const options = calculationResult?.options || []
  const zoneName = calculationResult?.zoneName
  const isDigital = calculationResult?.isDigitalOnly

  return (
    <div
      id="checkout-delivery-step"
      dir={dir}
      className={cn(
        'mb-8 overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all',
        disabled && 'opacity-60 pointer-events-none',
        className,
      )}
    >
      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/40 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Truck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-foreground text-base truncate">
                {t('checkout.deliveryMethodsTitle') || 'Delivery Method'}
              </h2>
              {zoneName && (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {zoneName}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {t('checkout.deliveryMethodsDesc') ||
                'Choose your preferred delivery speed and courier service.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Content Body ───────────────────────────────────────── */}
      <div className="p-5">
        {isPending && options.length === 0 ? (
          <div className="flex items-center justify-center py-8 gap-3 text-muted-foreground text-sm">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span>
              {t('checkout.loadingDelivery') || 'Calculating available delivery options...'}
            </span>
          </div>
        ) : fetchError ? (
          <div className="flex items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive">
            <InfoIcon className="h-5 w-5 shrink-0" />
            <span>{fetchError}</span>
          </div>
        ) : isDigital ? (
          <div className="flex items-center gap-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-semibold">
                {t('checkout.digitalProductNotice') ||
                  'Digital Items — No Physical Shipping Required'}
              </p>
              <p className="text-xs opacity-90 mt-0.5">
                {t('checkout.digitalProductDesc') ||
                  'Your digital items will be available instantly upon successful payment.'}
              </p>
            </div>
          </div>
        ) : calculationResult?.noShippingAvailable || options.length === 0 ? (
          <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-destructive">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">
                {t('checkout.noShippingToCountryTitle') || 'No shipping method to your country'}
              </p>
              <p className="text-xs text-destructive/90 mt-1 leading-relaxed">
                {calculationResult?.message ||
                  t('checkout.noShippingToCountryDesc') ||
                  'Unfortunately, there are no shipping methods available to your country. Please select a different country or delivery address to continue.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map((option) => {
              const isSelected = selectedOption?.methodCode === option.methodCode

              return (
                <button
                  key={`${option.zoneId}-${option.methodCode}`}
                  type="button"
                  onClick={() => onSelectOption(option)}
                  className={cn(
                    'relative flex flex-col justify-between rounded-xl border p-4 text-start transition-all',
                    'hover:border-primary/60 hover:bg-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary'
                      : 'border-border/80 bg-background/60',
                  )}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isSelected ? (
                        <CircleDot className="h-5 w-5 text-primary shrink-0" />
                      ) : (
                        <CircleIcon className="h-5 w-5 text-muted-foreground/60 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-bold text-sm text-foreground block truncate">
                          {option.methodTitle}
                        </span>
                        {option.estimatedDays && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                            <ClockIcon className="h-3.5 w-3.5" />
                            <span>{option.estimatedDays}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-end">
                      {option.isFree ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {t('checkout.freeShippingBadge') || 'FREE'}
                        </span>
                      ) : (
                        <span className="font-extrabold text-sm text-foreground">
                          {formatAmount(option.cost, option.currency)}
                        </span>
                      )}
                    </div>
                  </div>

                  {option.description && (
                    <p className="mt-2.5 text-xs text-muted-foreground line-clamp-2 whitespace-pre-wrap">
                      {option.description}
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default CheckoutDeliveryStep
