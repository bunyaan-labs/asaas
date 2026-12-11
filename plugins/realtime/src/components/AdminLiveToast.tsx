'use client'

import React, { useEffect, useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { NotificationProvider, useNotifications } from '../exports/react'

/**
 * An internal component that actually listens to the channel 
 * (requires the NotificationProvider to wrap it).
 */
function ToastListener() {
  const { messages } = useNotifications<{ message?: string; title?: string }>({
    // Listen to the global admin-alert endpoint broadcasts, or generic 'posts'
    channel: 'posts', 
  })

  const [toast, setToast] = useState<{ show: boolean; title: string }>({ show: false, title: '' })
  const [isPaused, setIsPaused] = useState<boolean>(false)
  const remainingTimeRef = useRef<number>(12000)
  const startTimeRef = useRef<number>(Date.now())
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const [mounted, setMounted] = useState<boolean>(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const startTimer = useCallback(() => {
    startTimeRef.current = Date.now()
    timerRef.current = setTimeout(() => {
      setToast({ show: false, title: '' })
    }, remainingTimeRef.current)
  }, [])

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
      const elapsed = Date.now() - startTimeRef.current
      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed)
    }
  }, [])

  useEffect(() => {
    if (messages.length > 0) {
      const latestMsg = messages[messages.length - 1]
      if (latestMsg?.data) {
        remainingTimeRef.current = 12000
        setToast({ show: true, title: latestMsg.data.title || latestMsg.data.message || 'New Alert Received' })
      }
    }
  }, [messages])

  useEffect(() => {
    if (toast.show) {
      startTimer()
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current)
      }
    }
  }, [toast.show, startTimer])

  const handleMouseEnter = () => {
    setIsPaused(true)
    pauseTimer()
  }

  const handleMouseLeave = () => {
    setIsPaused(false)
    startTimer()
  }

  if (!toast.show || !mounted || typeof document === 'undefined') return null

  const toastContent = (
    <aside
      className="admin-live-toast-alert"
      role="status"
      aria-live="polite"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        maxWidth: '420px',
        width: 'calc(100vw - 3rem)',
        backgroundColor: 'var(--theme-elevation-50, var(--surface, #ffffff))',
        color: 'var(--theme-text, var(--text-primary, #0f172a))',
        padding: '1.125rem 1.25rem 1.25rem',
        borderRadius: '0.75rem',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.875rem',
        zIndex: 9999999,
        border: '1px solid var(--theme-elevation-200, var(--border, #e2e8f0))',
        borderLeft: '4px solid var(--theme-success-500, var(--primary, #10b981))',
        overflow: 'hidden',
        backdropFilter: 'blur(8px)',
        animation: 'adminToastSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      }}
    >
      <span style={{ fontSize: '1.5rem', lineHeight: 1, marginTop: '2px', flexShrink: 0 }}>🔔</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--theme-text, var(--text-primary, #0f172a))', marginBottom: '2px' }}>
          Real-Time Alert
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--theme-elevation-600, var(--text-secondary, #64748b))', lineHeight: 1.45 }}>
          {toast.title}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setToast({ show: false, title: '' })}
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--theme-elevation-400, #94a3b8)',
          cursor: 'pointer',
          padding: '4px',
          fontSize: '1.125rem',
          lineHeight: 1,
          borderRadius: '4px',
          flexShrink: 0,
        }}
        aria-label="Close"
      >
        ✕
      </button>

      {/* Countdown progress indicator bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '3px',
          backgroundColor: 'var(--theme-elevation-150, rgba(0, 0, 0, 0.06))',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            backgroundColor: 'var(--theme-success-500, var(--primary, #10b981))',
            width: '100%',
            animation: 'adminToastProgress 12000ms linear forwards',
            animationPlayState: isPaused ? 'paused' : 'running',
            transformOrigin: 'left',
          }}
        />
      </div>

      <style>{`
        @keyframes adminToastSlideUp {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        @keyframes adminToastProgress {
          from {
            transform: scaleX(1);
          }
          to {
            transform: scaleX(0);
          }
        }
      `}</style>
    </aside>
  )

  return createPortal(toastContent, document.body)
}

/**
 * Drop-in component for Payload's `admin.components.afterNav`.
 * 
 * Note: In a production environment, you should dynamically pass the `NotificationClientConfig`
 * here instead of hardcoding it, or wrap your entire Payload `RootLayout` in the provider.
 * For this drop-in, it assumes a local or standard Sockudo instance.
 */
export function AdminLiveToast(): React.ReactNode {
  return (
    <NotificationProvider
      config={{
        appKey: 'app-key', // Adjust as needed
        wsHost: 'localhost',
        wsPort: 6001,
        forceTLS: false,
        disableStats: true,
        enabledTransports: ['ws', 'wss'],
      }}
    >
      <ToastListener />
    </NotificationProvider>
  )
}
