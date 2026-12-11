'use client'

/**
 * Price With Tax Component
 *
 * A component for displaying prices with tax information.
 * Supports inclusive/exclusive modes and optional tax label display.
 *
 * @example
 * ```tsx
 * // Basic usage
 * <PriceWithTax price={1000} currency="GBP" />
 *
 * // With tax rate
 * <PriceWithTax
 *   price={1000}
 *   currency="GBP"
 *   taxRate={20}
 *   taxInclusive={true}
 *   showTaxLabel={true}
 *   taxLabel="VAT"
 * />
 * ```
 */

import React, { useMemo } from 'react'
import { cn } from '@/core'
import { useLocale } from '@/essentials/providers/Locale.provider'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface PriceWithTaxProps {
  /** Price in smallest currency unit (e.g., pence) */
  price: number
  /** Currency code */
  currency?: string
  /** Tax rate percentage (e.g., 20 for 20%) */
  taxRate?: number
  /** Whether price already includes tax */
  taxInclusive?: boolean
  /** Show tax amount separately */
  showTaxAmount?: boolean
  /** Show tax label (e.g., "incl. VAT") */
  showTaxLabel?: boolean
  /** Tax label text */
  taxLabel?: string
  /** Size variant */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Additional class names */
  className?: string
  /** Class for the main price */
  priceClassName?: string
  /** Class for the tax label */
  taxLabelClassName?: string
  /** Original price for showing discounts */
  originalPrice?: number
  /** Direction override */
  dir?: 'ltr' | 'rtl'
}

// ─────────────────────────────────────────────────────────────────────────────
// Size Mappings
// ─────────────────────────────────────────────────────────────────────────────

const sizeClasses = {
  sm: {
    price: 'text-sm font-semibold',
    tax: 'text-[10px]',
    original: 'text-xs',
  },
  md: {
    price: 'text-base font-bold',
    tax: 'text-xs',
    original: 'text-sm',
  },
  lg: {
    price: 'text-lg font-bold',
    tax: 'text-xs',
    original: 'text-base',
  },
  xl: {
    price: 'text-2xl font-black',
    tax: 'text-sm',
    original: 'text-lg',
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Localized Labels
// ─────────────────────────────────────────────────────────────────────────────

const labels = {
  inclTax: { en: 'incl.', ar: 'شامل' },
  exclTax: { en: 'excl.', ar: 'بدون' },
  plusTax: { en: '+ tax', ar: '+ ضريبة' },
  vat: { en: 'VAT', ar: 'ض.ق.م' },
  tax: { en: 'Tax', ar: 'ضريبة' },
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export const PriceWithTax: React.FC<PriceWithTaxProps> = ({
  price,
  currency = 'GBP',
  taxRate,
  taxInclusive = true,
  showTaxAmount = false,
  showTaxLabel = false,
  taxLabel,
  size = 'md',
  className,
  priceClassName,
  taxLabelClassName,
  originalPrice,
  dir: dirProp,
}) => {
  const { locale } = useLocale()
  const isRtl = locale === 'ar'
  const dir = dirProp ?? (isRtl ? 'rtl' : 'ltr')

  const t = (key: keyof typeof labels) => labels[key][isRtl ? 'ar' : 'en']

  // Format currency
  const formatPrice = (amount: number): string => {
    return new Intl.NumberFormat(isRtl ? 'ar-SA' : 'en-GB', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount / 100)
  }

  // Calculate display values
  const { displayPrice, taxAmount, priceWithoutTax, priceWithTax } = useMemo(() => {
    if (!taxRate || taxRate === 0) {
      return {
        displayPrice: price,
        taxAmount: 0,
        priceWithoutTax: price,
        priceWithTax: price,
      }
    }

    const rateMultiplier = 1 + taxRate / 100

    if (taxInclusive) {
      // Price includes tax - extract tax
      const withoutTax = Math.round(price / rateMultiplier)
      const tax = price - withoutTax
      return {
        displayPrice: price,
        taxAmount: tax,
        priceWithoutTax: withoutTax,
        priceWithTax: price,
      }
    } else {
      // Price excludes tax - add tax
      const tax = Math.round(price * (taxRate / 100))
      const withTax = price + tax
      return {
        displayPrice: price,
        taxAmount: tax,
        priceWithoutTax: price,
        priceWithTax: withTax,
      }
    }
  }, [price, taxRate, taxInclusive])

  // Build tax label text
  const taxLabelText = useMemo(() => {
    if (!showTaxLabel || !taxRate) return null

    const label = taxLabel || t('vat')

    if (taxInclusive) {
      return `${t('inclTax')} ${label}`
    } else if (showTaxAmount) {
      return `${t('plusTax')}`
    } else {
      return `${t('exclTax')} ${label}`
    }
  }, [showTaxLabel, taxRate, taxLabel, taxInclusive, showTaxAmount, t])

  const sizes = sizeClasses[size]
  const hasDiscount = originalPrice && originalPrice > price

  return (
    <div
      dir={dir}
      className={cn('inline-flex flex-col', className)}
    >
      {/* Main price row */}
      <div className="flex items-baseline gap-1.5 flex-wrap">
        {/* Original price (if discounted) */}
        {hasDiscount && (
          <span className={cn(
            sizes.original,
            'text-muted-foreground line-through',
          )}>
            {formatPrice(originalPrice)}
          </span>
        )}

        {/* Current price */}
        <span className={cn(
          sizes.price,
          'text-foreground',
          hasDiscount && 'text-primary',
          priceClassName,
        )}>
          {formatPrice(taxInclusive ? displayPrice : priceWithTax)}
        </span>

        {/* Tax label */}
        {taxLabelText && (
          <span className={cn(
            sizes.tax,
            'text-muted-foreground/80',
            taxLabelClassName,
          )}>
            {taxLabelText}
          </span>
        )}
      </div>

      {/* Separate tax amount line */}
      {showTaxAmount && taxAmount > 0 && !taxInclusive && (
        <div className={cn(
          sizes.tax,
          'text-muted-foreground mt-0.5',
        )}>
          {taxLabel || t('tax')}: {formatPrice(taxAmount)}
        </div>
      )}
    </div>
  )
}

export default PriceWithTax
