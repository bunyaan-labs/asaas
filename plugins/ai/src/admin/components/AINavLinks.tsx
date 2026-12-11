'use client'

import { useEffect, useState } from 'react'
import { useConfig } from '@payloadcms/ui'
import { getPendingProposalCountAction } from '../../actions/proposals.action'

/**
 * Navigation links for AI views - added via afterNavLinks.
 * These appear at the bottom of the nav, not in a group.
 */
export function AINavLinks() {
  const [pendingCount, setPendingCount] = useState(0)
  const { config } = useConfig()
  const adminRoute = config.routes?.admin ?? '/admin'

  useEffect(() => {
    // Initial load
    void getPendingProposalCountAction().then((res) => {
      if (res.ok) setPendingCount(res.count ?? 0)
    })

    // Refresh every 30 seconds
    const interval = setInterval(() => {
      void getPendingProposalCountAction().then((res) => {
        if (res.ok) setPendingCount(res.count ?? 0)
      })
    }, 30000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div
      style={{
        borderTop: '1px solid var(--theme-elevation-100)',
        marginTop: '8px',
        paddingTop: '8px',
      }}
    >
      <div
        style={{
          padding: '8px 16px',
          fontSize: '11px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          color: 'var(--theme-elevation-450)',
        }}
      >
        AI Tools
      </div>
      <a
        href={`${adminRoute}/ai-review`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          color: 'var(--theme-text)',
          textDecoration: 'none',
          fontSize: '13px',
          transition: 'background 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--theme-elevation-50)'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent'
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>📋</span>
          <span>AI Review Queue</span>
        </span>
        {pendingCount > 0 && (
          <span
            style={{
              background: 'var(--theme-error-500, #dc2626)',
              color: '#fff',
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 6px',
              borderRadius: '10px',
              minWidth: '18px',
              textAlign: 'center',
            }}
          >
            {pendingCount}
          </span>
        )}
      </a>
    </div>
  )
}
