'use client'

/**
 * ConnectStripeButton — frontend component for authenticated sellers in Self-Hosted
 * Marketplace Connect mode (`STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID` in `.env`).
 *
 * Shows the user's Stripe Connect account connection status and lets them:
 *   - Connect their Stripe account via OAuth
 *   - Open their Stripe Express Dashboard
 *   - Disconnect their account
 *
 * ── Who sees this component ────────────────────────────────────────────────
 *
 * Default (Bunyaan Express) & Direct (.env `STRIPE_SECRET_KEY` only):
 *   canConnect = false → returns null (Store admin connects via Admin Panel)
 *
 * Self-Hosted Marketplace Connect (`STRIPE_SECRET_KEY` + `STRIPE_CONNECT_CLIENT_ID`):
 *   Admin:   canConnect = false (admin is the platform operator)
 *   Member:  canConnect = true  → shows Connect button for frontend sellers
 *
 * Usage:
 *   const canConnect =
 *     Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_CONNECT_CLIENT_ID) &&
 *     userRole !== 'admin'
 *   <ConnectStripeButton canConnect={canConnect} initialStatus={...} />
 */

import React, { useState } from 'react'

export interface StripeConnectionStatus {
  connected: boolean
  accountId?: string | null
  accountName?: string | null
  accountEmail?: string | null
  chargesEnabled?: boolean
  payoutsEnabled?: boolean
  status?: 'connected' | 'restricted' | 'disconnected'
}

interface ConnectStripeButtonProps {
  /**
   * Whether this specific user can connect their Stripe seller account on the frontend.
   * Only `true` in Self-Hosted Marketplace mode for non-admin sellers.
   */
  canConnect: boolean
  /** The user's current Stripe connection status, fetched server-side */
  initialStatus?: StripeConnectionStatus | null
  /** True when the browser IP resolves to a Stripe-prohibited country or region */
  geoBlocked?: boolean
  /** Optional ISO-2 country code detected for the blocked notice */
  geoCountry?: string | null
}

const STATUS_COLORS = {
  connected: { bg: '#d1fae5', text: '#065f46', dot: '#10b981', label: 'Connected' },
  restricted: { bg: '#fef3c7', text: '#92400e', dot: '#f59e0b', label: 'Restricted' },
  disconnected: { bg: '#f1f5f9', text: '#475569', dot: '#94a3b8', label: 'Not connected' },
}

export const ConnectStripeButton: React.FC<ConnectStripeButtonProps> = ({
  canConnect,
  initialStatus,
  geoBlocked = false,
  geoCountry = null,
}) => {
  const [disconnecting, setDisconnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<StripeConnectionStatus | null>(initialStatus ?? null)

  // This user cannot connect in the current operating mode — return nothing.
  // Covers: Direct mode, multi-tenant mode, admin role in Connect mode.
  if (!canConnect) return null

  if (geoBlocked) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '20px',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700, fontSize: '16px', color: '#7f1d1d' }}>
            Stripe Payments
          </span>
          <span
            style={{
              padding: '3px 10px',
              borderRadius: '9999px',
              background: '#fee2e2',
              color: '#991b1b',
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            Not Supported{geoCountry ? ` (${geoCountry})` : ''}
          </span>
        </div>
        <p style={{ margin: 0, fontSize: '14px', color: '#7f1d1d', lineHeight: 1.6 }}>
          Stripe Connect is not supported in your country or region due to Stripe regulatory and
          sanctions restrictions.
        </p>
      </div>
    )
  }

  const isConnected = status?.status === 'connected'
  const isRestricted = status?.status === 'restricted'
  const statusKey = status?.status ?? 'disconnected'
  const colors = STATUS_COLORS[statusKey]

  const handleConnect = () => {
    window.location.href = '/api/stripe/connect/start'
  }

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your Stripe account?')) return
    setDisconnecting(true)
    setError(null)
    try {
      const res = await fetch('/api/stripe/connect/disconnect', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Disconnect failed')
      setStatus({ connected: false, status: 'disconnected' })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '20px',
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>
            Stripe Payments
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 10px',
              borderRadius: '9999px',
              background: colors.bg,
              color: colors.text,
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: colors.dot,
                flexShrink: 0,
              }}
            />
            {colors.label}
          </span>
        </div>
      </div>

      {/* Description */}
      <p style={{ margin: 0, fontSize: '14px', color: '#475569', lineHeight: 1.6 }}>
        {isConnected || isRestricted
          ? 'Your Stripe account is linked. You can receive payments directly into your bank account.'
          : 'Connect your Stripe account to accept payments directly. A platform fee applies to each transaction.'}
      </p>

      {/* Connected account details */}
      {(isConnected || isRestricted) && status?.accountId && (
        <div
          style={{
            padding: '10px 12px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#475569',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {status.accountName && (
            <span>
              <strong>Business:</strong> {status.accountName}
            </span>
          )}
          <span>
            <strong>Account:</strong>{' '}
            <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>{status.accountId}</code>
          </span>
          <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
            <span
              style={{ fontSize: '12px', color: status.chargesEnabled ? '#10b981' : '#ef4444' }}
            >
              {status.chargesEnabled ? '✓' : '✗'} Charges{' '}
              {status.chargesEnabled ? 'enabled' : 'disabled'}
            </span>
            <span
              style={{ fontSize: '12px', color: status.payoutsEnabled ? '#10b981' : '#ef4444' }}
            >
              {status.payoutsEnabled ? '✓' : '✗'} Payouts{' '}
              {status.payoutsEnabled ? 'enabled' : 'disabled'}
            </span>
          </div>
        </div>
      )}

      {/* Restricted warning */}
      {isRestricted && (
        <div
          style={{
            padding: '10px 12px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#92400e',
          }}
        >
          ⚠️ Your Stripe account has restrictions. Complete the verification steps in your Stripe
          Dashboard to fully enable payments.
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '8px 12px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '6px',
            color: '#991b1b',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {!isConnected && !isRestricted ? (
          <button
            type="button"
            onClick={handleConnect}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              background: '#635BFF',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            Connect with Stripe
          </button>
        ) : (
          <>
            {status?.accountId && (
              <a
                href={`https://dashboard.stripe.com/${status.accountId}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '10px 20px',
                  background: '#fff',
                  color: '#635BFF',
                  border: '1px solid #635BFF',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '14px',
                  textDecoration: 'none',
                }}
              >
                Open Stripe Dashboard ↗
              </a>
            )}
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              style={{
                padding: '10px 20px',
                background: '#fff',
                color: '#dc2626',
                border: '1px solid #fca5a5',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '14px',
                cursor: disconnecting ? 'not-allowed' : 'pointer',
                opacity: disconnecting ? 0.6 : 1,
              }}
            >
              {disconnecting ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
