'use client'

import { useEffect, useState } from 'react'
import { useConfig } from '@payloadcms/ui'
import { getPendingProposalCountAction } from '../../actions/proposals.action'

/**
 * Banner shown above the AI Change Proposals list.
 * Displays the pending proposal count and links to the full Review Queue.
 */
export function ProposalReviewBanner() {
  const [pendingCount, setPendingCount] = useState<number | null>(null)
  const { config } = useConfig()
  const adminRoute = config.routes?.admin ?? '/admin'

  useEffect(() => {
    void getPendingProposalCountAction().then((res) => {
      if (res.ok) setPendingCount(res.count ?? 0)
    })
  }, [])

  const hasPending = pendingCount !== null && pendingCount > 0

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        padding: '14px 20px',
        marginBottom: '24px',
        borderRadius: '10px',
        background: hasPending
          ? 'var(--theme-warning-50, #fffbeb)'
          : 'var(--theme-elevation-50, #f9fafb)',
        border: hasPending
          ? '1px solid var(--theme-warning-200, #fde68a)'
          : '1px solid var(--theme-elevation-150, #e5e7eb)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '22px' }}>{hasPending ? '⏳' : '📋'}</span>
        <div>
          <div
            style={{
              fontWeight: 600,
              fontSize: '14px',
              color: 'var(--theme-text)',
            }}
          >
            {pendingCount === null
              ? 'Loading…'
              : hasPending
                ? `${pendingCount} proposal${pendingCount === 1 ? '' : 's'} awaiting your review`
                : 'No pending proposals'}
          </div>
          <div
            style={{
              fontSize: '12px',
              color: 'var(--theme-elevation-500)',
              marginTop: '2px',
            }}
          >
            {hasPending
              ? 'Review and approve or reject AI-suggested changes'
              : 'All AI-suggested changes have been reviewed'}
          </div>
        </div>
      </div>

      <a
        href={`${adminRoute}/ai-review`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 20px',
          borderRadius: '8px',
          background: hasPending
            ? 'var(--theme-success-500, #16a34a)'
            : 'var(--theme-elevation-150, #e5e7eb)',
          color: hasPending ? '#fff' : 'var(--theme-elevation-600)',
          fontWeight: 600,
          fontSize: '14px',
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          transition: 'opacity 0.15s ease',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.85' }}
        onMouseLeave={(e) => { e.currentTarget.style.opacity = '1' }}
      >
        Open Review Queue
        {hasPending && (
          <span
            style={{
              background: 'rgba(255,255,255,0.3)',
              borderRadius: '12px',
              padding: '2px 8px',
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            {pendingCount}
          </span>
        )}
      </a>
    </div>
  )
}
