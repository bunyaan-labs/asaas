'use client'

import React, { useState } from 'react'
import {
  createStripePortalSession,
  type PortalFlowType,
} from '../adapters/stripe/createPortalSession.action'
import { usePageUrls } from '@/core/hooks/usePageUrls'

export interface ManageSubscriptionButtonProps {
  /** Payload DB document ID of the subscription (for authenticated user sessions) */
  subscriptionDbId?: string
  /** Signed portal magic token (for guest user sessions) */
  token?: string
  /** Which portal flow to trigger: 'homepage' (default), 'cancel', or 'update_payment' */
  flow?: 'homepage' | 'cancel' | 'update_payment'
  /** Custom button label */
  label?: string
  /** Additional CSS class names */
  className?: string
  /** Visual variant */
  variant?: 'default' | 'outline' | 'danger'
  /** Redirect back path after portal session. When omitted, falls back to the account orders URL from settings. */
  returnPath?: string
  /** Whether to open portal in new tab or same window (default: false) */
  openInNewTab?: boolean
}

export const ManageSubscriptionButton: React.FC<ManageSubscriptionButtonProps> = ({
  subscriptionDbId,
  token,
  flow = 'homepage',
  label,
  className = '',
  variant = 'outline',
  returnPath,
  openInNewTab = false,
}) => {
  const pageUrls = usePageUrls()
  const effectiveReturnPath = returnPath ?? pageUrls.accountOrders
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const defaultLabel =
    flow === 'cancel'
      ? 'Cancel Subscription'
      : flow === 'update_payment'
        ? 'Update Payment Method'
        : 'Manage on Stripe'

  const handleClick = async () => {
    setLoading(true)
    setError(null)

    try {
      // 1. If guest magic token is provided, open portal endpoint directly
      if (token) {
        const queryParams = new URLSearchParams({ token })
        if (flow === 'cancel') queryParams.set('flow', 'cancel')
        if (flow === 'update_payment') queryParams.set('flow', 'update_payment')
        const portalEndpoint = `/api/stripe/portal?${queryParams.toString()}`

        if (openInNewTab) {
          window.open(portalEndpoint, '_blank', 'noopener,noreferrer')
        } else {
          window.location.href = portalEndpoint
        }
        return
      }

      // 2. Authenticated user: call server action
      if (!subscriptionDbId) {
        setError('Subscription identifier is missing.')
        return
      }

      const flowInput: PortalFlowType | undefined =
        flow === 'cancel' ? 'cancel' : flow === 'update_payment' ? 'update_payment' : undefined

      const result = await createStripePortalSession({
        subscriptionDbId,
        returnPath: effectiveReturnPath,
        flow: flowInput,
      })

      if (result.success && result.url) {
        if (openInNewTab) {
          window.open(result.url, '_blank', 'noopener,noreferrer')
        } else {
          window.location.href = result.url
        }
      } else {
        setError(result.error || 'Failed to open customer portal.')
      }
    } catch (err: any) {
      setError(err?.message || 'Unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.5rem 1rem',
    borderRadius: '0.5rem',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: loading ? 'not-allowed' : 'pointer',
    opacity: loading ? 0.7 : 1,
    transition: 'all 0.2s ease',
    textDecoration: 'none',
  }

  const variantStyles: Record<string, React.CSSProperties> = {
    default: {
      backgroundColor: '#0f172a',
      color: '#ffffff',
      border: '1px solid transparent',
    },
    outline: {
      backgroundColor: 'transparent',
      color: '#0f172a',
      border: '1px solid #cbd5e1',
    },
    danger: {
      backgroundColor: '#fee2e2',
      color: '#dc2626',
      border: '1px solid #fca5a5',
    },
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '0.25rem',
      }}
    >
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={className}
        style={{ ...baseStyle, ...variantStyles[variant] }}
      >
        {loading ? 'Opening Portal…' : label || defaultLabel}
      </button>
      {error && (
        <span style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 500 }} role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

export default ManageSubscriptionButton
