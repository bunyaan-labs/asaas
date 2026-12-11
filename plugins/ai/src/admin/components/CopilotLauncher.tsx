'use client'

import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { useCopilotActions, useCopilotState } from './CopilotProvider'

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
  const btnRef = useRef<HTMLButtonElement>(null)

  // Wait for document.body to be available (prevents SSR mismatch)
  useEffect(() => {
    setMounted(true)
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

  // The component is placed in admin.components.actions (navbar) but renders
  // nothing there — all visible UI goes through the portal below.
  if (!mounted || !isReady) return null

  return createPortal(
    <button
      ref={btnRef}
      type="button"
      aria-label={isOpen ? 'Close AI Copilot' : 'Open AI Copilot (Ctrl+K)'}
      aria-expanded={isOpen}
      className="ai-copilot-fab"
      onClick={() => setIsOpen((v) => !v)}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onFocus={() => setShowTooltip(true)}
      onBlur={() => setShowTooltip(false)}
      style={fabStyle(isOpen)}
    >
      {isOpen ? <CloseIcon /> : <SparkleIcon />}

      {/* Tooltip */}
      {showTooltip && !isOpen && (
        <span role="tooltip" style={tooltipStyle}>
          AI Copilot
          <span aria-hidden="true" style={tooltipArrowStyle} />
        </span>
      )}
    </button>,
    document.body,
  )
}
