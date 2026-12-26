'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCheck,
  ExternalLink,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react'
import {
  NotificationPreferencesForm,
  PushNotificationToggle,
} from '@bunyaan/payload-realtime/client'
import {
  dismissAlertAction,
  getDropdownAlertsAction,
  markAlertsAsSeenAction,
} from '@bunyaan/payload-realtime/actions/alerts'
import { AsaasButton } from '@/ui'
import { cn } from '@/core'
import { useLocale } from '@/essentials/providers/Locale.provider'

interface InboxAlert {
  id: string | number
  title: string
  description?: string | null
  classification?: 'info' | 'warning' | 'danger'
  url?: string | null
  seen?: boolean
  isDismissible?: boolean
  createdAt?: string
}

export interface UserNotificationsClientProps {
  userId?: string
}

function formatTimestamp(iso?: string, locale: string = 'en'): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(locale.startsWith('ar') ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export const UserNotificationsClient: React.FC<UserNotificationsClientProps> = ({ userId }) => {
  const { locale, dir, t } = useLocale()
  const router = useRouter()
  const isRtl = dir === 'rtl'

  const [alerts, setAlerts] = useState<InboxAlert[]>([])
  const [unseenCount, setUnseenCount] = useState(0)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [isLoading, setIsLoading] = useState(true)

  const loadAlerts = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getDropdownAlertsAction({
        limit: 30,
        status: 'active',
        unseenOnly: filter === 'unread',
      })
      setAlerts(Array.isArray(res?.docs) ? res.docs : [])
      setUnseenCount(Number(res?.unseenCount || 0))
    } catch {
      // Non-fatal
    } finally {
      setIsLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void loadAlerts()
  }, [loadAlerts])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onLiveAlert = () => {
      void loadAlerts()
    }
    window.addEventListener('realtime:alert', onLiveAlert)
    return () => {
      window.removeEventListener('realtime:alert', onLiveAlert)
    }
  }, [loadAlerts])

  const handleMarkAllRead = async () => {
    setUnseenCount(0)
    setAlerts((prev) =>
      filter === 'unread' ? [] : prev.map((item) => ({ ...item, seen: true })),
    )
    await markAlertsAsSeenAction().catch(() => {})
  }

  const handleOpenAlert = async (alert: InboxAlert) => {
    if (!alert.seen) {
      setAlerts((prev) =>
        filter === 'unread'
          ? prev.filter((item) => String(item.id) !== String(alert.id))
          : prev.map((item) =>
              String(item.id) === String(alert.id) ? { ...item, seen: true } : item,
            ),
      )
      setUnseenCount((c) => Math.max(0, c - 1))
      await markAlertsAsSeenAction([alert.id]).catch(() => {})
    }
    if (alert.url) {
      router.push(alert.url)
    }
  }

  const handleDismiss = async (e: React.MouseEvent, alert: InboxAlert) => {
    e.stopPropagation()
    setAlerts((prev) => prev.filter((item) => String(item.id) !== String(alert.id)))
    if (!alert.seen) {
      setUnseenCount((c) => Math.max(0, c - 1))
    }
    await dismissAlertAction(alert.id).catch(() => {})
  }

  return (
    <div className="min-h-screen bg-background py-10 sm:py-16" dir={dir}>
      <div className="container mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
        {/* Back Link */}
        <Link
          href="/my-account"
          className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
        >
          {isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          <span>{t('account.backToDashboard') ?? 'Back to Account Dashboard'}</span>
        </Link>

        {/* Page Header Card */}
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <div
                className="flex size-14 items-center justify-center rounded-2xl shadow-sm shrink-0"
                style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)' }}
              >
                <Bell className="size-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('account.notificationsTitle') ?? 'Notifications & Alerts'}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  {t('account.notificationsSubtitle') ??
                    'View recent alerts, manage browser push, and customize channel preferences.'}
                </p>
              </div>
            </div>

            {unseenCount > 0 && (
              <AsaasButton
                onClick={() => void handleMarkAllRead()}
                variant="outline"
                size="medium"
                label={t('account.notificationsMarkAllRead') ?? 'Mark all read'}
                icon={<CheckCheck className="size-4" />}
                iconPosition="left"
                dir={dir}
              />
            )}
          </div>
        </div>

        {/* In-App Alerts Inbox */}
        <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
            <div className="flex items-center gap-2.5">
              <Bell className="size-5 text-primary" />
              <h2 className="text-lg font-bold text-foreground">
                {t('account.notificationsInbox') ?? 'In-App Inbox'}
              </h2>
              {unseenCount > 0 && (
                <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
                  {unseenCount}
                </span>
              )}
            </div>

            <div className="inline-flex rounded-xl border border-border bg-muted/30 p-1">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  filter === 'all'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t('account.notificationsFilterAll') ?? 'All'}
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  filter === 'unread'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t('account.notificationsFilterUnread') ?? 'Unread'}
              </button>
            </div>
          </div>

          {isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t('common.loading') ?? 'Loading...'}
            </p>
          ) : alerts.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Bell className="size-10 mx-auto text-muted-foreground/40" />
              <p className="text-sm font-bold text-foreground">
                {t('account.notificationsEmpty') ?? 'You are all caught up!'}
              </p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                {t('account.notificationsEmptyDesc') ??
                  'No notifications yet. New order, booking, and account alerts will appear here.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {alerts.map((alert) => {
                const badgeColor =
                  alert.classification === 'danger'
                    ? 'bg-red-500'
                    : alert.classification === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-primary'

                return (
                  <li
                    key={String(alert.id)}
                    onClick={() => void handleOpenAlert(alert)}
                    className={cn(
                      'flex items-start gap-4 py-4 px-3 -mx-3 rounded-2xl cursor-pointer transition-colors hover:bg-muted/40',
                      !alert.seen && 'bg-primary/[0.03]',
                    )}
                  >
                    <span className={cn('mt-2 size-2.5 shrink-0 rounded-full', badgeColor)} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3
                          className={cn(
                            'text-sm text-foreground',
                            !alert.seen ? 'font-bold' : 'font-semibold opacity-85',
                          )}
                        >
                          {alert.title}
                        </h3>
                        <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                          {formatTimestamp(alert.createdAt, locale)}
                        </span>
                      </div>
                      {alert.description && (
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {alert.description}
                        </p>
                      )}
                      {alert.url && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary pt-1">
                          <span>{t('account.notificationsOpenLink') ?? 'View'}</span>
                          <ExternalLink className="size-3" />
                        </span>
                      )}
                    </div>
                    {alert.isDismissible !== false && (
                      <button
                        type="button"
                        onClick={(e) => void handleDismiss(e, alert)}
                        aria-label={t('account.notificationsDismiss') ?? 'Dismiss'}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Browser Web Push Toggle */}
        <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className="flex size-11 items-center justify-center rounded-xl shrink-0"
                style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)' }}
              >
                <Smartphone className="size-5 text-primary" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground">
                  {t('account.notificationsChannelsTitle') ?? 'Browser Push Notifications'}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  {t('account.notificationsChannelsDesc') ??
                    'Receive instant desktop/mobile alerts even when this tab is closed.'}
                </p>
              </div>
            </div>

            <PushNotificationToggle
              enableLabel={t('account.notificationsEnablePush') ?? 'Enable Push Notifications'}
              disableLabel={t('account.notificationsDisablePush') ?? 'Disable Push Notifications'}
              unsupportedLabel={
                t('account.notificationsPushUnsupported') ??
                'Browser push is not supported in this browser.'
              }
            />
          </div>
        </section>

        {/* Per-Category Channel Matrix & Quiet Hours */}
        <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div
              className="flex size-11 items-center justify-center rounded-xl shrink-0"
              style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)' }}
            >
              <SlidersHorizontal className="size-5 text-primary" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {t('account.notificationsPreferencesTitle') ?? 'Channel Preferences by Category'}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {t('account.notificationsPreferencesDesc') ??
                  'Choose how you want to be notified for orders, bookings, security, and more.'}
              </p>
            </div>
          </div>

          <NotificationPreferencesForm userId={userId} />
        </section>
      </div>
    </div>
  )
}

export default UserNotificationsClient
