'use client'

import React, { useCallback, useMemo, useState } from 'react'
import {
  Clock,
  Calendar,
  TrendingUp,
  RefreshCw,
  Layers,
  Plus,
} from 'lucide-react'
import { useTranslation } from '@payloadcms/ui'
import { i18n } from '@/essentials/i18n'
import { formatRelativePeriod } from '@/core'
import { useAdminDateDisplay } from '@/essentials/admin/AdminDateDisplay.provider'
import type {
  CollectionStats,
  CollectionsStatsResponse,
  SerializedNavGroup,
  TimeRange,
} from './types'
import './collections-overview.scss'

type Props = {
  navGroups: SerializedNavGroup[]
  initialStats: Record<string, CollectionStats>
}

export const CollectionsOverviewWidgetClient: React.FC<Props> = ({ navGroups, initialStats }) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('24h')
  const [stats, setStats] = useState<Record<string, CollectionStats>>(initialStats)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const { i18n: payloadI18n } = useTranslation()
  const { formatDateTime } = useAdminDateDisplay()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const t = (dict?.collectionUpdates ?? (i18n as any).en.collectionUpdates) as {
    title: string
    last24Hours: string
    lastWeek: string
    lastMonth: string
    added: string
    updated: string
    deleted: string
    total: string
    docs: string
    noActivity: string
    refresh: string
    createNew: string
    locked: string
    recentChanges: string
    inPeriod: string
    lastUpdate: string
    never: string
    justNow: string
  }

  const handleRefresh = useCallback(async () => {
    try {
      setIsRefreshing(true)
      const res = await fetch('/api/analytics/collection-stats', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
      if (res.ok) {
        const json = (await res.json()) as CollectionsStatsResponse
        if (json?.stats) {
          setStats(json.stats)
        }
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  // Aggregate summary for active timeframe
  const summary = useMemo(() => {
    let totalAdded = 0
    let totalUpdated = 0
    let totalDeleted = 0
    let totalDocsCount = 0

    for (const key of Object.keys(stats)) {
      const s = stats[key]
      if (!s) continue
      totalDocsCount += s.total || 0
      const counts =
        timeRange === '24h' ? s.last24Hours : timeRange === '7d' ? s.lastWeek : s.lastMonth
      if (counts) {
        totalAdded += counts.added || 0
        totalUpdated += counts.updated || 0
        totalDeleted += counts.deleted || 0
      }
    }

    return {
      totalAdded,
      totalUpdated,
      totalDeleted,
      totalDocsCount,
      totalChanges: totalAdded + totalUpdated + totalDeleted,
    }
  }, [stats, timeRange])

  return (
    <div className="collections-widget">
      {/* ── Toolbar Header ── */}
      <div className="collections-widget__header">
        <div className="collections-widget__header-info">
          <h2 className="collections-widget__header-title">
            <Layers size={20} className="text-primary" />
            {t.title}
          </h2>
          <div className="collections-widget__header-summary">
            <span>
              {summary.totalDocsCount.toLocaleString(locale)} {t.docs} {t.total}
            </span>
            <span>•</span>
            <span className="collections-widget__summary-pill collections-widget__summary-pill--added">
              +{summary.totalAdded} {t.added}
            </span>
            <span className="collections-widget__summary-pill collections-widget__summary-pill--updated">
              ~{summary.totalUpdated} {t.updated}
            </span>
            <span className="collections-widget__summary-pill collections-widget__summary-pill--deleted">
              -{summary.totalDeleted} {t.deleted}
            </span>
            <span className="text-xs text-muted-foreground">{t.inPeriod}</span>
          </div>
        </div>

        <div className="collections-widget__header-actions">
          {/* ── Timeframe Selector ── */}
          <div className="collections-widget__timeframe-nav" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={timeRange === '24h'}
              className={`collections-widget__timeframe-btn ${
                timeRange === '24h' ? 'collections-widget__timeframe-btn--active' : ''
              }`}
              onClick={() => setTimeRange('24h')}
            >
              <Clock size={14} />
              {t.last24Hours}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeRange === '7d'}
              className={`collections-widget__timeframe-btn ${
                timeRange === '7d' ? 'collections-widget__timeframe-btn--active' : ''
              }`}
              onClick={() => setTimeRange('7d')}
            >
              <Calendar size={14} />
              {t.lastWeek}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeRange === '30d'}
              className={`collections-widget__timeframe-btn ${
                timeRange === '30d' ? 'collections-widget__timeframe-btn--active' : ''
              }`}
              onClick={() => setTimeRange('30d')}
            >
              <TrendingUp size={14} />
              {t.lastMonth}
            </button>
          </div>

          {/* ── Refresh Button ── */}
          <button
            type="button"
            className={`collections-widget__refresh-btn ${
              isRefreshing ? 'collections-widget__refresh-btn--spinning' : ''
            }`}
            onClick={handleRefresh}
            title={t.refresh}
            aria-label={t.refresh}
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* ── Nav Groups ── */}
      {navGroups.map((group, groupIdx) => (
        <div key={groupIdx} className="collections-widget__group">
          <div className="collections-widget__group-header">
            <h3 className="collections-widget__group-title">{group.label}</h3>
            <span className="collections-widget__group-count">
              {group.entities.length} {locale === 'ar' ? 'عنصر' : 'items'}
            </span>
          </div>

          <ul className="collections-widget__card-list collections__card-list">
            {group.entities.map((entity, entityIdx) => {
              const isCollection = entity.type === 'collections'
              const stat = stats[entity.slug] || {
                total: 0,
                last24Hours: { added: 0, updated: 0, deleted: 0 },
                lastWeek: { added: 0, updated: 0, deleted: 0 },
                lastMonth: { added: 0, updated: 0, deleted: 0 },
              }

              const counts =
                timeRange === '24h'
                  ? stat.last24Hours
                  : timeRange === '7d'
                    ? stat.lastWeek
                    : stat.lastMonth

              const hasActivity =
                isCollection && (counts.added > 0 || counts.updated > 0 || counts.deleted > 0)

              return (
                <li key={entityIdx}>
                  <div
                    className={`collections-widget__card card ${
                      hasActivity ? 'collections-widget__card--active-pulse' : ''
                    }`}
                    id={`card-${entity.slug}`}
                  >
                    {/* Full card background click link */}
                    <a
                      href={entity.href}
                      className="collections-widget__card-link"
                      aria-label={entity.label}
                    />

                    {/* Top Row: Title + Total / Actions */}
                    <div className="collections-widget__card-top">
                      <div className="collections-widget__card-title-wrap">
                        <h3 className="collections-widget__card-title card__title">
                          {entity.label}
                        </h3>
                      </div>

                      <div className="collections-widget__card-actions">
                        {isCollection && (
                          <span className="collections-widget__card-total-badge">
                            {stat.total.toLocaleString(locale)}
                          </span>
                        )}

                        {isCollection && entity.hasCreatePermission && entity.createHREF && (
                          <a
                            href={entity.createHREF}
                            className="collections-widget__create-btn"
                            title={`${t.createNew} ${entity.label}`}
                            aria-label={`${t.createNew} ${entity.label}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Plus size={13} strokeWidth={2.5} />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Collection Activity Metrics Row */}
                    {isCollection ? (
                      <div className="collections-widget__activity-row">
                        <span
                          className={`collections-widget__activity-pill collections-widget__activity-pill--added ${
                            counts.added === 0 ? 'is-zero' : ''
                          }`}
                          title={`${t.added}: +${counts.added}`}
                        >
                          <span
                            className={`collections-widget__activity-dot ${
                              counts.added > 0
                                ? 'collections-widget__activity-dot--added'
                                : 'collections-widget__activity-dot--muted'
                            }`}
                          />
                          <strong>+{counts.added}</strong> {t.added}
                        </span>

                        <span
                          className={`collections-widget__activity-pill collections-widget__activity-pill--updated ${
                            counts.updated === 0 ? 'is-zero' : ''
                          }`}
                          title={`${t.updated}: ~${counts.updated}`}
                        >
                          <span
                            className={`collections-widget__activity-dot ${
                              counts.updated > 0
                                ? 'collections-widget__activity-dot--updated'
                                : 'collections-widget__activity-dot--muted'
                            }`}
                          />
                          <strong>~{counts.updated}</strong> {t.updated}
                        </span>

                        <span
                          className={`collections-widget__activity-pill collections-widget__activity-pill--deleted ${
                            counts.deleted === 0 ? 'is-zero' : ''
                          }`}
                          title={`${t.deleted}: -${counts.deleted}`}
                        >
                          <span
                            className={`collections-widget__activity-dot ${
                              counts.deleted > 0
                                ? 'collections-widget__activity-dot--deleted'
                                : 'collections-widget__activity-dot--muted'
                            }`}
                          />
                          <strong>-{counts.deleted}</strong> {t.deleted}
                        </span>
                      </div>
                    ) : (
                      <div className="collections-widget__global-status">
                        {entity.isLocked ? (
                          <span className="collections-widget__locked-badge">
                            🔒 {t.locked} {entity.userEditing || 'user'}
                          </span>
                        ) : (
                          <span
                            className="collections-widget__updated-time"
                            title={
                              entity.lastEditedAt
                                ? formatDateTime(entity.lastEditedAt)
                                : undefined
                            }
                          >
                            <Clock size={12} />
                            {t.lastUpdate}{' '}
                            {entity.lastEditedAt
                              ? formatRelativePeriod(entity.lastEditedAt, locale as 'en' | 'ar')
                              : t.never}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
