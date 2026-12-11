'use client'

import React, { useState } from 'react'
import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { getCurrencyDecimals, toSmallestUnit } from '@/core'
import { refundTransaction } from '../adapters/stripe/refundTransaction.action'

export const RefundActionField: React.FC = () => {
  const { id } = useDocumentInfo()
  const typeField = useFormFields(([fields]) => fields.type)
  const statusField = useFormFields(([fields]) => fields.status)
  const amountField = useFormFields(([fields]) => fields.amount)
  const currencyField = useFormFields(([fields]) => fields.currency)

  const [refundAmount, setRefundAmount] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<boolean>(false)

  const type = typeField?.value as string
  const status = statusField?.value as string
  const originalAmount = (amountField?.value as number) || 0
  const currency = ((currencyField?.value as string) || 'USD').toUpperCase()
  const decimals = getCurrencyDecimals(currency)
  const inputStep = decimals === 0 ? '1' : `0.${'0'.repeat(decimals - 1)}1`
  const placeholder = decimals === 0 ? '0' : `0.${'0'.repeat(decimals)}`

  // Only show the refund interface if it's a completed charge
  if (type !== 'charge' || status !== 'completed') {
    return null
  }

  const handleRefund = async () => {
    if (!id) return
    setError(null)
    setSuccess(false)

    const amountToRefund = parseFloat(refundAmount)

    if (isNaN(amountToRefund) || amountToRefund <= 0) {
      setError('Please enter a valid refund amount.')
      return
    }

    if (amountToRefund > originalAmount) {
      setError(`Cannot refund more than the original transaction amount (${originalAmount}).`)
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to issue a refund of ${amountToRefund} ${currency.toUpperCase()}?`,
    )
    if (!confirmed) return

    setLoading(true)

    try {
      const smallestUnitAmount = toSmallestUnit(amountToRefund, currency)

      const result = await refundTransaction({
        transactionId: id as string,
        amount: smallestUnitAmount,
        reason: 'requested_by_customer',
      })

      if (result.success) {
        setSuccess(true)
        setRefundAmount('')
        alert('Refund issued successfully!')
        window.location.reload()
      } else {
        setError(result.error || 'Failed to issue refund.')
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        padding: '20px 0',
        borderTop: '1px solid var(--theme-elevation-150)',
        marginTop: '20px',
      }}
    >
      <h4 style={{ marginBottom: '10px' }}>Issue Refund</h4>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <label style={{ fontSize: '12px', color: 'var(--theme-elevation-400)' }}>
          Refund Amount ({currency.toUpperCase()}) - Max: {originalAmount}
        </label>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="number"
            step={inputStep}
            min={inputStep}
            max={originalAmount}
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            placeholder={placeholder}
            disabled={loading || success}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--theme-elevation-200)',
              borderRadius: '4px',
              background: 'var(--theme-elevation-50)',
              color: 'var(--theme-elevation-800)',
              width: '100%',
              maxWidth: '300px',
            }}
          />
          <button
            type="button"
            onClick={handleRefund}
            disabled={loading || success || !refundAmount}
            style={{
              padding: '8px 16px',
              background: 'var(--theme-error-400)',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading || success || !refundAmount ? 'not-allowed' : 'pointer',
              opacity: loading || success || !refundAmount ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >
            {loading ? 'Processing...' : 'Issue Refund'}
          </button>
        </div>

        {error && (
          <div style={{ color: 'var(--theme-error-500)', fontSize: '13px', marginTop: '5px' }}>
            {error}
          </div>
        )}
        {success && (
          <div style={{ color: 'var(--theme-success-500)', fontSize: '13px', marginTop: '5px' }}>
            Refund successfully processed!
          </div>
        )}
      </div>
    </div>
  )
}
