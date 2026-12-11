'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Globe,
  RefreshCw,
  Database,
  Zap,
  FileText,
  Users,
  Smartphone,
  Tablet,
  Laptop,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  MapPin,
  Building,
  EyeOff,
  Settings,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslation } from '@payloadcms/ui'
import { WorldMap } from './WorldMap'
import { codeToFlagEmoji, getCountryNameFromCode } from '@/core'
import { i18n } from '../../i18n'
import type { LiveSession, LiveVisitorsStats, PageLiveStats } from './drivers/types'
import './live-visitors.scss'

type Props = {
  initialStats: LiveVisitorsStats
}

const PAGE_SIZE = 5

const formatLastSeen = (isoStr: string, locale: 'en' | 'ar'): string => {
  if (!isoStr) return locale === 'ar' ? 'الآن' : 'Just now'
  const diffSec = Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000)
  if (diffSec < 10) return locale === 'ar' ? 'الآن' : 'Just now'
  if (diffSec < 60) return `${diffSec}${locale === 'ar' ? ' ثانية' : 's ago'}`
  const diffMin = Math.floor(diffSec / 60)
  return `${diffMin}${locale === 'ar' ? ' دقيقة' : 'm ago'}`
}

const renderDeviceIcon = (device?: string) => {
  switch (device) {
    case 'mobile':
      return <Smartphone size={13} />
    case 'tablet':
      return <Tablet size={13} />
    case 'desktop':
    default:
      return <Laptop size={13} />
  }
}

export const LiveVisitorsWidgetClient: React.FC<Props> = ({ initialStats }) => {
  const [stats, setStats] = useState<LiveVisitorsStats>(initialStats)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isPolling, setIsPolling] = useState(true)
  const [filterQuery, setFilterQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null)

  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const t = (dict?.liveVisitors ?? (i18n as any).en.liveVisitors) as {
    title: string
    liveNow: string
    activeVisitors: string
    topCountries: string
    topPages: string
    activeVisitorsList: string
    noActiveVisitors: string
    noActivePages: string
    noActiveSessions: string
    refresh: string
    driverDatabase: string
    driverRedis: string
    visitor: string
    page: string
    device: string
    lastActivity: string
    justNow: string
    searchVisitors: string
    pageOf: string
    prev: string
    next: string
    globalView: string
    backToGlobal: string
    countryDrilldown: string
    viewCountry: string
    showingCountry: string
    countryShare: string
    topCitiesAndRegions: string
    noCitiesRecorded: string
    trackingDisabledTitle?: string
    trackingDisabledMessage?: string
    goToSettings?: string
  }

  const fetchLiveStats = useCallback(async () => {
    try {
      setIsRefreshing(true)
      const res = await fetch('/api/analytics/live-visitors', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
      if (res.ok) {
        const json = (await res.json()) as LiveVisitorsStats
        if (json) {
          setStats(json)
        }
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  // Live Auto-Refresh Polling (every 6 seconds when active, or 20s when disabled)
  useEffect(() => {
    if (!isPolling) return

    const pollInterval = stats.enabled === false ? 20000 : 6000
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLiveStats()
      }
    }, pollInterval)

    return () => clearInterval(interval)
  }, [fetchLiveStats, isPolling, stats.enabled])

  const topCountries = stats.topCountries.slice(0, 6)
  const rawVisitors = useMemo(() => stats.recentVisitors || [], [stats.recentVisitors])

  // Drilldown Selected Country Metadata
  const selectedCountryInfo = useMemo(() => {
    if (!selectedCountry) return null
    const code = selectedCountry.toUpperCase()
    const active = stats.byCountry[code] || 0
    const pct = stats.totalActive > 0 ? Math.round((active / stats.totalActive) * 100) : 0
    const name = getCountryNameFromCode(code, locale)
    const flag = codeToFlagEmoji(code) || '🌐'

    return {
      code,
      name,
      flag,
      active,
      pct,
    }
  }, [selectedCountry, stats.byCountry, stats.totalActive, locale])

  // Filtered Top Cities / Regions for Selected Country
  const displayedTopCities = useMemo(() => {
    if (!selectedCountry) return []

    const countrySessions = rawVisitors.filter(
      (v) => v.countryCode?.toUpperCase() === selectedCountry.toUpperCase(),
    )
    if (countrySessions.length === 0) return []

    const cityCount: Record<string, number> = {}
    for (const s of countrySessions) {
      const locName =
        s.city || s.region || (locale === 'ar' ? 'منطقة غير محددة' : 'Unspecified region')
      cityCount[locName] = (cityCount[locName] || 0) + 1
    }

    const total = countrySessions.length
    return Object.entries(cityCount)
      .map(([name, count]) => ({
        name,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
  }, [selectedCountry, rawVisitors, locale])

  // Filtered Top Pages for Selected Country or Global
  const displayedTopPages: PageLiveStats[] = useMemo(() => {
    if (!selectedCountry) return stats.topPages.slice(0, 5)

    const countrySessions = rawVisitors.filter(
      (v) => v.countryCode?.toUpperCase() === selectedCountry.toUpperCase(),
    )
    if (countrySessions.length === 0) return []

    const pageCount: Record<string, number> = {}
    for (const s of countrySessions) {
      const p = s.currentPath || '/'
      pageCount[p] = (pageCount[p] || 0) + 1
    }

    return Object.entries(pageCount)
      .map(([path, active]) => ({ path, active }))
      .sort((a, b) => b.active - a.active)
      .slice(0, 5)
  }, [selectedCountry, rawVisitors, stats.topPages])

  // Paginated & Filtered Real-Time Visitor Sessions
  const filteredVisitors = useMemo(() => {
    let list = rawVisitors

    if (selectedCountry) {
      list = list.filter((v) => v.countryCode?.toUpperCase() === selectedCountry.toUpperCase())
    }

    if (!filterQuery.trim()) return list
    const q = filterQuery.toLowerCase().trim()
    return list.filter(
      (v) =>
        v.countryName?.toLowerCase().includes(q) ||
        v.countryCode?.toLowerCase().includes(q) ||
        v.city?.toLowerCase().includes(q) ||
        v.region?.toLowerCase().includes(q) ||
        v.currentPath?.toLowerCase().includes(q) ||
        v.browser?.toLowerCase().includes(q) ||
        v.deviceType?.toLowerCase().includes(q),
    )
  }, [rawVisitors, filterQuery, selectedCountry])

  const totalPages = Math.max(1, Math.ceil(filteredVisitors.length / PAGE_SIZE))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const paginatedVisitors = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE
    return filteredVisitors.slice(start, start + PAGE_SIZE)
  }, [filteredVisitors, safeCurrentPage])

  const handleSelectCountry = (code: string | null) => {
    setSelectedCountry(code)
    setCurrentPage(1)
  }

  const handleSelectCity = (city: string | null) => {
    if (city) {
      setFilterQuery(city)
      setCurrentPage(1)
    }
  }

  return (
    <div className="live-visitors">
      {/* Widget Header */}
      <div className="live-visitors__header">
        <div className="live-visitors__header-left">
          <h2 className="live-visitors__title">
            <Globe size={20} />
            {t.title}
          </h2>

          <div
            className={`live-visitors__live-badge ${stats.enabled === false ? 'is-disabled' : ''}`}
          >
            <span
              className={`live-visitors__pulse-ring ${
                stats.enabled === false ? 'is-disabled' : ''
              }`}
            />
            <span>
              {stats.enabled === false
                ? locale === 'ar'
                  ? 'التتبع معطّل'
                  : 'Tracking Disabled'
                : `${t.liveNow}: ${stats.totalActive} ${t.activeVisitors}`}
            </span>
          </div>
        </div>

        <div className="live-visitors__header-actions">
          {/* Driver Badge (Redis vs Database) */}
          <div
            className={`live-visitors__driver-badge ${stats.driver === 'redis' ? 'is-redis' : ''}`}
            title={`Active Storage Driver: ${stats.driver}`}
          >
            {stats.driver === 'redis' ? (
              <>
                <Zap size={13} />
                <span>{t.driverRedis}</span>
              </>
            ) : (
              <>
                <Database size={13} />
                <span>{t.driverDatabase}</span>
              </>
            )}
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            className={`live-visitors__refresh-btn ${isRefreshing ? 'is-spinning' : ''}`}
            title={t.refresh}
            aria-label={t.refresh}
            onClick={() => fetchLiveStats()}
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Disabled State Banner */}
      {stats.enabled === false ? (
        <div className="live-visitors__disabled-banner">
          <div className="live-visitors__disabled-card">
            <div className="live-visitors__disabled-icon-wrap">
              <EyeOff size={32} className="live-visitors__disabled-icon" />
            </div>
            <h3 className="live-visitors__disabled-title">
              {t.trackingDisabledTitle || 'Live Visitor Tracking is Disabled'}
            </h3>
            <p className="live-visitors__disabled-desc">
              {t.trackingDisabledMessage ||
                'Live visitor tracking is currently disabled to maximize site performance. You can enable it in Website Settings → Site Status.'}
            </p>
            <div className="live-visitors__disabled-actions">
              <Link href="/admin/globals/settings" className="live-visitors__settings-btn">
                <Settings size={15} />
                <span>{t.goToSettings || 'Open Website Settings'}</span>
              </Link>
              <button
                type="button"
                onClick={() => fetchLiveStats()}
                className={`live-visitors__recheck-btn ${isRefreshing ? 'is-spinning' : ''}`}
                title={t.refresh}
              >
                <RefreshCw size={14} />
                <span>{t.refresh}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Country Drilldown Breadcrumb Banner (if country selected) */}
          {selectedCountryInfo && (
            <div className="live-visitors__drilldown-banner">
              <div className="live-visitors__drilldown-breadcrumb">
                <button
                  type="button"
                  onClick={() => handleSelectCountry(null)}
                  className="live-visitors__drilldown-home-btn"
                >
                  <Globe size={14} />
                  <span>{t.globalView}</span>
                </button>
                <span className="live-visitors__drilldown-separator">/</span>
                <div className="live-visitors__drilldown-target">
                  <span className="live-visitors__drilldown-flag">{selectedCountryInfo.flag}</span>
                  <span className="live-visitors__drilldown-name">{selectedCountryInfo.name}</span>
                  <span className="live-visitors__drilldown-badge">
                    {selectedCountryInfo.active} {t.activeVisitors}{' '}
                    {selectedCountryInfo.pct > 0 && `(${selectedCountryInfo.pct}%)`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSelectCountry(null)}
                className="live-visitors__drilldown-back-btn"
              >
                <ArrowLeft size={13} className="live-visitors__back-icon" />
                <span>{t.backToGlobal}</span>
              </button>
            </div>
          )}

          {/* Full Width Hero World Map Section (Switches to US State Atlas when USA selected) */}
          <div className="live-visitors__map-hero">
            <WorldMap
              byCountry={stats.byCountry}
              totalActive={stats.totalActive}
              selectedCountry={selectedCountry}
              recentVisitors={rawVisitors}
              onSelectCountry={handleSelectCountry}
              onSelectCity={handleSelectCity}
              locale={locale as 'en' | 'ar'}
            />
          </div>

          {/* 2-Column Analytics Breakdown: Top Countries/Cities & Top Pages */}
          <div className="live-visitors__analytics-grid">
            {/* Left Panel: Top Countries (Global) OR Top Cities & Regions (Drilldown) */}
            <div className="live-visitors__panel">
              <div className="live-visitors__panel-title">
                <div className="live-visitors__panel-title-left">
                  {selectedCountryInfo ? <Building size={14} /> : <Activity size={14} />}
                  <span>
                    {selectedCountryInfo
                      ? `${t.topCitiesAndRegions} (${selectedCountryInfo.name})`
                      : t.topCountries}
                  </span>
                </div>
                {!selectedCountryInfo && (
                  <span className="live-visitors__hint-text">{t.viewCountry}</span>
                )}
              </div>

              {selectedCountryInfo ? (
                displayedTopCities.length > 0 ? (
                  <div className="live-visitors__country-list">
                    {displayedTopCities.map((c) => (
                      <div key={c.name} className="live-visitors__country-item">
                        <div className="live-visitors__country-row">
                          <div className="live-visitors__country-info">
                            <MapPin size={12} className="live-visitors__city-icon" />
                            <span>{c.name}</span>
                          </div>
                          <div className="live-visitors__country-count">
                            {c.count} {c.percentage > 0 && `(${c.percentage}%)`}
                          </div>
                        </div>
                        <div className="live-visitors__progress-bg">
                          <div
                            className="live-visitors__progress-fill"
                            style={{ width: `${Math.max(c.percentage, 5)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="live-visitors__empty-state">
                    {selectedCountryInfo.active > 0
                      ? t.noCitiesRecorded
                      : `${t.noActiveVisitors} (${selectedCountryInfo.name})`}
                  </div>
                )
              ) : topCountries.length > 0 ? (
                <div className="live-visitors__country-list">
                  {topCountries.map((c) => {
                    const isSelected = selectedCountry?.toUpperCase() === c.code.toUpperCase()

                    return (
                      <div
                        key={c.code}
                        className={`live-visitors__country-item ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => handleSelectCountry(isSelected ? null : c.code)}
                        role="button"
                        tabIndex={0}
                        title={`${c.country} - ${c.active} active`}
                      >
                        <div className="live-visitors__country-row">
                          <div className="live-visitors__country-info">
                            <span>{c.flag || '🌐'}</span>
                            <span>{c.country}</span>
                            {isSelected && (
                              <span className="live-visitors__selected-pill">
                                <MapPin size={10} />
                              </span>
                            )}
                          </div>
                          <div className="live-visitors__country-count">
                            {c.active} {c.percentage > 0 && `(${c.percentage}%)`}
                          </div>
                        </div>
                        <div className="live-visitors__progress-bg">
                          <div
                            className={`live-visitors__progress-fill ${
                              isSelected ? 'is-selected' : ''
                            }`}
                            style={{ width: `${Math.max(c.percentage, 5)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="live-visitors__empty-state">{t.noActiveVisitors}</div>
              )}
            </div>

            {/* Right Panel: Top Pages Leaderboard (Filtered by country when drilled down) */}
            <div className="live-visitors__panel">
              <div className="live-visitors__panel-title">
                <div className="live-visitors__panel-title-left">
                  <FileText size={14} />
                  <span>{t.topPages}</span>
                </div>
                {selectedCountryInfo && (
                  <span className="live-visitors__filter-badge">
                    {selectedCountryInfo.flag} {selectedCountryInfo.name}
                  </span>
                )}
              </div>

              {displayedTopPages.length > 0 ? (
                <div className="live-visitors__pages-list">
                  {displayedTopPages.map((p) => (
                    <div key={p.path} className="live-visitors__page-item">
                      <span className="live-visitors__page-path" title={p.path}>
                        {p.path}
                      </span>
                      <span className="live-visitors__page-badge">
                        {p.active} {locale === 'ar' ? 'قارئ' : 'reading'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="live-visitors__empty-state">
                  {selectedCountryInfo
                    ? `${t.noActivePages} (${selectedCountryInfo.name})`
                    : t.noActivePages}
                </div>
              )}
            </div>
          </div>

          {/* Compact Paginated Real-Time Active Visitors Feed */}
          <div className="live-visitors__sessions-panel">
            <div className="live-visitors__panel-title">
              <div className="live-visitors__panel-title-left">
                <Users size={15} />
                <span>{t.activeVisitorsList}</span>
                <span className="live-visitors__sessions-count">{filteredVisitors.length}</span>
                {selectedCountryInfo && (
                  <span className="live-visitors__filter-badge">
                    {selectedCountryInfo.flag} {selectedCountryInfo.name}
                  </span>
                )}
              </div>

              {/* Quick Filter Search Box */}
              {rawVisitors.length > 3 && (
                <div className="live-visitors__search-wrapper">
                  <Search size={12} className="live-visitors__search-icon" />
                  <input
                    type="text"
                    className="live-visitors__search-input"
                    placeholder={t.searchVisitors}
                    value={filterQuery}
                    onChange={(e) => {
                      setFilterQuery(e.target.value)
                      setCurrentPage(1)
                    }}
                  />
                </div>
              )}
            </div>

            {paginatedVisitors.length > 0 ? (
              <>
                <div className="live-visitors__table-wrapper">
                  <table className="live-visitors__table">
                    <thead>
                      <tr>
                        <th>{t.visitor}</th>
                        <th>{t.page}</th>
                        <th>{t.device}</th>
                        <th>{t.lastActivity}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedVisitors.map((visitor: LiveSession) => {
                        const flag = codeToFlagEmoji(visitor.countryCode) || '🌐'
                        const shortId = visitor.sessionId.slice(-6)
                        const isCountryMatch =
                          selectedCountry &&
                          visitor.countryCode?.toUpperCase() === selectedCountry.toUpperCase()

                        const locationLabel = visitor.city
                          ? `${visitor.city}${visitor.region ? `, ${visitor.region}` : ''}`
                          : visitor.region
                            ? `${visitor.region}, ${visitor.countryName || visitor.countryCode}`
                            : visitor.countryName || visitor.countryCode

                        return (
                          <tr
                            key={visitor.sessionId}
                            className={isCountryMatch ? 'is-country-match' : ''}
                          >
                            <td>
                              <div className="live-visitors__visitor-cell">
                                <span className="live-visitors__visitor-flag">{flag}</span>
                                <div className="live-visitors__visitor-details">
                                  <span className="live-visitors__visitor-country">
                                    {locationLabel}
                                  </span>
                                  <span className="live-visitors__visitor-id">#{shortId}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="live-visitors__page-tag" title={visitor.currentPath}>
                                {visitor.currentPath}
                              </span>
                            </td>
                            <td>
                              <div className="live-visitors__device-cell">
                                {renderDeviceIcon(visitor.deviceType)}
                                <span>
                                  {visitor.deviceType || 'Desktop'}
                                  {visitor.browser ? ` • ${visitor.browser}` : ''}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="live-visitors__time-cell">
                                <span className="live-visitors__pulse-dot" />
                                <span suppressHydrationWarning>
                                  {formatLastSeen(visitor.lastSeenAt, locale as 'en' | 'ar')}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls Footer */}
                {totalPages > 1 && (
                  <div className="live-visitors__pagination">
                    <span className="live-visitors__pagination-info">
                      {safeCurrentPage} {t.pageOf} {totalPages}
                    </span>

                    <div className="live-visitors__pagination-actions">
                      <button
                        type="button"
                        disabled={safeCurrentPage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="live-visitors__pagination-btn"
                        title={t.prev}
                        aria-label={t.prev}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={safeCurrentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="live-visitors__pagination-btn"
                        title={t.next}
                        aria-label={t.next}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="live-visitors__empty-state">
                {selectedCountryInfo
                  ? `${t.noActiveSessions} (${selectedCountryInfo.name})`
                  : t.noActiveSessions}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
