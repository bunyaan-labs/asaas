'use client'

import React, { useState } from 'react'
import { useMultisitesLive, type LiveSnapshotData } from '../../client/hooks/useMultisitesLive'
import { getMultisitesTranslations } from '../../i18n'
import { ConnectRealtimeCloudBanner } from '../components/ConnectRealtimeCloudBanner'
import { DashboardHomeLink } from '../components/DashboardHomeLink'
import { LiveConnectionPill } from '../components/LiveConnectionPill'
import { SsoLaunchButton } from '../components/SsoLaunchButton'
import { useMultisitesBreadcrumb } from './useMultisitesBreadcrumb'
import { useSafePayloadRoutes } from './useSafePayloadRoutes'

export interface SecurityCenterViewClientProps {
  locale?: string
  initialSnapshot?: LiveSnapshotData | null
}

export const SecurityCenterViewClient: React.FC<SecurityCenterViewClientProps> = ({
  locale,
  initialSnapshot,
}) => {
  const t = getMultisitesTranslations(locale)
  const isRtl = locale?.toLowerCase().startsWith('ar')
  const { adminRoute, apiRoute } = useSafePayloadRoutes()

  useMultisitesBreadcrumb([
    { label: t.nav.dashboard, url: `${adminRoute}/multisites` },
    { label: t.nav.security },
  ])
  const { snapshot, connectionMode, presenceMembers, refreshNow } = useMultisitesLive({
    apiBase: apiRoute,
    initialSnapshot,
    redirectOnAuthError: true,
    loginPath: `${adminRoute}/login`,
  })
  const [busyId, setBusyId] = useState<string | number | null>(null)
  const [triageError, setTriageError] = useState<string | null>(null)

  const incidents = snapshot?.openIncidents ?? []
  const sites = snapshot?.sites ?? []

  const avgScore =
    sites.length > 0
      ? Math.round(sites.reduce((acc, s) => acc + Number(s.securityScore ?? 100), 0) / sites.length)
      : 100

  const handleTriage = async (
    incidentId: string | number,
    status: 'investigating' | 'resolved' | 'muted',
  ) => {
    setBusyId(incidentId)
    setTriageError(null)
    try {
      const res = await fetch(
        `${apiRoute}/multisites/hub/incidents/${encodeURIComponent(String(incidentId))}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      )
      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.error || `${t.security.triageError} (HTTP ${res.status})`)
      }
      await refreshNow()
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : t.security.triageError)
    } finally {
      setBusyId(null)
    }
  }

  const settingsHref = `${adminRoute}/globals/notification-settings`

  return (
    <div className="multisites-page gutter--left gutter--right" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="multisites-header">
        <div className="multisites-title-group">
          <div className="multisites-title-row">
            <DashboardHomeLink adminRoute={adminRoute} locale={locale} />
            <h1 className="multisites-title">{t.security.title}</h1>
          </div>
          <p className="multisites-subtitle">{t.security.subtitle}</p>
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

      {triageError ? (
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
          {triageError}
        </div>
      ) : null}

      <div className="multisites-kpi-grid">
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.security.openIssues}</div>
          <div className="multisites-kpi-value">{incidents.length}</div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.security.criticalOpen}</div>
          <div className="multisites-kpi-value" style={{ color: 'var(--theme-error-500)' }}>
            {incidents.filter((i) => i.severity === 'critical').length}
          </div>
        </div>
        <div className="multisites-card">
          <div className="multisites-kpi-label">{t.security.avgScore}</div>
          <div className="multisites-kpi-value">{avgScore}/100</div>
        </div>
      </div>

      {incidents.length === 0 ? (
        <div className="multisites-card">{t.security.noIncidents}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {incidents.map((inc) => {
            const siteObj = typeof inc.site === 'object' && inc.site ? inc.site : null
            const siteLabel = siteObj?.name || inc.siteName || String(inc.siteId || inc.site || '')
            const siteDocId = siteObj?.id || inc.site
            const severityClass =
              inc.severity === 'critical'
                ? 'multisites-pill--critical'
                : inc.severity === 'high'
                  ? 'multisites-pill--warning'
                  : ''

            return (
              <div key={inc.id} className="multisites-card">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    marginBottom: '0.4rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span className={`multisites-pill ${severityClass}`}>
                      {(t.severity as Record<string, string>)[inc.severity] ?? inc.severity}
                    </span>
                    <strong>{inc.title}</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-600)' }}>
                      · {siteLabel} · {inc.occurrenceCount ?? 1}×
                    </span>
                  </div>
                  <span className="multisites-pill">{inc.status}</span>
                </div>

                <p style={{ margin: '0 0 0.4rem', fontSize: '0.875rem' }}>{inc.description}</p>
                {inc.recommendation ? (
                  <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: 'var(--theme-elevation-600)' }}>
                    {inc.recommendation}
                  </p>
                ) : null}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    className="btn btn--style-secondary btn--size-small"
                    onClick={() => void handleTriage(inc.id, 'investigating')}
                  >
                    {t.security.markInvestigating}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    className="btn btn--style-primary btn--size-small"
                    onClick={() => void handleTriage(inc.id, 'resolved')}
                  >
                    {t.security.markResolved}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    className="btn btn--style-secondary btn--size-small"
                    onClick={() => void handleTriage(inc.id, 'muted')}
                  >
                    {t.security.muteFinding}
                  </button>
                  {siteDocId ? (
                    <SsoLaunchButton
                      siteIdOrDocId={siteDocId}
                      locale={locale}
                      apiBase={apiRoute}
                    />
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
