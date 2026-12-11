'use client'

import { useAIDateFormat } from '../hooks/useAIDateFormat'

export interface ProposalTimelineProps {
  timeline: Array<{
    event: string
    at: string
    actor: string
    detail?: unknown
  }>
}

const EVENT_LABELS: Record<string, string> = {
  proposed: 'Proposed',
  approved: 'Approved',
  applying: 'Applying changes',
  applied: 'Applied live',
  applied_as_draft: 'Saved as draft',
  published: 'Draft published',
  draft_discarded: 'Draft discarded',
  scheduled: 'Scheduled',
  staged: 'Staged for later',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  expired: 'Expired',
  stale: 'Marked stale',
  failed: 'Failed',
  reverted: 'Reverted',
  undone_to_pending: 'Undone — returned to pending',
  changes_requested: 'Changes requested',
}

export function ProposalTimeline({ timeline }: ProposalTimelineProps) {
  const { formatDateTime } = useAIDateFormat()
  if (!timeline || timeline.length === 0) return null

  return (
    <ol
      className="ai-timeline"
      style={{
        margin: 0,
        paddingInlineStart: '18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        fontSize: '12px',
        color: 'var(--theme-elevation-600, #4b5563)',
      }}
    >
      {timeline.map((entry, index) => {
        const label = EVENT_LABELS[entry.event] ?? entry.event.replace(/_/g, ' ')
        const detailObj =
          entry.detail && typeof entry.detail === 'object' && !Array.isArray(entry.detail)
            ? (entry.detail as { note?: unknown; revisionSummary?: unknown })
            : null
        const note = typeof detailObj?.note === 'string' ? detailObj.note : null
        const revisionSummary =
          typeof detailObj?.revisionSummary === 'string' ? detailObj.revisionSummary : null

        return (
          <li key={index} className="ai-timeline__entry">
            <div>
              <span
                className="ai-timeline__event"
                style={{ fontWeight: 600, color: 'var(--theme-text, #111)' }}
              >
                {label}
              </span>
              {' — '}
              <span className="ai-timeline__date">{formatDateTime(entry.at)}</span>
              {entry.actor && (
                <>
                  {' by '}
                  <span
                    className="ai-timeline__actor"
                    style={{ fontFamily: 'monospace', fontSize: '11px' }}
                  >
                    {entry.actor}
                  </span>
                </>
              )}
            </div>
            {(note || revisionSummary) && (
              <div
                style={{
                  marginTop: '4px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  background: 'var(--theme-elevation-50, #f9fafb)',
                  borderInlineStart: '2px solid var(--theme-elevation-300, #d1d5db)',
                  fontSize: '11.5px',
                  lineHeight: 1.45,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                {note && (
                  <div>
                    <strong>Note:</strong> {note}
                  </div>
                )}
                {revisionSummary && (
                  <div style={{ color: 'var(--theme-success-700, #15803d)' }}>
                    <strong>AI updated:</strong> {revisionSummary}
                  </div>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
