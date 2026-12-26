'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import type {
  ExpressConnectPanelProps,
  ExpressPanelConnectionProps,
  ExpressPaymentProvider,
  ExpressStripeEnvironment,
} from '../utils/expressGateway'
import type { StripeGeoStatus } from '../utils/stripeGeoRules'

const cardStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  padding: '16px',
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  marginBottom: '8px',
}

const infoRowStyle: React.CSSProperties = {
  padding: '10px 14px',
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: '6px',
  fontSize: '13px',
  color: '#475569',
  lineHeight: 1.7,
}

const badgeStyle = (bg: string, color: string): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '2px 10px',
  borderRadius: '9999px',
  background: bg,
  color,
  fontSize: '12px',
  fontWeight: 500,
})

const btnStyle = (bg: string, color: string, border?: string): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '8px 16px',
  background: bg,
  color,
  border: border ?? 'none',
  borderRadius: '6px',
  fontWeight: 600,
  fontSize: '13px',
  cursor: 'pointer',
  textDecoration: 'none',
})

const StripeLogo = () => (
  <svg width="48" height="20" viewBox="0 0 60 26" fill="none" aria-hidden="true">
    <path
      d="M59.64 14.28C59.64 11.38 58.18 9.13 55.47 9.13C52.74 9.13 51.06 11.38 51.06 14.26C51.06 17.7 53.05 19.36 55.85 19.36C57.21 19.36 58.24 19.04 59.01 18.59V16.47C58.24 16.88 57.35 17.12 56.19 17.12C55.06 17.12 54.06 16.71 53.94 15.38H59.61C59.61 15.22 59.64 14.6 59.64 14.28ZM53.92 13.27C53.92 12 54.74 11.44 55.46 11.44C56.17 11.44 56.95 12 56.95 13.27H53.92Z"
      fill="#635BFF"
    />
    <path
      d="M44.8 9.13C43.66 9.13 42.92 9.66 42.52 10.03L42.38 9.3H40.07V22.5L42.67 21.96L42.68 18.61C43.09 18.91 43.69 19.36 44.79 19.36C47.03 19.36 49.07 17.48 49.07 14.22C49.06 11.23 47 9.13 44.8 9.13ZM44.22 16.97C43.5 16.97 43.06 16.71 42.68 16.36L42.67 12.23C43.08 11.83 43.53 11.58 44.22 11.58C45.37 11.58 46.16 12.87 46.16 14.27C46.16 15.71 45.38 16.97 44.22 16.97Z"
      fill="#635BFF"
    />
    <path d="M35.86 8.47L33.25 9.01V6.74L35.86 6.19V8.47Z" fill="#635BFF" />
    <path d="M35.86 9.29H33.25V19.2H35.86V9.29Z" fill="#635BFF" />
    <path
      d="M30.63 10.08L30.46 9.29H28.2V19.2H30.81V12.26C31.41 11.49 32.42 11.63 32.73 11.74V9.29C32.41 9.17 31.23 8.94 30.63 10.08Z"
      fill="#635BFF"
    />
    <path
      d="M25.09 7.08L22.54 7.62L22.53 16.88C22.53 18.3 23.6 19.36 25.02 19.36C25.81 19.36 26.38 19.22 26.7 19.04V16.87C26.39 17 25.08 17.38 25.08 15.96V11.55H26.7V9.29H25.08L25.09 7.08Z"
      fill="#635BFF"
    />
    <path
      d="M17.85 12.09C17.85 11.66 18.21 11.5 18.8 11.5C19.64 11.5 20.7 11.76 21.54 12.22V9.75C20.63 9.39 19.73 9.25 18.8 9.25C16.58 9.25 15.1 10.39 15.1 12.22C15.1 15.07 18.95 14.62 18.95 15.83C18.95 16.33 18.51 16.5 17.89 16.5C16.96 16.5 15.77 16.12 14.84 15.61V18.11C15.86 18.56 16.89 18.75 17.89 18.75C20.17 18.75 21.73 17.64 21.73 15.79C21.72 12.72 17.85 13.27 17.85 12.09Z"
      fill="#635BFF"
    />
  </svg>
)

const MollieLogo = () => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '48px',
      height: '20px',
      borderRadius: '4px',
      background: '#0f172a',
      color: '#fff',
      fontSize: '11px',
      fontWeight: 700,
      letterSpacing: '0.02em',
    }}
  >
    mollie
  </span>
)

const PROVIDER_META: Record<
  ExpressPaymentProvider,
  {
    displayName: string
    accentColor: string
    dashboardName: string
    envKey: string
    envWebhookKey: string
    envPublishableKey?: string
    envConnectClientId: string
    keysUrl: string
    keysLabel: string
    connectCollectionSlug: string
    connectDashboardUrl: string
    getAccountDashboardUrl: (accountId: string, env?: ExpressStripeEnvironment) => string
  }
> = {
  stripe: {
    displayName: 'Stripe',
    accentColor: '#635BFF',
    dashboardName: 'Stripe Dashboard',
    envKey: 'STRIPE_SECRET_KEY',
    envWebhookKey: 'STRIPE_WEBHOOK_SECRET',
    envPublishableKey: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
    envConnectClientId: 'STRIPE_CONNECT_CLIENT_ID',
    keysUrl: 'https://dashboard.stripe.com/apikeys',
    keysLabel: 'stripe.com/apikeys ↗',
    connectCollectionSlug: 'stripe-connected-accounts',
    connectDashboardUrl: 'https://dashboard.stripe.com/connect/accounts/overview',
    getAccountDashboardUrl: (accountId, env) =>
      env === 'test'
        ? `https://dashboard.stripe.com/test/${accountId}`
        : `https://dashboard.stripe.com/${accountId}`,
  },
  mollie: {
    displayName: 'Mollie',
    accentColor: '#0f172a',
    dashboardName: 'Mollie Dashboard',
    envKey: 'MOLLIE_API_KEY',
    envWebhookKey: 'MOLLIE_WEBHOOK_SECRET',
    envConnectClientId: 'MOLLIE_CLIENT_ID',
    keysUrl: 'https://my.mollie.com/dashboard/developers/api-keys',
    keysLabel: 'my.mollie.com/developers ↗',
    connectCollectionSlug: 'mollie-connected-accounts',
    connectDashboardUrl: 'https://my.mollie.com/dashboard',
    getAccountDashboardUrl: () => 'https://my.mollie.com/dashboard',
  },
}

const ProviderLogo: React.FC<{ provider: ExpressPaymentProvider }> = ({ provider }) =>
  provider === 'stripe' ? <StripeLogo /> : <MollieLogo />

const DirectModePanel: React.FC<{
  provider: ExpressPaymentProvider
  directConfigStatus: ExpressConnectPanelProps['directConfigStatus']
}> = ({ provider, directConfigStatus }) => {
  const meta = PROVIDER_META[provider]

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <ProviderLogo provider={provider} />
        <span style={{ fontWeight: 600, fontSize: '15px', color: '#1e293b' }}>
          {meta.displayName} — Direct Mode (.env)
        </span>
        <span style={badgeStyle('#eff6ff', '#1d4ed8')}>Active via .env</span>
      </div>

      <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.6 }}>
        Payments go directly to your own {meta.displayName} account using{' '}
        <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>{meta.envKey}</code> from your
        environment variables (0% platform fee).
      </p>

      <div style={infoRowStyle}>
        <strong>Environment status:</strong>
        <ul style={{ margin: '6px 0 0 0', paddingLeft: '18px', lineHeight: 1.9 }}>
          <li>
            <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>{meta.envKey}</code>:{' '}
            <strong style={{ color: '#10b981' }}>Configured</strong>
          </li>
          {meta.envPublishableKey && (
            <li>
              <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                {meta.envPublishableKey}
              </code>
              :{' '}
              <strong
                style={{ color: directConfigStatus.hasPublishableKey ? '#10b981' : '#d97706' }}
              >
                {directConfigStatus.hasPublishableKey ? 'Configured' : 'Missing in .env'}
              </strong>
            </li>
          )}
          <li>
            <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>{meta.envWebhookKey}</code>:{' '}
            <strong style={{ color: directConfigStatus.hasWebhookSecret ? '#10b981' : '#d97706' }}>
              {directConfigStatus.hasWebhookSecret ? 'Configured' : 'Missing in .env'}
            </strong>
          </li>
        </ul>
      </div>

      <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
        Remove <code style={{ fontFamily: 'monospace' }}>{meta.envKey}</code> from{' '}
        <code style={{ fontFamily: 'monospace' }}>.env</code> to use{' '}
        <strong>{meta.displayName} Express</strong> instead. Get keys at{' '}
        <a
          href={meta.keysUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: meta.accentColor }}
        >
          {meta.keysLabel}
        </a>
        .
      </p>
    </div>
  )
}

const PlatformModePanel: React.FC<{ provider: ExpressPaymentProvider }> = ({ provider }) => {
  const meta = PROVIDER_META[provider]

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <ProviderLogo provider={provider} />
        <span style={{ fontWeight: 600, fontSize: '15px', color: '#1e293b' }}>
          {meta.displayName} Connect — Self-Hosted Marketplace
        </span>
        <span style={badgeStyle('#d1fae5', '#065f46')}>
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#10b981',
              flexShrink: 0,
            }}
          />
          Active
        </span>
      </div>

      <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.6 }}>
        Your self-hosted Connect platform ({' '}
        <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>
          {meta.envConnectClientId}
        </code>{' '}
        ) is active. Frontend sellers connect their accounts and store checkout routes to{' '}
        <strong>Store Merchant</strong> above.
      </p>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <Link
          href={`/admin/collections/${meta.connectCollectionSlug}`}
          style={btnStyle(meta.accentColor, '#fff')}
        >
          View Connected Accounts →
        </Link>
        <Link
          href={meta.connectDashboardUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={btnStyle('#fff', meta.accentColor, `1px solid ${meta.accentColor}`)}
        >
          {meta.dashboardName} ↗
        </Link>
      </div>
    </div>
  )
}

function isSlotLinked(slot: ExpressPanelConnectionProps | null | undefined): boolean {
  if (!slot || !slot.accountId) return false
  return slot.status === 'connected' || slot.status === 'restricted'
}

const ExpressConnectPanel: React.FC<{
  provider: ExpressPaymentProvider
  initialConnection: ExpressPanelConnectionProps | null
  brokerUrl: string
  initialActiveEnvironment?: ExpressStripeEnvironment
  isProduction?: boolean
  isLocalhost?: boolean
  initialEnvironments?: {
    test: ExpressPanelConnectionProps | null
    live: ExpressPanelConnectionProps | null
  }
}> = ({
  provider,
  initialConnection,
  brokerUrl,
  initialActiveEnvironment,
  isProduction = false,
  isLocalhost = false,
  initialEnvironments,
}) => {
  const meta = PROVIDER_META[provider]
  const isStripe = provider === 'stripe'

  const resolvedInitialEnv: ExpressStripeEnvironment =
    initialActiveEnvironment ?? initialConnection?.environment ?? 'test'

  const [activeEnv, setActiveEnv] = useState<ExpressStripeEnvironment>(resolvedInitialEnv)
  const [envSlots, setEnvSlots] = useState<{
    test: ExpressPanelConnectionProps | null
    live: ExpressPanelConnectionProps | null
  }>(() => {
    if (initialEnvironments) return initialEnvironments
    return {
      test: resolvedInitialEnv === 'test' ? initialConnection : null,
      live: resolvedInitialEnv === 'live' ? initialConnection : null,
    }
  })
  const [mollieConnection, setMollieConnection] = useState<ExpressPanelConnectionProps | null>(
    initialConnection,
  )
  const [switchingMode, setSwitchingMode] = useState(false)
  const [pendingOnboardingEnv, setPendingOnboardingEnv] =
    useState<ExpressStripeEnvironment | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null)

  const connection = isStripe ? envSlots[activeEnv] : mollieConnection
  const testSlot = envSlots.test
  const liveSlot = envSlots.live
  const testLinked = isSlotLinked(testSlot)
  const liveLinked = isSlotLinked(liveSlot)
  const anyStripeLinked = testLinked || liveLinked
  const otherEnv: ExpressStripeEnvironment = activeEnv === 'live' ? 'test' : 'live'
  const otherSlot = envSlots[otherEnv]
  const otherLinked = isSlotLinked(otherSlot)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const err = params.get('expressError')
    const ok = params.get('expressSuccess')
    const modeParam = params.get('expressMode')
    if (err) {
      setFeedbackError(err)
    } else if (ok === provider) {
      if (provider === 'stripe' && modeParam === 'test') {
        setFeedbackSuccess(
          'Stripe Express connected in Test Mode. You can safely test checkout and switch to Live Mode whenever you are ready.',
        )
      } else if (provider === 'stripe' && modeParam === 'live') {
        setFeedbackSuccess(
          'Stripe Express is now connected in Live Mode and ready to accept real customer payments.',
        )
      } else {
        setFeedbackSuccess(`${meta.displayName} Express account connected successfully.`)
      }
    }
  }, [provider, meta.displayName])

  const isConnected = connection?.status === 'connected'
  const isRestricted = connection?.status === 'restricted'

  const notifyBannerOfModeChange = (nextMode: ExpressStripeEnvironment, isActive: boolean) => {
    if (typeof window === 'undefined' || !isStripe) return
    window.dispatchEvent(
      new CustomEvent('asaas:stripe-mode-changed', {
        detail: {
          mode: nextMode,
          active: isActive,
          hasLiveConnected: liveLinked || (nextMode === 'live' && isActive),
        },
      }),
    )
  }

  const handleConnect = (targetEnv?: ExpressStripeEnvironment) => {
    if (isStripe) {
      const envToConnect = targetEnv ?? (anyStripeLinked ? activeEnv : 'test')
      window.location.href = `/api/payments/express/stripe/start?mode=${envToConnect}`
      return
    }
    window.location.href = `/api/payments/express/${provider}/start`
  }

  const handleSelectMode = async (targetEnv: ExpressStripeEnvironment) => {
    if (!isStripe || targetEnv === activeEnv || switchingMode) return
    setFeedbackError(null)
    setFeedbackSuccess(null)

    if (targetEnv === 'live' && isLocalhost) {
      setFeedbackError(
        'Live Mode requires a deployed HTTPS site URL. Localhost development always runs in Test Mode.',
      )
      return
    }

    const targetSlot = envSlots[targetEnv]
    if (!isSlotLinked(targetSlot)) {
      setPendingOnboardingEnv(targetEnv)
      return
    }

    setPendingOnboardingEnv(null)
    setSwitchingMode(true)
    try {
      const res = await fetch('/api/payments/express/stripe/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: targetEnv }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        requiresOnboarding?: boolean
        connection?: ExpressPanelConnectionProps
        error?: string
      }

      if (res.status === 409 && json.requiresOnboarding) {
        setPendingOnboardingEnv(targetEnv)
        return
      }

      if (!res.ok) {
        throw new Error(json.error || 'Failed to switch Stripe mode')
      }

      if (json.connection) {
        setEnvSlots((prev) => ({ ...prev, [targetEnv]: json.connection! }))
      }
      setActiveEnv(targetEnv)
      setFeedbackSuccess(
        targetEnv === 'live'
          ? 'Switched to Stripe Live Mode. Your store is now accepting real customer payments.'
          : 'Switched to Stripe Test Mode. Checkout will use Stripe test cards until you switch back to Live Mode.',
      )
      notifyBannerOfModeChange(targetEnv, true)
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : 'Failed to switch Stripe mode')
    } finally {
      setSwitchingMode(false)
    }
  }

  const handleDisconnect = async () => {
    const modeLabel = isStripe ? ` (${activeEnv === 'live' ? 'Live' : 'Test'} Mode)` : ''
    if (!confirm(`Disconnect your ${meta.displayName} Express${modeLabel} account from this store?`)) {
      return
    }
    setDisconnecting(true)
    setFeedbackError(null)
    setFeedbackSuccess(null)
    setPendingOnboardingEnv(null)
    try {
      const res = await fetch(`/api/payments/express/${provider}/disconnect`, {
        method: 'POST',
        ...(isStripe
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mode: activeEnv }),
            }
          : {}),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error || 'Disconnect failed')

      const disconnectedState: ExpressPanelConnectionProps = {
        connected: false,
        status: 'disconnected',
        ...(isStripe ? { environment: activeEnv } : {}),
        accountId: null,
        accountName: null,
        accountEmail: null,
        chargesEnabled: false,
        payoutsEnabled: false,
        paymentsEnabled: false,
      }

      if (isStripe) {
        setEnvSlots((prev) => ({ ...prev, [activeEnv]: disconnectedState }))
        notifyBannerOfModeChange(activeEnv, false)
      } else {
        setMollieConnection(disconnectedState)
      }
      setFeedbackSuccess(`${meta.displayName} Express${modeLabel} account disconnected.`)
    } catch (err: unknown) {
      setFeedbackError(err instanceof Error ? err.message : 'Failed to disconnect')
    } finally {
      setDisconnecting(false)
    }
  }

  const showProdTestWarning =
    isStripe && isProduction && activeEnv === 'test' && (isConnected || isRestricted)

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <ProviderLogo provider={provider} />
        <span style={{ fontWeight: 600, fontSize: '15px', color: '#1e293b' }}>
          {meta.displayName} Express
        </span>
        <span style={badgeStyle('#eff6ff', '#1d4ed8')}>Default</span>
        {isStripe && anyStripeLinked && (
          <span
            style={badgeStyle(
              activeEnv === 'live' ? '#d1fae5' : '#fef3c7',
              activeEnv === 'live' ? '#065f46' : '#92400e',
            )}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: activeEnv === 'live' ? '#10b981' : '#f59e0b',
                flexShrink: 0,
              }}
            />
            {activeEnv === 'live' ? 'Live Mode' : 'Test Mode'}
          </span>
        )}
        <span
          style={badgeStyle(
            isConnected ? '#d1fae5' : isRestricted ? '#fef3c7' : '#f1f5f9',
            isConnected ? '#065f46' : isRestricted ? '#92400e' : '#475569',
          )}
        >
          {isConnected ? 'Connected' : isRestricted ? 'Restricted' : 'Not connected'}
        </span>
      </div>

      {/* ── Production Test Mode Warning Banner ──────────────────────────────── */}
      {showProdTestWarning && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '12px 14px',
            background: '#fffbeb',
            border: '1px solid #f59e0b',
            borderRadius: '6px',
            color: '#92400e',
          }}
        >
          <div style={{ flex: '1 1 260px', fontSize: '13px', lineHeight: 1.5 }}>
            <strong style={{ display: 'block', color: '#78350f', marginBottom: '2px' }}>
              ⚠️ Stripe is running in Test Mode on a production site
            </strong>
            Checkout is currently using test cards and will not accept real customer payments.
          </div>
          <button
            type="button"
            disabled={switchingMode}
            onClick={() =>
              liveLinked ? handleSelectMode('live') : handleConnect('live')
            }
            style={{
              ...btnStyle('#d97706', '#fff'),
              whiteSpace: 'nowrap',
              opacity: switchingMode ? 0.7 : 1,
            }}
          >
            {switchingMode
              ? 'Switching…'
              : liveLinked
                ? 'Switch to Live Mode'
                : 'Go Live (Connect Live Account)'}
          </button>
        </div>
      )}

      {/* ── Stripe Test / Live Segmented Toggle ──────────────────────────────── */}
      {isStripe && anyStripeLinked && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '10px 12px',
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                Stripe Environment
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                {isLocalhost
                  ? 'Localhost always uses Test Mode. Deploy to an HTTPS URL to connect Live Mode.'
                  : 'Switch seamlessly between Test Mode and Live Mode at any time.'}
              </div>
            </div>

            <div
              role="group"
              aria-label="Stripe Express Mode"
              style={{
                display: 'inline-flex',
                padding: '3px',
                background: '#f1f5f9',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                gap: '3px',
              }}
            >
              <button
                type="button"
                disabled={switchingMode}
                aria-pressed={activeEnv === 'test'}
                onClick={() => handleSelectMode('test')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: switchingMode ? 'not-allowed' : 'pointer',
                  background: activeEnv === 'test' ? '#fef3c7' : 'transparent',
                  color: activeEnv === 'test' ? '#92400e' : '#475569',
                  boxShadow:
                    activeEnv === 'test' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: testLinked ? '#f59e0b' : '#cbd5e1',
                  }}
                />
                Test Mode
              </button>

              <button
                type="button"
                disabled={switchingMode || isLocalhost}
                aria-pressed={activeEnv === 'live'}
                title={
                  isLocalhost
                    ? 'Live Mode requires a deployed HTTPS site URL'
                    : liveLinked
                      ? 'Switch immediately to Live Mode'
                      : 'Connect your Live Stripe Express account'
                }
                onClick={() => handleSelectMode('live')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: switchingMode || isLocalhost ? 'not-allowed' : 'pointer',
                  opacity: isLocalhost ? 0.5 : 1,
                  background: activeEnv === 'live' ? '#d1fae5' : 'transparent',
                  color: activeEnv === 'live' ? '#065f46' : '#475569',
                  boxShadow:
                    activeEnv === 'live' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: liveLinked ? '#10b981' : '#cbd5e1',
                  }}
                />
                Live Mode{!liveLinked && !isLocalhost ? ' (Setup)' : ''}
              </button>
            </div>
          </div>

          {pendingOnboardingEnv && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                padding: '10px 12px',
                background: pendingOnboardingEnv === 'live' ? '#f0fdf4' : '#fffbeb',
                border:
                  pendingOnboardingEnv === 'live'
                    ? '1px solid #86efac'
                    : '1px solid #fde68a',
                borderRadius: '6px',
                fontSize: '12px',
                color: pendingOnboardingEnv === 'live' ? '#166534' : '#92400e',
              }}
            >
              <div style={{ flex: '1 1 240px', lineHeight: 1.5 }}>
                {pendingOnboardingEnv === 'live' ? (
                  <>
                    <strong>One-time Live Stripe setup required:</strong> Complete the Live Stripe
                    Express wizard once to accept real payments. Your Test Mode connection stays
                    saved so you can switch back anytime.
                  </>
                ) : (
                  <>
                    <strong>Connect a Stripe Test account:</strong> Complete the quick Test Mode
                    wizard to run safe test transactions without affecting your Live account.
                  </>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleConnect(pendingOnboardingEnv)}
                  style={btnStyle(
                    pendingOnboardingEnv === 'live' ? '#059669' : '#d97706',
                    '#fff',
                  )}
                >
                  {pendingOnboardingEnv === 'live'
                    ? 'Connect Live Stripe Account →'
                    : 'Connect Test Stripe Account →'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingOnboardingEnv(null)}
                  style={btnStyle('#fff', '#475569', '1px solid #cbd5e1')}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.6 }}>
        {isConnected || isRestricted
          ? `Your store is linked via Bunyaan ${meta.displayName} Express (${brokerUrl}). Customer payments route directly to your connected ${meta.displayName} account without placing secret keys in code or .env.`
          : isStripe
            ? `Connect your Stripe Express account directly from the Admin Panel — zero API secrets in open-source code or .env required. Your first connection automatically starts in Test Mode so you can test checkout safely before toggling to Live Mode.`
            : `Connect your ${meta.displayName} Express account directly from the Admin Panel — zero API secrets in open-source code or .env required.`}
      </p>

      {(isConnected || isRestricted) && connection?.accountId && (
        <div style={infoRowStyle}>
          {isStripe && (
            <div>
              <strong>Environment:</strong>{' '}
              {activeEnv === 'live' ? 'Live (Real Payments)' : 'Test (Sandbox)'}
            </div>
          )}
          {connection.accountName && (
            <div>
              <strong>Business:</strong> {connection.accountName}
            </div>
          )}
          <div>
            <strong>Account ID:</strong>{' '}
            <code style={{ fontFamily: 'monospace', fontSize: '12px' }}>
              {connection.accountId}
            </code>
          </div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '4px', flexWrap: 'wrap' }}>
            {provider === 'stripe' ? (
              <>
                <span
                  style={{
                    fontSize: '12px',
                    color: connection.chargesEnabled ? '#10b981' : '#ef4444',
                  }}
                >
                  {connection.chargesEnabled ? '✓' : '✗'} Charges{' '}
                  {connection.chargesEnabled ? 'enabled' : 'disabled'}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    color: connection.payoutsEnabled ? '#10b981' : '#ef4444',
                  }}
                >
                  {connection.payoutsEnabled ? '✓' : '✗'} Payouts{' '}
                  {connection.payoutsEnabled ? 'enabled' : 'disabled'}
                </span>
              </>
            ) : (
              <span
                style={{
                  fontSize: '12px',
                  color: connection.paymentsEnabled ? '#10b981' : '#ef4444',
                }}
              >
                {connection.paymentsEnabled ? '✓' : '✗'} Payments{' '}
                {connection.paymentsEnabled ? 'enabled' : 'disabled'}
              </span>
            )}
          </div>
          {isStripe && otherLinked && otherSlot?.accountId && (
            <div
              style={{
                marginTop: '6px',
                paddingTop: '6px',
                borderTop: '1px solid #f1f5f9',
                fontSize: '12px',
                color: '#64748b',
              }}
            >
              {otherEnv === 'live' ? 'Live' : 'Test'} account also saved (
              <code style={{ fontFamily: 'monospace', fontSize: '11px' }}>
                {otherSlot.accountId}
              </code>
              ) — switch anytime using the toggle above.
            </div>
          )}
        </div>
      )}

      {isRestricted && (
        <div
          style={{
            padding: '8px 12px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '6px',
            fontSize: '13px',
            color: '#92400e',
          }}
        >
          Your {meta.displayName} Express account requires additional verification before accepting
          live charges or payouts.
        </div>
      )}

      {feedbackSuccess && (
        <div
          style={{
            padding: '8px 12px',
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '6px',
            fontSize: '13px',
            color: '#166534',
          }}
        >
          {feedbackSuccess}
        </div>
      )}

      {feedbackError && (
        <div
          style={{
            padding: '8px 12px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '6px',
            fontSize: '13px',
            color: '#991b1b',
          }}
        >
          {feedbackError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {!isConnected && !isRestricted ? (
          <button
            type="button"
            onClick={() => handleConnect(isStripe ? (anyStripeLinked ? activeEnv : 'test') : undefined)}
            style={btnStyle(meta.accentColor, '#fff')}
          >
            {isStripe && anyStripeLinked
              ? `Connect ${meta.displayName} Express (${activeEnv === 'live' ? 'Live' : 'Test'} Mode)`
              : `Connect ${meta.displayName} Express Account`}
          </button>
        ) : (
          <>
            {connection?.accountId && (
              <a
                href={meta.getAccountDashboardUrl(
                  connection.accountId,
                  isStripe ? activeEnv : undefined,
                )}
                target="_blank"
                rel="noopener noreferrer"
                style={btnStyle('#fff', meta.accentColor, `1px solid ${meta.accentColor}`)}
              >
                Open {meta.dashboardName} ↗
              </a>
            )}
            <button
              type="button"
              onClick={() => handleConnect(isStripe ? activeEnv : undefined)}
              style={btnStyle('#fff', '#334155', '1px solid #cbd5e1')}
            >
              Reconnect Account
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              style={{
                ...btnStyle('#fff', '#dc2626', '1px solid #fca5a5'),
                opacity: disconnecting ? 0.6 : 1,
              }}
            >
              {disconnecting ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </>
        )}
      </div>

      {isStripe && (
        <div
          style={{
            padding: '10px 14px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '6px',
            fontSize: '12px',
            color: '#1e3a8a',
            lineHeight: 1.55,
          }}
        >
          <strong>Platform Fee Notice:</strong> Stripe Express applies a{' '}
          <strong>1% Bunyaan platform fee</strong> on top of Stripe&apos;s standard processing fees
          to help support the Asaas open-source project. You can add your own Stripe Direct keys in
          your <code style={{ fontFamily: 'monospace' }}>.env</code> file at any time to bypass this
          fee (0% platform fee).
        </div>
      )}

      <details style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#475569' }}>
          Using your own {meta.displayName} keys? Activate Direct Mode via .env (0% fee)
        </summary>
        <div style={{ marginTop: '8px', ...infoRowStyle }}>
          Add these variables to your <code style={{ fontFamily: 'monospace' }}>.env</code> file
          and restart the server to switch automatically to Direct Mode:
          <ul style={{ margin: '6px 0 0 0', paddingLeft: '18px' }}>
            <li>
              <code style={{ fontFamily: 'monospace' }}>{meta.envKey}</code>
            </li>
            {meta.envPublishableKey && (
              <li>
                <code style={{ fontFamily: 'monospace' }}>{meta.envPublishableKey}</code>
              </li>
            )}
            <li>
              <code style={{ fontFamily: 'monospace' }}>{meta.envWebhookKey}</code>
            </li>
          </ul>
        </div>
      </details>
    </div>
  )
}

const StripeGeoBlockedPanel: React.FC<{ geoStatus: StripeGeoStatus }> = ({ geoStatus }) => {
  const locationLabel =
    geoStatus.countryCode === 'UA' && geoStatus.region
      ? `${geoStatus.countryCode} (${geoStatus.region})`
      : geoStatus.countryCode

  return (
    <div style={{ ...cardStyle, background: '#fef2f2', border: '1px solid #fecaca' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <StripeLogo />
        <span style={{ fontWeight: 600, fontSize: '15px', color: '#7f1d1d' }}>
          Stripe — Unavailable in Your Region
        </span>
        <span style={badgeStyle('#fee2e2', '#991b1b')}>
          Not Supported{locationLabel ? ` (${locationLabel})` : ''}
        </span>
      </div>

      <p style={{ margin: 0, fontSize: '13px', color: '#7f1d1d', lineHeight: 1.6 }}>
        Stripe is not supported in your country or region due to Stripe regulatory and sanctions
        restrictions. Stripe Connect onboarding and Stripe payments are disabled in the Admin Panel.
      </p>

      <p style={{ margin: 0, fontSize: '12px', color: '#991b1b', lineHeight: 1.5 }}>
        You can configure and use alternative payment gateways (such as Bank Transfer, Money
        Transfer, or Cash) from the other tabs above.
      </p>
    </div>
  )
}

export const SharedExpressConnectField: React.FC<ExpressConnectPanelProps> = ({
  provider,
  mode,
  connection,
  directConfigStatus,
  brokerUrl,
  geoStatus,
  activeEnvironment,
  isProduction,
  isLocalhost,
  environments,
}) => {
  if (provider === 'stripe' && geoStatus && !geoStatus.allowed) {
    return <StripeGeoBlockedPanel geoStatus={geoStatus} />
  }
  if (mode === 'direct') {
    return <DirectModePanel provider={provider} directConfigStatus={directConfigStatus} />
  }
  if (mode === 'platform') {
    return <PlatformModePanel provider={provider} />
  }
  return (
    <ExpressConnectPanel
      provider={provider}
      initialConnection={connection}
      brokerUrl={brokerUrl}
      initialActiveEnvironment={activeEnvironment}
      isProduction={isProduction}
      isLocalhost={isLocalhost}
      initialEnvironments={environments}
    />
  )
}
