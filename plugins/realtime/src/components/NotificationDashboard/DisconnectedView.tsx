'use client'

import React from 'react'

import {
  DEFAULT_SAAS_CONNECT_URL,
  MANAGED_BILLING_PORTAL_URL,
  MANAGED_EARLY_ACCESS_URL,
  MANAGED_PRICING_TIERS,
} from '../../constants/managedPublic'
import type { PricingTier } from '../../types'
import styles from './NotificationDashboard.module.css'

export const DEFAULT_PRICING_TIERS: PricingTier[] = MANAGED_PRICING_TIERS

/** Builds a clean Early Access / waitlist landing URL preserving any existing query params or hashes. */
function buildEarlyAccessHref(baseUrl: string, tierName: string): string {
  const planSlug = tierName.trim().toLowerCase()
  try {
    const parsed = new URL(baseUrl)
    if (!parsed.searchParams.has('plan')) {
      parsed.searchParams.set('plan', planSlug)
    }
    return parsed.toString()
  } catch {
    const sep = baseUrl.includes('?') ? '&' : '?'
    return `${baseUrl}${sep}plan=${encodeURIComponent(planSlug)}`
  }
}

interface DisconnectedViewProps {
  /** Override for the Early Access waitlist / SaaS connect URL (defaults to `NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL` or `MANAGED_EARLY_ACCESS_URL`). */
  saasConnectUrl?: string
  /** Initial pricing tiers */
  initialPricingTiers?: PricingTier[]
  /** Called after manual key connection succeeds so parent transitions to ConnectedView. */
  onConnected?: () => void
}

/**
 * Onboarding view shown when no `saasApiKey` exists in NotificationSettings.
 * Directs interested users to the Early Access waitlist landing page on `https://bunyaan.io`
 * (email interest registration only while Managed Cloud is pre-launch) and supports manual
 * entry of beta Subscription Keys (`tenantId`, `saasApiKey`, `saasSecretKey`).
 */
export function DisconnectedView({
  saasConnectUrl,
  initialPricingTiers,
  onConnected,
}: DisconnectedViewProps) {
  const envEarlyAccessUrl =
    (typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BUNYAAN_EARLY_ACCESS_URL
      : undefined) ||
    (typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_BUNYAAN_SAAS_CONNECT_URL
      : undefined)
  const effectiveConnectUrl = (
    saasConnectUrl ||
    envEarlyAccessUrl ||
    MANAGED_EARLY_ACCESS_URL
  ).trim()

  const [selectedTier, setSelectedTier] = React.useState<string>('Starter')
  const [pricingTiers, setPricingTiers] = React.useState<PricingTier[]>(
    initialPricingTiers && initialPricingTiers.length > 0
      ? initialPricingTiers
      : DEFAULT_PRICING_TIERS,
  )
  const [isLoadingTiers, setIsLoadingTiers] = React.useState(false)

  // Manual subscription keys state
  const [showKeyForm, setShowKeyForm] = React.useState(false)
  const [tenantIdInput, setTenantIdInput] = React.useState('')
  const [apiKeyInput, setApiKeyInput] = React.useState('')
  const [secretKeyInput, setSecretKeyInput] = React.useState('')
  const [isConnecting, setIsConnecting] = React.useState(false)
  const [connectError, setConnectError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (
      saasConnectUrl &&
      saasConnectUrl !== DEFAULT_SAAS_CONNECT_URL &&
      saasConnectUrl !== MANAGED_EARLY_ACCESS_URL
    ) {
      setIsLoadingTiers(true)
      const pricingEndpoint = saasConnectUrl.replace(/\/connect\/?$/, '/pricing.json')
      fetch(pricingEndpoint)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
          return res.json()
        })
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setPricingTiers(data as PricingTier[])
          }
        })
        .catch(() => {
          // Fallback to built-in tiers
        })
        .finally(() => {
          setIsLoadingTiers(false)
        })
    }
  }, [saasConnectUrl])

  const earlyAccessHref = buildEarlyAccessHref(effectiveConnectUrl, selectedTier)

  const handleManualConnect = async (e: React.FormEvent) => {
    e.preventDefault()
    setConnectError(null)

    if (!tenantIdInput.trim() || !apiKeyInput.trim()) {
      setConnectError('Please enter both your Tenant ID and Subscription Key (API Key).')
      return
    }

    setIsConnecting(true)
    try {
      const res = await fetch('/api/ws/billing/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          tenantId: tenantIdInput.trim(),
          saasApiKey: apiKeyInput.trim(),
          saasSecretKey: secretKeyInput.trim() || undefined,
          saasPlan: selectedTier,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string }
      if (!res.ok || json.success === false) {
        throw new Error(json.error || `Connection failed (HTTP ${res.status})`)
      }
      onConnected?.()
    } catch (err: unknown) {
      setConnectError(err instanceof Error ? err.message : 'Failed to verify subscription keys')
    } finally {
      setIsConnecting(false)
    }
  }

  return (
    <div className={styles.disconnected}>
      <div className={styles.disconnectedHeader}>
        <div className={styles.comingSoonBanner}>
          <span className={styles.comingSoonPill}>Early Access</span>
          <span>
            Bunyaan Managed Cloud is launching soon at{' '}
            <a
              href={MANAGED_BILLING_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.portalLink}
            >
              bunyaan.io
            </a>{' '}
            — Self-Hosted mode is free &amp; unlimited today
          </span>
        </div>

        <h2 className={styles.disconnectedTitle}>Bunyaan Managed Notifications Cloud</h2>
        <p className={styles.disconnectedDescription}>
          Preview upcoming Managed Cloud tiers for zero-setup Soketi WebSockets, Web Push, and
          Telegram/WhatsApp messaging — register your email for early access on bunyaan.io or
          connect existing beta keys below. Self-Hosted mode works out of the box with zero limits.
        </p>
      </div>

      <div className={styles.pricingGrid}>
        {isLoadingTiers ? (
          <p className={styles.loadingText}>Loading subscription tiers...</p>
        ) : (
          pricingTiers.map((tier) => {
            const isSelected = selectedTier === tier.name

            return (
              <div
                key={tier.name}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTier(tier.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedTier(tier.name)
                  }
                }}
                style={{
                  cursor: 'pointer',
                  outline: isSelected ? '2px solid #2563eb' : 'none',
                  position: 'relative',
                }}
                className={`${styles.pricingCard} ${tier.recommended ? styles['pricingCard--recommended'] : ''}`}
              >
                {isSelected && <span className={styles.selectedPill}>Selected</span>}
                {tier.recommended && !isSelected && (
                  <span className={styles.pricingBadge}>Recommended</span>
                )}
                <h3 className={styles.pricingName}>{tier.name}</h3>
                <p className={styles.pricingPrice}>{tier.price}</p>
                <ul className={styles.pricingFeatures}>
                  {tier.features.map((feature) => (
                    <li key={feature} className={styles.pricingFeature}>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })
        )}
      </div>

      <div className={styles.buttonWrapper}>
        <a
          href={earlyAccessHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.connectButton}
          style={{ background: '#2563eb' }}
        >
          {selectedTier === 'Free'
            ? 'Join Early Access Waitlist on bunyaan.io'
            : `Reserve ${selectedTier} Early Access on bunyaan.io`}
        </a>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setShowKeyForm((prev) => !prev)}
        >
          {showKeyForm ? 'Hide Key Form' : 'Have Early Access Keys? Connect Manually'}
        </button>
      </div>

      {showKeyForm && (
        <form className={styles.keyForm} onSubmit={handleManualConnect}>
          <h3 className={styles.keyFormTitle}>Connect Your bunyaan.io Subscription</h3>
          <p className={styles.keyFormSubtitle}>
            Paste the credentials issued after checkout in your bunyaan.io portal.
          </p>

          {connectError && (
            <div className={styles.errorBanner} style={{ marginBottom: '1rem' }}>
              <p>{connectError}</p>
            </div>
          )}

          <div className={styles.keyFormGrid}>
            <label className={styles.keyLabel}>
              <span>Tenant ID</span>
              <input
                type="text"
                value={tenantIdInput}
                onChange={(e) => setTenantIdInput(e.target.value)}
                placeholder="tnt_..."
                className={styles.keyInput}
                required
              />
            </label>
            <label className={styles.keyLabel}>
              <span>Subscription Key (API Key)</span>
              <input
                type="text"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="bn_live_pk_..."
                className={styles.keyInput}
                required
              />
            </label>
            <label className={styles.keyLabel}>
              <span>Subscription Secret Key</span>
              <input
                type="password"
                value={secretKeyInput}
                onChange={(e) => setSecretKeyInput(e.target.value)}
                placeholder="bn_live_sk_..."
                className={styles.keyInput}
              />
            </label>
          </div>

          <div className={styles.keyFormActions}>
            <button
              type="submit"
              className={styles.connectButton}
              disabled={isConnecting}
              style={{ background: '#16a34a' }}
            >
              {isConnecting ? 'Verifying Keys…' : 'Verify & Connect Keys'}
            </button>
          </div>
        </form>
      )}

      <p className={styles.disconnectedFooter}>
        Prefer your own infrastructure? Switch <strong>Delivery Mode</strong> above to{' '}
        <strong>Self-Hosted</strong> to connect your own Soketi &amp; Apprise servers with unlimited
        usage.
      </p>
    </div>
  )
}
