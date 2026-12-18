'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, CheckCheck, ExternalLink, X } from 'lucide-react'
import {
  getDropdownAlertsAction,
  markAlertsAsSeenAction,
  dismissAlertAction,
} from '@bunyaan/payload-realtime/actions/alerts'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn } from '@/core'
import { usePageUrl } from '@/core/hooks/usePageUrls'

interface BellAlertItem {
  id: string | number
  title: string
  description?: string | null
  classification?: 'info' | 'warning' | 'danger'
  url?: string | null
  seen?: boolean
  isDismissible?: boolean
  createdAt?: string
}

const BELL_CACHE_TTL_MS = 5_000
let cachedBellAlerts: { docs: BellAlertItem[]; unseenCount: number; expiresAt: number } | null =
  null
let inflightBellAlerts: Promise<{ docs: BellAlertItem[]; unseenCount: number }> | null = null

async function fetchDropdownAlertsShared(force = false): Promise<{
  docs: BellAlertItem[]
  unseenCount: number
}> {
  const now = Date.now()
  if (!force && cachedBellAlerts && cachedBellAlerts.expiresAt > now) {
    return cachedBellAlerts
  }
  if (!force && inflightBellAlerts) {
    return inflightBellAlerts
  }

  const reqPromise = getDropdownAlertsAction({ limit: 8, status: 'active' }).then((res) => {
    const normalized = {
      docs: Array.isArray(res?.docs) ? (res.docs as BellAlertItem[]) : [],
      unseenCount: Number(res?.unseenCount || 0),
    }
    cachedBellAlerts = {
      ...normalized,
      expiresAt: Date.now() + BELL_CACHE_TTL_MS,
    }
    return normalized
  })

  if (!force) {
    inflightBellAlerts = reqPromise.finally(() => {
      inflightBellAlerts = null
    })
    return inflightBellAlerts
  }

  return reqPromise
}

function formatAlertDate(dateStr?: string, locale: string = 'en'): string {
  if (!dateStr) return ''
  try {
    return new Date(dateStr).toLocaleString(locale.startsWith('ar') ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export interface HeaderNotificationBellProps {
  isLoggedIn?: boolean
  className?: string
}

/**
 * Storefront header Notification Bell & popover inbox for logged-in users.
 * Reads recipient-scoped alerts via `@bunyaan/payload-realtime` and stays
 * synchronized with incoming live `<RealtimeToastListener />` events.
 */
export const HeaderNotificationBell: React.FC<HeaderNotificationBellProps> = ({
  isLoggedIn = false,
  className,
}) => {
  const { locale, dir, t } = useLocale()
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const notificationsUrl = usePageUrl('accountNotifications')

  const [isOpen, setIsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [alerts, setAlerts] = useState<BellAlertItem[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const refreshAlerts = useCallback(
    async (force = false) => {
      if (!isLoggedIn) return
      setIsLoading(true)
      try {
        const res = await fetchDropdownAlertsShared(force)
        setAlerts(res.docs)
        setUnreadCount(res.unseenCount)
      } catch {
        // Fail quietly on transient network blips
      } finally {
        setIsLoading(false)
      }
    },
    [isLoggedIn],
  )

  useEffect(() => {
    if (!isLoggedIn) {
      cachedBellAlerts = null
      setAlerts([])
      setUnreadCount(0)
      setIsOpen(false)
      return
    }
    void refreshAlerts(false)
  }, [isLoggedIn, refreshAlerts])

  useEffect(() => {
    if (!isLoggedIn || typeof window === 'undefined') return
    const handleLiveAlert = (e: Event) => {
      const incoming = (e as CustomEvent<BellAlertItem>).detail
      cachedBellAlerts = null
      if (incoming?.title) {
        setAlerts((prev) => {
          const filtered = prev.filter((item) => String(item.id) !== String(incoming.id))
          return [incoming, ...filtered].slice(0, 8)
        })
        setUnreadCount((count) => count + 1)
      }
      // Also sync with authoritative persisted alerts shortly after dispatch
      setTimeout(() => {
        void refreshAlerts(true)
      }, 350)
    }

    window.addEventListener('realtime:alert', handleLiveAlert)
    return () => {
      window.removeEventListener('realtime:alert', handleLiveAlert)
    }
  }, [isLoggedIn, refreshAlerts])

  useEffect(() => {
    if (!isOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  if (!isLoggedIn) {
    return null
  }

  const handleToggle = () => {
    const next = !isOpen
    setIsOpen(next)
    if (next) {
      void refreshAlerts(false)
    }
  }

  const handleMarkAllRead = async () => {
    cachedBellAlerts = null
    setUnreadCount(0)
    setAlerts((prev) => prev.map((a) => ({ ...a, seen: true })))
    await markAlertsAsSeenAction().catch(() => {})
  }

  const handleAlertClick = async (alert: BellAlertItem) => {
    if (!alert.seen) {
      cachedBellAlerts = null
      setAlerts((prev) =>
        prev.map((item) => (String(item.id) === String(alert.id) ? { ...item, seen: true } : item)),
      )
      setUnreadCount((c) => Math.max(0, c - 1))
      await markAlertsAsSeenAction([alert.id]).catch(() => {})
    }
    setIsOpen(false)
    if (alert.url) {
      router.push(alert.url)
    }
  }

  const handleDismiss = async (e: React.MouseEvent, alert: BellAlertItem) => {
    e.stopPropagation()
    e.preventDefault()
    cachedBellAlerts = null
    setAlerts((prev) => prev.filter((item) => String(item.id) !== String(alert.id)))
    if (!alert.seen) {
      setUnreadCount((c) => Math.max(0, c - 1))
    }
    await dismissAlertAction(alert.id).catch(() => {})
  }

  return (
    <div ref={containerRef} className={cn('relative inline-flex items-center', className)}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`${t('account.notificationsInbox') ?? 'Notifications'} (${unreadCount})`}
        aria-expanded={isOpen}
        title={t('account.notificationsInbox') ?? 'Notifications'}
        className="relative inline-flex items-center justify-center rounded-full p-2 text-current opacity-85 transition-all hover:opacity-100 hover:bg-current/15 active:scale-95"
      >
        <Bell className="size-5" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex min-w-4 h-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-header-bg animate-in fade-in zoom-in duration-200">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          dir={dir}
          role="dialog"
          aria-label={t('account.notificationsInbox') ?? 'Notifications'}
          className="absolute top-[calc(100%+0.625rem)] end-0 z-50 w-80 sm:w-96 max-w-[92vw] rounded-2xl border border-border bg-card text-card-foreground shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/70 bg-muted/20">
            <div className="flex items-center gap-2">
              <Bell className="size-4 text-primary" />
              <span className="text-sm font-bold text-foreground">
                {t('account.notificationsInbox') ?? 'In-App Inbox'}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <CheckCheck className="size-3.5" />
                <span>{t('account.notificationsMarkAllRead') ?? 'Mark all read'}</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
            {isLoading && alerts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {t('common.loading') ?? 'Loading...'}
              </p>
            ) : alerts.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <Bell className="size-7 mx-auto mb-2 text-muted-foreground/50" />
                <p className="text-xs font-semibold text-foreground">
                  {t('account.notificationsEmpty') ?? 'You are all caught up!'}
                </p>
              </div>
            ) : (
              alerts.map((alert) => {
                const dotColor =
                  alert.classification === 'danger'
                    ? 'bg-red-500'
                    : alert.classification === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-primary'

                return (
                  <div
                    key={String(alert.id)}
                    onClick={() => void handleAlertClick(alert)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        void handleAlertClick(alert)
                      }
                    }}
                    className={cn(
                      'group flex items-start gap-3 px-4 py-3 text-start cursor-pointer transition-colors hover:bg-muted/40',
                      !alert.seen && 'bg-primary/[0.04]',
                    )}
                  >
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', dotColor)} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            'text-xs leading-snug text-foreground line-clamp-1',
                            !alert.seen ? 'font-bold' : 'font-medium opacity-85',
                          )}
                        >
                          {alert.title}
                        </p>
                        {alert.isDismissible !== false && (
                          <button
                            type="button"
                            onClick={(e) => void handleDismiss(e, alert)}
                            aria-label={t('account.notificationsDismiss') ?? 'Dismiss'}
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity shrink-0"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>
                      {alert.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed whitespace-pre-wrap">
                          {alert.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          {formatAlertDate(alert.createdAt, locale)}
                        </span>
                        {alert.url && (
                          <ExternalLink className="size-3 text-muted-foreground opacity-70" />
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-border/70 bg-muted/10 text-center">
            <Link
              href={notificationsUrl}
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t('account.notificationsViewAll') ?? 'View all notifications'}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

export default HeaderNotificationBell
