'use client'

import React from 'react'
import { cn } from '../../../core/utils/cn'
import { toSmallestUnit } from '../../../core/utils/currency'
import { formatAmount } from '../../../core/utils/formatPrice'
import { useLocale } from '../../../essentials/providers/Locale.provider'
import { useOptionalCurrency } from '../../../essentials/providers/Currency.provider'
import { resolveItemPrice } from '../../../payments/currency/resolveItemPrice'

export interface PriceProps {
  /**
   * Price amount in integer smallest units (e.g. 2999 = £29.99 or 39750 = 39.750 KWD).
   */
  amount?: number | null
  /**
   * Original compare-at price in integer smallest units for strikethrough sale display.
   */
  compareAtAmount?: number | null
  /**
   * Catalog document (Product, Variant, Service, Course, etc.) carrying per-currency pricing.
   */
  doc?: Record<string, any> | null
  /**
   * Explicit ISO 4217 currency code. If omitted, reads active currency from `useLocale().currency`.
   */
  currency?: string
  /**
   * Wrapper element class name.
   */
  className?: string
  /**
   * Active price text class name.
   */
  priceClassName?: string
  /**
   * Strikethrough compare-at price text class name.
   */
  compareAtClassName?: string
  /**
   * Sale percentage badge class name.
   */
  badgeClassName?: string
  /**
   * Whether to show the percentage discount badge (e.g. "-20%"). Defaults to `true`.
   */
  showBadge?: boolean
  /**
   * Fallback string when price is unavailable or 0 without deliberate zero. Defaults to `"Free"` if 0 and allowZero, else `"—”`.
   */
  fallback?: string
  /**
   * Whether 0 is treated as free instead of unpriced. Defaults to `false`.
   */
  allowZero?: boolean
}

/**
 * Unified Multi-Currency Price Display Component (`docs/money-contract.md` §11, Plan §13.4).
 *
 * Renders currency-aware pricing across products, variants, services, and custom payables:
 * - Decimals-aware: renders exact 0/2/3 decimals with locale-correct numeral & symbol placement.
 * - Triad-aware: automatically resolves `priceIn<CUR>` and `compareAtPriceIn<CUR>`.
 * - Responsive to live storefront currency switching via `useLocale()`.
 */
export const Price: React.FC<PriceProps> = ({
  amount,
  compareAtAmount,
  doc,
  currency: explicitCurrency,
  className,
  priceClassName,
  compareAtClassName,
  badgeClassName,
  showBadge = true,
  fallback = '—',
  allowZero = true,
}) => {
  const currencyCtx = useOptionalCurrency()
  const { currency: contextCurrency, locale } = useLocale()
  const activeCurrency = (explicitCurrency || currencyCtx?.currency || contextCurrency || 'USD').toUpperCase()

  let finalAmountSmallest: number | null = null
  let finalCompareSmallest: number | null = null
  let formattedPrice: string | null = null
  let formattedCompare: string | null = null
  let hasDiscount = false
  let discountPercent = 0

  if (currencyCtx) {
    if (doc && typeof doc === 'object') {
      const res = currencyCtx.resolvePrice(doc, {
        targetCurrency: activeCurrency,
        allowZero,
        locale,
      })
      if (res.available) {
        finalAmountSmallest = res.amountSmallest
        formattedPrice = res.formatted
        hasDiscount = res.hasDiscount
        finalCompareSmallest = res.compareAtAmountSmallest ?? null
        formattedCompare = res.formattedCompare ?? null
        discountPercent = res.discountPercent
      } else {
        // Explicitly unavailable in target currency
        return <span className={cn('text-muted-foreground', className)}>{fallback}</span>
      }
    } else if (typeof amount === 'number' && Number.isFinite(amount)) {
      const res = currencyCtx.resolvePrice(amount, {
        targetCurrency: activeCurrency,
        baseCurrency: explicitCurrency || currencyCtx.defaultCurrency,
        isSmallestUnit: true,
        allowZero,
        locale,
      })
      if (res.available) {
        finalAmountSmallest = res.amountSmallest
        formattedPrice = res.formatted
        if (typeof compareAtAmount === 'number' && Number.isFinite(compareAtAmount)) {
          const compRes = currencyCtx.resolvePrice(compareAtAmount, {
            targetCurrency: activeCurrency,
            baseCurrency: explicitCurrency || currencyCtx.defaultCurrency,
            isSmallestUnit: true,
            locale,
          })
          if (compRes.available && compRes.amountSmallest > res.amountSmallest) {
            hasDiscount = true
            finalCompareSmallest = compRes.amountSmallest
            formattedCompare = compRes.formatted
            discountPercent = Math.round(
              ((compRes.amountSmallest - res.amountSmallest) / compRes.amountSmallest) * 100,
            )
          }
        }
      }
    }
  }

  // Fallback when outside CurrencyProvider or when unpriced
  if (formattedPrice === null) {
    if (typeof amount === 'number' && Number.isFinite(amount)) {
      finalAmountSmallest = Math.round(amount)
      if (typeof compareAtAmount === 'number' && Number.isFinite(compareAtAmount)) {
        finalCompareSmallest = Math.round(compareAtAmount)
      }
    } else if (doc && typeof doc === 'object') {
      // 1. Check doc.pricing attached by afterRead hook
      if (
        doc.pricing &&
        typeof doc.pricing === 'object' &&
        (doc.pricing.currency === activeCurrency || !activeCurrency) &&
        doc.pricing.available
      ) {
        finalAmountSmallest = doc.pricing.priceSmallest
        formattedPrice = doc.pricing.formatted
        hasDiscount = doc.pricing.hasDiscount
        finalCompareSmallest = doc.pricing.compareAtPriceSmallest ?? null
        formattedCompare = doc.pricing.formattedCompare ?? null
        discountPercent = doc.pricing.discountPercent
      } else {
        // 2. Resolve via isomorphic resolveItemPrice
        const res = resolveItemPrice(doc, {
          targetCurrency: activeCurrency,
          allowZero,
          locale,
        })
        if (res.available) {
          finalAmountSmallest = res.amountSmallest
          formattedPrice = res.formatted
          hasDiscount = res.hasDiscount
          finalCompareSmallest = res.compareAtAmountSmallest ?? null
          formattedCompare = res.formattedCompare ?? null
          discountPercent = res.discountPercent
        }
      }
    }

    if (finalAmountSmallest === null || (!allowZero && finalAmountSmallest < 0)) {
      return <span className={cn('text-muted-foreground', className)}>{fallback}</span>
    }

    formattedPrice = formatAmount(finalAmountSmallest, activeCurrency, locale)
    hasDiscount = finalCompareSmallest !== null && finalCompareSmallest > finalAmountSmallest
    formattedCompare = hasDiscount
      ? formatAmount(finalCompareSmallest!, activeCurrency, locale)
      : null
    discountPercent = hasDiscount
      ? Math.round(((finalCompareSmallest! - finalAmountSmallest) / finalCompareSmallest!) * 100)
      : 0
  }

  if (formattedPrice === null) {
    return (
      <span suppressHydrationWarning className={cn('text-muted-foreground', className)}>
        {fallback}
      </span>
    )
  }

  return (
    <div className={cn('inline-flex flex-wrap items-baseline gap-2', className)}>
      <span
        suppressHydrationWarning
        className={cn('font-bold text-foreground', priceClassName)}
      >
        {formattedPrice}
      </span>
      {hasDiscount && formattedCompare && (
        <span
          suppressHydrationWarning
          className={cn(
            'text-xs text-muted-foreground line-through decoration-muted-foreground/60',
            compareAtClassName,
          )}
        >
          {formattedCompare}
        </span>
      )}
      {hasDiscount && showBadge && discountPercent > 0 && (
        <span
          className={cn(
            'rounded-md bg-destructive/10 px-1.5 py-0.5 text-[10px] font-bold text-destructive dark:bg-destructive/20 dark:text-red-400',
            badgeClassName,
          )}
        >
          -{discountPercent}%
        </span>
      )}
    </div>
  )
}

