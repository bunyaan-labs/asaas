'use client'

import React, { useEffect, useState } from 'react'
import { useSiteLive } from '../../client/hooks/useSiteLive'
import { getMultisitesTranslations } from '../../i18n'
import { DashboardHomeLink } from '../components/DashboardHomeLink'
import { LiveConnectionPill } from '../components/LiveConnectionPill'
import { LiveTickerValue } from '../components/LiveTickerValue'
import { SecurityScoreGauge } from '../components/SecurityScoreGauge'
import { SiteStatusBadge } from '../components/SiteStatusBadge'
import { SiteThumbnail } from '../components/SiteThumbnail'
import { SsoLaunchButton } from '../components/SsoLaunchButton'
import { extractSiteIdFromPathname } from './siteRouteParams'
import { useMultisitesBreadcrumb } from './useMultisitesBreadcrumb'
import { useSafePayloadRoutes } from './useSafePayloadRoutes'
import { useMultisitesDateFormat } from '../hooks/useMultisitesDateFormat'

export interface SiteDetailViewClientProps {
  siteIdOrDocId: string
  locale?: string
}

type SiteTab = 'overview' | 'health' | 'versions' | 'security' | 'events' | 'audit'

export const SiteDetailViewClient: React.FC<SiteDetailViewClientProps> = ({
  siteIdOrDocId,
  locale,
}) => {
  const t = getMultisitesTranslations(locale)
  const isRtl = locale?.toLowerCase().startsWith('ar')
  const { adminRoute, apiRoute } = useSafePayloadRoutes()
  const { formatDateTime } = useMultisitesDateFormat(locale)
  const [resolvedSiteId, setResolvedSiteId] = useState<string>(() =>
    (siteIdOrDocId || '').trim(),
  )

  useEffect(() => {
    const trimmed = (siteIdOrDocId || '').trim()
    if (trimmed) {
      setResolvedSiteId(trimmed)
      return
    }
    if (typeof window !== 'undefined' && window.location?.pathname) {
      const fromPath = extractSiteIdFromPathname(window.location.pathname)
      if (fromPath) {
        setResolvedSiteId(fromPath)
      }
    }
  }, [siteIdOrDocId])

  const {
    site,
    siteEvents,
    siteIncidents,
    healthHistory,
    auditLogs,
    loading,
    refreshing,
    connectionMode,
    changedKeys,
    presenceMembers,
    refreshSite,
  } = useSiteLive({ siteIdOrDocId: resolvedSiteId, apiBase: apiRoute })

  const [activeTab, setActiveTab] = useState<SiteTab>('overview')
  const [copiedSiteId, setCopiedSiteId] = useState(false)
  const [thumbRefreshNonce, setThumbRefreshNonce] = useState(0)

  const handleRefreshAll = async () => {
    setThumbRefreshNonce((n) => n + 1)
    await refreshSite()
  }

  const handleCopySiteId = async (value: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
        setCopiedSiteId(true)
        setTimeout(() => setCopiedSiteId(false), 1800)
      }
    } catch {
      // Ignore clipboard failure
    }
  }

  const hubHref = `${adminRoute}/multisites`
  const settingsHref = `${adminRoute}/globals/notification-settings`

  useMultisitesBreadcrumb([
    { label: t.nav.dashboard, url: hubHref },
    { label: site?.name || resolvedSiteId || t.nav.sites },
  ])

  if (loading && !site) {
    return (
      <div className="multisites-page gutter--left gutter--right" dir={isRtl ? 'rtl' : 'ltr'}>
        {t.common.loading}
      </div>
    )
  }

  if (!site) {
    return (
      <div className="multisites-page gutter--left gutter--right" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="multisites-title-row">
          <DashboardHomeLink adminRoute={adminRoute} locale={locale} />
          <a href={hubHref} className="btn btn--style-secondary btn--size-small">
            ← {t.siteDetail.backToFleet}
          </a>
        </div>
        <div className="multisites-card" style={{ marginTop: '1rem' }}>
          {t.common.siteNotFound}: {resolvedSiteId}
        </div>
      </div>
    )
  }

  const metrics = site.latestSummary?.metrics ?? {}
  const envLabel =
    (t.environments as Record<string, string>)[site.environment] ?? site.environment

  return (
    <div className="multisites-page gutter--left gutter--right" dir={isRtl ? 'rtl' : 'ltr'}>
      <div style={{ marginBottom: '0.75rem' }}>
        <a href={hubHref} style={{ fontSize: '0.85rem' }}>
          ← {t.siteDetail.backToFleet}
        </a>
      </div>

      <div className="multisites-header">
        <div className="multisites-title-group">
          <div className="multisites-title-row">
            <DashboardHomeLink adminRoute={adminRoute} locale={locale} />
            <h1 className="multisites-title">{site.name}</h1>
            <SiteStatusBadge status={site.status} locale={locale} />
            <SecurityScoreGauge score={site.securityScore} openIssues={site.openIncidents ?? 0} />
          </div>
          <div
            className="multisites-subtitle"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}
          >
            <span>
              {site.url} · {envLabel} · ID: <code>{site.siteId}</code>
            </span>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              onClick={() => void handleCopySiteId(site.siteId)}
              style={{
                padding: '0.15rem 0.5rem',
                minHeight: 'unset',
                fontSize: '0.75rem',
                lineHeight: 1.3,
                margin: 0,
              }}
              title={t.common.copySiteId}
            >
              {copiedSiteId ? t.common.copied : t.common.copy}
            </button>
          </div>
        </div>

        <div className="multisites-actions-row">
          <LiveConnectionPill
            mode={connectionMode}
            presenceMembers={presenceMembers}
            locale={locale}
            settingsHref={settingsHref}
          />
          {site.ssoEnabled !== false ? (
            <SsoLaunchButton siteIdOrDocId={site.id} locale={locale} apiBase={apiRoute} />
          ) : null}
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            disabled={refreshing}
            onClick={() => void handleRefreshAll()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              opacity: refreshing ? 0.75 : 1,
              transition: 'opacity 0.2s ease',
            }}
          >
            <span
              aria-hidden="true"
              className={refreshing ? 'multisites-spin-icon' : undefined}
              style={{ display: 'inline-flex', lineHeight: 1 }}
            >
              ↻
            </span>
            <span>{refreshing ? t.dashboard.refreshingThumb : t.common.refresh}</span>
          </button>
        </div>
      </div>

      <div className="multisites-tabs" role="tablist">
        {(
          [
            ['overview', t.siteDetail.tabOverview],
            ['health', t.siteDetail.tabHealth],
            ['versions', t.siteDetail.tabVersions],
            ['security', t.siteDetail.tabSecurity],
            ['events', t.siteDetail.tabEvents],
            ['audit', t.siteDetail.tabAudit],
          ] as Array<[SiteTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={`multisites-tab-btn ${activeTab === key ? 'multisites-tab-btn--active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '1rem',
            alignItems: 'start',
          }}
        >
          <div className="multisites-card" style={{ padding: '0.75rem' }}>
            <SiteThumbnail
              siteIdOrDocId={site.id}
              siteName={site.name}
              siteUrl={site.url}
              status={site.status}
              thumbnailUrl={site.thumbnailUrl}
              size="detail"
              locale={locale}
              apiBase={apiRoute}
              refreshNonce={thumbRefreshNonce}
            />
          </div>

          <div className="multisites-kpi-grid" style={{ marginBottom: 0 }}>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.ordersLabel}</div>
              <div className="multisites-kpi-value">
                <LiveTickerValue
                  isHighlighted={Boolean(changedKeys[`site:${site.siteId}`])}
                  value={metrics.ecommerce?.orders24h ?? metrics.orders24h ?? 0}
                />
              </div>
              {Number(metrics.ecommerce?.pendingOrders ?? 0) > 0 ? (
                <div style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600)' }}>
                  {metrics.ecommerce.pendingOrders} {t.dashboard.pendingLabel}
                </div>
              ) : null}
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.revenueLabel}</div>
              <div className="multisites-kpi-value" style={{ fontSize: '1.25rem' }}>
                {metrics.ecommerce?.revenue24h && typeof metrics.ecommerce.revenue24h === 'object'
                  ? Object.entries(metrics.ecommerce.revenue24h as Record<string, number>)
                      .map(([c, v]) => `${c} ${Number(v).toLocaleString()}`)
                      .join(' · ') || '0'
                  : '0'}
              </div>
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.refundsLabel}</div>
              <div
                className="multisites-kpi-value"
                style={{
                  color:
                    Number(metrics.ecommerce?.openRefunds ?? 0) > 0
                      ? 'var(--theme-warning-500)'
                      : undefined,
                }}
              >
                {metrics.ecommerce?.openRefunds ?? 0}
              </div>
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.bookingsLabel}</div>
              <div className="multisites-kpi-value">
                {metrics.reservations?.bookingsToday ?? 0}
              </div>
              {Number(metrics.reservations?.pendingBookings ?? 0) > 0 ? (
                <div style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600)' }}>
                  {metrics.reservations.pendingBookings} {t.dashboard.pendingLabel}
                </div>
              ) : null}
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.messagesLabel}</div>
              <div className="multisites-kpi-value">
                {metrics.content?.unreadContacts ?? 0}
              </div>
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.dashboard.kpiActiveVisitors}</div>
              <div className="multisites-kpi-value">
                <LiveTickerValue
                  isHighlighted={Boolean(changedKeys.activeVisitors)}
                  value={metrics.analytics?.activeVisitors ?? metrics.activeVisitors ?? 0}
                />
              </div>
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.common.latency}</div>
              <div className="multisites-kpi-value">
                {site.lastLatencyMs ? `${site.lastLatencyMs}ms` : '—'}
              </div>
            </div>
            <div className="multisites-card">
              <div className="multisites-kpi-label">{t.common.ssl}</div>
              <div className="multisites-kpi-value">
                {typeof site.sslDaysRemaining === 'number'
                  ? `${site.sslDaysRemaining} ${t.siteDetail.sslDaysLeft}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'health' ? (
        <div className="multisites-table-wrap">
          <table className="multisites-table">
            <thead>
              <tr>
                <th>{t.common.time}</th>
                <th>{t.common.source}</th>
                <th>{t.common.status}</th>
                <th>{t.common.latency}</th>
                <th>{t.common.dbOk}</th>
                <th>{t.common.memoryRss}</th>
              </tr>
            </thead>
            <tbody>
              {healthHistory.map((h) => (
                <tr key={h.id}>
                  <td>{h.checkedAt ? formatDateTime(h.checkedAt) : '—'}</td>
                  <td>{h.source}</td>
                  <td>
                    <SiteStatusBadge status={h.status} locale={locale} />
                  </td>
                  <td>{h.latencyMs ? `${h.latencyMs}ms` : '—'}</td>
                  <td>{h.dbOk ? '✓' : '✗'}</td>
                  <td>{h.memoryRssMb ? `${h.memoryRssMb} MB` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'versions' ? (
        <div className="multisites-card">
          <pre style={{ margin: 0, overflowX: 'auto', fontSize: '0.82rem' }}>
            {JSON.stringify(site.installedVersions ?? {}, null, 2)}
          </pre>
        </div>
      ) : null}

      {activeTab === 'security' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {siteIncidents.length === 0 ? (
            <div className="multisites-card">{t.security.noIncidents}</div>
          ) : (
            siteIncidents.map((inc) => (
              <div key={inc.id} className="multisites-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <strong>{inc.title}</strong>
                  <span className="multisites-pill">
                    {(t.severity as Record<string, string>)[inc.severity] ?? inc.severity}
                  </span>
                </div>
                <p style={{ marginBottom: '0.25rem', fontSize: '0.875rem' }}>{inc.description}</p>
                {inc.recommendation ? (
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--theme-elevation-600)' }}>
                    {inc.recommendation}
                  </p>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {activeTab === 'events' ? (
        <div className="multisites-table-wrap">
          <table className="multisites-table">
            <thead>
              <tr>
                <th>{t.common.time}</th>
                <th>{t.common.category}</th>
                <th>{t.common.title}</th>
                <th>{t.common.severity}</th>
              </tr>
            </thead>
            <tbody>
              {siteEvents.map((ev) => (
                <tr key={ev.id}>
                  <td>{ev.occurredAt ? formatDateTime(ev.occurredAt) : '—'}</td>
                  <td>{(t.categories as Record<string, string>)[ev.category] ?? ev.category}</td>
                  <td>{ev.title}</td>
                  <td>{(t.severity as Record<string, string>)[ev.severity] ?? ev.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'audit' ? (
        <div className="multisites-table-wrap">
          <table className="multisites-table">
            <thead>
              <tr>
                <th>{t.common.time}</th>
                <th>{t.common.actor}</th>
                <th>{t.common.action}</th>
                <th>{t.common.result}</th>
                <th>{t.common.duration}</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>{log.executedAt ? formatDateTime(log.executedAt) : '—'}</td>
                  <td>{log.actorEmail || '—'}</td>
                  <td>{log.action}</td>
                  <td>{log.result}</td>
                  <td>{log.durationMs ? `${log.durationMs}ms` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
