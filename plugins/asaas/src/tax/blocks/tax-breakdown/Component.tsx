/**
 * Tax Breakdown Block Component
 *
 * Server component that fetches tax settings and renders the TaxBreakdown.
 */

import React from 'react'
import { TaxBreakdown, type TaxBreakdownProps } from './TaxBreakdown'
import { getPayload } from 'payload'
import { getTaxSettings } from '../../services/getTaxSettings'
import { getRequestLocale } from '@/core'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface TaxBreakdownBlockProps {
  id?: string
  blockType?: 'taxBreakdown'
  /** Section title */
  title?: string
  /** Show business tax ID */
  showTaxId?: boolean
  /** Show inclusive/exclusive label */
  showInclusiveLabel?: boolean
  /** Display style */
  style?: 'compact' | 'detailed'
  /** Tax data passed from parent (cart/checkout/order) */
  taxData?: {
    taxLines?: TaxBreakdownProps['taxLines']
    totalTaxAmount?: number
    subtotal?: number
    total?: number
    shippingTaxAmount?: number
    taxInclusive?: boolean
    customerExempt?: boolean
    exemptionReason?: string
  }
  /** Currency code */
  currency?: string
  /** Additional class names */
  className?: string
  /** Locale override */
  locale?: string
}

export const TaxBreakdownBlock: React.FC<TaxBreakdownBlockProps> = async (props) => {
  const {
    title,
    showTaxId = true,
    showInclusiveLabel = true,
    style = 'compact',
    taxData,
    currency = 'GBP',
    className,
    locale: propLocale,
  } = props

  const locale = propLocale || (await getRequestLocale().catch(() => 'en'))

  // Fetch tax settings for display configuration
  let taxSettings
  try {
    const payload = await getResolvedPayload()
    taxSettings = await getTaxSettings(payload)
  } catch {
    // If we can't fetch settings, use defaults
    taxSettings = {
      taxEnabled: true,
      taxInclusive: false,
      businessTaxId: null,
      taxIdLabel: null,
      displayTaxIdOnInvoices: false,
    }
  }

  // If tax is disabled globally, don't render
  if (!taxSettings.taxEnabled) {
    return null
  }

  // If no tax data provided, show placeholder in admin
  if (!taxData) {
    return (
      <div className="container py-6 text-center border border-dashed rounded-xl my-4 bg-muted/30">
        <p className="text-muted-foreground font-medium">Tax Breakdown</p>
        <p className="text-sm text-muted-foreground/70 mt-1">
          {locale === 'ar'
            ? 'ستظهر تفاصيل الضريبة هنا عند توفر بيانات السلة أو الطلب'
            : 'Tax details will appear here when cart or order data is available'}
        </p>
      </div>
    )
  }

  return (
    <TaxBreakdown
      title={title}
      style={style}
      showTaxId={showTaxId}
      showInclusiveLabel={showInclusiveLabel}
      taxLines={taxData.taxLines}
      totalTaxAmount={taxData.totalTaxAmount}
      subtotal={taxData.subtotal}
      total={taxData.total}
      shippingTaxAmount={taxData.shippingTaxAmount}
      taxInclusive={taxData.taxInclusive ?? (taxSettings as any).taxCalculationMode === 'inclusive'}
      taxEnabled={taxSettings.taxEnabled}
      customerExempt={taxData.customerExempt}
      exemptionReason={taxData.exemptionReason}
      businessTaxId={
        showTaxId && (taxSettings as any).displayTaxIdOnInvoices
          ? (taxSettings as any).businessTaxId
          : null
      }
      taxIdLabel={(taxSettings as any).taxIdLabel}
      currency={currency}
      className={className}
    />
  )
}

export default TaxBreakdownBlock
