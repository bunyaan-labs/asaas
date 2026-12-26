'use client'

import React from 'react'

import { MANAGED_BILLING_PORTAL_URL } from '../../constants/managedPublic'
import type { PricingTier } from '../../types'
import styles from './NotificationDashboard.module.css'

export interface DisconnectedViewProps {
  /** Optional portal URL override (defaults to `MANAGED_BILLING_PORTAL_URL`). */
  saasConnectUrl?: string
  /** @deprecated Pricing previews are hidden while Managed Cloud is coming soon. */
  initialPricingTiers?: PricingTier[]
  /** @deprecated Manual connection is hidden while Managed Cloud is coming soon. */
  onConnected?: () => void
}

/**
 * Placeholder view shown in `Notification Settings` when Delivery Mode is set to
 * `'saas'` (Bunyaan Managed Cloud) and no `saasApiKey` is configured.
 *
 * Displays a simple Coming Soon notice without packages, prices, or plan selection.
 */
export function DisconnectedView({ saasConnectUrl }: DisconnectedViewProps) {
  const effectivePortalUrl = (saasConnectUrl || MANAGED_BILLING_PORTAL_URL).trim()

  return (
    <div
      className={styles.disconnected}
      style={{
        maxWidth: '680px',
        margin: '0 auto',
        padding: '2rem 1rem',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          background: 'var(--theme-elevation-50, #fafafa)',
          border: '1px solid var(--theme-elevation-150, #e5e7eb)',
          borderRadius: '12px',
          padding: '2rem 1.5rem',
        }}
      >
        <div
          className={styles.comingSoonPill}
          style={{ marginBottom: '1rem', padding: '0.25rem 0.75rem', letterSpacing: '0.06em' }}
        >
          Coming Soon
        </div>

        <h2 className={styles.disconnectedTitle} style={{ margin: '0 0 0.75rem' }}>
          Bunyaan Managed Notifications Cloud
        </h2>

        <p
          className={styles.disconnectedDescription}
          style={{ margin: '0 auto 1.25rem', maxWidth: '520px', lineHeight: 1.6 }}
        >
          This service is coming soon. Zero-setup hosted Soketi WebSockets, Web Push, and
          Telegram/WhatsApp messaging — managed by{' '}
          <a
            href={effectivePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.portalLink}
          >
            bunyaan.io
          </a>{' '}
          — will be available in an upcoming release.
        </p>

        <div
          style={{
            background: 'rgba(37, 99, 235, 0.08)',
            borderLeft: '3px solid #2563eb',
            padding: '0.75rem 1rem',
            borderRadius: '0 6px 6px 0',
            fontSize: '0.8125rem',
            lineHeight: 1.5,
            color: 'var(--theme-elevation-800, #1f2937)',
            textAlign: 'left',
            marginBottom: '1.25rem',
          }}
        >
          Bunyaan Managed Notifications Cloud is coming soon. Check back later for availability.
        </div>

        <p className={styles.disconnectedFooter} style={{ margin: 0 }}>
          Prefer your own infrastructure? Switch <strong>Delivery Mode</strong> above to{' '}
          <strong>Self-Hosted</strong> to connect your own Soketi &amp; Apprise servers with
          unlimited usage.
        </p>
      </div>
    </div>
  )
}
