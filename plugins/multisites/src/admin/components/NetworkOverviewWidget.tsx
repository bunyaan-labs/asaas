'use client'

import React, { useMemo } from 'react'
import { useConfig, useTranslation } from '@payloadcms/ui'
import { useMultisitesLive, type LiveSnapshotData } from '../../client/hooks/useMultisitesLive'
import { getMultisitesTranslations, resolveMultisitesLocale } from '../../i18n'
import { LiveConnectionPill } from './LiveConnectionPill'
import { LiveTickerValue } from './LiveTickerValue'

export interface NetworkOverviewWidgetProps {
  locale?: string
  adminRoute?: string
  initialSnapshot?: LiveSnapshotData | null
}

function GlobeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  )
}

function ZapIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  )
}

function ShieldAlertIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  )
}

export const NetworkOverviewWidget: React.FC<NetworkOverviewWidgetProps> = ({
  locale: localeProp,
  adminRoute: adminRouteProp,
  initialSnapshot,
}) => {
  let detectedLang: string | undefined
  try {
    const translation = useTranslation?.()
    detectedLang = translation?.i18n?.language
  } catch {
    detectedLang = undefined
  }

  let detectedAdminRoute: string | undefined
  let detectedApiRoute: string | undefined
  try {
    const cfg = useConfig?.()
    detectedAdminRoute = cfg?.config?.routes?.admin
    detectedApiRoute = cfg?.config?.routes?.api
  } catch {
    detectedAdminRoute = undefined
    detectedApiRoute = undefined
  }

  const locale = resolveMultisitesLocale(localeProp ?? detectedLang)
  const isRtl = locale === 'ar'
  const t = getMultisitesTranslations(locale)
  const baseAdmin = (adminRouteProp ?? detectedAdminRoute ?? '/admin').replace(/\/+$/, '')
  const apiBase = (detectedApiRoute ?? '/api').replace(/\/+$/, '')

  const { snapshot, loading, refreshing, connectionMode, changedKeys, presenceMembers, refreshNow } =
    useMultisitesLive({
      apiBase,
      initialSnapshot,
    })

  const sites = snapshot?.sites ?? []
  const recentEvents = snapshot?.recentEvents ?? []
  const openIncidentsList = snapshot?.openIncidents ?? []
  const totals = snapshot?.fleetTotals

  const metrics = useMemo(() => {
    const totalSites = totals?.totalSites ?? sites.length
    const online = totals?.online ?? sites.filter((s) => s.status === 'online').length
    const degraded = totals?.degraded ?? sites.filter((s) => s.status === 'degraded').length
    const offline = totals?.offline ?? sites.filter((s) => s.status === 'offline').length
    const pending = totals?.pending ?? sites.filter((s) => s.status === 'pending').length

    const openIncidents = totals?.openIncidents ?? openIncidentsList.length
    const criticalIncidents =
      totals?.criticalIncidents ??
      openIncidentsList.filter((inc) => inc?.severity === 'critical').length
    const criticalEventsCount = recentEvents.filter(
      (ev) => ev?.severity === 'critical' || ev?.severity === 'error',
    ).length
    const criticalTotal = criticalIncidents + criticalEventsCount

    const scoredSites = sites.filter((s) => typeof s.securityScore === 'number')
    const avgSecurityScore =
      scoredSites.length > 0
        ? Math.round(
            scoredSites.reduce((acc, s) => acc + Number(s.securityScore ?? 100), 0) /
              scoredSites.length,
          )
        : 100

    const latencySites = sites.filter(
      (s) => s.status === 'online' && typeof s.lastLatencyMs === 'number' && s.lastLatencyMs > 0,
    )
    const avgLatencyMs =
      latencySites.length > 0
        ? Math.round(
            latencySites.reduce((acc, s) => acc + Number(s.lastLatencyMs ?? 0), 0) /
              latencySites.length,
          )
        : null

    const outdatedSites = totals?.outdatedSites ?? 0
    const expiringSslSites = totals?.expiringSslSites ?? 0
    const orders24h = totals?.orders24h ?? 0
    const activeVisitors = totals?.activeVisitors ?? 0
    const unreadContacts = totals?.unreadContacts ?? 0
    const pendingBookings = totals?.pendingBookings ?? 0

    const revenueSummary = totals?.revenue24h
      ? Object.entries(totals.revenue24h)
          .map(([cur, val]) => `${cur} ${Number(val).toLocaleString()}`)
          .join(' · ') || '0'
      : '0'

    const attentionItems: Array<{ id: string; label: string; severity: 'critical' | 'warning'; href: string }> = []
    for (const s of sites) {
      if (attentionItems.length >= 3) break
      if (s.status === 'offline' || s.status === 'degraded') {
        attentionItems.push({
          id: `site-${s.id}`,
          label: `${s.name} (${s.status === 'offline' ? t.status.offline : t.status.degraded})`,
          severity: s.status === 'offline' ? 'critical' : 'warning',
          href: `${baseAdmin}/multisites/sites/${encodeURIComponent(String(s.id))}`,
        })
      }
    }
    for (const inc of openIncidentsList) {
      if (attentionItems.length >= 3) break
      if (inc?.severity === 'critical' || inc?.severity === 'high') {
        const siteObj = typeof inc.site === 'object' && inc.site ? inc.site : null
        const siteLabel = siteObj?.name || inc.siteName || ''
        attentionItems.push({
          id: `inc-${inc.id}`,
          label: siteLabel ? `${siteLabel}: ${inc.title}` : String(inc.title || ''),
          severity: inc.severity === 'critical' ? 'critical' : 'warning',
          href: `${baseAdmin}/multisites/security`,
        })
      }
    }

    return {
      totalSites,
      online,
      degraded,
      offline,
      pending,
      openIncidents,
      criticalIncidents,
      criticalEventsCount,
      criticalTotal,
      avgSecurityScore,
      avgLatencyMs,
      outdatedSites,
      expiringSslSites,
      orders24h,
      revenueSummary,
      activeVisitors,
      unreadContacts,
      pendingBookings,
      attentionItems,
    }
  }, [totals, sites, openIncidentsList, recentEvents, baseAdmin, t.status.offline, t.status.degraded])

  const hubHref = `${baseAdmin}/multisites`
  const eventsHref = `${baseAdmin}/multisites/events`
  const securityHref = `${baseAdmin}/multisites/security`
  const createSiteHref = `${baseAdmin}/collections/multisites-sites/create`

  const scoreColor =
    metrics.avgSecurityScore >= 80
      ? 'var(--theme-success-500, #16a34a)'
      : metrics.avgSecurityScore >= 50
        ? 'var(--theme-warning-500, #d97706)'
        : 'var(--theme-error-500, #dc2626)'

  return (
    <section
      className="multisites-card multisites-widget"
      dir={isRtl ? 'rtl' : 'ltr'}
      aria-label={t.widget.title}
    >
      <div className="multisites-widget__header">
        <div>
          <h3 className="multisites-widget__title">{t.widget.title}</h3>
          <div className="multisites-widget__subtitle">{t.dashboard.subtitle}</div>
        </div>

        <div className="multisites-widget__actions">
          <LiveConnectionPill
            mode={connectionMode}
            presenceMembers={presenceMembers}
            locale={locale}
            settingsHref={`${baseAdmin}/globals/notification-settings`}
          />
          <a href={createSiteHref} className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>
            + {t.dashboard.addSite}
          </a>
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            disabled={refreshing}
            onClick={() => void refreshNow()}
            title={t.dashboard.refreshAll}
            aria-label={t.dashboard.refreshAll}
            style={{
              margin: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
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
          </button>
        </div>
      </div>

      {/* 3 Essential Network Hub Shortcut Cards */}
      <nav className="multisites-widget__quick-links" aria-label={t.nav.commandGroup}>
        <a href={hubHref} className="multisites-widget__link-card">
          <span className="multisites-widget__link-main">
            <span className="multisites-widget__link-icon" aria-hidden="true">
              <GlobeIcon />
            </span>
            <span className="multisites-widget__link-text">{t.nav.dashboard}</span>
          </span>
          <span className="multisites-pill multisites-pill--online">
            {metrics.online}/{metrics.totalSites}
          </span>
        </a>

        <a href={eventsHref} className="multisites-widget__link-card">
          <span className="multisites-widget__link-main">
            <span className="multisites-widget__link-icon" aria-hidden="true">
              <ZapIcon />
            </span>
            <span className="multisites-widget__link-text">{t.nav.events}</span>
          </span>
          <span
            className={`multisites-pill${
              metrics.criticalEventsCount > 0 ? ' multisites-pill--critical' : ''
            }`}
          >
            {metrics.criticalEventsCount > 0 ? metrics.criticalEventsCount : recentEvents.length}
          </span>
        </a>

        <a href={securityHref} className="multisites-widget__link-card">
          <span className="multisites-widget__link-main">
            <span className="multisites-widget__link-icon" aria-hidden="true">
              <ShieldAlertIcon />
            </span>
            <span className="multisites-widget__link-text">{t.nav.security}</span>
          </span>
          <span
            className={`multisites-pill${
              metrics.criticalIncidents > 0
                ? ' multisites-pill--critical'
                : metrics.openIncidents > 0
                  ? ' multisites-pill--warning'
                  : ''
            }`}
          >
            {metrics.openIncidents}
          </span>
        </a>
      </nav>

      {/* Quick-Glance Fleet Metrics Grid */}
      <div className="multisites-widget__stats">
        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.connectedSites}</div>
          <div className="multisites-widget__stat-value">
            <LiveTickerValue isHighlighted={Boolean(changedKeys.online)} value={metrics.totalSites} />
          </div>
          <div className="multisites-widget__stat-meta">
            <span>
              {metrics.online} {t.status.online}
            </span>
            {metrics.degraded > 0 ? (
              <span style={{ color: 'var(--theme-warning-500)' }}>
                · {metrics.degraded} {t.status.degraded}
              </span>
            ) : null}
            {metrics.offline > 0 ? (
              <span style={{ color: 'var(--theme-error-500)' }}>
                · {metrics.offline} {t.status.offline}
              </span>
            ) : null}
            {metrics.pending > 0 ? (
              <span>
                · {metrics.pending} {t.status.pending}
              </span>
            ) : null}
          </div>
        </div>

        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.criticalAlerts}</div>
          <div
            className="multisites-widget__stat-value"
            style={{
              color:
                metrics.criticalTotal > 0
                  ? 'var(--theme-error-500, #dc2626)'
                  : 'var(--theme-success-500, #16a34a)',
            }}
          >
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.openIncidents)}
              value={metrics.criticalTotal}
            />
          </div>
          <div className="multisites-widget__stat-meta">
            {metrics.criticalTotal === 0
              ? t.widget.allClear
              : `${metrics.criticalIncidents} ${t.widget.criticalIncidentsShort} · ${metrics.criticalEventsCount} ${t.widget.criticalEventsShort}`}
          </div>
        </div>

        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.fleetSecurity}</div>
          <div className="multisites-widget__stat-value" style={{ color: scoreColor }}>
            {metrics.avgSecurityScore}/100
          </div>
          <div className="multisites-widget__stat-meta">
            {metrics.openIncidents} {t.widget.openIssuesShort}
          </div>
        </div>

        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.outdatedAndSsl}</div>
          <div
            className="multisites-widget__stat-value"
            style={{
              color:
                metrics.outdatedSites + metrics.expiringSslSites > 0
                  ? 'var(--theme-warning-500, #d97706)'
                  : undefined,
            }}
          >
            {metrics.outdatedSites + metrics.expiringSslSites}
          </div>
          <div className="multisites-widget__stat-meta">
            {metrics.outdatedSites} {t.widget.outdatedShort} · {metrics.expiringSslSites}{' '}
            {t.widget.sslShort}
          </div>
        </div>

        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.ordersAndRevenue}</div>
          <div className="multisites-widget__stat-value">
            <LiveTickerValue isHighlighted={Boolean(changedKeys.orders24h)} value={metrics.orders24h} />
          </div>
          <div className="multisites-widget__stat-meta">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.revenue24h)}
              value={metrics.revenueSummary}
            />
          </div>
        </div>

        <div className="multisites-widget__stat-card">
          <div className="multisites-kpi-label">{t.widget.activeVisitors}</div>
          <div className="multisites-widget__stat-value">
            <LiveTickerValue
              isHighlighted={Boolean(changedKeys.activeVisitors)}
              value={metrics.activeVisitors}
            />
          </div>
          <div className="multisites-widget__stat-meta">
            {metrics.unreadContacts > 0 || metrics.pendingBookings > 0
              ? `${metrics.unreadContacts} · ${metrics.pendingBookings}`
              : `${recentEvents.length} ${t.widget.recentEventsShort}`}
          </div>
        </div>
      </div>

      {/* Quick Glance Health / Attention Footer */}
      <div className="multisites-widget__attention">
        {metrics.totalSites === 0 && !loading ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
            <span>{t.dashboard.noSitesTitle}</span>
            <a href={createSiteHref} style={{ fontWeight: 600 }}>
              + {t.widget.noSitesCta} →
            </a>
          </div>
        ) : metrics.attentionItems.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.78rem' }}>{t.widget.needsAttention}:</strong>
            {metrics.attentionItems.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={`multisites-pill ${
                  item.severity === 'critical' ? 'multisites-pill--critical' : 'multisites-pill--warning'
                }`}
                style={{ textDecoration: 'none' }}
              >
                {item.label} →
              </a>
            ))}
          </div>
        ) : metrics.totalSites > 0 ? (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.5rem',
              color: 'var(--theme-success-500, #16a34a)',
              fontWeight: 500,
              fontSize: '0.8rem',
            }}
          >
            <span>✓ {t.widget.allHealthy}</span>
            <span style={{ color: 'var(--theme-elevation-600)' }}>
              ({metrics.online}/{metrics.totalSites} {t.status.online}
              {metrics.avgLatencyMs !== null
                ? ` · ${metrics.avgLatencyMs}ms ${t.widget.avgLatencyShort}`
                : ''}
              )
            </span>
          </div>
        ) : null}
      </div>
    </section>
  )
}
