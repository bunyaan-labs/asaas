'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  getDropdownAlertsAction,
  getUnseenAlertsCountAction,
  markAlertsAsSeenAction,
  dismissAlertAction,
} from '../actions/alerts.action'
import {
  RealtimeToastListener,
  type DropdownAlertItem,
} from '../components/RealtimeToastListener'

// Re-export type for backward compatibility
export type { DropdownAlertItem }

export interface NotificationBellActionProps {
  /** Maximum alerts to load in the first batch. Defaults to 8. */
  initialLimit?: number
  /** Alerts to fetch per scroll batch. Defaults to 6. */
  batchLimit?: number
  /** Custom view all link. Defaults to '/admin/my-alerts'. */
  viewAllHref?: string
  /** Custom class name */
  className?: string
  /** Custom style override */
  style?: React.CSSProperties
}

// ─── Localization Dictionary ──────────────────────────────────────────────────

const TRANSLATIONS = {
  en: {
    notifications: 'Notifications',
    unseen: 'new',
    markAllSeen: 'Mark all as seen',
    noAlerts: 'No notifications',
    allCaughtUp: 'You are all caught up!',
    viewAll: 'View all in Alerts Page',
    loading: 'Loading notifications...',
    loadingMore: 'Loading more...',
    justNow: 'Just now',
    minuteAgo: '1m ago',
    minutesAgo: (m: number) => `${m}m ago`,
    hourAgo: '1h ago',
    hoursAgo: (h: number) => `${h}h ago`,
    dayAgo: '1d ago',
    daysAgo: (d: number) => `${d}d ago`,
    dismiss: 'Dismiss',
    urgent: 'Urgent',
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  },
  ar: {
    notifications: 'الإشعارات',
    unseen: 'جديد',
    markAllSeen: 'تحديد الكل كمشاهد',
    noAlerts: 'لا توجد إشعارات',
    allCaughtUp: 'لقد اطلعت على كافة التنبيهات!',
    viewAll: 'عرض جميع التنبيهات في صفحة التنبيهات',
    loading: 'جاري تحميل الإشعارات...',
    loadingMore: 'جاري تحميل المزيد...',
    justNow: 'الآن',
    minuteAgo: 'منذ دقيقة',
    minutesAgo: (m: number) => `منذ ${m} دقيقة`,
    hourAgo: 'منذ ساعة',
    hoursAgo: (h: number) => `منذ ${h} ساعات`,
    dayAgo: 'منذ يوم',
    daysAgo: (d: number) => `منذ ${d} أيام`,
    dismiss: 'تجاهل',
    urgent: 'طارئ',
    critical: 'حرج',
    high: 'مرتفع',
    medium: 'متوسط',
    low: 'منخفض',
  },
}

import { PRIORITY_META, resolveAdminLocale } from './constants'
import { useRealtimeDateFormat } from './useRealtimeDateFormat'

function formatRelativeTime(
  dateString: string,
  isArabic: boolean,
  fallbackFormatDate: (d: Date) => string,
): string {
  try {
    const date = new Date(dateString)
    const diffMs = Date.now() - date.getTime()
    const diffSec = Math.floor(diffMs / 1000)
    const diffMin = Math.floor(diffSec / 60)
    const diffHours = Math.floor(diffMin / 60)
    const diffDays = Math.floor(diffHours / 24)

    const t = isArabic ? TRANSLATIONS.ar : TRANSLATIONS.en

    if (diffMin < 1) return t.justNow
    if (diffMin === 1) return t.minuteAgo
    if (diffMin < 60) return t.minutesAgo(diffMin)
    if (diffHours === 1) return t.hourAgo
    if (diffHours < 24) return t.hoursAgo(diffHours)
    if (diffDays === 1) return t.dayAgo
    if (diffDays < 30) return t.daysAgo(diffDays)

    return fallbackFormatDate(date)
  } catch {
    return ''
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export const NotificationBellAction: React.FC<NotificationBellActionProps> = ({
  initialLimit = 8,
  batchLimit = 6,
  viewAllHref = '/admin/my-alerts',
  className,
  style,
}) => {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [alerts, setAlerts] = useState<DropdownAlertItem[]>([])
  const [unseenCount, setUnseenCount] = useState<number>(0)
  const [page, setPage] = useState<number>(1)
  const [hasNextPage, setHasNextPage] = useState<boolean>(false)
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(false)
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false)
  const [isMarkingAllSeen, setIsMarkingAllSeen] = useState<boolean>(false)
  const [locale, setLocale] = useState<string>('en')

  const containerRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Resolve locale
  useEffect(() => {
    setLocale(resolveAdminLocale())
  }, [])

  const isArabic = locale.toLowerCase().startsWith('ar')
  const t = isArabic ? TRANSLATIONS.ar : TRANSLATIONS.en
  const { formatDate: formatAdminDate } = useRealtimeDateFormat(locale)

  // 1. Initial Unseen Count on Mount
  useEffect(() => {
    let mounted = true
    getUnseenAlertsCountAction()
      .then((count) => {
        if (mounted) setUnseenCount(count)
      })
      .catch((err) => console.error('[NotificationBell] Failed to fetch unseen count:', err))

    return () => {
      mounted = false
    }
  }, [])

  // 1.b. Synchronize with other components (e.g. AlertsWidget or AlertsPageView) when alerts are seen
  useEffect(() => {
    const handleExternalAlertsSeen = (e: Event) => {
      const detail = (e as CustomEvent<{ ids?: (string | number)[]; count?: number }>).detail
      if (detail) {
        if (typeof detail.count === 'number') {
          setUnseenCount((prev) => Math.max(0, prev - detail.count!))
        }
        if (detail.ids && detail.ids.length > 0) {
          const idSet = new Set(detail.ids.map(String))
          setAlerts((prev) =>
            prev.map((a) => (idSet.has(String(a.id)) ? { ...a, seen: true } : a)),
          )
        }
      }
    }

    window.addEventListener('asaas:alerts:seen', handleExternalAlertsSeen)
    return () => {
      window.removeEventListener('asaas:alerts:seen', handleExternalAlertsSeen)
    }
  }, [])

  // 2. Load Initial Batch when Dropdown Opens & Mark Loaded Alerts as Seen
  const loadInitialAlerts = useCallback(async () => {
    setIsLoadingInitial(true)
    try {
      const data = await getDropdownAlertsAction({
        page: 1,
        limit: initialLimit,
        status: 'active',
      })
      const docs = (data.docs as DropdownAlertItem[]) || []
      setAlerts(docs)
      setHasNextPage(data.hasNextPage)
      setPage(1)

      // Mark the loaded unseen alerts as seen
      const unseenDocs = docs.filter((d) => !d.seen)
      if (unseenDocs.length > 0) {
        const unseenIds = unseenDocs.map((d) => d.id)
        setUnseenCount((prev) => Math.max(0, prev - unseenIds.length))
        setAlerts((prev) =>
          prev.map((a) => (unseenIds.includes(a.id) ? { ...a, seen: true } : a)),
        )
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[NotificationBell] Failed to mark alerts as seen:', err),
        )
      } else {
        setUnseenCount(data.unseenCount ?? 0)
      }
    } catch (err) {
      console.error('[NotificationBell] Failed to load initial alerts:', err)
    } finally {
      setIsLoadingInitial(false)
    }
  }, [initialLimit])

  useEffect(() => {
    if (isOpen) {
      loadInitialAlerts()
    }
  }, [isOpen, loadInitialAlerts])

  // 3. Load More on Scroll (Next Page) & Mark Loaded Alerts as Seen
  const loadMoreAlerts = useCallback(async () => {
    if (isLoadingMore || !hasNextPage) return

    setIsLoadingMore(true)
    const nextPage = page + 1

    try {
      const data = await getDropdownAlertsAction({
        page: nextPage,
        limit: batchLimit,
        status: 'active',
      })

      const newDocs = (data.docs as DropdownAlertItem[]) || []

      setAlerts((prev) => {
        // Prevent duplicate IDs when merging batches
        const existingIds = new Set(prev.map((a) => String(a.id)))
        const uniqueNew = newDocs.filter((doc) => !existingIds.has(String(doc.id)))
        return [...prev, ...uniqueNew]
      })

      // Mark any newly loaded unseen alerts as seen
      const newUnseen = newDocs.filter((d) => !d.seen)
      if (newUnseen.length > 0) {
        const unseenIds = newUnseen.map((d) => d.id)
        setUnseenCount((prev) => Math.max(0, prev - unseenIds.length))
        setAlerts((prev) =>
          prev.map((a) => (unseenIds.includes(a.id) ? { ...a, seen: true } : a)),
        )
        markAlertsAsSeenAction(unseenIds).catch((err) =>
          console.error('[NotificationBell] Failed to mark more alerts as seen:', err),
        )
      }

      setHasNextPage(data.hasNextPage)
      setPage(nextPage)
    } catch (err) {
      console.error('[NotificationBell] Failed to load more alerts:', err)
    } finally {
      setIsLoadingMore(false)
    }
  }, [isLoadingMore, hasNextPage, page, batchLimit])

  // 4. Setup Intersection Observer for Infinite Scroll
  useEffect(() => {
    if (!isOpen || !hasNextPage || isLoadingMore) return

    const scrollContainer = scrollContainerRef.current
    const sentinel = sentinelRef.current
    if (!scrollContainer || !sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries
        if (entry?.isIntersecting && hasNextPage && !isLoadingMore) {
          loadMoreAlerts()
        }
      },
      {
        root: scrollContainer,
        rootMargin: '60px',
        threshold: 0.1,
      },
    )

    observer.observe(sentinel)

    return () => {
      observer.disconnect()
    }
  }, [isOpen, hasNextPage, isLoadingMore, loadMoreAlerts])

  // 5. Close on Click Outside & Escape Key
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])


  // Synchronize state when an alert is received by RealtimeToastListener
  const handleAlertReceived = useCallback((incomingAlert: DropdownAlertItem) => {
    setAlerts((prev) => [
      incomingAlert,
      ...prev.filter((a) => String(a.id) !== String(incomingAlert.id)),
    ])

    // If dropdown is currently open, mark the incoming alert as seen immediately; otherwise increment unseenCount
    setIsOpen((open) => {
      if (open && incomingAlert.id) {
        markAlertsAsSeenAction([incomingAlert.id]).catch(() => {})
      } else {
        setUnseenCount((c) => c + 1)
      }
      return open
    })
  }, [])

  // 7. Actions: Mark Single as Seen
  const handleItemClick = async (alert: DropdownAlertItem) => {
    if (!alert.seen) {
      // Optimistic update
      setAlerts((prev) =>
        prev.map((a) => (String(a.id) === String(alert.id) ? { ...a, seen: true } : a)),
      )
      setUnseenCount((prev) => Math.max(0, prev - 1))
      markAlertsAsSeenAction([alert.id]).catch((err) =>
        console.error('[NotificationBell] Mark seen failed:', err),
      )
    }

    // Navigate if alert has target URL
    if (alert.url) {
      setIsOpen(false)
      window.location.href = alert.url
    }
  }

  // 8. Actions: Mark All as Seen
  const handleMarkAllSeen = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isMarkingAllSeen || unseenCount === 0) return

    setIsMarkingAllSeen(true)
    // Optimistic update
    setAlerts((prev) => prev.map((a) => ({ ...a, seen: true })))
    setUnseenCount(0)

    try {
      await markAlertsAsSeenAction()
    } catch (err) {
      console.error('[NotificationBell] Failed to mark all as seen:', err)
    } finally {
      setIsMarkingAllSeen(false)
    }
  }

  // 9. Actions: Dismiss Alert
  const handleDismissAlert = async (e: React.MouseEvent, id: string | number) => {
    e.stopPropagation()
    e.preventDefault()

    const targetAlert = alerts.find((a) => String(a.id) === String(id))
    const wasUnseen = targetAlert && !targetAlert.seen

    // Optimistic removal
    setAlerts((prev) => prev.filter((a) => String(a.id) !== String(id)))
    if (wasUnseen) {
      setUnseenCount((c) => Math.max(0, c - 1))
    }

    try {
      await dismissAlertAction(id)
    } catch (err) {
      console.error('[NotificationBell] Dismiss failed:', err)
    }
  }

  const handleBellClick = (e: React.MouseEvent) => {
    // On mobile devices (<= 640px), navigate directly to alerts page (like Facebook/GitHub)
    if (typeof window !== 'undefined' && window.innerWidth <= 640) {
      e.preventDefault()
      e.stopPropagation()
      router.push(viewAllHref)
      return
    }

    setIsOpen((prev) => !prev)
  }

  return (
    <div
      ref={containerRef}
      className={`admin-notification-bell-container ${className || ''}`.trim()}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        order: 20,
        marginInline: '0',
        ...style,
      }}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      {/* ── Bell Trigger Button ────────────────────────────────────────── */}
      <button
        type="button"
        onClick={handleBellClick}
        className="admin-notification-bell-trigger"
        title={t.notifications}
        aria-label={`${t.notifications}${unseenCount > 0 ? ` (${unseenCount} ${t.unseen})` : ''}`}
        aria-expanded={isOpen}
        style={{
          background: isOpen ? 'color-mix(in srgb, currentColor 18%, transparent)' : 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: '0.45rem',
          borderRadius: '50%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'inherit',
          position: 'relative',
          transition: 'background-color 0.15s ease, transform 0.15s ease',
          outline: 'none',
        }}
        onMouseEnter={(e) => {
          if (!isOpen) {
            e.currentTarget.style.backgroundColor =
              'color-mix(in srgb, currentColor 14%, transparent)'
          }
        }}
        onMouseLeave={(e) => {
          if (!isOpen) {
            e.currentTarget.style.backgroundColor = 'transparent'
          }
        }}
      >
        <span
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transition: 'transform 0.15s ease',
              transform: isOpen ? 'rotate(15deg)' : 'none',
            }}
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>

          {/* Unseen Counter Badge */}
          {unseenCount > 0 && (
            <span
              className="admin-notification-bell-badge"
              style={{
                position: 'absolute',
                top: '-6px',
                right: '-8px',
                minWidth: '15px',
                height: '15px',
                borderRadius: '9999px',
                background: '#ef4444',
                color: '#ffffff',
                fontSize: '9px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 3.5px',
                lineHeight: 1,
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.25), 0 0 0 1.5px rgba(255, 255, 255, 0.9)',
                animation: 'admin-bell-badge-pop 0.2s ease',
                pointerEvents: 'none',
              }}
            >
              {unseenCount > 99 ? '99+' : unseenCount}
            </span>
          )}
        </span>
      </button>

      {/* ── Dropdown Panel ────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className="admin-notification-bell-dropdown"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: isArabic ? 'auto' : '0',
            left: isArabic ? '0' : 'auto',
            width: '390px',
            maxWidth: 'calc(100vw - 32px)',
            background: 'var(--theme-elevation-50, #ffffff)',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            borderRadius: '12px',
            boxShadow: '0 12px 32px -4px rgba(0, 0, 0, 0.16), 0 4px 12px -2px rgba(0, 0, 0, 0.08)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'admin-dropdown-enter 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
            textAlign: isArabic ? 'right' : 'left',
            colorScheme: 'light',
          }}
        >
          {/* 1. Header */}
          <div
            style={{
              padding: '0.85rem 1rem',
              borderBottom: '1px solid var(--theme-elevation-150, #f1f5f9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--theme-elevation-50, #ffffff)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: 700,
                  color: 'var(--theme-text, #0f172a)',
                }}
              >
                {t.notifications}
              </span>
              {unseenCount > 0 && (
                <span
                  style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    color: '#ef4444',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '10px',
                  }}
                >
                  {unseenCount} {t.unseen}
                </span>
              )}
            </div>

            {unseenCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllSeen}
                disabled={isMarkingAllSeen}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: '#2563eb',
                  cursor: isMarkingAllSeen ? 'not-allowed' : 'pointer',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  opacity: isMarkingAllSeen ? 0.6 : 1,
                  transition: 'opacity 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isMarkingAllSeen) e.currentTarget.style.textDecoration = 'underline'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.textDecoration = 'none'
                }}
              >
                {t.markAllSeen}
              </button>
            )}
          </div>

          {/* 2. Scrollable Alerts List */}
          <div
            ref={scrollContainerRef}
            className="admin-notification-bell-scroll"
            style={{
              maxHeight: '380px',
              overflowY: 'auto',
              overflowX: 'hidden',
              padding: alerts.length === 0 ? '2rem 1rem' : '0.35rem 0',
              scrollbarWidth: 'thin',
              scrollbarColor: 'rgba(148, 163, 184, 0.45) transparent',
            }}
          >
            {isLoadingInitial ? (
              <div
                style={{
                  padding: '2.5rem 1rem',
                  textAlign: 'center',
                  color: 'var(--theme-elevation-500, #94a3b8)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.6rem',
                }}
              >
                <div
                  style={{
                    width: '22px',
                    height: '22px',
                    border: '2px solid var(--theme-elevation-200, #e2e8f0)',
                    borderTopColor: '#2563eb',
                    borderRadius: '50%',
                    animation: 'admin-bell-spin 0.8s linear infinite',
                  }}
                />
                <span style={{ fontSize: '0.8125rem' }}>{t.loading}</span>
              </div>
            ) : alerts.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: 'var(--theme-elevation-500, #94a3b8)',
                }}
              >
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    background: 'var(--theme-elevation-100, #f8fafc)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '0.25rem',
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </div>
                <span
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: 'var(--theme-text, #1e293b)',
                  }}
                >
                  {t.noAlerts}
                </span>
                <span style={{ fontSize: '0.75rem' }}>{t.allCaughtUp}</span>
              </div>
            ) : (
              <>
                {alerts.map((alert) => {
                  const pMeta = PRIORITY_META[alert.priority] || PRIORITY_META['3']
                  const isUnseen = !alert.seen

                  return (
                    <div
                      key={alert.id}
                      onClick={() => handleItemClick(alert)}
                      className="admin-notification-item"
                      style={{
                        padding: '0.65rem 1rem',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem',
                        borderBottom: '1px solid var(--theme-elevation-100, #f1f5f9)',
                        background: isUnseen
                          ? 'var(--theme-elevation-100, #f8fafc)'
                          : 'transparent',
                        cursor: 'pointer',
                        transition: 'background 0.12s ease',
                        position: 'relative',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'var(--theme-elevation-150, #f1f5f9)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = isUnseen
                          ? 'var(--theme-elevation-100, #f8fafc)'
                          : 'transparent'
                      }}
                    >
                      {/* Priority Dot / Unseen Indicator */}
                      <div
                        style={{
                          marginTop: '0.25rem',
                          flexShrink: 0,
                          position: 'relative',
                        }}
                      >
                        <div
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            background: pMeta.dot,
                            boxShadow: `0 0 0 2px ${pMeta.bg}`,
                          }}
                        />
                      </div>

                      {/* Content */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                            marginBottom: '0.15rem',
                          }}
                        >
                          <h4
                            style={{
                              margin: 0,
                              fontSize: '0.8125rem',
                              fontWeight: isUnseen ? 700 : 500,
                              color: 'var(--theme-text, #0f172a)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              lineHeight: 1.3,
                            }}
                          >
                            {alert.title}
                          </h4>
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              color: 'var(--theme-elevation-500, #94a3b8)',
                              flexShrink: 0,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {formatRelativeTime(alert.createdAt, isArabic, formatAdminDate)}
                          </span>
                        </div>

                        {alert.description && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: '0.75rem',
                              color: 'var(--theme-elevation-600, #64748b)',
                              lineHeight: 1.35,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {alert.description}
                          </p>
                        )}
                      </div>

                      {/* Dismiss Action Button */}
                      {alert.isDismissible !== false && (
                        <button
                          type="button"
                          onClick={(e) => handleDismissAlert(e, alert.id)}
                          title={t.dismiss}
                          aria-label={t.dismiss}
                          className="admin-alert-dismiss-btn"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--theme-elevation-600, #64748b)',
                            padding: 0,
                            width: '24px',
                            height: '24px',
                            borderRadius: '6px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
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
                              color: 'inherit',
                              stroke: 'currentColor',
                            }}
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      )}
                    </div>
                  )
                })}

                {/* ── Sentinel for Intersection Observer ───────────────────── */}
                <div ref={sentinelRef} style={{ height: '1px', width: '100%' }} />

                {/* Loading More Spinner */}
                {isLoadingMore && (
                  <div
                    style={{
                      padding: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      color: 'var(--theme-elevation-500, #64748b)',
                      fontSize: '0.75rem',
                    }}
                  >
                    <div
                      style={{
                        width: '14px',
                        height: '14px',
                        border: '2px solid var(--theme-elevation-200, #e2e8f0)',
                        borderTopColor: '#2563eb',
                        borderRadius: '50%',
                        animation: 'admin-bell-spin 0.8s linear infinite',
                      }}
                    />
                    <span>{t.loadingMore}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 3. Footer Button: Link to /admin/my-alerts */}
          <div
            style={{
              padding: '0.75rem 1rem',
              borderTop: '1px solid var(--theme-elevation-150, #f1f5f9)',
              background: 'var(--theme-elevation-50, #ffffff)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <a
              href={viewAllHref}
              onClick={() => setIsOpen(false)}
              className="admin-bell-view-all-btn"
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: '#2563eb',
                background: 'rgba(37, 99, 235, 0.08)',
                border: '1px solid rgba(37, 99, 235, 0.22)',
                borderRadius: '8px',
                padding: '0.5rem 0.85rem',
                textDecoration: 'none',
                transition: 'all 0.18s ease',
                boxShadow: '0 1px 2px rgba(37, 99, 235, 0.05)',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#2563eb'
                e.currentTarget.style.borderColor = '#2563eb'
                e.currentTarget.style.color = '#ffffff'
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(37, 99, 235, 0.25)'
                const svg = e.currentTarget.querySelector('svg')
                if (svg) {
                  svg.style.stroke = '#ffffff'
                  svg.style.color = '#ffffff'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(37, 99, 235, 0.08)'
                e.currentTarget.style.borderColor = 'rgba(37, 99, 235, 0.22)'
                e.currentTarget.style.color = '#2563eb'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(37, 99, 235, 0.05)'
                const svg = e.currentTarget.querySelector('svg')
                if (svg) {
                  svg.style.stroke = '#2563eb'
                  svg.style.color = '#2563eb'
                }
              }}
            >
              <span style={{ color: 'inherit' }}>{t.viewAll}</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="admin-bell-view-all-arrow"
                style={{
                  color: '#2563eb',
                  stroke: '#2563eb',
                  transform: isArabic ? 'scaleX(-1)' : 'none',
                  transition: 'transform 0.18s ease, stroke 0.18s ease, color 0.18s ease',
                }}
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </a>
          </div>
        </div>
      )}

      {/* ── Keyframe Animations & Dropdown Scroll / Button Rules ─────────── */}
      <style>{`
        @keyframes admin-bell-badge-pop {
          0% { transform: scale(0.6); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes admin-dropdown-enter {
          0% { opacity: 0; transform: translateY(-8px) scale(0.98); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes admin-bell-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .admin-notification-bell-dropdown {
          color-scheme: light !important;
        }
        @media (max-width: 640px) {
          .admin-notification-bell-dropdown {
            display: none !important;
          }
        }
        .admin-notification-bell-scroll {
          scrollbar-width: thin !important;
          scrollbar-color: rgba(148, 163, 184, 0.45) transparent !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar {
          width: 5px !important;
          height: 5px !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar-track {
          background: transparent !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar-thumb {
          background: rgba(148, 163, 184, 0.45) !important;
          border-radius: 9999px !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(100, 116, 139, 0.7) !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar-button {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        .admin-notification-bell-scroll::-webkit-scrollbar-corner {
          background: transparent !important;
        }
        .admin-alert-dismiss-btn {
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          width: 24px !important;
          height: 24px !important;
          padding: 0 !important;
          border: none !important;
          background: transparent !important;
          border-radius: 6px !important;
          cursor: pointer !important;
          color: var(--theme-elevation-600, #64748b) !important;
          opacity: 0.75 !important;
          flex-shrink: 0 !important;
          transition: all 0.15s ease !important;
        }
        .admin-alert-dismiss-btn svg {
          width: 14px !important;
          height: 14px !important;
          color: var(--theme-elevation-600, #64748b) !important;
          stroke: var(--theme-elevation-600, #64748b) !important;
          transition: stroke 0.15s ease, color 0.15s ease, transform 0.15s ease !important;
        }
        .admin-alert-dismiss-btn svg line {
          stroke: inherit !important;
        }
        .admin-notification-item:hover .admin-alert-dismiss-btn {
          opacity: 1 !important;
        }
        .admin-alert-dismiss-btn:hover {
          opacity: 1 !important;
          color: #ef4444 !important;
          background: rgba(239, 68, 68, 0.12) !important;
        }
        .admin-alert-dismiss-btn:hover svg {
          color: #ef4444 !important;
          stroke: #ef4444 !important;
          transform: scale(1.1) !important;
        }
        .admin-alert-dismiss-btn:active {
          background: rgba(239, 68, 68, 0.22) !important;
          transform: scale(0.92) !important;
        }
        .admin-bell-view-all-btn,
        a.admin-bell-view-all-btn {
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 0.45rem !important;
          width: 100% !important;
          font-size: 0.8125rem !important;
          font-weight: 600 !important;
          color: #2563eb !important;
          background: rgba(37, 99, 235, 0.08) !important;
          border: 1px solid rgba(37, 99, 235, 0.22) !important;
          border-radius: 8px !important;
          padding: 0.5rem 0.85rem !important;
          text-decoration: none !important;
          box-shadow: 0 1px 2px rgba(37, 99, 235, 0.05) !important;
          cursor: pointer !important;
          transition: all 0.18s ease !important;
        }
        .admin-bell-view-all-btn span,
        a.admin-bell-view-all-btn span {
          color: inherit !important;
          font-size: 0.8125rem !important;
          font-weight: 600 !important;
        }
        .admin-bell-view-all-btn svg,
        a.admin-bell-view-all-btn svg,
        .admin-bell-view-all-arrow {
          color: #2563eb !important;
          stroke: #2563eb !important;
          transition: transform 0.18s ease, stroke 0.18s ease, color 0.18s ease !important;
        }
        .admin-bell-view-all-btn:hover,
        a.admin-bell-view-all-btn:hover {
          color: #ffffff !important;
          background: #2563eb !important;
          border-color: #2563eb !important;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28) !important;
        }
        .admin-bell-view-all-btn:hover span,
        a.admin-bell-view-all-btn:hover span {
          color: #ffffff !important;
        }
        .admin-bell-view-all-btn:hover svg,
        a.admin-bell-view-all-btn:hover svg,
        .admin-bell-view-all-btn:hover .admin-bell-view-all-arrow {
          color: #ffffff !important;
          stroke: #ffffff !important;
        }
        .admin-bell-view-all-btn:active,
        a.admin-bell-view-all-btn:active {
          background: #1d4ed8 !important;
          border-color: #1d4ed8 !important;
          transform: scale(0.99) !important;
        }
      `}</style>
      {/* ── Realtime Live Toast & WebSocket Listener ─────────────────────── */}
      <RealtimeToastListener
        locale={locale}
        onAlertReceived={handleAlertReceived}
      />
    </div>
  )
}

export default NotificationBellAction
