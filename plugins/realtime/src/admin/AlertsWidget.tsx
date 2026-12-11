'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { AlertCard, type AlertCardData } from './AlertCard'
import { getUserAlertsAction, markAlertsAsSeenAction } from '../actions/alerts.action'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlertsWidgetProps {
  /** Maximum number of active alerts to display. Defaults to 5. */
  limit?: number
  /** Initial alerts passed from server component if available. */
  initialAlerts?: AlertCardData[]
  /** Preferred locale code (e.g. 'en', 'ar'). Defaults to cookie or 'en'. */
  locale?: string
  /** Custom title for the widget. */
  title?: string
  /** URL for the "View all alerts" link. Defaults to '/admin/my-alerts'. */
  viewAllHref?: string
  /** Whether to show the "View all" link footer. Defaults to true. */
  showViewAll?: boolean
  /** Callback triggered when an alert is dismissed. */
  onAlertDismissed?: (id: string | number) => void
  /** Custom container style. */
  style?: React.CSSProperties
  /** Optional custom CSS class name. */
  className?: string
}

// ─── Translations ─────────────────────────────────────────────────────────────

const WIDGET_TRANSLATIONS: Record<
  string,
  { recentAlerts: string; noAlerts: string; viewAll: string; refresh: string }
> = {
  en: {
    recentAlerts: 'Recent Alerts',
    noAlerts: 'No active alerts. Everything is running smoothly.',
    viewAll: 'View all alerts',
    refresh: 'Refresh',
  },
  ar: {
    recentAlerts: 'أحدث التنبيهات',
    noAlerts: 'لا توجد تنبيهات نشطة حالياً. كل شيء يعمل بسلاسة.',
    viewAll: 'عرض جميع التنبيهات',
    refresh: 'تحديث',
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
 * AlertsWidget — Portable, real-time dashboard widget for Payload CMS Admin.
 *
 * Displays active alerts for the currently logged-in user.
 * Supports auto-refresh, dismissive actions, and full bilingual (EN/AR) styling.
 */
export const AlertsWidget: React.FC<AlertsWidgetProps> = ({
  limit = 5,
  initialAlerts,
  locale: propLocale,
  title,
  viewAllHref = '/admin/my-alerts',
  showViewAll = true,
  onAlertDismissed,
  style,
  className,
}) => {
  const [alerts, setAlerts] = useState<AlertCardData[]>(initialAlerts || [])
  const [isLoading, setIsLoading] = useState(!initialAlerts)
  const [resolvedLocale, setResolvedLocale] = useState('en')

  useEffect(() => {
    setResolvedLocale(resolveLocale(propLocale))
  }, [propLocale])

  const isArabic = resolvedLocale.toLowerCase().startsWith('ar')
  const t = isArabic ? WIDGET_TRANSLATIONS.ar : WIDGET_TRANSLATIONS.en

  const fetchAlerts = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await getUserAlertsAction({
        limit,
        status: 'active',
      })
      const alertData = (data as AlertCardData[]) || []
      setAlerts(alertData)

      // Identify unseen alerts displayed in this widget and mark them as seen
      const unseenList = alertData.filter((a) => !a.seen)
      if (unseenList.length > 0) {
        const unseenIds = unseenList.map((a) => a.id)
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[AlertsWidget] Failed to mark alerts as seen:', err),
        )
        // Mark them as seen locally
        setAlerts((prev) =>
          prev.map((a) => (unseenIds.includes(a.id) ? { ...a, seen: true } : a)),
        )
        // Broadcast so NotificationBellAction decrements unseen count immediately
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('asaas:alerts:seen', {
              detail: { ids: unseenIds, count: unseenIds.length },
            }),
          )
        }
      }
    } catch (err) {
      console.error('[AlertsWidget] Failed to load alerts:', err)
    } finally {
      setIsLoading(false)
    }
  }, [limit])

  useEffect(() => {
    if (!initialAlerts) {
      fetchAlerts()
    } else if (initialAlerts.length > 0) {
      const unseenList = initialAlerts.filter((a) => !a.seen)
      if (unseenList.length > 0) {
        const unseenIds = unseenList.map((a) => a.id)
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[AlertsWidget] Failed to mark initial alerts as seen:', err),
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

  const handleDismiss = useCallback(
    (id: string | number) => {
      setAlerts((prev) => prev.filter((a) => String(a.id) !== String(id)))
      onAlertDismissed?.(id)
    },
    [onAlertDismissed],
  )

  return (
    <div
      className={`asaas-dashboard ${className || ''}`.trim()}
      style={{
        padding: '0 0 1rem',
        direction: isArabic ? 'rtl' : 'ltr',
        fontFamily: 'inherit',
        ...style,
      }}
    >
      <style>{`
        @keyframes alerts-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div className="asaas-dashboard__section" style={{ marginTop: 0 }}>
        {/* Header with Title and Refresh */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <h2
              className="asaas-dashboard__section-title"
              style={{
                margin: 0,
                fontSize: '0.875rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--theme-elevation-500, #8892aa)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <span>{title || t.recentAlerts}</span>
              {alerts.length > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 6px',
                    borderRadius: '10px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: 'normal',
                    textTransform: 'none',
                    background: 'var(--theme-elevation-150, #e2e8f0)',
                    color: 'var(--theme-elevation-800, #1e293b)',
                    border: '1px solid var(--theme-elevation-300, #cbd5e1)',
                    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                    lineHeight: 1,
                  }}
                >
                  {alerts.length}
                </span>
              )}
            </h2>
          </div>

          <button
            type="button"
            onClick={fetchAlerts}
            disabled={isLoading}
            title={t.refresh}
            aria-label={t.refresh}
            style={{
              background: 'var(--theme-elevation-50, #ffffff)',
              border: '1px solid var(--theme-elevation-300, #cbd5e1)',
              borderRadius: '6px',
              padding: '0.375rem 0.75rem',
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'var(--theme-text, #0f172a)',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              lineHeight: 1,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
              transition: 'all 0.15s ease',
              opacity: isLoading ? 0.7 : 1,
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.currentTarget.style.background = 'var(--theme-elevation-100, #f8fafc)'
                e.currentTarget.style.borderColor = 'var(--theme-elevation-400, #94a3b8)'
                e.currentTarget.style.color = '#2563eb'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--theme-elevation-50, #ffffff)'
              e.currentTarget.style.borderColor = 'var(--theme-elevation-300, #cbd5e1)'
              e.currentTarget.style.color = 'var(--theme-text, #0f172a)'
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#2563eb"
              strokeWidth="2.5"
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
            <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>{t.refresh}</span>
          </button>
        </div>

        {/* Content: List or Empty State */}
        {alerts.length === 0 ? (
          <div
            style={{
              background: 'var(--theme-elevation-50, #f8fafc)',
              border: '1px dashed var(--theme-elevation-200, #e2e8f0)',
              borderRadius: '10px',
              padding: '1.25rem 1rem',
              textAlign: 'center',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.625rem',
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ color: 'var(--theme-elevation-400, #94a3b8)', flexShrink: 0 }}
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <p
              style={{
                margin: 0,
                color: 'var(--theme-elevation-600, #64748b)',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
            >
              {isLoading ? (isArabic ? 'جاري التحميل...' : 'Loading...') : t.noAlerts}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            {alerts.map((alert) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                locale={resolvedLocale}
                onDismiss={handleDismiss}
                onMarkSeen={(id) => {
                  setAlerts((prev) =>
                    prev.map((a) =>
                      String(a.id) === String(id) ? { ...a, seen: true } : a,
                    ),
                  )
                }}
              />
            ))}
          </div>
        )}

        {/* Footer "View all" Link */}
        {showViewAll && alerts.length > 0 && (
          <div
            style={{
              marginTop: '0.875rem',
              display: 'flex',
              justifyContent: isArabic ? 'flex-start' : 'flex-end',
            }}
          >
            <a
              href={viewAllHref}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: '#2563eb',
                background: 'rgba(37, 99, 235, 0.06)',
                border: '1px solid rgba(37, 99, 235, 0.22)',
                borderRadius: '6px',
                padding: '0.375rem 0.85rem',
                textDecoration: 'none',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(37, 99, 235, 0.12)'
                e.currentTarget.style.borderColor = 'rgba(37, 99, 235, 0.4)'
                e.currentTarget.style.color = '#1d4ed8'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(37, 99, 235, 0.06)'
                e.currentTarget.style.borderColor = 'rgba(37, 99, 235, 0.22)'
                e.currentTarget.style.color = '#2563eb'
              }}
            >
              <span>{t.viewAll}</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  transform: isArabic ? 'scaleX(-1)' : 'none',
                  transition: 'transform 0.15s ease',
                }}
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </a>
          </div>
        )}
      </div>
    </div>
  )
}

/** Legacy alias for backward compatibility */
export const AdminAlertsWidget = AlertsWidget

export default AlertsWidget
