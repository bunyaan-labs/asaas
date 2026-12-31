'use client'

import { createPortal } from 'react-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as PayloadUI from '@payloadcms/ui'
import {
  COPILOT_WELCOME_SHOWN_KEY,
  useCopilotActions,
  useCopilotState,
} from './CopilotProvider'

/**
 * Builds a non-sensitive per-login session key so the welcome popup shows once
 * for every fresh admin login (never storing the full JWT token).
 */
export function buildLoginWelcomeKey(
  userId: string | number | undefined,
  token?: string | null,
): string {
  const idPart = userId != null && String(userId).trim() ? String(userId).trim() : 'admin'
  if (typeof token === 'string' && token.trim().length > 0) {
    return `${idPart}:${token.trim().slice(-24)}`
  }
  return `${idPart}:session`
}

const WELCOME_AUTO_DISMISS_MS = 15_000

// ─── Styles ──────────────────────────────────────────────────────────────────

const fabStyle = (isOpen: boolean): React.CSSProperties => ({
  position: 'fixed',
  bottom: '28px',
  right: '28px',
  zIndex: 9998,
  width: '52px',
  height: '52px',
  borderRadius: '50%',
  border: 'none',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: isOpen
    ? 'linear-gradient(135deg, #4f46e5, #7c3aed)'
    : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
  boxShadow: isOpen
    ? '0 0 0 4px rgba(99,102,241,0.25), 0 8px 32px rgba(99,102,241,0.45)'
    : '0 4px 20px rgba(99,102,241,0.4), 0 2px 8px rgba(0,0,0,0.15)',
  color: '#ffffff',
  transform: isOpen ? 'scale(0.93)' : 'scale(1)',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease',
  // Keep it above the panel which is z-index 9999
})

const tooltipStyle: React.CSSProperties = {
  position: 'absolute',
  right: '60px',
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'var(--theme-elevation-800, #1f2937)',
  color: '#fff',
  fontSize: '12px',
  fontWeight: 500,
  padding: '5px 10px',
  borderRadius: '6px',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
}

const tooltipArrowStyle: React.CSSProperties = {
  position: 'absolute',
  right: '-5px',
  top: '50%',
  transform: 'translateY(-50%)',
  width: 0,
  height: 0,
  borderTop: '5px solid transparent',
  borderBottom: '5px solid transparent',
  borderLeft: '5px solid var(--theme-elevation-800, #1f2937)',
}

// ─── Sparkle SVG icon ─────────────────────────────────────────────────────────

function SparkleIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4" />
      <path d="M22 5h-4" />
      <path d="M4 17v2" />
      <path d="M5 18H3" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Floating action button that opens the AI Copilot panel.
 *
 * - Renders nothing in the Payload navbar (registered in admin.components.actions
 *   but its own UI is injected via React portals into document.body).
 * - Calls GET /api/ai/status on mount and only shows the button when at least
 *   one AI provider is configured and enabled in the AI Settings global.
 * - Supports Ctrl+K / Cmd+K keyboard shortcut.
 */
export function CopilotLauncher() {
  const { isOpen } = useCopilotState()
  const { setIsOpen } = useCopilotActions()
  const [isReady, setIsReady] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)
  const [showWelcomePopup, setShowWelcomePopup] = useState(false)
  const [isRtl, setIsRtl] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const welcomeHoveredRef = useRef(false)
  const welcomeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  let authUser: { id?: string | number } | null | undefined
  let authToken: string | undefined
  try {
    const useAuthHook = (PayloadUI as Record<string, any>)?.useAuth
    const auth = typeof useAuthHook === 'function' ? useAuthHook() : undefined
    authUser = auth?.user
    authToken = typeof auth?.token === 'string' ? auth.token : undefined
  } catch {
    authUser = undefined
    authToken = undefined
  }

  const clearWelcomeTimer = useCallback(() => {
    if (welcomeTimerRef.current) {
      clearTimeout(welcomeTimerRef.current)
      welcomeTimerRef.current = null
    }
  }, [])

  const scheduleWelcomeDismiss = useCallback(() => {
    clearWelcomeTimer()
    welcomeTimerRef.current = setTimeout(() => {
      if (!welcomeHoveredRef.current) {
        setShowWelcomePopup(false)
      }
    }, WELCOME_AUTO_DISMISS_MS)
  }, [clearWelcomeTimer])

  // Wait for document.body to be available (prevents SSR mismatch)
  useEffect(() => {
    setMounted(true)
    if (typeof document !== 'undefined') {
      const html = document.documentElement
      setIsRtl(
        html.getAttribute('dir')?.toLowerCase() === 'rtl' ||
          Boolean(html.getAttribute('lang')?.toLowerCase().startsWith('ar')),
      )
    }
  }, [])

  // Check whether any AI provider is configured & enabled
  useEffect(() => {
    let cancelled = false
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((data: { ready?: boolean }) => {
        if (!cancelled) setIsReady(data.ready === true)
      })
      .catch(() => {
        /* swallow — button simply stays hidden */
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Show a compact welcome popup once per admin login when the AI icon is visible
  useEffect(() => {
    if (!mounted || !isReady || isOpen || typeof window === 'undefined') return
    try {
      const sessionKey = buildLoginWelcomeKey(authUser?.id, authToken)
      if (sessionStorage.getItem(COPILOT_WELCOME_SHOWN_KEY) !== sessionKey) {
        sessionStorage.setItem(COPILOT_WELCOME_SHOWN_KEY, sessionKey)
        setShowWelcomePopup(true)
        scheduleWelcomeDismiss()
      }
    } catch {
      // Ignore storage access errors
    }
  }, [mounted, isReady, isOpen, authUser?.id, authToken, scheduleWelcomeDismiss])

  // Dismiss welcome popup immediately when the full panel opens
  useEffect(() => {
    if (isOpen) {
      clearWelcomeTimer()
      setShowWelcomePopup(false)
    }
  }, [isOpen, clearWelcomeTimer])

  useEffect(() => {
    return () => {
      clearWelcomeTimer()
    }
  }, [clearWelcomeTimer])

  // Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    if (!isReady) return
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isReady, setIsOpen])

  const handleDismissWelcome = () => {
    clearWelcomeTimer()
    setShowWelcomePopup(false)
  }

  const handleOpenFromWelcome = () => {
    clearWelcomeTimer()
    setShowWelcomePopup(false)
    setIsOpen(true)
  }

  // The component is placed in admin.components.actions (navbar) but renders
  // nothing there — all visible UI goes through the portal below.
  if (!mounted || !isReady) return null

  const horizontalAnchor: React.CSSProperties = isRtl ? { left: '28px' } : { right: '28px' }

  return createPortal(
    <>
      {showWelcomePopup && !isOpen && (
        <div
          data-testid="ai-copilot-welcome-popup"
          role="status"
          aria-live="polite"
          onMouseEnter={() => {
            welcomeHoveredRef.current = true
            clearWelcomeTimer()
          }}
          onMouseLeave={() => {
            welcomeHoveredRef.current = false
            scheduleWelcomeDismiss()
          }}
          onFocus={() => {
            welcomeHoveredRef.current = true
            clearWelcomeTimer()
          }}
          onBlur={() => {
            welcomeHoveredRef.current = false
            scheduleWelcomeDismiss()
          }}
          style={{
            position: 'fixed',
            bottom: '92px',
            ...horizontalAnchor,
            zIndex: 9998,
            width: '300px',
            maxWidth: 'calc(100vw - 40px)',
            padding: '14px 16px',
            borderRadius: '12px',
            background: 'var(--theme-elevation-0, #ffffff)',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(99, 102, 241, 0.12)',
            color: 'var(--theme-text, #111827)',
            fontFamily: 'var(--font-body, system-ui, sans-serif)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13.5px' }}>
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  color: '#ffffff',
                  fontSize: '13px',
                  flexShrink: 0,
                }}
              >
                ✨
              </span>
              <span>AI Assistant is ready</span>
            </div>
            <button
              type="button"
              data-testid="ai-welcome-dismiss-btn"
              aria-label="Dismiss AI assistant notice"
              onClick={handleDismissWelcome}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--theme-elevation-400, #9ca3af)',
                cursor: 'pointer',
                fontSize: '15px',
                lineHeight: 1,
                padding: '2px 4px',
                borderRadius: '4px',
              }}
            >
              ✕
            </button>
          </div>

          <div
            style={{
              fontSize: '12.5px',
              lineHeight: 1.5,
              color: 'var(--theme-elevation-600, #4b5563)',
            }}
          >
            AI Copilot is available on this dashboard and ready to help you search data, draft
            content, or manage updates.
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '2px' }}>
            <button
              type="button"
              data-testid="ai-welcome-open-btn"
              onClick={handleOpenFromWelcome}
              style={{
                padding: '6px 12px',
                borderRadius: '7px',
                border: 'none',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Ask AI
            </button>
            <span style={{ fontSize: '11px', color: 'var(--theme-elevation-400, #9ca3af)' }}>
              Ctrl+K
            </span>
          </div>

          {/* Pointer arrow toward FAB */}
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: '-6px',
              ...(isRtl ? { left: '20px' } : { right: '20px' }),
              width: '10px',
              height: '10px',
              background: 'var(--theme-elevation-0, #ffffff)',
              borderRight: '1px solid var(--theme-elevation-200, #e5e7eb)',
              borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
              transform: 'rotate(45deg)',
            }}
          />
        </div>
      )}

      <button
        ref={btnRef}
        type="button"
        aria-label={isOpen ? 'Close AI Copilot' : 'Open AI Copilot (Ctrl+K)'}
        aria-expanded={isOpen}
        className="ai-copilot-fab"
        onClick={() => {
          handleDismissWelcome()
          setIsOpen((v) => !v)
        }}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        onFocus={() => setShowTooltip(true)}
        onBlur={() => setShowTooltip(false)}
        style={fabStyle(isOpen)}
      >
        {isOpen ? <CloseIcon /> : <SparkleIcon />}

        {/* Tooltip */}
        {showTooltip && !isOpen && !showWelcomePopup && (
          <span role="tooltip" style={tooltipStyle}>
            AI Copilot
            <span aria-hidden="true" style={tooltipArrowStyle} />
          </span>
        )}
      </button>
    </>,
    document.body,
  )
}
