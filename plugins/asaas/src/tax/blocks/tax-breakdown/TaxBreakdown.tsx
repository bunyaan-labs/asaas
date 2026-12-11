'use client'

/**
 * Tax Breakdown Component
 *
 * Displays tax breakdown with support for:
 * - Compact or detailed view
 * - Multiple tax lines
 * - Tax-inclusive/exclusive mode
 * - Business tax ID display
 * - RTL support
 */

import React from 'react'
import { cn } from '@/core'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Receipt, Info, Building2 } from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface TaxLineItemDisplay {
  /** Display name (e.g., "VAT (20%)") */
  name: string
  /** Tax rate percentage */
  rate: number
  /** Taxable amount in smallest currency unit */
  taxableAmount: number
  /** Tax amount in smallest currency unit */
  taxAmount: number
  /** Whether this is shipping tax */
  isShipping?: boolean
}

export interface TaxBreakdownProps {
  /** Tax breakdown lines */
  taxLines?: TaxLineItemDisplay[]
  /** Total tax amount in smallest currency unit */
  totalTaxAmount?: number
  /** Subtotal (before tax) in smallest currency unit */
  subtotal?: number
  /** Total (after tax) in smallest currency unit */
  total?: number
  /** Shipping tax amount in smallest currency unit */
  shippingTaxAmount?: number
  /** Whether prices include tax */
  taxInclusive?: boolean
  /** Whether tax is enabled */
  taxEnabled?: boolean
  /** Whether customer is exempt */
  customerExempt?: boolean
  /** Exemption reason */
  exemptionReason?: string
  /** Business tax ID */
  businessTaxId?: string | null
  /** Tax ID label (e.g., "VAT Number") */
  taxIdLabel?: string | null
  /** Currency code */
  currency?: string
  /** Display style */
  style?: 'compact' | 'detailed'
  /** Section title */
  title?: string
  /** Show business tax ID */
  showTaxId?: boolean
  /** Show inclusive/exclusive label */
  showInclusiveLabel?: boolean
  /** Additional class names */
  className?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatCurrency(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-SA' : 'en-GB', {
    style: 'currency',
    currency,
  }).format(amount / 100)
}

// ─────────────────────────────────────────────────────────────────────────────
// Localized Labels
// ─────────────────────────────────────────────────────────────────────────────

const labels = {
  pricesIncludeTax: { en: 'Prices include tax', ar: 'الأسعار تشمل الضريبة' },
  pricesExcludeTax: { en: 'Tax will be added', ar: 'سيتم إضافة الضريبة' },
  subtotal: { en: 'Subtotal', ar: 'المجموع الفرعي' },
  tax: { en: 'Tax', ar: 'الضريبة' },
  total: { en: 'Total', ar: 'الإجمالي' },
  taxExempt: { en: 'Tax Exempt', ar: 'معفى من الضريبة' },
  noTaxApplied: { en: 'No tax applied', ar: 'لا توجد ضريبة' },
  taxSummary: { en: 'Tax Summary', ar: 'ملخص الضريبة' },
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export const TaxBreakdown: React.FC<TaxBreakdownProps> = ({
  taxLines = [],
  totalTaxAmount = 0,
  subtotal,
  total,
  shippingTaxAmount,
  taxInclusive = false,
  taxEnabled = true,
  customerExempt = false,
  exemptionReason,
  businessTaxId,
  taxIdLabel,
  currency = 'GBP',
  style = 'compact',
  title,
  showTaxId = true,
  showInclusiveLabel = true,
  className,
}) => {
  const { locale } = useLocale()
  const isRtl = locale === 'ar'
  const dir = isRtl ? 'rtl' : 'ltr'

  const t = (key: keyof typeof labels) => labels[key][isRtl ? 'ar' : 'en']
  const fmt = (amount: number) => formatCurrency(amount, currency, locale)

  // Don't render if tax is not enabled
  if (!taxEnabled) {
    return null
  }

  // Customer exempt view
  if (customerExempt) {
    return (
      <div
        dir={dir}
        className={cn(
          'rounded-xl border border-border bg-card p-4',
          className,
        )}
      >
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info className="size-4 shrink-0" aria-hidden />
          <span className="font-medium">{t('taxExempt')}</span>
          {exemptionReason && (
            <span className="text-xs">({exemptionReason})</span>
          )}
        </div>
      </div>
    )
  }

  // No tax lines
  if (taxLines.length === 0 && totalTaxAmount === 0) {
    return (
      <div
        dir={dir}
        className={cn(
          'rounded-xl border border-border/50 bg-muted/30 p-3 text-sm text-muted-foreground',
          className,
        )}
      >
        <span>{t('noTaxApplied')}</span>
      </div>
    )
  }

  // Compact view
  if (style === 'compact') {
    return (
      <div
        dir={dir}
        className={cn(
          'flex flex-col gap-2',
          className,
        )}
      >
        {/* Tax total line */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('tax')}</span>
          <span className="font-medium text-foreground">
            {fmt(totalTaxAmount)}
          </span>
        </div>

        {/* Inclusive/exclusive label */}
        {showInclusiveLabel && (
          <div className="text-xs text-muted-foreground/80">
            {taxInclusive ? t('pricesIncludeTax') : t('pricesExcludeTax')}
          </div>
        )}
      </div>
    )
  }

  // Detailed view
  return (
    <div
      dir={dir}
      className={cn(
        'rounded-xl border border-border bg-card overflow-hidden',
        className,
      )}
    >
      {/* Header */}
      {title && (
        <div className="flex items-center gap-2 border-b border-border bg-muted/30 px-4 py-3">
          <Receipt className="size-4 text-primary shrink-0" aria-hidden />
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        </div>
      )}

      <div className="p-4 space-y-3">
        {/* Subtotal */}
        {subtotal !== undefined && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t('subtotal')}</span>
            <span className="font-medium text-foreground">{fmt(subtotal)}</span>
          </div>
        )}

        {/* Tax breakdown lines */}
        {taxLines.length > 0 && (
          <div className="space-y-2 border-t border-border/50 pt-3">
            {taxLines.map((line, index) => (
              <div
                key={`${line.name}-${index}`}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-muted-foreground">
                  {line.name}
                  {line.isShipping && (
                    <span className="ml-1 text-xs opacity-70">(shipping)</span>
                  )}
                </span>
                <span className="font-medium text-foreground">
                  {fmt(line.taxAmount)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Total tax */}
        {taxLines.length > 1 && (
          <div className="flex items-center justify-between border-t border-border/50 pt-3 text-sm font-semibold">
            <span className="text-foreground">{t('tax')}</span>
            <span className="text-primary">{fmt(totalTaxAmount)}</span>
          </div>
        )}

        {/* Grand total */}
        {total !== undefined && (
          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-base font-bold text-foreground">{t('total')}</span>
            <span className="text-lg font-black text-primary">{fmt(total)}</span>
          </div>
        )}

        {/* Inclusive/exclusive note */}
        {showInclusiveLabel && (
          <div className="flex items-center gap-1.5 pt-2 text-xs text-muted-foreground/80">
            <Info className="size-3 shrink-0" aria-hidden />
            <span>{taxInclusive ? t('pricesIncludeTax') : t('pricesExcludeTax')}</span>
          </div>
        )}

        {/* Business tax ID */}
        {showTaxId && businessTaxId && (
          <div className="flex items-center gap-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">
            <Building2 className="size-3.5 shrink-0" aria-hidden />
            <span>
              {taxIdLabel || 'Tax ID'}: <span className="font-medium">{businessTaxId}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default TaxBreakdown
