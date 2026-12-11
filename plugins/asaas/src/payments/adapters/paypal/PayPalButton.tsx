'use client'

import React, { useState } from 'react'
import { ExternalLink, ShieldCheck } from 'lucide-react'
import { useLocale } from '@/ui'
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js'
import {
  createPayPalOrder,
  capturePayPalOrder,
} from './paypalOrders.action'
interface PayPalButtonProps {
  amount: number
  currency: string
  label?: string
  userId?: string
  disabled?: boolean
  termsNode?: React.ReactNode
  onSuccess?: (txnId: string) => void
  onError?: (err: Error) => void
  onBeforePay?: () => Promise<boolean>
}

export const PayPalButton: React.FC<PayPalButtonProps> = ({
  amount,
  currency,
  label,
  userId,
  disabled,
  termsNode,
  onSuccess,
  onError: onPropError,
  onBeforePay,
}) => {
  const { t } = useLocale()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<boolean>(false)

  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || 'test'

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">{t('paymentBlock.paypalDesc')}</p>

      {termsNode}

      {error && <p className="text-sm text-red-500">{error}</p>}
      {success && <p className="text-sm text-green-500">Payment completed successfully!</p>}

      {!success && (
        <div style={{ opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
          <PayPalScriptProvider
            options={{ clientId, currency: currency.toUpperCase(), intent: 'capture' }}
          >
            <PayPalButtons
              style={{ layout: 'vertical', shape: 'rect', color: 'blue' }}
              onClick={async (data, actions) => {
                if (onBeforePay) {
                  const canProceed = await onBeforePay()
                  if (!canProceed) {
                    return actions.reject()
                  }
                }
                return actions.resolve()
              }}
              createOrder={async () => {
                setError(null)
                if (onBeforePay) {
                  const canProceed = await onBeforePay()
                  if (!canProceed) {
                    throw new Error('Payment halted: prices have changed')
                  }
                }
                // Call our server action to securely create the order
                const result = await createPayPalOrder(amount, currency, {
                  userId: userId || 'guest',
                  label: label || 'Checkout',
                })

                if (!result.success || !result.orderId) {
                  setError(result.error || 'Failed to create PayPal order')
                  throw new Error(result.error)
                }

                return result.orderId
              }}
              onApprove={async (data, actions) => {
                setError(null)
                // Call our server action to securely capture and record the transaction
                const result = await capturePayPalOrder(data.orderID)

                if (result.success && result.transactionId) {
                  setSuccess(true)
                  onSuccess?.(String(result.transactionId))
                } else {
                  const errMsg = result.error || 'Failed to capture PayPal payment'
                  setError(errMsg)
                  onPropError?.(new Error(errMsg))
                }
              }}
              onError={(err) => {
                setError('PayPal experienced an error. Please try again.')
                onPropError?.(new Error('PayPal Error: ' + err))
                console.error('PayPal Error:', err)
              }}
            />
          </PayPalScriptProvider>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        {t('paymentBlock.paypalRedirect')}
      </p>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
        {t('paymentBlock.securePayment')}
      </p>
    </div>
  )
}
