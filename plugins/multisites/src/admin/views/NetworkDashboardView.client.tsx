'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  useMultisitesLive,
  type LiveSnapshotData,
  type ManagedSiteSummaryItem,
} from '../../client/hooks/useMultisitesLive'
import { getMultisitesTranslations } from '../../i18n'
import { ConnectRealtimeCloudBanner } from '../components/ConnectRealtimeCloudBanner'
import { DashboardHomeLink } from '../components/DashboardHomeLink'
import { LiveConnectionPill } from '../components/LiveConnectionPill'
import { LiveTickerValue } from '../components/LiveTickerValue'
import { SecurityScoreGauge } from '../components/SecurityScoreGauge'
import { SiteStatusBadge } from '../components/SiteStatusBadge'
import { SiteThumbnail } from '../components/SiteThumbnail'
import { SsoLaunchButton } from '../components/SsoLaunchButton'
import { buildPageNumbers, matchesSiteQuery, paginateItems } from './siteListUtils'
import { useMultisitesBreadcrumb } from './useMultisitesBreadcrumb'
import { useSafePayloadRoutes } from './useSafePayloadRoutes'

export interface NetworkDashboardViewClientProps {
  locale?: string
  initialSnapshot?: LiveSnapshotData | null
}

function formatRevenueMap(rev: unknown): string {
  if (!rev || typeof rev !== 'object' || Array.isArray(rev)) return '0'
  const formatted = Object.entries(rev as Record<string, unknown>)
    .map(([currency, amount]) => {
      const n = Number(amount)
      return Number.isFinite(n) ? `${currency} ${n.toLocaleString()}` : null
    })
    .filter(Boolean)
    .join(' · ')
  return formatted || '0'
}

function extractSiteActivitySummary(
  site: ManagedSiteSummaryItem,
  recentEvents: Array<Record<string, any>>,
) {
  const metrics = (site.latestSummary?.metrics ?? {}) as Record<string, any>
  const ecommerce = (metrics.ecommerce ?? {}) as Record<string, any>
  const reservations = (metrics.reservations ?? {}) as Record<string, any>
  const content = (metrics.content ?? {}) as Record<string, any>
  const analytics = (metrics.analytics ?? {}) as Record<string, any>

  const orders24h = Number(ecommerce.orders24h ?? metrics.orders24h ?? 0)
  const pendingOrders = Number(ecommerce.pendingOrders ?? 0)
  const openRefunds = Number(ecommerce.openRefunds ?? 0)
  const failedTransactions24h = Number(ecommerce.failedTransactions24h ?? 0)
  const revenueSummary = formatRevenueMap(ecommerce.revenue24h)
  const bookingsToday = Number(reservations.bookingsToday ?? 0)
  const pendingBookings = Number(reservations.pendingBookings ?? 0)
  const unreadContacts = Number(content.unreadContacts ?? 0)
  const pendingReviews = Number(content.pendingReviews ?? 0)
  const activeVisitors = Number(analytics.activeVisitors ?? metrics.activeVisitors ?? 0)

  const latestEvent = recentEvents.find((ev) => {
    const evSiteObj = typeof ev?.site === 'object' && ev.site ? ev.site : null
    const evSiteDocId = evSiteObj?.id ?? (typeof ev?.site !== 'object' ? ev?.site : null)
    const evSiteSlug = evSiteObj?.siteId ?? ev?.siteId
    return (
      (evSiteDocId !== undefined &&
        evSiteDocId !== null &&
        String(evSiteDocId) === String(site.id)) ||
      (Boolean(evSiteSlug) && String(evSiteSlug) === String(site.siteId))
    )
  })

  return {
    orders24h,
    pendingOrders,
    openRefunds,
    failedTransactions24h,
    revenueSummary,
    bookingsToday,
    pendingBookings,
    unreadContacts,
    pendingReviews,
    activeVisitors,
    latestEvent: latestEvent ?? null,
  }
}

export const NetworkDashboardViewClient: React.FC<NetworkDashboardViewClientProps> = ({
  locale,
  initialSnapshot,
}) => {
  const t = getMultisitesTranslations(locale)
  const isRtl = locale?.toLowerCase().startsWith('ar')
  const { adminRoute, apiRoute } = useSafePayloadRoutes()

  useMultisitesBreadcrumb([{ label: t.nav.dashboard }])

  const {
    snapshot,
    loading,
    refreshing,
    error,
    connectionMode,
    changedKeys,
    presenceMembers,
    refreshNow,
  } = useMultisitesLive({
    apiBase: apiRoute,
    initialSnapshot,
    redirectOnAuthError: true,
    loginPath: `${adminRoute}/login`,
  })

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
  const [search, setSearch] = useState('')
  const [envFilter, setEnvFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [thumbRefreshMap, setThumbRefreshMap] = useState<Record<string, number>>({})

  const sites = snapshot?.sites ?? []
  const recentEvents = snapshot?.recentEvents ?? []
  const totals = snapshot?.fleetTotals

  const clientGroups = useMemo(() => {
    const set = new Set<string>()
    for (const s of sites) {
      if (s.clientGroup) set.add(s.clientGroup)
    }
    return Array.from(set).sort()
  }, [sites])

  const filteredSites = useMemo(() => {
    return sites.filter((s) => {
      if (envFilter !== 'all' && s.environment !== envFilter) return false
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      if (groupFilter !== 'all' && s.clientGroup !== groupFilter) return false
      return matchesSiteQuery(s, search)
    })
  }, [sites, search, envFilter, statusFilter, groupFilter])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, envFilter, statusFilter, groupFilter, pageSize])

  const pagination = useMemo(
    () => paginateItems(filteredSites, currentPage, pageSize),
    [filteredSites, currentPage, pageSize],
  )

  const pageNumbers = useMemo(
    () => buildPageNumbers(pagination.page, pagination.totalPages),
    [pagination.page, pagination.totalPages],
  )

  const refreshSiteThumbnail = (siteId: string | number) => {
    const key = String(siteId)
    setThumbRefreshMap((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1,
    }))
  }

  const refreshVisibleThumbnails = () => {
    setThumbRefreshMap((prev) => {
      const next = { ...prev }
      for (const s of pagination.items) {
        const key = String(s.id)
        next[key] = (next[key] ?? 0) + 1
      }
      return next
    })
  }

  const revenueDisplay = formatRevenueMap(totals?.revenue24h)
  const settingsHref = `${adminRoute}/globals/notification-settings`

  return (
    <div
      className="multisites-page gutter--left gutter--right"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="multisites-header">
        <div className="multisites-title-group">
          <div className="multisites-title-row">
            <DashboardHomeLink adminRoute={adminRoute} locale={locale} />
            <h1 className="multisites-title">{t.dashboard.title}</h1>
          </div>
          <p className="multisites-subtitle">{t.dashboard.subtitle}</p>
        </div>

        <div className="multisites-actions-row">
          <LiveConnectionPill
            mode={connectionMode}
            presenceMembers={presenceMembers}
            locale={locale}
            settingsHref={settingsHref}
          />
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              refreshVisibleThumbnails()
              void refreshNow()
            }}
            className="btn btn--style-secondary btn--size-small"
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
            <span>{refreshing ? t.dashboard.refreshingThumb : t.dashboard.refreshAll}</span>
          </button>
          <a
            href={`${adminRoute}/collections/multisites-sites/create`}
            className="btn btn--style-primary btn--size-small"
          >
            + {t.dashboard.addSite}
          </a>
        </div>
      </div>

      <ConnectRealtimeCloudBanner
        visible={Boolean(snapshot && !snapshot.realtimeCloudActive)}
        locale={locale}
        settingsHref={settingsHref}
      />

      {error ? (
        <div
          className="multisites-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'var(--theme-error-500)',
            color: 'var(--theme-error-500)',
          }}
        >
          {error}
        </div>
      ) : null}

      {/* Live KPI Bar */}
      <div className="multisites-kpi-grid">
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiSitesOnline}</div>
          <div className="multisites-kpi-value">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.online)}
              value={`${totals?.online ?? 0} / ${totals?.totalSites ?? 0}`}
            />
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiCombinedOrders}</div>
          <div className="multisites-kpi-value">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.orders24h)}
              value={totals?.orders24h ?? 0}
            />
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiCombinedRevenue}</div>
          <div className="multisites-kpi-value">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.revenue24h)}
              value={revenueDisplay}
            />
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiUnreadMessages}</div>
          <div className="multisites-kpi-value">{totals?.unreadContacts ?? 0}</div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiPendingBookings}</div>
          <div className="multisites-kpi-value">{totals?.pendingBookings ?? 0}</div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiOpenRefunds}</div>
          <div
            className="multisites-kpi-value"
            style={{
              color: (totals?.openRefunds ?? 0) > 0 ? 'var(--theme-warning-500)' : undefined,
            }}
          >
            {totals?.openRefunds ?? 0}
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiActiveVisitors}</div>
          <div className="multisites-kpi-value">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.activeVisitors)}
              value={totals?.activeVisitors ?? 0}
            />
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.dashboard.kpiOpenIncidents}</div>
          <div
            className="multisites-kpi-value"
            style={{
              color: (totals?.openIncidents ?? 0) > 0 ? 'var(--theme-error-500)' : undefined,
            }}
          >
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.openIncidents)}
              value={totals?.openIncidents ?? 0}
            />
          </div>
        </div>
      </div>

      {/* Filters & View Toggle */}
      <div className="multisites-toolbar">
        <div className="multisites-search-wrap">
          <input
            type="search"
            className="multisites-input"
            aria-label={t.dashboard.searchPlaceholder}
            placeholder={t.dashboard.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search.length > 0 ? (
            <button
              type="button"
              className="multisites-search-clear"
              onClick={() => setSearch('')}
              aria-label={t.dashboard.clearSearch}
              title={t.dashboard.clearSearch}
            >
              ×
            </button>
          ) : null}
        </div>
        <select
          className="multisites-select"
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
        >
          <option value="all">{t.dashboard.allEnvironments}</option>
          <option value="production">{t.environments.production}</option>
          <option value="staging">{t.environments.staging}</option>
          <option value="development">{t.environments.development}</option>
        </select>
        <select
          className="multisites-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">{t.dashboard.allStatuses}</option>
          <option value="online">{t.status.online}</option>
          <option value="degraded">{t.status.degraded}</option>
          <option value="offline">{t.status.offline}</option>
          <option value="maintenance">{t.status.maintenance}</option>
          <option value="paused">{t.status.paused}</option>
          <option value="pending">{t.status.pending}</option>
        </select>
        {clientGroups.length > 0 ? (
          <select
            className="multisites-select"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
          >
            <option value="all">{t.dashboard.allGroups}</option>
            {clientGroups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        ) : null}

        {pagination.items.length > 0 ? (
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            onClick={refreshVisibleThumbnails}
            title={t.dashboard.refreshAllThumbs}
            style={{ margin: 0 }}
          >
            ↻ {t.dashboard.refreshAllThumbs}
          </button>
        ) : null}

        <div className="multisites-view-toggle" role="group" aria-label="View layout">
          <button
            type="button"
            className={`multisites-tab-btn ${viewMode === 'cards' ? 'multisites-tab-btn--active' : ''}`}
            onClick={() => setViewMode('cards')}
          >
            {t.dashboard.viewCards}
          </button>
          <button
            type="button"
            className={`multisites-tab-btn ${viewMode === 'table' ? 'multisites-tab-btn--active' : ''}`}
            onClick={() => setViewMode('table')}
          >
            {t.dashboard.viewTable}
          </button>
        </div>
      </div>

      {/* Connected Sites Grid (Cards) OR Table */}
      {loading && sites.length === 0 ? (
        <div className="multisites-card">{t.common.loading}</div>
      ) : sites.length === 0 ? (
        <div className="multisites-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <h3 style={{ marginTop: 0 }}>{t.dashboard.noSitesTitle}</h3>
          <p style={{ color: 'var(--theme-elevation-600)' }}>{t.dashboard.noSitesDesc}</p>
        </div>
      ) : filteredSites.length === 0 ? (
        <div className="multisites-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <h3 style={{ marginTop: 0 }}>{t.dashboard.noMatchingTitle}</h3>
          <p style={{ color: 'var(--theme-elevation-600)' }}>{t.dashboard.noMatchingDesc}</p>
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            onClick={() => {
              setSearch('')
              setEnvFilter('all')
              setStatusFilter('all')
              setGroupFilter('all')
            }}
          >
            {t.dashboard.clearFilters}
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="multisites-sites-grid">
          {pagination.items.map((site: ManagedSiteSummaryItem) => {
            const payloadVer = site.installedVersions?.payload
            const asaasVer = site.installedVersions?.bunyaanPackages?.['@bunyaan/asaas']
            const activity = extractSiteActivitySummary(site, recentEvents)
            const inspectHref = `${adminRoute}/multisites/sites/${encodeURIComponent(String(site.id))}`
            const envLabel =
              (t.environments as Record<string, string>)[site.environment] ?? site.environment

            return (
              <article key={site.id} className="multisites-card multisites-site-card">
                <div className="multisites-site-card__preview-wrap">
                  <SiteThumbnail
                    siteIdOrDocId={site.id}
                    siteName={site.name}
                    siteUrl={site.url}
                    status={site.status}
                    thumbnailUrl={site.thumbnailUrl}
                    size="card"
                    locale={locale}
                    apiBase={apiRoute}
                    inspectHref={inspectHref}
                    refreshNonce={thumbRefreshMap[String(site.id)] ?? 0}
                  />
                  <div className="multisites-site-card__overlay-top">
                    <span className="multisites-pill">{envLabel}</span>
                    <SiteStatusBadge status={site.status} locale={locale} />
                  </div>
                </div>

                <div className="multisites-site-card__body">
                  <div className="multisites-site-card__title-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.25 }}>
                        <a href={inspectHref} style={{ color: 'inherit', textDecoration: 'none' }}>
                          {site.name}
                        </a>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          flexWrap: 'wrap',
                          marginTop: '0.2rem',
                          fontSize: '0.78rem',
                          color: 'var(--theme-elevation-600)',
                        }}
                      >
                        <code className="multisites-slug-badge" title={t.dashboard.slugLabel}>
                          {site.siteId}
                        </code>
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            minWidth: 0,
                          }}
                        >
                          {site.url}
                          {site.clientGroup ? ` · ${site.clientGroup}` : ''}
                        </span>
                      </div>
                    </div>
                    <SecurityScoreGauge
                      score={site.securityScore}
                      openIssues={site.openIncidents ?? 0}
                    />
                  </div>

                  <div className="multisites-site-card__meta-row">
                    <span>{site.lastLatencyMs ? `${site.lastLatencyMs}ms` : '—'}</span>
                    <span>
                      {typeof site.sslDaysRemaining === 'number'
                        ? `SSL ${site.sslDaysRemaining}d`
                        : 'SSL —'}
                    </span>
                    <span>
                      {asaasVer ? `Asaas ${asaasVer}` : payloadVer ? `Payload ${payloadVer}` : t.versionStatus[site.versionStatus ?? 'unknown']}
                    </span>
                  </div>

                  {/* Quick Summary of Key Changes & Business Activity */}
                  <div className="multisites-activity-section">
                    <div className="multisites-kpi-label" style={{ marginBottom: '0.4rem' }}>
                      {t.dashboard.activityHeading}
                    </div>
                    <div className="multisites-activity-grid">
                      <div className="multisites-activity-chip">
                        <span className="multisites-activity-chip__label">{t.dashboard.ordersLabel}</span>
                        <span className="multisites-activity-chip__val">
                          <LiveTickerValue
                            isHighlighted={Boolean(changedKeys[`site:${site.siteId}`])}
                            value={activity.orders24h}
                          />
                          {activity.pendingOrders > 0 ? (
                            <small>
                              {' '}
                              ({activity.pendingOrders} {t.dashboard.pendingLabel})
                            </small>
                          ) : null}
                        </span>
                      </div>

                      <div className="multisites-activity-chip">
                        <span className="multisites-activity-chip__label">{t.dashboard.revenueLabel}</span>
                        <span className="multisites-activity-chip__val">
                          {activity.revenueSummary}
                        </span>
                      </div>

                      <div
                        className={`multisites-activity-chip${
                          activity.openRefunds > 0 ? ' multisites-activity-chip--warn' : ''
                        }`}
                      >
                        <span className="multisites-activity-chip__label">{t.dashboard.refundsLabel}</span>
                        <span className="multisites-activity-chip__val">{activity.openRefunds}</span>
                      </div>

                      <div className="multisites-activity-chip">
                        <span className="multisites-activity-chip__label">{t.dashboard.bookingsLabel}</span>
                        <span className="multisites-activity-chip__val">
                          {activity.bookingsToday}
                          {activity.pendingBookings > 0 ? (
                            <small>
                              {' '}
                              ({activity.pendingBookings} {t.dashboard.pendingLabel})
                            </small>
                          ) : null}
                        </span>
                      </div>

                      <div
                        className={`multisites-activity-chip${
                          activity.unreadContacts > 0 ? ' multisites-activity-chip--accent' : ''
                        }`}
                      >
                        <span className="multisites-activity-chip__label">{t.dashboard.messagesLabel}</span>
                        <span className="multisites-activity-chip__val">{activity.unreadContacts}</span>
                      </div>

                      <div className="multisites-activity-chip">
                        <span className="multisites-activity-chip__label">{t.dashboard.visitorsLabel}</span>
                        <span className="multisites-activity-chip__val">{activity.activeVisitors}</span>
                      </div>

                      {activity.failedTransactions24h > 0 ? (
                        <div className="multisites-activity-chip multisites-activity-chip--danger">
                          <span className="multisites-activity-chip__label">
                            {t.dashboard.failedPaymentsLabel}
                          </span>
                          <span className="multisites-activity-chip__val">
                            {activity.failedTransactions24h}
                          </span>
                        </div>
                      ) : null}

                      {activity.pendingReviews > 0 ? (
                        <div className="multisites-activity-chip">
                          <span className="multisites-activity-chip__label">{t.dashboard.reviewsLabel}</span>
                          <span className="multisites-activity-chip__val">{activity.pendingReviews}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Latest Site Event / Change */}
                  <div className="multisites-latest-change">
                    <span className="multisites-latest-change__label">{t.dashboard.latestChange}:</span>{' '}
                    <span className="multisites-latest-change__text">
                      {activity.latestEvent?.title || t.dashboard.noRecentChanges}
                    </span>
                  </div>

                  {/* Card Actions */}
                  <div className="multisites-site-card__actions">
                    {site.ssoEnabled !== false ? (
                      <SsoLaunchButton
                        siteIdOrDocId={site.id}
                        locale={locale}
                        apiBase={apiRoute}
                      />
                    ) : null}
                    <a href={inspectHref} className="btn btn--style-secondary btn--size-small">
                      {t.dashboard.inspect}
                    </a>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="multisites-table-wrap">
          <table className="multisites-table">
            <thead>
              <tr>
                <th>{t.common.site}</th>
                <th>{t.common.status}</th>
                <th>{t.common.latencySsl}</th>
                <th>{t.common.versions}</th>
                <th>{t.siteDetail.securityScore}</th>
                <th>{t.dashboard.activityHeading}</th>
                <th>{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {pagination.items.map((site: ManagedSiteSummaryItem) => {
                const payloadVer = site.installedVersions?.payload
                const asaasVer = site.installedVersions?.bunyaanPackages?.['@bunyaan/asaas']
                const activity = extractSiteActivitySummary(site, recentEvents)
                const inspectHref = `${adminRoute}/multisites/sites/${encodeURIComponent(String(site.id))}`
                const envLabel =
                  (t.environments as Record<string, string>)[site.environment] ?? site.environment

                return (
                  <tr key={site.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <SiteThumbnail
                          siteIdOrDocId={site.id}
                          siteName={site.name}
                          siteUrl={site.url}
                          status={site.status}
                          thumbnailUrl={site.thumbnailUrl}
                          size="compact"
                          locale={locale}
                          apiBase={apiRoute}
                          refreshNonce={thumbRefreshMap[String(site.id)] ?? 0}
                        />
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            <a href={inspectHref} style={{ color: 'inherit', textDecoration: 'none' }}>
                              {site.name}
                            </a>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--theme-elevation-600)' }}>
                            <code className="multisites-slug-badge">{site.siteId}</code> · {site.url} ·{' '}
                            {envLabel}
                            {site.clientGroup ? ` · ${site.clientGroup}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <SiteStatusBadge status={site.status} locale={locale} />
                    </td>
                    <td>
                      <div>{site.lastLatencyMs ? `${site.lastLatencyMs}ms` : '—'}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--theme-elevation-600)' }}>
                        {typeof site.sslDaysRemaining === 'number'
                          ? `SSL: ${site.sslDaysRemaining}d`
                          : 'SSL: —'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.8rem' }}>
                        {asaasVer ? `Asaas ${asaasVer} · ` : ''}
                        {payloadVer ? `Payload ${payloadVer}` : '—'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600)' }}>
                        {t.versionStatus[site.versionStatus ?? 'unknown']}
                      </div>
                    </td>
                    <td>
                      <SecurityScoreGauge
                        score={site.securityScore}
                        openIssues={site.openIncidents ?? 0}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.76rem' }}>
                        <span className="multisites-pill">
                          {t.dashboard.ordersLabel}:{' '}
                          <LiveTickerValue
                            isHighlighted={Boolean(changedKeys[`site:${site.siteId}`])}
                            value={activity.orders24h}
                          />
                        </span>
                        <span className="multisites-pill">
                          {t.dashboard.revenueLabel}: {activity.revenueSummary}
                        </span>
                        <span className="multisites-pill">
                          {t.dashboard.messagesLabel}: {activity.unreadContacts}
                        </span>
                        <span className="multisites-pill">
                          {t.dashboard.bookingsLabel}: {activity.bookingsToday}
                        </span>
                        {activity.openRefunds > 0 ? (
                          <span className="multisites-pill multisites-pill--warning">
                            {t.dashboard.refundsLabel}: {activity.openRefunds}
                          </span>
                        ) : null}
                        <span className="multisites-pill">
                          {t.dashboard.visitorsLabel}: {activity.activeVisitors}
                        </span>
                      </div>
                      {activity.latestEvent?.title ? (
                        <div
                          style={{
                            marginTop: '0.25rem',
                            fontSize: '0.73rem',
                            color: 'var(--theme-elevation-600)',
                          }}
                        >
                          {activity.latestEvent.title}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {site.ssoEnabled !== false ? (
                          <SsoLaunchButton
                            siteIdOrDocId={site.id}
                            locale={locale}
                            apiBase={apiRoute}
                          />
                        ) : null}
                        <a href={inspectHref} className="btn btn--style-secondary btn--size-small">
                          {t.dashboard.inspect}
                        </a>
                        <button
                          type="button"
                          className="btn btn--style-secondary btn--size-small"
                          onClick={() => refreshSiteThumbnail(site.id)}
                          title={t.dashboard.refreshPreview}
                        >
                          ↻ {t.dashboard.refreshThumbAction}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {filteredSites.length > 0 ? (
        <nav className="multisites-pagination" aria-label="Sites pagination">
          <div className="multisites-pagination__info">
            <span>
              {t.dashboard.showingSites}{' '}
              <strong>
                {pagination.startIndex}–{pagination.endIndex}
              </strong>{' '}
              {t.dashboard.ofSites} <strong>{pagination.totalItems}</strong> {t.dashboard.sitesWord}
            </span>
            <label className="multisites-pagination__per-page">
              <span>{t.dashboard.perPage}:</span>
              <select
                className="multisites-select"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                aria-label={t.dashboard.perPage}
              >
                <option value={6}>6</option>
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
              </select>
            </label>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="multisites-pagination__controls">
              <button
                type="button"
                className="multisites-pagination__page"
                disabled={pagination.page <= 1}
                onClick={() => setCurrentPage(Math.max(1, pagination.page - 1))}
              >
                {t.dashboard.prevPage}
              </button>
              {pageNumbers.map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span key={`ellipsis-${idx}`} className="multisites-pagination__ellipsis">
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    className={`multisites-pagination__page ${
                      entry === pagination.page ? 'multisites-pagination__page--active' : ''
                    }`}
                    aria-current={entry === pagination.page ? 'page' : undefined}
                    onClick={() => setCurrentPage(entry)}
                  >
                    {entry}
                  </button>
                ),
              )}
              <button
                type="button"
                className="multisites-pagination__page"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setCurrentPage(Math.min(pagination.totalPages, pagination.page + 1))
                }
              >
                {t.dashboard.nextPage}
              </button>
            </div>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
