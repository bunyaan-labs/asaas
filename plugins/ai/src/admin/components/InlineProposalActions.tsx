'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useConfig } from '@payloadcms/ui'
import {
  applyStagedProposalAction,
  approveProposalAction,
  getProposalViewAction,
  publishAIDraftAction,
  rejectProposalAction,
  requestProposalChangesAction,
  undoProposalAction,
} from '../../actions/proposals.action'
import type { ProposalView } from '../../trust/types'
import { DiffTable } from './DiffTable'
import { RiskBadge } from './RiskBadge'
import { canUndoProposalState, OPERATION_META, pillStyle, STATE_META } from './proposalBadges'
import { emitProposalUpdated, useProposalUpdatedListener } from './proposalEvents'
import { useCopilotActions } from './CopilotProvider'

interface InlineProposalActionsProps {
  proposalId: string
}

/**
 * Rich inline proposal review card rendered inside AI Copilot chat messages.
 * Displays operation, affected document count, Goal & Rationale, field-level diffs,
 * approval controls, and a single Undo button that returns non-pending proposals to pending.
 */
export function InlineProposalActions({ proposalId }: InlineProposalActionsProps) {
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [revising, setRevising] = useState(false)
  const [changesOpen, setChangesOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [proposal, setProposal] = useState<ProposalView | null>(null)
  const [showChanges, setShowChanges] = useState<boolean | null>(null)
  const [confirmationCode, setConfirmationCode] = useState('')
  const { config } = useConfig()
  const adminRoute = config?.routes?.admin ?? '/admin'
  const { setIsOpen: setChatOpen } = useCopilotActions()
  const router = useRouter()

  /**
   * Navigate to the full proposal drawer.
   * Closes the chat panel first so it doesn't overlap the drawer.
   */
  const handleViewFull = useCallback(() => {
    setChatOpen(false)
    router.push(`${adminRoute}/ai-review?proposal=${proposalId}`)
  }, [adminRoute, proposalId, router, setChatOpen])

  const loadProposal = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setLoading(true)
      }
      const res = await getProposalViewAction({ proposalId })
      setLoading(false)
      if (res.ok && res.view) {
        setProposal(res.view)
      } else {
        setError(res.error ?? 'Could not load proposal')
      }
    },
    [proposalId],
  )

  useEffect(() => {
    void loadProposal()
  }, [loadProposal])

  useProposalUpdatedListener(
    proposalId,
    useCallback(() => {
      void loadProposal({ silent: true })
    }, [loadProposal]),
  )

  const runAction = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setActionLoading(true)
    setError(null)
    setNotice(null)
    try {
      const res = await fn()
      if (res.ok) {
        await loadProposal({ silent: true })
        emitProposalUpdated(proposalId)
      } else {
        setError(res.error ?? 'Action failed')
      }
    } finally {
      setActionLoading(false)
    }
  }

  const handleRequestChanges = async () => {
    const clean = feedback.trim()
    if (!clean || revising || actionLoading) return
    setRevising(true)
    setError(null)
    setNotice(null)
    try {
      const res = await requestProposalChangesAction({ proposalId, feedback: clean })
      if (!res.ok) {
        setError(res.error ?? 'Failed to revise proposal')
      } else {
        setFeedback('')
        setChangesOpen(false)
        setNotice(
          res.revisionSummary
            ? `Revised: ${res.revisionSummary}`
            : 'Proposal revised based on your notes.',
        )
        await loadProposal({ silent: true })
        emitProposalUpdated(proposalId)
      }
    } finally {
      setRevising(false)
    }
  }

  if (loading) {
    return (
      <div style={containerStyle}>
        <span style={{ fontSize: '11.5px', color: 'var(--theme-elevation-400, #9ca3af)' }}>
          Loading proposal details…
        </span>
      </div>
    )
  }

  if (!proposal) {
    return (
      <div style={containerStyle}>
        <span style={{ fontSize: '11.5px', color: 'var(--theme-error-500, #dc2626)' }}>
          ⚠️ {error || 'Proposal not found'}
        </span>
      </div>
    )
  }

  const docCount = proposal.items?.length ?? 0
  const totalFieldChanges = (proposal.items ?? []).reduce(
    (sum, item) => sum + (item.changes?.length || Object.keys(item.patch ?? {}).length),
    0,
  )
  const autoExpandDiffs = docCount <= 2 && totalFieldChanges <= 6
  const isDiffsOpen = showChanges ?? autoExpandDiffs

  const opMeta = OPERATION_META[proposal.operation] ?? OPERATION_META.update
  const stateMeta = STATE_META[proposal.state] ?? STATE_META.pending
  const canUndo = canUndoProposalState(proposal.state)
  const canDraft = proposal.allowedModes?.includes('draft')

  return (
    <div style={containerStyle}>
      {/* Top header row: shortId + operation + state + risk */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--theme-elevation-600, #4b5563)',
            }}
          >
            #{proposal.shortId}
          </span>
          <span style={pillStyle(opMeta)}>{opMeta.label}</span>
          <span style={pillStyle(stateMeta)}>{stateMeta.label}</span>
          <RiskBadge level={proposal.risk.level} reasons={proposal.risk.reasons} />
        </div>
        <button
          type="button"
          onClick={handleViewFull}
          style={{
            fontSize: '11px',
            color: 'var(--theme-elevation-500, #6b7280)',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            textDecoration: 'underline',
            textUnderlineOffset: '2px',
            whiteSpace: 'nowrap',
          }}
        >
          Open in Review Queue ↗
        </button>
      </div>

      {/* Title & scope */}
      <div>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text, #111)' }}>
          {proposal.title}
        </div>
        <div
          style={{
            fontSize: '11.5px',
            color: 'var(--theme-elevation-500, #6b7280)',
            marginTop: '2px',
          }}
        >
          Affects <strong>{docCount}</strong> document{docCount === 1 ? '' : 's'} in{' '}
          <strong>{proposal.collectionLabel}</strong>
        </div>
      </div>

      {/* Goal & Why / Rationale — always visible directly on the card */}
      {(proposal.goal || proposal.rationale) && (
        <div
          style={{
            padding: '7px 10px',
            borderRadius: '6px',
            background: 'var(--theme-bg, #fff)',
            border: '1px solid var(--theme-elevation-150, #e5e7eb)',
            fontSize: '12px',
            lineHeight: 1.45,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {proposal.goal && (
            <div>
              <strong style={{ color: 'var(--theme-elevation-600, #4b5563)' }}>Goal: </strong>
              <span>{proposal.goal}</span>
            </div>
          )}
          {proposal.rationale && (
            <div>
              <strong style={{ color: 'var(--theme-elevation-600, #4b5563)' }}>Why: </strong>
              <span>{proposal.rationale}</span>
            </div>
          )}
        </div>
      )}

      {/* Risk factors (if notable) */}
      {proposal.risk.reasons.length > 0 && (
        <div style={{ fontSize: '11px', color: 'var(--theme-elevation-500, #6b7280)' }}>
          <strong>Risk notes:</strong> {proposal.risk.reasons.join(' · ')}
        </div>
      )}

      {/* Field-level diff toggle & table */}
      {docCount > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setShowChanges(!isDiffsOpen)}
            style={{
              alignSelf: 'flex-start',
              padding: '2px 0',
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-elevation-600, #4b5563)',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {isDiffsOpen
              ? '▾ Hide proposed changes'
              : `▸ Show proposed changes (${totalFieldChanges || docCount})`}
          </button>

          {isDiffsOpen && (
            <DiffTable
              items={proposal.items}
              collection={proposal.targetCollection}
              operation={proposal.operation}
              adminRoute={adminRoute}
              compact
              autoExpandLongFields={false}
            />
          )}
        </div>
      )}

      {/* Action controls */}
      {proposal.state === 'pending' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {proposal.risk.requiresCode && (
            <input
              type="text"
              maxLength={6}
              value={confirmationCode}
              onChange={(e) => setConfirmationCode(e.target.value)}
              placeholder="6-digit confirmation code"
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                fontSize: '11.5px',
                maxWidth: '180px',
              }}
            />
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() =>
                void runAction(() =>
                  approveProposalAction({
                    proposalId,
                    mode: 'live',
                    confirmationCode: confirmationCode || undefined,
                  }),
                )
              }
              disabled={actionLoading || revising}
              style={approveBtnStyle}
            >
              {actionLoading ? 'Working…' : '✓ Approve'}
            </button>
            {canDraft && (
              <button
                type="button"
                onClick={() =>
                  void runAction(() =>
                    approveProposalAction({
                      proposalId,
                      mode: 'draft',
                      confirmationCode: confirmationCode || undefined,
                    }),
                  )
                }
                disabled={actionLoading || revising}
                style={draftBtnStyle}
              >
                {actionLoading ? '…' : '📝 As Draft'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setChangesOpen((v) => !v)}
              disabled={actionLoading || revising}
              style={undoBtnStyle}
            >
              ✏️ Request Changes
            </button>
            <button
              type="button"
              onClick={() => void runAction(() => rejectProposalAction({ proposalId }))}
              disabled={actionLoading || revising}
              style={rejectBtnStyle}
            >
              {actionLoading ? '…' : '✕ Reject'}
            </button>
          </div>

          {changesOpen && (
            <div
              style={{
                marginTop: '4px',
                padding: '8px',
                borderRadius: '6px',
                background: 'var(--theme-bg, #fff)',
                border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault()
                    void handleRequestChanges()
                  }
                }}
                disabled={revising}
                placeholder="Tell AI what to change in this proposal… (Ctrl+Enter to send)"
                style={{
                  width: '100%',
                  resize: 'vertical',
                  padding: '6px 8px',
                  borderRadius: '5px',
                  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                  background: 'var(--theme-input-bg, #f9fafb)',
                  color: 'var(--theme-text, #111)',
                  fontSize: '12px',
                  lineHeight: 1.45,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setChangesOpen(false)}
                  disabled={revising}
                  style={draftBtnStyle}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleRequestChanges()}
                  disabled={revising || !feedback.trim()}
                  style={{
                    ...approveBtnStyle,
                    opacity: revising || !feedback.trim() ? 0.55 : 1,
                    cursor: revising || !feedback.trim() ? 'not-allowed' : 'pointer',
                  }}
                >
                  {revising ? 'Revising…' : 'Send to AI'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {proposal.state !== 'pending' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {proposal.state === 'applied_as_draft' && (
            <button
              type="button"
              onClick={() => void runAction(() => publishAIDraftAction({ proposalId }))}
              disabled={actionLoading}
              style={approveBtnStyle}
            >
              {actionLoading ? '…' : '✓ Publish Draft'}
            </button>
          )}
          {proposal.state === 'staged' && (
            <button
              type="button"
              onClick={() => void runAction(() => applyStagedProposalAction({ proposalId }))}
              disabled={actionLoading}
              style={approveBtnStyle}
            >
              {actionLoading ? '…' : '✓ Apply Now'}
            </button>
          )}
          {canUndo && (
            <button
              type="button"
              onClick={() => void runAction(() => undoProposalAction({ proposalId }))}
              disabled={actionLoading}
              style={undoBtnStyle}
            >
              {actionLoading ? 'Undoing…' : '↩ Undo'}
            </button>
          )}
        </div>
      )}

      {notice && (
        <div
          style={{
            fontSize: '11.5px',
            padding: '6px 8px',
            borderRadius: '5px',
            background: 'var(--theme-success-50, #f0fdf4)',
            border: '1px solid var(--theme-success-200, #bbf7d0)',
            color: 'var(--theme-success-700, #15803d)',
          }}
        >
          ✓ {notice}
        </div>
      )}

      {error && (
        <div style={{ fontSize: '11.5px', color: 'var(--theme-error-600, #dc2626)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* View full proposal — always visible, navigates to the review queue drawer */}
      <button type="button" onClick={handleViewFull} style={viewFullBtnStyle}>
        View Full Proposal ↗
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const containerStyle: React.CSSProperties = {
  marginTop: '8px',
  padding: '10px 12px',
  background: 'var(--theme-elevation-50, #f9fafb)',
  borderRadius: '8px',
  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
}

const baseBtnStyle: React.CSSProperties = {
  padding: '5px 10px',
  borderRadius: '5px',
  border: 'none',
  fontSize: '11.5px',
  fontWeight: 600,
  cursor: 'pointer',
}

const approveBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-success-600, #16a34a)',
  color: '#fff',
}

const draftBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-elevation-200, #e5e7eb)',
  color: 'var(--theme-text, #111)',
}

const rejectBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-error-100, #fee2e2)',
  color: 'var(--theme-error-700, #b91c1c)',
}

const undoBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  background: 'var(--theme-bg, #fff)',
  color: 'var(--theme-text, #111)',
  border: '1px solid var(--theme-elevation-300, #d1d5db)',
}

const viewFullBtnStyle: React.CSSProperties = {
  ...baseBtnStyle,
  width: '100%',
  justifyContent: 'center',
  marginTop: '4px',
  padding: '7px 12px',
  background: 'transparent',
  color: 'var(--theme-elevation-700, #374151)',
  border: '1px solid var(--theme-elevation-300, #d1d5db)',
  borderRadius: '6px',
}
