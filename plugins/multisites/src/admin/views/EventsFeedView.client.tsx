'use client'

import React, { useMemo, useState } from 'react'
import { useMultisitesLive, type LiveSnapshotData } from '../../client/hooks/useMultisitesLive'
import { getMultisitesTranslations } from '../../i18n'
import { ConnectRealtimeCloudBanner } from '../components/ConnectRealtimeCloudBanner'
import { DashboardHomeLink } from '../components/DashboardHomeLink'
import { LiveConnectionPill } from '../components/LiveConnectionPill'
import { SsoLaunchButton } from '../components/SsoLaunchButton'
import { useMultisitesBreadcrumb } from './useMultisitesBreadcrumb'
import { useSafePayloadRoutes } from './useSafePayloadRoutes'
import { useMultisitesDateFormat } from '../hooks/useMultisitesDateFormat'

export interface EventsFeedViewClientProps {
  locale?: string
  initialSnapshot?: LiveSnapshotData | null
}

export const EventsFeedViewClient: React.FC<EventsFeedViewClientProps> = ({
  locale,
  initialSnapshot,
}) => {
  const t = getMultisitesTranslations(locale)
  const isRtl = locale?.toLowerCase().startsWith('ar')
  const { adminRoute, apiRoute } = useSafePayloadRoutes()
  const { formatDateTime } = useMultisitesDateFormat(locale)

  useMultisitesBreadcrumb([
    { label: t.nav.dashboard, url: `${adminRoute}/multisites` },
    { label: t.nav.events },
  ])
  const {
    snapshot,
    connectionMode,
    presenceMembers,
    streamPaused,
    bufferedEvents,
    toggleStreamPaused,
    flushBufferedEvents,
    refreshNow,
  } = useMultisitesLive({
    apiBase: apiRoute,
    initialSnapshot,
    redirectOnAuthError: true,
    loginPath: `${adminRoute}/login`,
  })

  const [categoryFilter, setCategoryFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [busyEventId, setBusyEventId] = useState<string | number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const events = snapshot?.recentEvents ?? []
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false
      if (severityFilter !== 'all' && ev.severity !== severityFilter) return false
      return true
    })
  }, [snapshot?.recentEvents, categoryFilter, severityFilter])

  const handleAcknowledge = async (eventId: string | number) => {
    setBusyEventId(eventId)
    setActionError(null)
    try {
      const res = await fetch(
        `${apiRoute}/multisites/hub/events/${encodeURIComponent(String(eventId))}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ acknowledged: true }),
        },
      )
      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.error || `${t.events.acknowledgeError} (HTTP ${res.status})`)
      }
      await refreshNow()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.events.acknowledgeError)
    } finally {
      setBusyEventId(null)
    }
  }

  const settingsHref = `${adminRoute}/globals/notification-settings`

  return (
    <div className="multisites-page gutter--left gutter--right" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="multisites-header">
        <div className="multisites-title-group">
          <div className="multisites-title-row">
            <DashboardHomeLink adminRoute={adminRoute} locale={locale} />
            <h1 className="multisites-title">{t.events.title}</h1>
          </div>
          <p className="multisites-subtitle">{t.events.subtitle}</p>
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
            className="btn btn--style-secondary btn--size-small"
            onClick={toggleStreamPaused}
          >
            {streamPaused ? t.realtime.resumeStream : t.realtime.pauseStream}
          </button>
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            onClick={() => void refreshNow()}
          >
            ↻ {t.dashboard.refreshAll}
          </button>
        </div>
      </div>

      <ConnectRealtimeCloudBanner
        visible={Boolean(snapshot && !snapshot.realtimeCloudActive)}
        locale={locale}
        settingsHref={settingsHref}
      />

      {actionError ? (
        <div
          className="multisites-card"
          role="alert"
          style={{
            marginBottom: '1rem',
            borderColor: 'var(--theme-error-500)',
            color: 'var(--theme-error-500)',
            fontSize: '0.875rem',
          }}
        >
          {actionError}
        </div>
      ) : null}

      {bufferedEvents.length > 0 ? (
        <button
          type="button"
          className="multisites-card"
          onClick={flushBufferedEvents}
          style={{
            width: '100%',
            textAlign: 'center',
            marginBottom: '1rem',
            cursor: 'pointer',
            borderColor: 'var(--theme-success-500)',
            fontWeight: 600,
          }}
        >
          {bufferedEvents.length} {t.realtime.newEventsBuffered}
        </button>
      ) : null}

      <div className="multisites-toolbar">
        <select
          className="multisites-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">{t.categories.all}</option>
          <option value="commerce">{t.categories.commerce}</option>
          <option value="booking">{t.categories.booking}</option>
          <option value="content">{t.categories.content}</option>
          <option value="auth">{t.categories.auth}</option>
          <option value="security">{t.categories.security}</option>
          <option value="system">{t.categories.system}</option>
          <option value="custom">{t.categories.custom}</option>
        </select>

        <select
          className="multisites-select"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
        >
          <option value="all">{t.common.allSeverities}</option>
          <option value="info">{t.severity.info}</option>
          <option value="notice">{t.severity.notice}</option>
          <option value="warning">{t.severity.warning}</option>
          <option value="error">{t.severity.error}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="multisites-card">{t.events.noEvents}</div>
      ) : (
        <div className="multisites-table-wrap">
          <table className="multisites-table">
            <thead>
              <tr>
                <th>{t.common.time}</th>
                <th>{t.common.site}</th>
                <th>{t.common.category}</th>
                <th>{t.common.event}</th>
                <th>{t.common.severity}</th>
                <th>{t.common.action}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ev) => {
                const siteObj = typeof ev.site === 'object' && ev.site ? ev.site : null
                const siteLabel = siteObj?.name || ev.siteName || String(ev.siteId || ev.site || '')
                const siteDocId = siteObj?.id || ev.site
                const isPersistedId =
                  ev.id !== undefined && ev.id !== null && !String(ev.id).startsWith('live-')

                return (
                  <tr key={ev.id}>
                    <td>{ev.occurredAt ? formatDateTime(ev.occurredAt) : '—'}</td>
                    <td>{siteLabel}</td>
                    <td>{(t.categories as Record<string, string>)[ev.category] ?? ev.category}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ev.title}</div>
                      {ev.summary ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-600)' }}>
                          {ev.summary}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <span className="multisites-pill">
                        {(t.severity as Record<string, string>)[ev.severity] ?? ev.severity}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                        {ev.acknowledged ? (
                          <span className="multisites-pill multisites-pill--online">
                            ✓ {t.events.acknowledged}
                          </span>
                        ) : isPersistedId ? (
                          <button
                            type="button"
                            disabled={busyEventId === ev.id}
                            className="btn btn--style-secondary btn--size-small"
                            onClick={() => void handleAcknowledge(ev.id)}
                          >
                            {t.events.acknowledge}
                          </button>
                        ) : null}
                        {ev.deepLinkPath && siteDocId ? (
                          <SsoLaunchButton
                            siteIdOrDocId={siteDocId}
                            targetPath={ev.deepLinkPath}
                            label={t.events.openOnSite}
                            locale={locale}
                            apiBase={apiRoute}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
