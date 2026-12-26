'use client'

import React from 'react'

import { LIVEKIT_MANAGED_PORTAL_URL } from '../../constants/managedPublic'

export interface LiveKitManagedDashboardProps {
  /** Optional portal URL override (defaults to `LIVEKIT_MANAGED_PORTAL_URL`). */
  portalUrl?: string
}

/**
 * Placeholder Admin UI shown in `LiveKit Settings` when Service Mode is set to
 * `'managed'` (Bunyaan Managed Service — Coming Soon).
 *
 * Uses inline styles with Payload CMS theme CSS variables so `@bunyaan/payload-livekit`
 * remains completely zero-CSS-bundler compatible.
 */
export function LiveKitManagedDashboard({ portalUrl }: LiveKitManagedDashboardProps = {}) {
  const effectivePortalUrl = (portalUrl || LIVEKIT_MANAGED_PORTAL_URL).trim()

  return (
    <div
      style={{
        maxWidth: '680px',
        margin: '0 auto',
        padding: '2rem 1rem',
        fontFamily: 'var(--font-body, system-ui, -apple-system, sans-serif)',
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
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: '#2563eb',
            color: '#ffffff',
            fontSize: '0.6875rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            padding: '0.25rem 0.75rem',
            borderRadius: '9999px',
            marginBottom: '1rem',
          }}
        >
          Coming Soon
        </div>

        <h2
          style={{
            margin: '0 0 0.75rem',
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'var(--theme-elevation-1000, #1a1a1a)',
          }}
        >
          Bunyaan Managed LiveKit Service
        </h2>

        <p
          style={{
            margin: '0 auto 1.25rem',
            fontSize: '0.9375rem',
            color: 'var(--theme-elevation-700, #4b5563)',
            lineHeight: 1.6,
            maxWidth: '520px',
          }}
        >
          This service will be launching soon. Zero-setup hosted LiveKit WebRTC infrastructure —
          managed by{' '}
          <a
            href={effectivePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#2563eb', textDecoration: 'underline', fontWeight: 600 }}
          >
            bunyaan.io
          </a>{' '}
          — is currently being prepared and will be available in an upcoming release.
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
          Bunyaan Managed LiveKit Service is launching soon. Check back later for availability.
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '0.8125rem',
            color: 'var(--theme-elevation-500, #6b7280)',
            lineHeight: 1.5,
          }}
        >
          Want to start right now? Switch <strong>LiveKit Service Mode</strong> above to{' '}
          <strong>Self-Hosted / Third-Party LiveKit Server</strong> to enter your own LiveKit
          credentials.
        </p>
      </div>
    </div>
  )
}
