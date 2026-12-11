'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Gutter, Button, toast, useLocale, useConfig } from '@payloadcms/ui'
import {
  getReviewQueueAction,
  publishAIDraftAction,
  applyStagedProposalAction,
  undoProposalAction,
  approveProposalAction,
  rejectProposalAction,
} from '../../actions/proposals.action'
import { RiskBadge } from '../components/RiskBadge'
import { ProposalCard } from '../components/ProposalCard'
import { canUndoProposalState, OPERATION_META, pillStyle } from '../components/proposalBadges'
import { useAIDateFormat } from '../hooks/useAIDateFormat'
import type { ProposalRow, ProposalState } from '../../trust/types'

// ---------------------------------------------------------------------------
// Tab configuration
// ---------------------------------------------------------------------------

interface TabConfig {
  id: string
  label: string
  states: ProposalState[]
}

const TABS: TabConfig[] = [
  { id: 'pending', label: 'Pending', states: ['pending'] },
  { id: 'scheduled', label: 'Scheduled', states: ['scheduled'] },
  { id: 'staged', label: 'Staged', states: ['staged'] },
  { id: 'applied_as_draft', label: 'AI Drafts', states: ['applied_as_draft'] },
  {
    id: 'history',
    label: 'History',
    states: ['applied', 'published', 'reverted'],
  },
  {
    id: 'closed',
    label: 'Closed',
    states: ['rejected', 'expired', 'cancelled', 'stale', 'failed', 'draft_discarded'],
  },
]

// Table styles
const thStyle: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontWeight: 600,
  fontSize: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  color: 'var(--theme-elevation-600)',
}

const tdStyle: React.CSSProperties = {
  padding: '12px 16px',
  verticalAlign: 'middle',
}

// ---------------------------------------------------------------------------
// DashboardIcon Component (matches Payload Admin DocHeaderBackButton icon)
// ---------------------------------------------------------------------------

function BackArrowIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  )
}

function DashboardIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  )
}

function EyeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// TableSkeleton Component
// ---------------------------------------------------------------------------

function TableSkeleton() {
  return (
    <div
      style={{
        background: 'var(--theme-elevation-0)',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-150)',
        overflow: 'hidden',
      }}
    >
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr
            style={{
              background: 'var(--theme-elevation-50)',
              borderBottom: '1px solid var(--theme-elevation-150)',
            }}
          >
            <th style={thStyle}>Change</th>
            <th style={thStyle}>Collection</th>
            <th style={thStyle}>Items</th>
            <th style={thStyle}>Risk</th>
            <th style={thStyle}>Requested by</th>
            <th style={thStyle}>When</th>
            <th style={thStyle}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3, 4].map((i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--theme-elevation-100)' }}>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '14px',
                    width: '65%',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '14px',
                    width: '60px',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '14px',
                    width: '24px',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '20px',
                    width: '55px',
                    borderRadius: '12px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '14px',
                    width: '100px',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '14px',
                    width: '110px',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
              <td style={tdStyle}>
                <div
                  style={{
                    height: '28px',
                    width: '120px',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-150)',
                    opacity: 0.6,
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// AIReviewQueueView
// ---------------------------------------------------------------------------

export function AIReviewQueueView() {
  const [activeTabId, setActiveTabId] = useState<string>(TABS[0].id)
  const [rows, setRows] = useState<ProposalRow[]>([])
  const [busy, setBusy] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null)

  const reqIdRef = useRef(0)
  const isMountedRef = useRef(true)
  const locale = useLocale()
  const { formatDateTime } = useAIDateFormat()
  const { config } = useConfig()
  const adminRoute = config.routes?.admin ?? '/admin'
  const baseAdminRoute = adminRoute.replace(/\/+$/, '')
  const proposalsCollectionUrl = `${baseAdminRoute}/collections/ai-change-proposals`

  // Support deep-linking via ?proposal=<id>
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const id = params.get('proposal')
    if (id) setSelectedProposalId(id)
  }, [])

  const currentTab = TABS.find((t) => t.id === activeTabId) ?? TABS[0]

  const loadTab = useCallback(async (tab: TabConfig, showSpinner = true) => {
    const myReqId = ++reqIdRef.current
    if (showSpinner) {
      setBusy(true)
    }
    setError(null)

    try {
      const res = await getReviewQueueAction({ states: tab.states })
      if (!isMountedRef.current || reqIdRef.current !== myReqId) return

      if (res.ok && res.rows) {
        setRows(res.rows)
      } else {
        setError(res.error ?? 'Failed to load proposals')
        setRows([])
      }
    } catch (err) {
      if (!isMountedRef.current || reqIdRef.current !== myReqId) return
      setError(err instanceof Error ? err.message : String(err))
      setRows([])
    } finally {
      if (isMountedRef.current && reqIdRef.current === myReqId) {
        setBusy(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    const tab = TABS.find((t) => t.id === activeTabId) ?? TABS[0]
    void loadTab(tab, true)
    return () => {
      isMountedRef.current = false
    }
  }, [activeTabId, loadTab])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadTab(currentTab, false)
  }

  const reloadCurrent = async () => {
    await loadTab(currentTab, false)
  }

  const handlePublish = async (proposalId: string) => {
    setActionBusy(proposalId)
    const res = await publishAIDraftAction({ proposalId })
    setActionBusy(null)
    if (res.ok) {
      toast.success('Draft published')
      await reloadCurrent()
    } else {
      toast.error(res.error ?? 'Publish failed')
    }
  }

  const handleApplyStaged = async (proposalId: string) => {
    setActionBusy(proposalId)
    const res = await applyStagedProposalAction({ proposalId })
    setActionBusy(null)
    if (res.ok) {
      toast.success('Proposal applied')
      await reloadCurrent()
    } else {
      toast.error(res.error ?? 'Apply failed')
    }
  }

  const handleUndo = async (proposalId: string) => {
    setActionBusy(proposalId)
    const res = await undoProposalAction({ proposalId })
    setActionBusy(null)
    if (res.ok) {
      toast.success('Proposal undone — moved back to Pending')
      await reloadCurrent()
    } else {
      toast.error(res.error ?? 'Undo failed')
    }
  }

  const handleApprove = async (proposalId: string, mode: 'live' | 'draft') => {
    setActionBusy(proposalId)
    const res = await approveProposalAction({ proposalId, mode })
    setActionBusy(null)
    if (res.ok) {
      toast.success(mode === 'draft' ? 'Approved as draft' : 'Approved and applied')
      await reloadCurrent()
    } else {
      toast.error(res.error ?? 'Approval failed')
    }
  }

  const handleReject = async (proposalId: string) => {
    setActionBusy(proposalId)
    const res = await rejectProposalAction({ proposalId })
    setActionBusy(null)
    if (res.ok) {
      toast.success('Proposal rejected')
      await reloadCurrent()
    } else {
      toast.error(res.error ?? 'Rejection failed')
    }
  }

  return (
    <div className="collection-list" style={{ minHeight: '100vh' }}>
      <Gutter className="collection-list__wrap">
        {/* Header with breadcrumb */}
        <header className="collection-list__header" style={{ marginBottom: '24px' }}>
          <div style={{ marginBottom: '10px' }}>
            <a
              href={adminRoute}
              style={{
                color: 'var(--theme-elevation-500)',
                textDecoration: 'none',
                fontSize: '13px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--theme-elevation-800)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--theme-elevation-500)'
              }}
            >
              <DashboardIcon size={14} />
              <span>Back to Dashboard</span>
            </a>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <a
                href={adminRoute}
                className="header__dashboard-btn list-header__dashboard-btn"
                title="Back to Dashboard"
                aria-label="Back to Dashboard"
              >
                <DashboardIcon size={18} />
              </a>
              <a
                href={proposalsCollectionUrl}
                className="doc-header__back-btn"
                title="Back to AI Change Proposals collection"
                aria-label="Back to AI Change Proposals collection"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '2.25rem',
                  height: '2.25rem',
                  borderRadius: '8px',
                  backgroundColor: 'var(--theme-elevation-0, #ffffff)',
                  border: '1px solid var(--theme-elevation-200, #dde2ee)',
                  color: 'var(--theme-elevation-700, #475569)',
                  textDecoration: 'none',
                  flexShrink: 0,
                }}
              >
                <BackArrowIcon size={18} />
              </a>
              <div style={{ marginInlineStart: '2px' }}>
                <h1 className="collection-list__title" style={{ margin: 0 }}>
                  AI Change Proposals
                </h1>
                <p style={{ color: 'var(--theme-elevation-500)', margin: '4px 0 0' }}>
                  Review and approve AI-suggested changes to your content
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={busy || refreshing}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-200)',
                background: 'var(--theme-elevation-50)',
                color: 'var(--theme-text)',
                cursor: busy || refreshing ? 'not-allowed' : 'pointer',
                fontSize: '13px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'opacity 0.15s ease',
                opacity: busy || refreshing ? 0.6 : 1,
              }}
            >
              <span>{refreshing ? '⏳' : '🔄'}</span>
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        {/* Tab navigation */}
        <nav
          role="tablist"
          aria-label="Proposal states"
          style={{
            display: 'flex',
            gap: '4px',
            marginBottom: '24px',
            borderBottom: '1px solid var(--theme-elevation-150)',
            paddingBottom: '0',
          }}
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={tab.id === activeTabId}
              onClick={() => setActiveTabId(tab.id)}
              style={{
                padding: '10px 16px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: tab.id === activeTabId ? 600 : 400,
                color: tab.id === activeTabId ? 'var(--theme-text)' : 'var(--theme-elevation-500)',
                borderBottom:
                  tab.id === activeTabId
                    ? '2px solid var(--theme-success-500)'
                    : '2px solid transparent',
                marginBottom: '-1px',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Proposals table */}
        <div role="tabpanel">
          {error ? (
            <div
              style={{
                padding: '40px 24px',
                textAlign: 'center',
                background: 'var(--theme-error-50, #fef2f2)',
                border: '1px solid var(--theme-error-200, #fecaca)',
                borderRadius: '8px',
                color: 'var(--theme-error-700, #b91c1c)',
              }}
            >
              <p style={{ margin: '0 0 16px', fontWeight: 500, fontSize: '14px' }}>
                ⚠️ {error}
              </p>
              <Button type="button" size="small" onClick={() => void handleRefresh()}>
                Retry
              </Button>
            </div>
          ) : busy && rows.length === 0 ? (
            <TableSkeleton />
          ) : rows.length === 0 ? (
            <div
              style={{
                padding: '60px 40px',
                textAlign: 'center',
                background: 'var(--theme-elevation-50)',
                borderRadius: '8px',
              }}
            >
              <div style={{ fontSize: '32px', marginBottom: '12px' }}>📋</div>
              <p style={{ color: 'var(--theme-elevation-500)', margin: 0 }}>
                No proposals in this category
              </p>
            </div>
          ) : (
            <div
              style={{
                background: 'var(--theme-elevation-0)',
                borderRadius: '8px',
                border: '1px solid var(--theme-elevation-150)',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              {busy && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '2px',
                    background: 'var(--theme-success-500)',
                    opacity: 0.8,
                  }}
                />
              )}
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '14px',
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: 'var(--theme-elevation-50)',
                      borderBottom: '1px solid var(--theme-elevation-150)',
                    }}
                  >
                    <th style={thStyle}>Change</th>
                    <th style={thStyle}>Collection</th>
                    <th style={thStyle}>Items</th>
                    <th style={thStyle}>Risk</th>
                    <th style={thStyle}>Requested by</th>
                    <th style={thStyle}>When</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const opMeta = OPERATION_META[row.operation] ?? OPERATION_META.update
                    const canUndo = canUndoProposalState(row.state)
                    const goalOrRationale = row.goal || row.rationale

                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedProposalId(row.id)}
                        style={{
                          borderBottom: '1px solid var(--theme-elevation-100)',
                          cursor: 'pointer',
                        }}
                      >
                        <td style={{ ...tdStyle, maxWidth: '340px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={pillStyle(opMeta)}>{opMeta.label}</span>
                            <span style={{ fontWeight: 600 }}>
                              [{row.shortId}] {row.title}
                            </span>
                          </div>
                          {goalOrRationale && (
                            <div
                              style={{
                                marginTop: '4px',
                                fontSize: '12px',
                                color: 'var(--theme-elevation-500)',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {row.goal ? `Goal: ${row.goal}` : row.rationale}
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>{row.collectionLabel}</td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 600 }}>
                            {row.itemCount} doc{row.itemCount === 1 ? '' : 's'}
                          </div>
                          {row.affectedTitles.length > 0 && (
                            <div
                              style={{
                                fontSize: '11.5px',
                                color: 'var(--theme-elevation-500)',
                                marginTop: '2px',
                                maxWidth: '180px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={row.affectedTitles.join(', ')}
                            >
                              {row.affectedTitles.join(', ')}
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <RiskBadge level={row.risk.level} reasons={row.risk.reasons} />
                        </td>
                        <td style={tdStyle}>{row.requestedByLabel}</td>
                        <td style={tdStyle}>{formatDateTime(row.updatedAt)}</td>
                        <td
                          style={tdStyle}
                          onClick={(e) => {
                            e.stopPropagation()
                          }}
                        >
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <Button
                              type="button"
                              size="small"
                              buttonStyle="primary"
                              onClick={() => setSelectedProposalId(row.id)}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                <EyeIcon size={14} />
                                <span>Inspect</span>
                              </span>
                            </Button>
                            {/* Pending tab actions */}
                            {row.state === 'pending' && (
                              <>
                                <Button
                                  type="button"
                                  size="small"
                                  onClick={() => void handleApprove(row.id, 'live')}
                                  disabled={actionBusy === row.id}
                                >
                                  {actionBusy === row.id ? '…' : 'Approve'}
                                </Button>
                                <Button
                                  type="button"
                                  size="small"
                                  buttonStyle="secondary"
                                  onClick={() => void handleApprove(row.id, 'draft')}
                                  disabled={actionBusy === row.id}
                                >
                                  As Draft
                                </Button>
                                <Button
                                  type="button"
                                  size="small"
                                  buttonStyle="secondary"
                                  onClick={() => void handleReject(row.id)}
                                  disabled={actionBusy === row.id}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                            {/* applied_as_draft tab */}
                            {row.state === 'applied_as_draft' && (
                              <Button
                                type="button"
                                size="small"
                                onClick={() => void handlePublish(row.id)}
                                disabled={actionBusy === row.id}
                              >
                                Publish
                              </Button>
                            )}
                            {/* staged tab */}
                            {row.state === 'staged' && (
                              <Button
                                type="button"
                                size="small"
                                onClick={() => void handleApplyStaged(row.id)}
                                disabled={actionBusy === row.id}
                              >
                                Apply now
                              </Button>
                            )}
                            {/* Single unified Undo button for any non-pending, non-applying state */}
                            {canUndo && (
                              <Button
                                type="button"
                                size="small"
                                buttonStyle="secondary"
                                onClick={() => void handleUndo(row.id)}
                                disabled={actionBusy === row.id}
                              >
                                {actionBusy === row.id ? '…' : '↩ Undo'}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Gutter>

      {/* Slide-over Proposal Review Drawer */}
      {selectedProposalId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Proposal details"
          onClick={() => setSelectedProposalId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.35)',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '760px',
              maxWidth: '96vw',
              height: '100%',
              overflowY: 'auto',
              background: 'var(--theme-bg, #fff)',
              borderLeft: '1px solid var(--theme-elevation-200, #e5e7eb)',
              boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.18)',
              padding: '24px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '12px',
                borderBottom: '1px solid var(--theme-elevation-150, #e5e7eb)',
              }}
            >
              <span style={{ fontSize: '14px', fontWeight: 700 }}>Proposal Review</span>
              <button
                type="button"
                aria-label="Close proposal drawer"
                onClick={() => setSelectedProposalId(null)}
                style={{
                  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                  background: 'var(--theme-elevation-50, #f9fafb)',
                  color: 'var(--theme-text, #111)',
                  borderRadius: '6px',
                  width: '28px',
                  height: '28px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>
            <ProposalCard
              proposalId={selectedProposalId}
              adminRoute={adminRoute}
              onMutated={() => void reloadCurrent()}
            />
          </div>
        </div>
      )}
    </div>
  )
}
