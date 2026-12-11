'use client'

import { useState } from 'react'

export interface NavigationCardProps {
  href: string
  description: string
}

/**
 * Inline navigation confirmation card rendered inside AI chat messages when
 * the agent calls `core_navigateTo`. Shows the destination and offers a
 * "Yes, Navigate Me" button that redirects the browser — matching the same
 * visual style as InlineProposalActions so it feels native to the panel.
 */
export function NavigationCard({ href, description }: NavigationCardProps) {
  const [state, setState] = useState<'idle' | 'navigated' | 'dismissed'>('idle')

  if (state === 'dismissed') return null

  if (state === 'navigated') {
    return (
      <div style={containerStyle}>
        <span style={{ fontSize: '12px', color: 'var(--theme-success-600, #16a34a)', fontWeight: 500 }}>
          ✓ Navigating…
        </span>
      </div>
    )
  }

  return (
    <div style={containerStyle}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
        <span style={{ fontSize: '15px', flexShrink: 0, marginTop: '1px' }}>🧭</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--theme-text, #111)',
              marginBottom: '2px',
              lineHeight: 1.4,
            }}
          >
            Navigate to {description}
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--theme-elevation-500, #6b7280)',
              fontFamily: 'monospace',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {href}
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => {
            setState('navigated')
            window.location.href = href
          }}
          style={navigateBtnStyle}
        >
          Yes, Navigate Me →
        </button>
        <button
          type="button"
          onClick={() => setState('dismissed')}
          style={cancelBtnStyle}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Styles — match InlineProposalActions for visual consistency
// ---------------------------------------------------------------------------

const containerStyle: React.CSSProperties = {
  marginTop: '8px',
  padding: '8px 10px',
  background: 'var(--theme-elevation-50, #f9fafb)',
  borderRadius: '8px',
  border: '1px solid var(--theme-elevation-150, #e5e7eb)',
}

const baseBtnStyle: React.CSSProperties = {
  padding: '4px 10px',
  borderRadius: '4px',
  border: 'none',
  fontSize: '11px',
  fontWeight: 500,
  cursor: 'pointer',
}

const navigateBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-success-500, #16a34a)',
  color: '#fff',
}

const cancelBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-elevation-200, #e5e7eb)',
  color: 'var(--theme-text, #111)',
}
