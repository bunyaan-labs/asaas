'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useNotificationContext } from '../realtime/NotificationProvider'

export interface NotificationBellAlert {
  id: string
  title: string
  description?: string
  url?: string
  seen?: boolean
  classification?: 'info' | 'warning' | 'danger'
  createdAt?: string
}

export interface NotificationBellProps {
  /** Base REST endpoint prefix for Payload API. @default '/api' */
  apiBase?: string
  /** Plugin endpoint prefix. @default '/ws' */
  wsPrefix?: string
  /** WebSocket channel to subscribe for live badge increments. @default 'notifications' */
  channelName?: string
  /** Whether the bell is active (set false when user is logged out). @default true */
  enabled?: boolean
  /** Max alerts shown in the popover drawer. @default 10 */
  limit?: number
  /** Custom class name applied to root container. */
  className?: string
  /** Optional link to full notifications page. */
  viewAllHref?: string
}

/**
 * Frontend-safe, RTL-aware Notification Bell and dropdown inbox powered by
 * `/api/alerts` + `/api/ws/alerts/*` and optional live WebSocket updates when
 * rendered inside `<NotificationProvider>` or alongside `<RealtimeToastListener>`.
 */
export function NotificationBell({
  apiBase = '/api',
  wsPrefix = '/ws',
  channelName = 'notifications',
  enabled = true,
  limit = 10,
  className = '',
  viewAllHref,
}: NotificationBellProps) {
  const { client } = useNotificationContext()
  const base = apiBase.replace(/\/+$/, '')
  const normalizedWsPrefix = wsPrefix.startsWith('/') ? wsPrefix : `/${wsPrefix}`

  const [isOpen, setIsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [alerts, setAlerts] = useState<NotificationBellAlert[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const refreshAlerts = useCallback(async () => {
    setIsLoading(true)
    try {
      const [countRes, listRes] = await Promise.all([
        fetch(`${base}${normalizedWsPrefix}/alerts/unread-count`, { credentials: 'include' }),
        fetch(`${base}/alerts?limit=${limit}&sort=-createdAt&where[dismissed][equals]=false`, {
          credentials: 'include',
        }),
      ])

      if (countRes.ok) {
        const countData = (await countRes.json().catch(() => ({}))) as { count?: number }
        setUnreadCount(Number(countData?.count || 0))
      }

      if (listRes.ok) {
        const listData = (await listRes.json().catch(() => ({}))) as { docs?: NotificationBellAlert[] }
        setAlerts(Array.isArray(listData?.docs) ? listData.docs : [])
      }
    } catch {
      // Ignore transient network failures
    } finally {
      setIsLoading(false)
    }
  }, [base, normalizedWsPrefix, limit])

  useEffect(() => {
    if (!enabled) return
    void refreshAlerts()
  }, [enabled, refreshAlerts])

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    const onLiveAlert = () => {
      void refreshAlerts()
    }
    window.addEventListener('realtime:alert', onLiveAlert)
    return () => {
      window.removeEventListener('realtime:alert', onLiveAlert)
    }
  }, [enabled, refreshAlerts])

  useEffect(() => {
    if (!enabled || !client) return
    const channel = client.subscribe(channelName)
    const onEvent = () => {
      void refreshAlerts()
    }
    channel.bind_global(onEvent)
    return () => {
      channel.unbind_global(onEvent)
    }
  }, [enabled, client, channelName, refreshAlerts])

  const handleMarkAllRead = async () => {
    try {
      await fetch(`${base}${normalizedWsPrefix}/alerts/mark-all-read`, {
        method: 'PATCH',
        credentials: 'include',
      })
      setUnreadCount(0)
      setAlerts((prev) => prev.map((a) => ({ ...a, seen: true })))
    } catch {
      // Non-fatal
    }
  }

  return (
    <div className={className} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '2.5rem',
          height: '2.5rem',
          borderRadius: '9999px',
          border: '1px solid rgba(128,128,128,0.3)',
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-0.25rem',
              insetInlineEnd: '-0.25rem',
              minWidth: '1.25rem',
              height: '1.25rem',
              padding: '0 0.25rem',
              borderRadius: '9999px',
              background: '#ef4444',
              color: '#ffffff',
              fontSize: '0.7rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications inbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.5rem)',
            insetInlineEnd: 0,
            width: '22rem',
            maxWidth: '90vw',
            maxHeight: '26rem',
            overflowY: 'auto',
            borderRadius: '0.75rem',
            border: '1px solid rgba(128,128,128,0.25)',
            background: 'var(--theme-elevation-0, Canvas)',
            color: 'CanvasText',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.16)',
            zIndex: 50,
            padding: '0.75rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '0.5rem',
              borderBottom: '1px solid rgba(128,128,128,0.2)',
            }}
          >
            <strong style={{ fontSize: '0.95rem' }}>Notifications</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--color-primary, #2563eb)',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {isLoading && alerts.length === 0 ? (
            <p style={{ padding: '1rem 0', textAlign: 'center', fontSize: '0.85rem', opacity: 0.7 }}>
              Loading…
            </p>
          ) : alerts.length === 0 ? (
            <p style={{ padding: '1rem 0', textAlign: 'center', fontSize: '0.85rem', opacity: 0.7 }}>
              You&apos;re all caught up.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  style={{
                    padding: '0.625rem 0.5rem',
                    borderBottom: '1px solid rgba(128,128,128,0.12)',
                    opacity: alert.seen ? 0.75 : 1,
                  }}
                >
                  {alert.url ? (
                    <a
                      href={alert.url}
                      style={{
                        display: 'block',
                        textDecoration: 'none',
                        color: 'inherit',
                      }}
                    >
                      <div style={{ fontWeight: alert.seen ? 500 : 700, fontSize: '0.875rem' }}>
                        {alert.title}
                      </div>
                      {alert.description && (
                        <div style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '0.2rem' }}>
                          {alert.description}
                        </div>
                      )}
                    </a>
                  ) : (
                    <>
                      <div style={{ fontWeight: alert.seen ? 500 : 700, fontSize: '0.875rem' }}>
                        {alert.title}
                      </div>
                      {alert.description && (
                        <div style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '0.2rem' }}>
                          {alert.description}
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {viewAllHref && (
            <div style={{ paddingTop: '0.5rem', textAlign: 'center' }}>
              <a
                href={viewAllHref}
                style={{ fontSize: '0.825rem', color: 'var(--color-primary, #2563eb)' }}
              >
                View all notifications
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
