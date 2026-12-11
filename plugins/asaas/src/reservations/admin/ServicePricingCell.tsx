'use client'

import React from 'react'
import { useAdminStoreCurrency } from '../../core/admin/useAdminStoreCurrency'
import { formatAmount } from '../../core/utils/formatPrice'
import { normalizeServicePaymentMode } from '../utils/servicePayment'

export interface ServicePricingCellProps {
  cellData?: unknown
  rowData?: Record<string, unknown>
  /** Optional explicit fallback currency when store currency is unset */
  defaultCurrency?: string
}

/**
 * ServicePricingCell
 *
 * Renders a formatted price badge in the `services` collection list view.
 *
 * Per `docs/money-contract.md` (post-multi-currency fix), services use the canonical
 * per-currency triad (`priceIn<CUR>` / `priceIn<CUR>Enabled` / `compareAtPriceIn<CUR>`).
 * Values are stored in integer smallest units — `formatAmount(smallest, currency)` is called
 * directly without any `toSmallestUnit` conversion.
 */
export const ServicePricingCell: React.FC<ServicePricingCellProps> = ({
  rowData,
  defaultCurrency,
}) => {
  const { defaultCurrency: storeDefaultCurrency } = useAdminStoreCurrency(defaultCurrency)
  const storeCurrency = (storeDefaultCurrency || defaultCurrency || 'USD').toUpperCase()

  const mode = normalizeServicePaymentMode(rowData)
  const depositType = String(rowData?.depositType || 'fixed')
  const rawDeposit = Number(rowData?.depositAmount) || 0
  const depositAmount = Number.isFinite(rawDeposit) && rawDeposit > 0 ? rawDeposit : 0

  if (mode === 'free') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          fontSize: '11px',
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: '12px',
          backgroundColor: 'var(--theme-success-100, rgba(34,197,94,0.15))',
          color: 'var(--theme-success-600, #16a34a)',
        }}
      >
        Free
      </span>
    )
  }

  // Read the triad field — already in integer smallest units
  const priceKey = `priceIn${storeCurrency}`
  const enabledKey = `priceIn${storeCurrency}Enabled`
  const hasEnabledKey = Boolean(rowData && Object.prototype.hasOwnProperty.call(rowData, enabledKey))
  const isEnabled = hasEnabledKey ? (rowData as any)[enabledKey] === true : true
  const rawPrice = isEnabled ? (rowData as any)?.[priceKey] : undefined
  const priceSmallest = typeof rawPrice === 'number' && Number.isFinite(rawPrice) ? rawPrice : 0

  if (mode === 'pay_on_arrival') {
    const formattedPrice =
      isEnabled && priceSmallest > 0 ? formatAmount(priceSmallest, storeCurrency) : '—'

    return (
      <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text)' }}>
          {formattedPrice}
        </span>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '1px 6px',
            borderRadius: '8px',
            backgroundColor: 'var(--theme-warning-100, rgba(245,158,11,0.15))',
            color: 'var(--theme-warning-700, #d97706)',
            width: 'fit-content',
          }}
        >
          Pay on Arrival
        </span>
      </div>
    )
  }

  if (!isEnabled || priceSmallest <= 0) {
    return <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
  }

  const formattedPrice = formatAmount(priceSmallest, storeCurrency)

  if (mode === 'deposit' && depositAmount > 0) {
    // Fixed depositAmount is also stored in smallest units; percentage is 1–100
    const depositDisplay =
      depositType === 'percentage'
        ? `${depositAmount}%`
        : formatAmount(depositAmount, storeCurrency)

    return (
      <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text)' }}>
          {formattedPrice}
        </span>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '1px 6px',
            borderRadius: '8px',
            backgroundColor: 'var(--theme-primary-100, rgba(59,130,246,0.15))',
            color: 'var(--theme-primary-500, #3b82f6)',
            width: 'fit-content',
          }}
        >
          Deposit: {depositDisplay}
        </span>
      </div>
    )
  }

  return (
    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text)' }}>
      {formattedPrice}
    </span>
  )
}

export default ServicePricingCell
