'use client'

import React from 'react'

import {
  LIVEKIT_MANAGED_EARLY_ACCESS_URL,
  LIVEKIT_MANAGED_PORTAL_URL,
  LIVEKIT_MANAGED_TIERS,
  type LiveKitManagedPricingTier,
} from '../../constants/managedPublic'

export interface LiveKitManagedDashboardProps {
  /** Override for the Early Access waitlist URL (defaults to `NEXT_PUBLIC_BUNYAAN_LIVEKIT_EARLY_ACCESS_URL`, `NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL`, or `LIVEKIT_MANAGED_EARLY_ACCESS_URL`). */
  earlyAccessUrl?: string
  /** Optional custom preview tiers. */
  initialPricingTiers?: LiveKitManagedPricingTier[]
}

function buildEarlyAccessHref(baseUrl: string, tierName: string): string {
  const planSlug = tierName.trim().toLowerCase()
  try {
    const parsed = new URL(baseUrl)
    if (!parsed.searchParams.has('product')) {
      parsed.searchParams.set('product', 'livekit')
    }
    if (!parsed.searchParams.has('plan')) {
      parsed.searchParams.set('plan', planSlug)
    }
    return parsed.toString()
  } catch {
    const sep = baseUrl.includes('?') ? '&' : '?'
    return `${baseUrl}${sep}product=livekit&plan=${encodeURIComponent(planSlug)}`
  }
}

/**
 * Placeholder Admin UI shown in `LiveKit Settings` when Service Mode is set to
 * `'managed'` (Bunyaan Managed Service — Coming Soon).
 *
 * Uses inline styles with Payload CMS theme CSS variables so `@bunyaan/payload-livekit`
 * remains completely zero-CSS-bundler compatible.
 */
export function LiveKitManagedDashboard({
  earlyAccessUrl,
  initialPricingTiers,
}: LiveKitManagedDashboardProps = {}) {
  const envUrl =
    (typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BUNYAAN_LIVEKIT_EARLY_ACCESS_URL
      : undefined) ||
    (typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL
      : undefined)
  const effectiveUrl = (earlyAccessUrl || envUrl || LIVEKIT_MANAGED_EARLY_ACCESS_URL).trim()

  const tiers =
    initialPricingTiers && initialPricingTiers.length > 0
      ? initialPricingTiers
      : LIVEKIT_MANAGED_TIERS

  const [selectedTier, setSelectedTier] = React.useState<string>('Starter')
  const earlyAccessHref = buildEarlyAccessHref(effectiveUrl, selectedTier)

  return (
    <div
      style={{
        maxWidth: '1120px',
        margin: '0 auto',
        padding: '1.5rem 1rem 2rem',
        fontFamily: 'var(--font-body, system-ui, -apple-system, sans-serif)',
        textAlign: 'center',
      }}
    >
      {/* ── Coming Soon Banner ─────────────────────────────────────────── */}
      <div style={{ marginBottom: '2rem' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '0.625rem',
            background: 'var(--theme-elevation-100, #f3f4f6)',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
            borderRadius: '9999px',
            padding: '0.375rem 1rem',
            marginBottom: '1.25rem',
            fontSize: '0.8125rem',
            fontWeight: 500,
            color: 'var(--theme-elevation-800, #374151)',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              background: '#2563eb',
              color: '#ffffff',
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              padding: '0.125rem 0.5rem',
              borderRadius: '9999px',
            }}
          >
            Coming Soon
          </span>
          <span
            style={{
              display: 'inline-block',
              background: 'rgba(37, 99, 235, 0.12)',
              color: '#1d4ed8',
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              padding: '0.125rem 0.5rem',
              borderRadius: '9999px',
            }}
          >
            Early Access
          </span>
          <span>
            Bunyaan Managed LiveKit Service is coming soon at{' '}
            <a
              href={LIVEKIT_MANAGED_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#2563eb', textDecoration: 'underline', fontWeight: 600 }}
            >
              bunyaan.io
            </a>{' '}
            — Self-Hosted and Third-Party LiveKit modes are ready to use today.
          </span>
        </div>

        <h2
          style={{
            margin: '0 0 0.5rem',
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'var(--theme-elevation-1000, #1a1a1a)',
          }}
        >
          Bunyaan Managed LiveKit Service
        </h2>
        <p
          style={{
            margin: '0 auto',
            fontSize: '0.9375rem',
            color: 'var(--theme-elevation-600, #666)',
            lineHeight: 1.55,
            maxWidth: '620px',
          }}
        >
          Zero-setup hosted LiveKit WebRTC infrastructure for video conferencing, live streaming,
          1:1 calls, RTMP multistreaming, and cloud recording — managed by Bunyaan. This service is
          coming soon; preview upcoming plans below and join the Early Access waitlist on
          bunyaan.io.
        </p>
      </div>

      {/* ── Pricing Preview Grid ───────────────────────────────────────── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
          marginBottom: '1.75rem',
        }}
      >
        {tiers.map((tier) => {
          const isSelected = selectedTier === tier.name
          return (
            <div
              key={tier.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => setSelectedTier(tier.name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setSelectedTier(tier.name)
                }
              }}
              style={{
                position: 'relative',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                background: tier.recommended
                  ? 'var(--theme-success-50, #f0fdf4)'
                  : 'var(--theme-elevation-50, #fafafa)',
                border: tier.recommended
                  ? '1px solid var(--theme-success-500, #28a745)'
                  : '1px solid var(--theme-elevation-150, #e0e0e0)',
                borderRadius: '8px',
                padding: '1.25rem',
                textAlign: 'left',
                cursor: 'pointer',
                outline: isSelected ? '2px solid #2563eb' : 'none',
                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              {isSelected ? (
                <span
                  style={{
                    position: 'absolute',
                    top: '-10px',
                    right: '12px',
                    background: '#2563eb',
                    color: '#ffffff',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    zIndex: 2,
                  }}
                >
                  Selected
                </span>
              ) : (
                tier.recommended && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-0.625rem',
                      right: '1rem',
                      background: 'var(--theme-success-500, #28a745)',
                      color: '#fff',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      padding: '0.1875rem 0.5rem',
                      borderRadius: '4px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                    }}
                  >
                    Recommended
                  </span>
                )
              )}

              <h3
                style={{
                  margin: '0 0 0.25rem',
                  fontSize: '1.125rem',
                  fontWeight: 600,
                  color: 'var(--theme-elevation-1000, #1a1a1a)',
                }}
              >
                {tier.name}
              </h3>
              <p
                style={{
                  margin: '0 0 1rem',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  color: 'var(--theme-elevation-800, #333)',
                }}
              >
                {tier.price}
              </p>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    style={{
                      position: 'relative',
                      paddingLeft: '1.25rem',
                      marginBottom: '0.5rem',
                      fontSize: '0.8125rem',
                      color: 'var(--theme-elevation-700, #555)',
                      lineHeight: 1.4,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: 0,
                        color: 'var(--theme-success-500, #28a745)',
                        fontWeight: 600,
                      }}
                    >
                      ✓
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {/* ── Primary Early Access Waitlist CTA ──────────────────────────── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginTop: '0.5rem',
        }}
      >
        <a
          href={earlyAccessHref}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem 2rem',
            fontSize: '0.9375rem',
            fontWeight: 600,
            color: '#fff',
            textDecoration: 'none',
            background: '#2563eb',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          {selectedTier === 'Free'
            ? 'Join Early Access Waitlist on bunyaan.io'
            : `Reserve ${selectedTier} Early Access on bunyaan.io`}
        </a>
      </div>

      {/* ── Coming Soon Notice Callout ─────────────────────────────────── */}
      <div
        style={{
          maxWidth: '640px',
          margin: '1.5rem auto 0',
          background: 'rgba(37, 99, 235, 0.08)',
          borderLeft: '3px solid #2563eb',
          padding: '0.75rem 1rem',
          borderRadius: '0 6px 6px 0',
          fontSize: '0.8125rem',
          lineHeight: 1.5,
          color: 'var(--theme-elevation-800, #1f2937)',
          textAlign: 'left',
        }}
      >
        Bunyaan Managed LiveKit subscriptions are coming soon — no payment is collected today.
        Register for Early Access to be notified when managed hosting launches.
      </div>

      {/* ── Footer Hint ────────────────────────────────────────────────── */}
      <p
        style={{
          marginTop: '1.25rem',
          fontSize: '0.8125rem',
          color: 'var(--theme-elevation-500, #999)',
        }}
      >
        Want to start right now? Switch <strong>LiveKit Service Mode</strong> above to{' '}
        <strong>Self-Hosted LiveKit Server</strong> or <strong>Third-Party LiveKit Service</strong>{' '}
        to enter your own LiveKit credentials.
      </p>
    </div>
  )
}
