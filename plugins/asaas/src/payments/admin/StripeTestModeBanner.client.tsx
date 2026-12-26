'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'

export interface StripeTestModeBannerProps {
  initialVisible: boolean
  hasLiveConnected: boolean
  adminRoute?: string
}

/**
 * Global Admin Panel top banner displayed on production (non-localhost) sites
 * whenever Stripe Express is actively running in Test Mode.
 *
 * Syncs immediately with the Payment Settings mode switcher via the
 * `asaas:stripe-mode-changed` window event so switching to Live clears the
 * banner without a full page reload.
 */
export const StripeTestModeBanner: React.FC<StripeTestModeBannerProps> = ({
  initialVisible,
  hasLiveConnected,
  adminRoute = '/admin',
}) => {
  const [visible, setVisible] = useState(initialVisible)
  const [liveReady, setLiveReady] = useState(hasLiveConnected)

  useEffect(() => {
    setVisible(initialVisible)
  }, [initialVisible])

  useEffect(() => {
    setLiveReady(hasLiveConnected)
  }, [hasLiveConnected])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleModeChanged = (event: Event) => {
      const detail = (event as CustomEvent<{
        mode?: 'test' | 'live'
        active?: boolean
        hasLiveConnected?: boolean
      }>).detail
      if (!detail) return
      if (typeof detail.hasLiveConnected === 'boolean') {
        setLiveReady(detail.hasLiveConnected)
      }
      setVisible(detail.mode === 'test' && detail.active !== false)
    }

    window.addEventListener('asaas:stripe-mode-changed', handleModeChanged)
    return () => {
      window.removeEventListener('asaas:stripe-mode-changed', handleModeChanged)
    }
  }, [])

  if (!visible) return null

  const cleanAdminRoute = adminRoute.replace(/\/+$/, '') || '/admin'
  const settingsHref = `${cleanAdminRoute}/globals/payment-settings`

  return (
    <div
      role="alert"
      data-testid="stripe-test-mode-banner"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        width: '100%',
        padding: '9px 20px',
        background: '#fef3c7',
        borderBottom: '1px solid #f59e0b',
        color: '#78350f',
        fontSize: '13px',
        lineHeight: 1.4,
        boxSizing: 'border-box',
        zIndex: 40,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 280px' }}>
        <span aria-hidden="true" style={{ fontSize: '15px', lineHeight: 1 }}>
          ⚠️
        </span>
        <span>
          <strong>Stripe Express is in Test Mode on this production site</strong> — checkout is
          using test cards and real payments will not be processed.
        </span>
      </div>

      <Link
        href={settingsHref}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '5px 12px',
          borderRadius: '6px',
          background: '#b45309',
          color: '#fff',
          fontSize: '12px',
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {liveReady ? 'Switch to Live in Payment Settings →' : 'Go Live in Payment Settings →'}
      </Link>
    </div>
  )
}
