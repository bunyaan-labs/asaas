'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  applyStagedProposalAction,
  approveProposalAction,
  getProposalViewAction,
  publishAIDraftAction,
  rejectProposalAction,
  requestProposalChangesAction,
  undoProposalAction,
} from '../../actions/proposals.action'
import { RiskBadge } from './RiskBadge'
import { DiffTable } from './DiffTable'
import { ProposalTimeline } from './ProposalTimeline'
import { canUndoProposalState, OPERATION_META, pillStyle, STATE_META } from './proposalBadges'
import { emitProposalUpdated, useProposalUpdatedListener } from './proposalEvents'
import { useAIDateFormat } from '../hooks/useAIDateFormat'
import type { ProposalView, ExecutionMode } from '../../trust/types'

export interface ProposalCardProps {
  proposalId: string
  adminRoute?: string
  onMutated?: () => void
}

export function ProposalCard({
  proposalId,
  adminRoute = '/admin',
  onMutated,
}: ProposalCardProps) {
  const [view, setView] = useState<ProposalView | null>(null)
  const [scheduledFor, setScheduledFor] = useState<string | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [confirmationCode, setConfirmationCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [revising, setRevising] = useState(false)
  const [changesOpen, setChangesOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { formatDateTime } = useAIDateFormat()

  const reloadView = useCallback(async () => {
    const res = await getProposalViewAction({ proposalId })
    if (res.ok && res.view) {
      setView(res.view)
    } else {
      setError(res.error ?? 'Could not load proposal details')
    }
  }, [proposalId])

  // Load proposal view on mount / proposalId change
  useEffect(() => {
    setView(null)
    setError(null)
    setNotice(null)
    void reloadView()
  }, [reloadView])

  useProposalUpdatedListener(
    proposalId,
    useCallback(() => {
      void reloadView()
    }, [reloadView]),
  )

  const runMutation = async (fn: () => Promise<{ ok: boolean; error?: string }>, okMessage?: string) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await fn()
      if (!res.ok) {
        setError(res.error ?? 'Action failed')
      } else {
        if (okMessage) setNotice(okMessage)
        await reloadView()
        emitProposalUpdated(proposalId)
        onMutated?.()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleApprove = async (execMode: ExecutionMode, customScheduledFor?: string | null) => {
    if (!view) return
    const selectedItemIds =
      view.items.length > 1
        ? view.items
            .filter((i) => i.selected !== false && typeof i.documentId === 'string')
            .map((i) => i.documentId as string)
        : undefined

    const okMessage =
      execMode === 'staged'
        ? 'Proposal staged for later review.'
        : customScheduledFor
          ? 'Proposal scheduled for automatic execution.'
          : execMode === 'draft'
            ? 'Proposal approved and saved as draft.'
            : 'Proposal approved and applied.'

    await runMutation(
      () =>
        approveProposalAction({
          proposalId,
          mode: execMode,
          scheduledFor: customScheduledFor ?? undefined,
          itemIds: selectedItemIds && selectedItemIds.length > 0 ? selectedItemIds : undefined,
          confirmationCode: confirmationCode || undefined,
        }),
      okMessage,
    )
  }

  const handleReject = async () => {
    await runMutation(() => rejectProposalAction({ proposalId }))
  }

  const handlePublishDraft = async () => {
    await runMutation(() => publishAIDraftAction({ proposalId }))
  }

  const handleApplyStaged = async () => {
    await runMutation(() => applyStagedProposalAction({ proposalId }))
  }

  const handleUndo = async () => {
    await runMutation(
      () => undoProposalAction({ proposalId }),
      'Proposal undone and returned to Pending review.',
    )
  }

  const handleRequestChanges = async () => {
    const clean = feedback.trim()
    if (!clean || revising || busy) return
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
            ? `Proposal revised: ${res.revisionSummary}`
            : 'Proposal revised with your notes.',
        )
        await reloadView()
        emitProposalUpdated(proposalId)
        onMutated?.()
      }
    } finally {
      setRevising(false)
    }
  }

  const handleToggle = (documentId: string, selected: boolean) => {
    if (!view) return
    setView({
      ...view,
      items: view.items.map((item) =>
        item.documentId === documentId ? { ...item, selected } : item,
      ),
    })
  }

  if (!view && !error) {
    return (
      <div
        className="ai-card ai-card--loading"
        style={{
          padding: '24px',
          textAlign: 'center',
          color: 'var(--theme-elevation-500, #6b7280)',
          fontSize: '13px',
        }}
      >
        Loading proposal details…
      </div>
    )
  }

  if (!view) {
    return (
      <div
        style={{
          padding: '16px',
          borderRadius: '8px',
          background: 'var(--theme-error-50, #fef2f2)',
          border: '1px solid var(--theme-error-200, #fecaca)',
          color: 'var(--theme-error-700, #b91c1c)',
          fontSize: '13px',
        }}
      >
        ⚠️ {error || 'Proposal not found'}
      </div>
    )
  }

  const opMeta = OPERATION_META[view.operation] ?? OPERATION_META.update
  const stateMeta = STATE_META[view.state] ?? STATE_META.pending
  const docCount = view.items?.length ?? 0
  const selectedCount = (view.items ?? []).filter((i) => i.selected !== false).length
  const showUndo = canUndoProposalState(view.state)
  const canDraft = view.allowedModes?.includes('draft')
  const canStage = view.allowedModes?.includes('staged')
  const canLive = view.allowedModes?.includes('live') !== false

  return (
    <article
      className="ai-card"
      data-risk={view.risk.level}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        color: 'var(--theme-text, #111)',
      }}
    >
      {/* Header: badges + title */}
      <header
        className="ai-card__header"
        style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span
            className="ai-card__short-id"
            style={{
              fontFamily: 'monospace',
              fontSize: '11.5px',
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: '6px',
              background: 'var(--theme-elevation-100, #f3f4f6)',
              color: 'var(--theme-elevation-700, #374151)',
            }}
          >
            #{view.shortId}
          </span>
          <span style={pillStyle(opMeta)}>{opMeta.label}</span>
          <span style={pillStyle(stateMeta)}>{stateMeta.label}</span>
          <RiskBadge level={view.risk.level} reasons={view.risk.reasons} />
        </div>
        <h2
          className="ai-card__title"
          style={{ margin: 0, fontSize: '17px', fontWeight: 700, lineHeight: 1.35 }}
        >
          {view.title}
        </h2>
      </header>

      {/* Impact summary strip */}
      <div
        className="ai-card__scope"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          padding: '12px',
          borderRadius: '8px',
          background: 'var(--theme-elevation-50, #f9fafb)',
          border: '1px solid var(--theme-elevation-150, #e5e7eb)',
          fontSize: '12.5px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', color: 'var(--theme-elevation-500, #6b7280)' }}>
            Collection
          </div>
          <div style={{ fontWeight: 600 }}>{view.collectionLabel}</div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: 'var(--theme-elevation-500, #6b7280)' }}>
            Affected documents
          </div>
          <div style={{ fontWeight: 600 }}>
            {docCount} document{docCount === 1 ? '' : 's'}
            {docCount > 1 && selectedCount !== docCount ? ` (${selectedCount} selected)` : ''}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '11px', color: 'var(--theme-elevation-500, #6b7280)' }}>
            Requested by
          </div>
          <div style={{ fontWeight: 600 }}>{view.requestedByLabel ?? '—'}</div>
        </div>
        {(view.scheduledFor || view.scheduleDisplay) && (
          <div>
            <div style={{ fontSize: '11px', color: 'var(--theme-elevation-500, #6b7280)' }}>
              Scheduled for
            </div>
            <div style={{ fontWeight: 600 }}>
              {view.scheduledFor ? formatDateTime(view.scheduledFor) : view.scheduleDisplay}
            </div>
          </div>
        )}
      </div>

      {/* Goal & Why / Rationale callout */}
      <div
        className="ai-card__rationale"
        style={{
          padding: '12px 14px',
          borderRadius: '8px',
          background: 'var(--theme-elevation-50, #f9fafb)',
          borderInlineStart: '3px solid var(--theme-success-500, #16a34a)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          fontSize: '13px',
          lineHeight: 1.5,
        }}
      >
        {view.goal && (
          <div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                color: 'var(--theme-elevation-500, #6b7280)',
                marginBottom: '2px',
              }}
            >
              Goal
            </div>
            <div>{view.goal}</div>
          </div>
        )}
        <div>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              color: 'var(--theme-elevation-500, #6b7280)',
              marginBottom: '2px',
            }}
          >
            Why this change is raised
          </div>
          <div style={{ color: view.rationale ? 'var(--theme-text, #111)' : 'var(--theme-elevation-450)' }}>
            {view.rationale || 'No rationale provided by the agent.'}
          </div>
        </div>
        {view.risk.reasons.length > 0 && (
          <div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                color: 'var(--theme-elevation-500, #6b7280)',
                marginBottom: '4px',
              }}
            >
              Risk factors
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {view.risk.reasons.map((reason, idx) => (
                <span
                  key={idx}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '11.5px',
                    background: 'var(--theme-elevation-100, #f3f4f6)',
                    color: 'var(--theme-elevation-700, #374151)',
                  }}
                >
                  {reason}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Warnings / errors / status notices */}
      {view.preconditionWarnings.length > 0 && (
        <ul
          className="ai-card__warnings"
          style={{
            margin: 0,
            padding: '10px 14px',
            listStyle: 'none',
            borderRadius: '8px',
            background: 'var(--theme-warning-50, #fffbeb)',
            border: '1px solid var(--theme-warning-200, #fde68a)',
            color: 'var(--theme-warning-800, #92400e)',
            fontSize: '12.5px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {view.preconditionWarnings.map((w, i) => (
            <li key={i} className="ai-card__warning">
              ⚠️ {w}
            </li>
          ))}
        </ul>
      )}

      {view.error && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'var(--theme-error-50, #fef2f2)',
            border: '1px solid var(--theme-error-200, #fecaca)',
            color: 'var(--theme-error-700, #b91c1c)',
            fontSize: '12.5px',
          }}
        >
          <strong>Last execution error:</strong> {view.error}
        </div>
      )}

      {/* Full Field-Level Diffs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--theme-elevation-600, #4b5563)',
          }}
        >
          Proposed changes ({docCount} document{docCount === 1 ? '' : 's'})
        </div>
        <DiffTable
          items={view.items}
          collection={view.targetCollection}
          operation={view.operation}
          adminRoute={adminRoute}
          autoExpandLongFields={docCount === 1}
          onToggle={view.state === 'pending' && docCount > 1 ? handleToggle : undefined}
        />
      </div>

      {notice && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'var(--theme-success-50, #f0fdf4)',
            border: '1px solid var(--theme-success-200, #bbf7d0)',
            color: 'var(--theme-success-700, #15803d)',
            fontSize: '12.5px',
          }}
        >
          ✓ {notice}
        </div>
      )}

      {error && (
        <div
          className="ai-card__error"
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'var(--theme-error-50, #fef2f2)',
            border: '1px solid var(--theme-error-200, #fecaca)',
            color: 'var(--theme-error-700, #b91c1c)',
            fontSize: '12.5px',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {/* Pending approval controls */}
      {view.state === 'pending' && (
        <div
          className="ai-card__actions"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '12px',
            borderRadius: '8px',
            background: 'var(--theme-elevation-50, #f9fafb)',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
          }}
        >
          {view.risk.requiresCode && (
            <input
              type="text"
              className="ai-code-input"
              maxLength={6}
              value={confirmationCode}
              onChange={(e) => setConfirmationCode(e.target.value)}
              placeholder="Enter 6-digit confirmation code"
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                fontSize: '13px',
                maxWidth: '220px',
              }}
            />
          )}

          <div
            className="ai-card__buttons"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
          >
            {canLive && (
              <button
                type="button"
                className="ai-btn ai-btn--approve"
                disabled={busy || revising || (docCount > 1 && selectedCount === 0)}
                onClick={() => void handleApprove('live', scheduledFor)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'var(--theme-success-600, #16a34a)',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: busy || revising ? 'not-allowed' : 'pointer',
                  opacity: busy || revising ? 0.6 : 1,
                }}
              >
                {busy ? 'Working…' : scheduledFor ? '⏰ Schedule Approval' : '✓ Approve'}
              </button>
            )}
            {canDraft && (
              <button
                type="button"
                disabled={busy || revising || (docCount > 1 && selectedCount === 0)}
                onClick={() => void handleApprove('draft')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '6px',
                  border: '1px solid var(--theme-elevation-300, #d1d5db)',
                  background: 'var(--theme-bg, #fff)',
                  color: 'var(--theme-text, #111)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: busy || revising ? 'not-allowed' : 'pointer',
                }}
              >
                {busy ? '…' : '📝 As Draft'}
              </button>
            )}
            <button
              type="button"
              disabled={busy || revising}
              onClick={() => setChangesOpen((v) => !v)}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-300, #d1d5db)',
                background: changesOpen
                  ? 'var(--theme-elevation-100, #f3f4f6)'
                  : 'var(--theme-bg, #fff)',
                color: 'var(--theme-text, #111)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: busy || revising ? 'not-allowed' : 'pointer',
              }}
            >
              ✏️ Request Changes
            </button>
            <button
              type="button"
              className="ai-btn ai-btn--reject"
              disabled={busy || revising}
              onClick={() => void handleReject()}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: '1px solid var(--theme-error-200, #fecaca)',
                background: 'var(--theme-error-50, #fef2f2)',
                color: 'var(--theme-error-700, #b91c1c)',
                fontSize: '13px',
                fontWeight: 500,
                cursor: busy || revising ? 'not-allowed' : 'pointer',
              }}
            >
              ✕ Reject
            </button>
            {(canLive || canStage) && (
              <button
                type="button"
                disabled={busy || revising}
                onClick={() => setOptionsOpen((v) => !v)}
                aria-expanded={optionsOpen}
                style={{
                  marginInlineStart: 'auto',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: '1px solid transparent',
                  background: optionsOpen
                    ? 'var(--theme-elevation-100, #f3f4f6)'
                    : 'transparent',
                  color: 'var(--theme-elevation-600, #4b5563)',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: busy || revising ? 'not-allowed' : 'pointer',
                }}
              >
                {optionsOpen ? '▾ Stage / Schedule' : '▸ Stage / Schedule'}
              </button>
            )}
          </div>

          {optionsOpen && (canLive || canStage) && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'var(--theme-bg, #fff)',
                border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                fontSize: '12px',
              }}
            >
              {canLive && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <label
                    htmlFor={`ai-schedule-dt-${proposalId}`}
                    style={{ fontWeight: 500, color: 'var(--theme-elevation-600, #4b5563)' }}
                  >
                    Schedule approval for:
                  </label>
                  <input
                    id={`ai-schedule-dt-${proposalId}`}
                    type="datetime-local"
                    value={scheduledFor ?? ''}
                    onChange={(e) => setScheduledFor(e.target.value || null)}
                    disabled={busy || revising}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                      background: 'var(--theme-input-bg, #fff)',
                      color: 'var(--theme-text, #111)',
                      fontSize: '12px',
                    }}
                  />
                  {scheduledFor && (
                    <button
                      type="button"
                      onClick={() => setScheduledFor(null)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--theme-elevation-500, #6b7280)',
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: '2px 4px',
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
              {canStage && (
                <button
                  type="button"
                  disabled={busy || revising || (docCount > 1 && selectedCount === 0)}
                  onClick={() => void handleApprove('staged')}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--theme-elevation-300, #d1d5db)',
                    background: 'var(--theme-elevation-50, #f9fafb)',
                    color: 'var(--theme-text, #111)',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: busy || revising ? 'not-allowed' : 'pointer',
                  }}
                >
                  Review later (Stage)
                </button>
              )}
            </div>
          )}

          {changesOpen && (
            <div
              style={{
                marginTop: '4px',
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'var(--theme-bg, #fff)',
                border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <label
                htmlFor={`ai-revise-card-${proposalId}`}
                style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text, #111)' }}
              >
                Tell AI what to adjust in this proposal
              </label>
              <textarea
                id={`ai-revise-card-${proposalId}`}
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
                placeholder="e.g. Expand the conclusion, use a warmer tone, change the price to 49, or add a FAQ section… (Ctrl+Enter to send)"
                style={{
                  width: '100%',
                  resize: 'vertical',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                  background: 'var(--theme-input-bg, #f9fafb)',
                  color: 'var(--theme-text, #111)',
                  fontSize: '13px',
                  lineHeight: 1.45,
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  disabled={revising}
                  onClick={() => setChangesOpen(false)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                    background: 'transparent',
                    color: 'var(--theme-text, #111)',
                    fontSize: '12.5px',
                    cursor: revising ? 'not-allowed' : 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={revising || !feedback.trim()}
                  onClick={() => void handleRequestChanges()}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: 'var(--theme-success-600, #16a34a)',
                    color: '#fff',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: revising || !feedback.trim() ? 'not-allowed' : 'pointer',
                    opacity: revising || !feedback.trim() ? 0.55 : 1,
                  }}
                >
                  {revising ? 'Revising with AI…' : 'Send to AI'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Non-pending actions + single Undo button back to pending */}
      {view.state !== 'pending' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '12px',
            borderRadius: '8px',
            background: 'var(--theme-elevation-50, #f9fafb)',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
          }}
        >
          {view.state === 'applied_as_draft' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePublishDraft()}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: 'none',
                background: 'var(--theme-success-600, #16a34a)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy ? 'Working…' : 'Publish Draft'}
            </button>
          )}
          {view.state === 'staged' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleApplyStaged()}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: 'none',
                background: 'var(--theme-success-600, #16a34a)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy ? 'Working…' : 'Apply Now'}
            </button>
          )}
          {showUndo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUndo()}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-300, #d1d5db)',
                background: 'var(--theme-bg, #fff)',
                color: 'var(--theme-text, #111)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {busy ? 'Undoing…' : '↩ Undo'}
            </button>
          )}
        </div>
      )}

      {/* Timeline */}
      {view.timeline && view.timeline.length > 0 && (
        <div
          style={{
            borderTop: '1px solid var(--theme-elevation-150, #e5e7eb)',
            paddingTop: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 600,
              color: 'var(--theme-elevation-500, #6b7280)',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
            }}
          >
            History
          </div>
          <ProposalTimeline timeline={view.timeline} />
        </div>
      )}
    </article>
  )
}
