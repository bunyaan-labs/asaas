'use client'

import React, { useCallback, useEffect, useState } from 'react'

import {
  DEFAULT_SAAS_GATEWAY_URL,
  MANAGED_BILLING_PORTAL_URL,
  MANAGED_PRICING_TIERS,
} from '../../constants/managedPublic'
import type {
  BillingStatusResponse,
  PricingTier,
  SubscriptionActionResponse,
  UsageData,
} from '../../types'
import styles from './NotificationDashboard.module.css'
import { UsageBar } from './UsageBar'

interface ConnectedViewProps {
  /** The stored SaaS API key. */
  apiKey: string
  /** The stored tenant ID. */
  tenantId: string
  /** Synced plan name if already known from NotificationSettings. */
  plan?: string
  /** Synced status if already known from NotificationSettings. */
  status?: string
  /** Override for the SaaS gateway URL. */
  saasGatewayUrl?: string
  /** Called when keys or subscription change and parent settings should re-fetch. */
  onUpdated?: () => void
  /** Called when the user disconnects (clears saved keys). */
  onDisconnect: () => void
}

const TIER_ORDER: Record<string, number> = {
  free: 0,
  starter: 1,
  growth: 2,
  pro: 3,
}

/**
 * Full Managed Cloud billing & quota dashboard shown when connected to `https://bunyaan.io`.
 * Displays live usage, rate-limit status, daily & monthly history, threshold warnings,
 * and in-panel subscribe/upgrade/downgrade/cancel tier controls.
 */
export function ConnectedView({
  apiKey,
  tenantId,
  plan: initialPlan,
  status: initialStatus,
  saasGatewayUrl,
  onUpdated,
  onDisconnect,
}: ConnectedViewProps) {
  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [pendingRedirectUrl, setPendingRedirectUrl] = useState<string | null>(null)
  const [historyTab, setHistoryTab] = useState<'daily' | 'monthly'>('daily')

  // Inline key rotation/edit state
  const [showKeyEditor, setShowKeyEditor] = useState(false)
  const [editTenantId, setEditTenantId] = useState(tenantId)
  const [editApiKey, setEditApiKey] = useState(apiKey)
  const [editSecretKey, setEditSecretKey] = useState('')

  const gatewayBase = (saasGatewayUrl ?? DEFAULT_SAAS_GATEWAY_URL).replace(/\/+$/, '')

  const fetchStatus = useCallback(() => {
    setIsLoading(true)
    setFetchError(null)

    fetch('/api/ws/billing/status', {
      credentials: 'include',
    })
      .then(async (res) => {
        if (res.ok) {
          return (await res.json()) as BillingStatusResponse
        }
        if (res.status === 404) {
          // Fallback directly to gateway /tenant/usage if custom prefix is mounted
          const gwRes = await fetch(`${gatewayBase}/tenant/usage`, {
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'X-Tenant-ID': tenantId,
              'Content-Type': 'application/json',
            },
          })
          if (!gwRes.ok) throw new Error(`Usage fetch failed: ${gwRes.status}`)
          const usage = (await gwRes.json()) as UsageData
          return {
            connected: true,
            mode: 'saas',
            tenantId,
            billingPortalUrl: MANAGED_BILLING_PORTAL_URL,
            gatewayUrl: gatewayBase,
            plan: usage.plan || initialPlan || 'Free',
            status: (usage.status || initialStatus || 'active') as BillingStatusResponse['status'],
            hasSecretKey: false,
            redisBackend: 'memory-fallback',
            usage,
            warnings: usage.warnings || [],
            history: usage.history || { daily: [], monthly: [] },
            tiers: MANAGED_PRICING_TIERS,
          } satisfies BillingStatusResponse
        }
        throw new Error(`Status fetch failed: ${res.status}`)
      })
      .then((data) => {
        setBillingStatus(data)
      })
      .catch((err: unknown) => {
        setFetchError(err instanceof Error ? err.message : 'Failed to load billing status')
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [gatewayBase, apiKey, tenantId, initialPlan, initialStatus])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const handleSubscriptionAction = async (
    action: 'upgrade' | 'downgrade' | 'cancel' | 'resume' | 'portal-session',
    targetPlan?: string,
  ) => {
    if (
      action === 'cancel' &&
      !window.confirm(
        'Cancel your Managed Cloud subscription? Managed WebSocket, Push, Telegram, and WhatsApp delivery will pause.',
      )
    ) {
      return
    }

    setActionBusy(targetPlan ? `${action}:${targetPlan}` : action)
    setActionMessage(null)
    setPendingRedirectUrl(null)

    try {
      const returnUrl = typeof window !== 'undefined' ? window.location.href : undefined
      const res = await fetch('/api/ws/billing/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action, targetPlan, returnUrl }),
      })
      const json = (await res.json().catch(() => ({}))) as SubscriptionActionResponse
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Subscription request failed (${res.status})`)
      }

      if (json.redirectUrl) {
        // Avoid passing 'noopener' in windowFeatures because browsers return null even on success
        const opened = window.open(json.redirectUrl, '_blank')
        if (opened) {
          opened.opener = null
        } else {
          setPendingRedirectUrl(json.redirectUrl)
          setActionMessage('Popup blocked by browser — use the link below to open bunyaan.io.')
        }
        return
      }

      if (json.status) {
        setBillingStatus(json.status)
      } else {
        fetchStatus()
      }
      onUpdated?.()
      setActionMessage(
        action === 'cancel'
          ? 'Subscription canceled.'
          : action === 'resume'
            ? 'Subscription resumed.'
            : `Plan updated to ${json.status?.plan || targetPlan}.`,
      )
    } catch (err: unknown) {
      setActionMessage(
        err instanceof Error ? err.message : 'Could not complete subscription update',
      )
    } finally {
      setActionBusy(null)
    }
  }

  const handleSaveKeys = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionBusy('connect')
    setActionMessage(null)
    try {
      const res = await fetch('/api/ws/billing/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          tenantId: editTenantId.trim(),
          saasApiKey: editApiKey.trim(),
          ...(editSecretKey.trim() ? { saasSecretKey: editSecretKey.trim() } : {}),
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean
        status?: BillingStatusResponse
        error?: string
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Key verification failed (${res.status})`)
      }
      if (json.status) setBillingStatus(json.status)
      setShowKeyEditor(false)
      setEditSecretKey('')
      onUpdated?.()
      setActionMessage('Subscription keys updated and verified.')
    } catch (err: unknown) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to update keys')
    } finally {
      setActionBusy(null)
    }
  }

  const handleDisconnect = () => {
    if (
      !window.confirm(
        'Disconnect from Bunyaan Managed Cloud? Your Subscription Keys will be removed from this CMS.',
      )
    ) {
      return
    }

    fetch('/api/globals/notification-settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        saasApiKey: '',
        saasSecretKey: '',
        tenantId: '',
        saasPlan: 'Free',
        saasStatus: 'unconnected',
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Disconnect failed: ${res.status}`)
        onDisconnect()
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Failed to disconnect'
        // eslint-disable-next-line no-console
        console.error('[notifications] disconnect error:', message)
      })
  }

  const usage = billingStatus?.usage
  const warnings = billingStatus?.warnings || usage?.warnings || []
  const currentPlanName = billingStatus?.plan || initialPlan || 'Free'
  const currentPlanKey = currentPlanName.trim().toLowerCase()
  const currentStatus = billingStatus?.status || (initialStatus as any) || 'active'
  const tiers: PricingTier[] = billingStatus?.tiers?.length
    ? billingStatus.tiers
    : MANAGED_PRICING_TIERS
  const dailyHistory = billingStatus?.history?.daily || []
  const monthlyHistory = billingStatus?.history?.monthly || []

  const maxDailyTotal = Math.max(1, ...dailyHistory.map((d) => d.total))
  const maxMonthlyTotal = Math.max(1, ...monthlyHistory.map((m) => m.total))

  return (
    <div className={styles.connected}>
      {/* ── Header ─────────────────────────────────────────── */}
      <div className={styles.connectedHeader}>
        <div>
          <h2 className={styles.connectedTitle}>Managed Notifications Cloud</h2>
          <p className={styles.connectedMeta}>
            Tenant: <code>{billingStatus?.tenantId || tenantId}</code> • Tier:{' '}
            <strong>{currentPlanName}</strong> • HMAC Signing:{' '}
            <strong>{billingStatus?.hasSecretKey ? 'Verified' : 'Key Recommended'}</strong>
          </p>
        </div>
        <div className={styles.statusPillsRow}>
          <span
            className={`${styles.statusBadge} ${
              currentStatus === 'canceled' || currentStatus === 'past_due'
                ? styles['statusBadge--danger']
                : ''
            }`}
          >
            ● {currentStatus === 'active' ? 'Connected & Active' : currentStatus.toUpperCase()}
          </span>
        </div>
      </div>

      {/* ── Feedback Banner ────────────────────────────────── */}
      {(actionMessage || pendingRedirectUrl) && (
        <div className={styles.handshakeBanner}>
          {actionMessage && <span>{actionMessage}</span>}
          {pendingRedirectUrl && (
            <a
              href={pendingRedirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.portalLink}
              style={{ marginLeft: actionMessage ? '0.5rem' : 0 }}
            >
              Open bunyaan.io in new tab ↗
            </a>
          )}
        </div>
      )}

      {/* ── Quota, Rate Limit & Billing Warnings ───────────── */}
      {warnings.length > 0 && (
        <div className={styles.warningsStack}>
          {warnings.map((w) => (
            <div
              key={w.id}
              className={`${styles.warningAlert} ${
                w.severity === 'critical' ? styles['warningAlert--critical'] : ''
              }`}
            >
              <span>
                {w.severity === 'critical' ? '🚨' : '⚠️'} {w.message}
              </span>
              {(w.channel !== 'billing' || currentStatus === 'past_due') && (
                <button
                  type="button"
                  onClick={() =>
                    handleSubscriptionAction(
                      currentStatus === 'past_due' ? 'portal-session' : 'upgrade',
                      currentStatus === 'past_due'
                        ? undefined
                        : currentPlanKey === 'free'
                          ? 'starter'
                          : 'growth',
                    )
                  }
                  className={styles.warningCta}
                  disabled={Boolean(actionBusy)}
                >
                  {currentStatus === 'past_due' ? 'Fix Billing' : 'Upgrade Plan'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Usage Metrics ──────────────────────────────────── */}
      <div className={styles.usageSection}>
        <div className={styles.usageSectionHeader}>
          <h3 className={styles.usageSectionTitle}>
            Active Tier: <span className={styles.planBadge}>{currentPlanName}</span>
          </h3>
          {usage && (
            <div className={styles.rateLimitBadges}>
              <span className={styles.metaChip}>
                Rate: {(usage.currentMinuteCount || 0).toLocaleString()} /{' '}
                {(usage.rateLimitPerMinute || 60).toLocaleString()} req/min
              </span>
              <span className={styles.metaChip}>
                Throttled: {(usage.throttledCount || 0).toLocaleString()}
              </span>
              <button
                type="button"
                onClick={fetchStatus}
                className={styles.refreshLink}
                disabled={isLoading}
              >
                {isLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          )}
        </div>

        {isLoading && !usage && (
          <p className={styles.loadingText}>Loading usage &amp; quota data…</p>
        )}

        {fetchError && (
          <div className={styles.errorBanner}>
            <p>{fetchError}</p>
            <button type="button" onClick={fetchStatus} className={styles.retryButton}>
              Retry
            </button>
          </div>
        )}

        {usage && (
          <div className={styles.usageBars}>
            <UsageBar
              label="WebSocket Events (Managed Soketi)"
              current={usage.websocketCount}
              limit={usage.websocketLimit}
            />
            <UsageBar
              label="Web Push Notifications"
              current={usage.pushCount}
              limit={usage.pushLimit}
            />
            <UsageBar
              label="Telegram Messages (Zero-Setup Bot / Apprise)"
              current={usage.telegramCount ?? 0}
              limit={usage.telegramLimit ?? 500}
            />
            {(usage.whatsappLimit ?? 0) > 0 || (usage.whatsappCount ?? 0) > 0 ? (
              <UsageBar
                label="WhatsApp Business Messages"
                current={usage.whatsappCount ?? 0}
                limit={usage.whatsappLimit ?? 0}
              />
            ) : (
              <p className={styles.channelHint}>
                WhatsApp Business notifications unlock on Starter ($15/mo), Growth ($49/mo), and Pro
                ($129/mo).
              </p>
            )}
            {typeof usage.emailCount === 'number' &&
              typeof usage.emailLimit === 'number' &&
              usage.emailLimit > 0 && (
                <UsageBar
                  label="Transactional Emails"
                  current={usage.emailCount}
                  limit={usage.emailLimit}
                />
              )}
            {typeof usage.smsCount === 'number' &&
              typeof usage.smsLimit === 'number' &&
              usage.smsLimit > 0 && (
                <UsageBar label="SMS Messages" current={usage.smsCount} limit={usage.smsLimit} />
              )}
            <p className={styles.channelHint}>
              BYO Email (SMTP / Resend) &amp; SMS (Twilio / Telnyx) can be configured under
              Self-Hosted mode with zero platform fee. Managed Email &amp; SMS reselling will
              launch in Phase 2.
            </p>
          </div>
        )}
      </div>

      {/* ── Usage History (Daily / Monthly) ────────────────── */}
      <div className={styles.usageSection}>
        <div className={styles.usageSectionHeader}>
          <h3 className={styles.usageSectionTitle}>Usage History</h3>
          <div className={styles.tabGroup}>
            <button
              type="button"
              className={`${styles.tabButton} ${historyTab === 'daily' ? styles['tabButton--active'] : ''}`}
              onClick={() => setHistoryTab('daily')}
            >
              Daily (14d)
            </button>
            <button
              type="button"
              className={`${styles.tabButton} ${historyTab === 'monthly' ? styles['tabButton--active'] : ''}`}
              onClick={() => setHistoryTab('monthly')}
            >
              Monthly (6m)
            </button>
          </div>
        </div>

        {historyTab === 'daily' ? (
          <div className={styles.historyTableWrapper}>
            <table className={styles.historyTable}>
              <thead>
                <tr>
                  <th>Date (UTC)</th>
                  <th>WebSockets</th>
                  <th>Web Push</th>
                  <th>Telegram</th>
                  <th>WhatsApp</th>
                  <th>Volume</th>
                </tr>
              </thead>
              <tbody>
                {dailyHistory
                  .slice()
                  .reverse()
                  .slice(0, 7)
                  .map((row) => (
                    <tr key={row.date}>
                      <td>{row.date}</td>
                      <td>{row.websocket.toLocaleString()}</td>
                      <td>{row.push.toLocaleString()}</td>
                      <td>{row.telegram.toLocaleString()}</td>
                      <td>{row.whatsapp.toLocaleString()}</td>
                      <td>
                        <div className={styles.miniBarTrack}>
                          <div
                            className={styles.miniBarFill}
                            style={{ width: `${Math.round((row.total / maxDailyTotal) * 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.historyTableWrapper}>
            <table className={styles.historyTable}>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>WebSockets</th>
                  <th>Web Push</th>
                  <th>Telegram</th>
                  <th>WhatsApp</th>
                  <th>Volume</th>
                </tr>
              </thead>
              <tbody>
                {monthlyHistory
                  .slice()
                  .reverse()
                  .map((row) => (
                    <tr key={row.month}>
                      <td>{row.month}</td>
                      <td>{row.websocket.toLocaleString()}</td>
                      <td>{row.push.toLocaleString()}</td>
                      <td>{row.telegram.toLocaleString()}</td>
                      <td>{row.whatsapp.toLocaleString()}</td>
                      <td>
                        <div className={styles.miniBarTrack}>
                          <div
                            className={styles.miniBarFill}
                            style={{ width: `${Math.round((row.total / maxMonthlyTotal) * 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── In-Panel Plan Upgrade / Downgrade / Cancel ─────── */}
      <div className={styles.usageSection}>
        <div className={styles.usageSectionHeader}>
          <h3 className={styles.usageSectionTitle}>Manage Subscription Tier</h3>
          <span className={styles.channelHint}>
            Upgrade, downgrade, or cancel directly — synced with{' '}
            <a
              href={billingStatus?.billingPortalUrl || MANAGED_BILLING_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.portalLink}
            >
              bunyaan.io
            </a>
          </span>
        </div>

        <div className={styles.compactTierGrid}>
          {tiers.map((tier) => {
            const tierSlug = (tier.id || tier.name).toLowerCase()
            const isCurrent = tierSlug === currentPlanKey && currentStatus !== 'canceled'
            const targetRank = TIER_ORDER[tierSlug] ?? 0
            const currentRank = TIER_ORDER[currentPlanKey] ?? 0
            const isUpgrade = currentStatus === 'canceled' || targetRank > currentRank
            const actionKind = isUpgrade ? 'upgrade' : 'downgrade'

            return (
              <div
                key={tier.name}
                className={`${styles.compactTierCard} ${isCurrent ? styles['compactTierCard--current'] : ''}`}
              >
                <div className={styles.compactTierTop}>
                  <strong>{tier.name}</strong>
                  <span>{tier.price}</span>
                </div>
                <p className={styles.compactTierSummary}>{tier.features[0]}</p>
                {isCurrent ? (
                  <span className={styles.currentTierPill}>Current Plan</span>
                ) : (
                  <button
                    type="button"
                    className={isUpgrade ? styles.tierUpgradeBtn : styles.tierDowngradeBtn}
                    disabled={Boolean(actionBusy)}
                    onClick={() => handleSubscriptionAction(actionKind, tierSlug)}
                  >
                    {actionBusy === `${actionKind}:${tierSlug}`
                      ? 'Updating…'
                      : isUpgrade
                        ? currentStatus === 'canceled'
                          ? `Subscribe (${tier.name})`
                          : `Upgrade to ${tier.name}`
                        : `Downgrade to ${tier.name}`}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Update Keys Form (Collapsible) ─────────────────── */}
      {showKeyEditor && (
        <form className={styles.keyForm} onSubmit={handleSaveKeys}>
          <h3 className={styles.keyFormTitle}>Update Subscription Keys</h3>
          <div className={styles.keyFormGrid}>
            <label className={styles.keyLabel}>
              <span>Tenant ID</span>
              <input
                type="text"
                value={editTenantId}
                onChange={(e) => setEditTenantId(e.target.value)}
                className={styles.keyInput}
                required
              />
            </label>
            <label className={styles.keyLabel}>
              <span>Subscription Key (API Key)</span>
              <input
                type="text"
                value={editApiKey}
                onChange={(e) => setEditApiKey(e.target.value)}
                className={styles.keyInput}
                required
              />
            </label>
            <label className={styles.keyLabel}>
              <span>New Subscription Secret Key (Optional)</span>
              <input
                type="password"
                value={editSecretKey}
                onChange={(e) => setEditSecretKey(e.target.value)}
                placeholder="Leave blank to keep existing secret key"
                className={styles.keyInput}
              />
            </label>
          </div>
          <div className={styles.keyFormActions}>
            <button
              type="submit"
              className={styles.billingButton}
              disabled={actionBusy === 'connect'}
            >
              {actionBusy === 'connect' ? 'Saving…' : 'Save & Verify Keys'}
            </button>
          </div>
        </form>
      )}

      {/* ── Actions ────────────────────────────────────────── */}
      <div className={styles.connectedActions}>
        <button
          type="button"
          className={styles.billingButton}
          onClick={() => handleSubscriptionAction('portal-session')}
          disabled={Boolean(actionBusy)}
        >
          {actionBusy === 'portal-session' ? 'Opening…' : 'Open Billing Portal'}
        </button>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setShowKeyEditor((prev) => !prev)}
        >
          {showKeyEditor ? 'Close Key Editor' : 'Update Keys'}
        </button>

        {currentStatus === 'canceled' ? (
          <button
            type="button"
            className={styles.tierUpgradeBtn}
            onClick={() => handleSubscriptionAction('resume')}
            disabled={Boolean(actionBusy)}
          >
            {actionBusy === 'resume' ? 'Resuming…' : 'Resume Subscription'}
          </button>
        ) : (
          <button
            type="button"
            className={styles.disconnectButton}
            onClick={() => handleSubscriptionAction('cancel')}
            disabled={Boolean(actionBusy)}
          >
            {actionBusy === 'cancel' ? 'Canceling…' : 'Cancel Subscription'}
          </button>
        )}

        <button
          type="button"
          className={styles.disconnectButton}
          onClick={handleDisconnect}
          disabled={Boolean(actionBusy)}
        >
          Disconnect Keys
        </button>
      </div>
    </div>
  )
}
