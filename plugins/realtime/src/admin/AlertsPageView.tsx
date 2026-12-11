'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Gutter, useStepNav } from '@payloadcms/ui'
import { AlertCard, type AlertCardData } from './AlertCard'
import { AlertsSkeleton } from './AlertsSkeleton'
import { AlertsPagination } from './AlertsPagination'
import {
  getUserAlertsAction,
  markAlertsAsSeenAction,
  dismissAlertAction,
} from '../actions/alerts.action'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlertsPageViewProps {
  /** Optional initial alerts passed down from a parent or server component. */
  initialAlerts?: AlertCardData[]
  /** Explicit locale code ('en', 'ar'). Defaults to cookie or 'en'. */
  locale?: string
  /** Payload custom admin view props if mounted via admin.components.views */
  initPageResult?: any
  searchParams?: any
}

type PriorityFilter = 'all' | 'high' | 'medium-low'

// ─── Translations ─────────────────────────────────────────────────────────────

const PAGE_TRANSLATIONS: Record<
  string,
  {
    title: string
    subtitle: string
    dashboard: string
    alerts: string
    refresh: string
    searchPlaceholder: string
    filters: {
      all: string
      high: string
      mediumLow: string
    }
    empty: {
      filteredTitle: string
      filtered: string
      allTitle: string
      all: string
    }
  }
> = {
  en: {
    title: 'My Alerts',
    subtitle: 'Manage and review real-time alerts and urgent notifications.',
    dashboard: 'Dashboard',
    alerts: 'Alerts',
    refresh: 'Refresh',
    searchPlaceholder: 'Search alerts by keyword...',
    filters: {
      all: 'All',
      high: 'Critical & High',
      mediumLow: 'Medium & Low',
    },
    empty: {
      filteredTitle: 'No alerts found',
      filtered: 'No alerts found matching your search or filters.',
      allTitle: 'No alerts on record',
      all: 'There are currently no alerts recorded in the system.',
    },
  },
  ar: {
    title: 'تنبيهاتي',
    subtitle: 'إدارة واستعراض التنبيهات الفورية والإشعارات العاجلة.',
    dashboard: 'لوحة التحكم',
    alerts: 'التنبيهات',
    refresh: 'تحديث',
    searchPlaceholder: 'البحث في التنبيهات...',
    filters: {
      all: 'الكل',
      high: 'عالية وحرجة',
      mediumLow: 'متوسطة ومنخفضة',
    },
    empty: {
      filteredTitle: 'لم يتم العثور على أي تنبيهات',
      filtered: 'لم يتم العثور على أي تنبيهات تطابق بحثك أو تصنيفك.',
      allTitle: 'لا توجد تنبيهات مسجلة',
      all: 'لا يوجد أي تنبيهات مسجلة في النظام حالياً.',
    },
  },
}

function resolveLocale(propLocale?: string): string {
  if (propLocale) return propLocale
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|;\s*)payload-lng=([^;]*)/)
    if (match?.[1]) return match[1]
    const htmlLang = document.documentElement.lang
    if (htmlLang) return htmlLang
  }
  return 'en'
}

/**
 * AlertsPageView — Full-screen custom admin view for managing all alerts.
 *
 * Implements Alert Lifecycle:
 * - Active tabs filter strictly by `status === 'active'` (viewing an alert does NOT remove it from active)
 * - Resolved tab filters by `status === 'resolved'`
 * - All tab displays all alerts preserving complete audit history
 * - Mark as seen clears impression/badge indicators
 */
export const AlertsPageView: React.FC<AlertsPageViewProps> = ({
  initialAlerts,
  locale: propLocale,
}) => {
  const { setStepNav } = useStepNav()
  const [alerts, setAlerts] = useState<AlertCardData[]>(() =>
    initialAlerts ? initialAlerts.filter((a) => !a.dismissed) : [],
  )
  const [isLoading, setIsLoading] = useState(!initialAlerts)
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')
  const [resolvedLocale, setResolvedLocale] = useState('en')
  const ITEMS_PER_PAGE = 10

  useEffect(() => {
    setResolvedLocale(resolveLocale(propLocale))
  }, [propLocale])

  const isArabic = resolvedLocale.toLowerCase().startsWith('ar')
  const t = isArabic ? PAGE_TRANSLATIONS.ar : PAGE_TRANSLATIONS.en

  useEffect(() => {
    setStepNav([
      {
        label: isArabic ? 'التنبيهات' : 'Alerts',
      },
    ])
  }, [setStepNav, isArabic])

  const fetchAlerts = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await getUserAlertsAction({
        limit: 200,
        status: 'all',
      })
      const nonDismissed = (data as AlertCardData[]).filter((a) => !a.dismissed)
      setAlerts(nonDismissed)

      // When admin opens the alerts page, mark the displayed unseen alerts as seen
      const unseenAlerts = nonDismissed.filter((a) => !a.seen)
      if (unseenAlerts.length > 0) {
        const unseenIds = unseenAlerts.map((a) => a.id)
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[AlertsPageView] Failed to mark alerts as seen:', err),
        )
        setAlerts((prev) =>
          prev.map((a) => (unseenIds.includes(a.id) ? { ...a, seen: true } : a)),
        )
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('asaas:alerts:seen', {
              detail: { ids: unseenIds, count: unseenIds.length },
            }),
          )
        }
      }
    } catch (err) {
      console.error('[AlertsPageView] Failed to load alerts:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!initialAlerts) {
      fetchAlerts()
    } else if (initialAlerts.length > 0) {
      const unseenAlerts = initialAlerts.filter((a) => !a.seen && !a.dismissed)
      if (unseenAlerts.length > 0) {
        const unseenIds = unseenAlerts.map((a) => a.id)
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[AlertsPageView] Failed to mark initial alerts as seen:', err),
        )
        setAlerts((prev) =>
          prev.map((a) => (unseenIds.includes(a.id) ? { ...a, seen: true } : a)),
        )
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('asaas:alerts:seen', {
              detail: { ids: unseenIds, count: unseenIds.length },
            }),
          )
        }
      }
    }
  }, [initialAlerts, fetchAlerts])

  const handleMarkSeen = useCallback(async (id: string | number) => {
    setAlerts((prev) =>
      prev.map((a) => (String(a.id) === String(id) ? { ...a, seen: true } : a)),
    )
    try {
      await markAlertsAsSeenAction([id])
    } catch (err) {
      console.error('[AlertsPageView] Mark alert as seen failed:', err)
    }
  }, [])

  const handleDismiss = useCallback(async (id: string | number) => {
    // Optimistically remove dismissed alert so it immediately disappears from view
    setAlerts((prev) => prev.filter((a) => String(a.id) !== String(id)))
    try {
      await dismissAlertAction(id)
    } catch (err) {
      console.error('[AlertsPageView] Dismiss alert failed:', err)
    }
  }, [])

  // Filtered Alerts calculation
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      // 1. Priority filter
      if (priorityFilter === 'high' && alert.priority !== '4' && alert.priority !== '5') {
        return false
      }
      if (priorityFilter === 'medium-low' && (alert.priority === '4' || alert.priority === '5')) {
        return false
      }

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const titleMatch = alert.title?.toLowerCase().includes(q)
        const descMatch = alert.description?.toLowerCase().includes(q)
        return titleMatch || descMatch
      }

      return true
    })
  }, [alerts, priorityFilter, searchQuery])

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / ITEMS_PER_PAGE))
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages)
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredAlerts.length)
  const paginatedAlerts = useMemo(
    () => filteredAlerts.slice(startIndex, endIndex),
    [filteredAlerts, startIndex, endIndex],
  )

  // Counts for filters
  const highCount = useMemo(
    () => alerts.filter((a) => a.priority === '4' || a.priority === '5').length,
    [alerts],
  )
  const mediumLowCount = useMemo(
    () => alerts.filter((a) => a.priority !== '4' && a.priority !== '5').length,
    [alerts],
  )
  const totalCount = alerts.length

  const badgeStyle = (variant: 'neutral' | 'active' | 'high'): React.CSSProperties => {
    if (variant === 'high') {
      return {
        fontSize: '0.6875rem',
        fontWeight: 700,
        background: '#ef4444',
        color: '#ffffff',
        padding: '0.05rem 0.4rem',
        borderRadius: '999px',
        lineHeight: 1.2,
      }
    }
    if (variant === 'active') {
      return {
        fontSize: '0.6875rem',
        fontWeight: 700,
        background: 'rgba(255, 255, 255, 0.22)',
        color: '#ffffff',
        padding: '0.05rem 0.4rem',
        borderRadius: '999px',
        lineHeight: 1.2,
      }
    }
    return {
      fontSize: '0.6875rem',
      fontWeight: 600,
      background: 'var(--theme-elevation-200, #cbd5e1)',
      color: 'var(--theme-elevation-800, #334155)',
      padding: '0.05rem 0.4rem',
      borderRadius: '999px',
      lineHeight: 1.2,
    }
  }

  const filterBtnStyle = (isActive: boolean): React.CSSProperties => ({
    background: isActive
      ? 'var(--theme-elevation-800, #0f172a)'
      : 'var(--theme-elevation-0, #ffffff)',
    border: isActive
      ? '1px solid var(--theme-elevation-800, #0f172a)'
      : '1px solid var(--theme-elevation-200, #cbd5e1)',
    color: isActive ? 'var(--theme-elevation-0, #ffffff)' : 'var(--theme-text, #0f172a)',
    cursor: 'pointer',
    fontSize: '0.8125rem',
    fontWeight: isActive ? 600 : 500,
    padding: '0.42rem 0.8rem',
    borderRadius: '999px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    transition: 'all 0.15s ease',
  })

  return (
    <div
      className="collection-list collection-list--alerts"
      style={{
        direction: isArabic ? 'rtl' : 'ltr',
        fontFamily: 'inherit',
      }}
    >
      <style>{`
        @keyframes alerts-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      <Gutter className="collection-list__wrap">
        {/* Main Title & Action Bar */}
        <header
          className="list-header"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: 'var(--base, 1.5rem)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
              <h1
                style={{
                  fontSize: '1.75rem',
                  fontWeight: 700,
                  color: 'var(--theme-text, #0f172a)',
                  margin: 0,
                  lineHeight: 1.2,
                }}
              >
                {t.title}
              </h1>
              {totalCount > 0 && (
                <span
                  style={{
                    background: 'var(--theme-elevation-800, #0f172a)',
                    color: 'var(--theme-elevation-0, #ffffff)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.55rem',
                    borderRadius: '999px',
                    lineHeight: 1.2,
                  }}
                >
                  {totalCount}
                </span>
              )}
            </div>
            <p
              style={{
                margin: '0.375rem 0 0',
                fontSize: '0.875rem',
                color: 'var(--theme-elevation-500, #64748b)',
              }}
            >
              {t.subtitle}
            </p>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={fetchAlerts}
              disabled={isLoading}
              style={{
                background: 'var(--theme-elevation-0, #ffffff)',
                border: '1px solid var(--theme-elevation-200, #cbd5e1)',
                borderRadius: '6px',
                padding: '0.5rem 0.875rem',
                fontSize: '0.8125rem',
                fontWeight: 500,
                color: 'var(--theme-text, #0f172a)',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                transition: 'all 0.15s ease',
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  animation: isLoading ? 'alerts-spin 0.8s linear infinite' : 'none',
                  flexShrink: 0,
                }}
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
              <span>{t.refresh}</span>
            </button>
          </div>
        </header>

        {/* Filter Tabs and Search Bar */}
        <div
          style={{
            background: 'var(--theme-elevation-50, #ffffff)',
            border: '1px solid var(--theme-elevation-150, #e2e8f0)',
            borderRadius: '10px',
            padding: '1.25rem',
            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              borderBottom: '1px solid var(--theme-elevation-150, #e2e8f0)',
              paddingBottom: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            {/* Priority Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setPriorityFilter('all')
                  setCurrentPage(1)
                }}
                style={filterBtnStyle(priorityFilter === 'all')}
              >
                <span>{t.filters.all}</span>
                <span style={badgeStyle(priorityFilter === 'all' ? 'active' : 'neutral')}>
                  {totalCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPriorityFilter('high')
                  setCurrentPage(1)
                }}
                style={filterBtnStyle(priorityFilter === 'high')}
              >
                <span>{t.filters.high}</span>
                {highCount > 0 && <span style={badgeStyle('high')}>{highCount}</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPriorityFilter('medium-low')
                  setCurrentPage(1)
                }}
                style={filterBtnStyle(priorityFilter === 'medium-low')}
              >
                <span>{t.filters.mediumLow}</span>
                {mediumLowCount > 0 && (
                  <span style={badgeStyle(priorityFilter === 'medium-low' ? 'active' : 'neutral')}>
                    {mediumLowCount}
                  </span>
                )}
              </button>
            </div>

            {/* Search Input */}
            <div style={{ minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder={t.searchPlaceholder}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.8125rem',
                  border: '1px solid var(--theme-elevation-200, #cbd5e1)',
                  borderRadius: '6px',
                  background: 'var(--theme-elevation-0, #ffffff)',
                  color: 'var(--theme-text, #0f172a)',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {/* Alerts List */}
          {isLoading ? (
            <AlertsSkeleton count={5} />
          ) : filteredAlerts.length === 0 ? (
            <div
              style={{
                padding: '4.5rem 1.5rem',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Subtle Elevated Icon Circle */}
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background:
                    priorityFilter === 'all' && !searchQuery
                      ? 'rgba(16, 185, 129, 0.08)'
                      : 'var(--theme-elevation-100, #f1f5f9)',
                  border: `1px solid ${
                    priorityFilter === 'all' && !searchQuery
                      ? 'rgba(16, 185, 129, 0.2)'
                      : 'var(--theme-elevation-200, #e2e8f0)'
                  }`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem',
                  color:
                    priorityFilter === 'all' && !searchQuery
                      ? '#10b981'
                      : 'var(--theme-elevation-500, #64748b)',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                }}
              >
                {searchQuery || priorityFilter !== 'all' ? (
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                ) : (
                  <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M10.268 21a2 2 0 0 0 3.464 0" />
                    <path d="M19.353 14.653A2 2 0 0 1 20 16.142V17H4v-.858a2 2 0 0 1 .647-1.489L6 13V8a6 6 0 0 1 10.37-4.148" />
                    <path d="m15 8 2 2 4-4" />
                  </svg>
                )}
              </div>

              <h3
                style={{
                  margin: '0 0 0.35rem 0',
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: 'var(--theme-text, #0f172a)',
                }}
              >
                {searchQuery || priorityFilter !== 'all'
                  ? t.empty.filteredTitle
                  : t.empty.allTitle}
              </h3>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.875rem',
                  color: 'var(--theme-elevation-500, #64748b)',
                  maxWidth: '440px',
                  lineHeight: 1.5,
                }}
              >
                {searchQuery || priorityFilter !== 'all'
                  ? t.empty.filtered
                  : t.empty.all}
              </p>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.625rem',
                }}
              >
                {paginatedAlerts.map((alert) => (
                  <AlertCard
                    key={alert.id}
                    alert={alert}
                    locale={resolvedLocale}
                    showDescription={true}
                    onDismiss={handleDismiss}
                    onMarkSeen={handleMarkSeen}
                  />
                ))}
              </div>

              {/* Modular Pagination Controls */}
              <AlertsPagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                totalCount={filteredAlerts.length}
                startIndex={startIndex}
                endIndex={endIndex}
                onPageChange={setCurrentPage}
                isArabic={isArabic}
              />
            </>
          )}
        </div>
      </Gutter>
    </div>
  )
}

/** Legacy alias for backward compatibility */
export const AdminAlertsPage = AlertsPageView

export default AlertsPageView
