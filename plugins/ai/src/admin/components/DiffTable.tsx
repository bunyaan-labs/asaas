'use client'

import { Fragment, useEffect, useState } from 'react'
import type { ProposalItem, ProposalOperation } from '../../trust/types'
import { MarkdownContent } from './MarkdownContent'
import { formatFullFieldContent, type FormattedFieldContent } from './lexicalToReadable'
import { OPERATION_META, pillStyle } from './proposalBadges'

export interface DiffTableProps {
  items: ProposalItem[]
  collection?: string
  operation?: ProposalOperation
  adminRoute?: string
  compact?: boolean
  autoExpandLongFields?: boolean
  onToggle?: (documentId: string, selected: boolean) => void
}

const SYSTEM_PATCH_KEYS = new Set(['id', 'createdAt', 'updatedAt', '_status', '__v'])

function formatFallbackValue(val: unknown): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  if (typeof val === 'string' || typeof val === 'number') {
    const s = String(val)
    return s.length > 140 ? `${s.slice(0, 139)}…` : s
  }
  const formatted = formatFullFieldContent(val)
  const singleLine = formatted.content.replace(/\s+/g, ' ').trim()
  return singleLine.length > 140 ? `${singleLine.slice(0, 139)}…` : singleLine
}

interface DisplayRow {
  path: string
  label: string
  before: string
  after: string
  beforeFull: FormattedFieldContent
  afterFull: FormattedFieldContent
}

function getDisplayRows(item: ProposalItem): DisplayRow[] {
  if (Array.isArray(item.changes) && item.changes.length > 0) {
    return item.changes.map((c) => {
      const before = c.display?.before ?? '—'
      const after = c.display?.after ?? '—'
      return {
        path: c.path,
        label: c.label || c.path,
        before,
        after,
        beforeFull: formatFullFieldContent(c.before, before),
        afterFull: formatFullFieldContent(c.after, after),
      }
    })
  }

  // Fallback for legacy/uncomputed diffs where `patch` still exists
  if (item.patch && typeof item.patch === 'object') {
    return Object.entries(item.patch)
      .filter(([key]) => !SYSTEM_PATCH_KEYS.has(key))
      .map(([key, val]) => {
        const hasExpected = Boolean(item.expectedBefore && key in item.expectedBefore)
        const beforeRaw = hasExpected ? item.expectedBefore![key] : undefined
        const before = hasExpected ? formatFallbackValue(beforeRaw) : '—'
        const after = formatFallbackValue(val)
        return {
          path: key,
          label: key,
          before,
          after,
          beforeFull: formatFullFieldContent(beforeRaw, before),
          afterFull: formatFullFieldContent(val, after),
        }
      })
  }

  return []
}

const ACTION_ONLY_DESCRIPTIONS: Partial<Record<ProposalOperation, string>> = {
  delete: 'Document will be permanently deleted',
  publish: 'Document will be published live',
  unpublish: 'Document will be reverted to draft',
}

export function DiffTable({
  items,
  collection,
  operation = 'update',
  adminRoute = '/admin',
  compact = false,
  autoExpandLongFields = false,
  onToggle,
}: DiffTableProps) {
  const opMeta = OPERATION_META[operation] ?? OPERATION_META.update
  const cellPad = compact ? '5px 8px' : '8px 12px'
  const fontSize = compact ? '11.5px' : '12.5px'
  const colSpanCount = onToggle ? 4 : 3

  // Track which field rows have their full-content reader expanded
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({})
  const [activeSide, setActiveSide] = useState<Record<string, 'after' | 'before'>>({})
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!autoExpandLongFields || items.length !== 1) return
    const next: Record<string, boolean> = {}
    const item = items[0]
    const itemKey = `${item.documentId ?? item.documentTitle ?? 'item'}-0`
    for (const row of getDisplayRows(item)) {
      if (row.afterFull.isLong || row.beforeFull.isLong) {
        next[`${itemKey}-${row.path}`] = true
      }
    }
    setExpandedRows(next)
  }, [autoExpandLongFields, items])

  const toggleRow = (rowKey: string) => {
    setExpandedRows((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }))
  }

  const handleCopyContent = async (rowKey: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(rowKey)
      setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div
      style={{
        overflowX: 'auto',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
        background: 'var(--theme-bg, #fff)',
      }}
    >
      <table
        className="ai-diff-table"
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize,
          lineHeight: 1.45,
        }}
      >
        <thead>
          <tr
            style={{
              background: 'var(--theme-elevation-100, #f3f4f6)',
              borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
            }}
          >
            {onToggle && <th style={{ padding: cellPad, width: '28px' }} />}
            <th
              style={{
                padding: cellPad,
                textAlign: 'left',
                fontWeight: 600,
                color: 'var(--theme-elevation-600, #4b5563)',
              }}
            >
              Field
            </th>
            <th
              style={{
                padding: cellPad,
                textAlign: 'left',
                fontWeight: 600,
                color: 'var(--theme-elevation-600, #4b5563)',
              }}
            >
              Current
            </th>
            <th
              style={{
                padding: cellPad,
                textAlign: 'left',
                fontWeight: 600,
                color: 'var(--theme-elevation-600, #4b5563)',
              }}
            >
              Proposed
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const itemKey = `${item.documentId ?? item.documentTitle ?? 'item'}-${idx}`
            const rows = getDisplayRows(item)
            const docTitle =
              item.documentTitle ??
              (item.documentId ? `#${item.documentId.slice(0, 8)}…` : 'New document')
            const docHref =
              collection && item.documentId
                ? `${adminRoute}/collections/${collection}/${item.documentId}`
                : null

            return (
              <Fragment key={itemKey}>
                {/* Section header row per affected document */}
                <tr
                  className="ai-diff-table__section-header"
                  style={{
                    background: 'var(--theme-elevation-50, #f9fafb)',
                    borderTop: idx === 0 ? 'none' : '1px solid var(--theme-elevation-200, #e5e7eb)',
                    borderBottom: '1px solid var(--theme-elevation-150, #e5e7eb)',
                  }}
                >
                  {onToggle && (
                    <td style={{ padding: cellPad, verticalAlign: 'middle' }}>
                      <input
                        type="checkbox"
                        checked={item.selected !== false}
                        aria-label={`Select ${docTitle}`}
                        onChange={(e) => {
                          if (item.documentId) {
                            onToggle(item.documentId, e.target.checked)
                          }
                        }}
                      />
                    </td>
                  )}
                  <td colSpan={3} style={{ padding: cellPad }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={pillStyle(opMeta)}>{opMeta.label}</span>
                        {docHref ? (
                          <a
                            href={docHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontWeight: 600,
                              color: 'var(--theme-text, #111)',
                              textDecoration: 'underline',
                              textUnderlineOffset: '2px',
                            }}
                          >
                            {docTitle}
                          </a>
                        ) : (
                          <strong style={{ color: 'var(--theme-text, #111)' }}>{docTitle}</strong>
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: '11px',
                          color: 'var(--theme-elevation-500, #6b7280)',
                        }}
                      >
                        {rows.length > 0
                          ? `${rows.length} field${rows.length === 1 ? '' : 's'}`
                          : opMeta.label}
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Field change rows or action summary fallback */}
                {rows.length > 0 ? (
                  rows.map((change) => {
                    const rowKey = `${itemKey}-${change.path}`
                    const hasFullView = change.afterFull.isLong || change.beforeFull.isLong
                    const isExpanded = Boolean(expandedRows[rowKey])
                    const hasBeforeContent =
                      change.before !== '—' && change.beforeFull.content !== '—'
                    const chosenSide =
                      activeSide[rowKey] ??
                      (change.afterFull.isLong ? 'after' : hasBeforeContent ? 'before' : 'after')
                    const activeContent =
                      chosenSide === 'before' ? change.beforeFull : change.afterFull
                    const lengthMetric =
                      change.afterFull.kind === 'json'
                        ? `${change.afterFull.charCount.toLocaleString()} chars`
                        : `${change.afterFull.wordCount.toLocaleString()} words`

                    return (
                      <Fragment key={rowKey}>
                        <tr
                          style={{
                            borderBottom: isExpanded
                              ? 'none'
                              : '1px solid var(--theme-elevation-100, #f3f4f6)',
                          }}
                        >
                          {onToggle && <td style={{ padding: cellPad }} />}
                          <td
                            className="ai-diff-table__path"
                            style={{
                              padding: cellPad,
                              fontWeight: 500,
                              color: 'var(--theme-text, #111)',
                              verticalAlign: 'top',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {change.label}
                            {change.label !== change.path && (
                              <div
                                style={{
                                  fontSize: '10.5px',
                                  fontFamily: 'monospace',
                                  color: 'var(--theme-elevation-450, #9ca3af)',
                                }}
                              >
                                {change.path}
                              </div>
                            )}
                          </td>
                          <td
                            className="ai-diff-table__before"
                            style={{
                              padding: cellPad,
                              verticalAlign: 'top',
                              background:
                                change.before !== '—'
                                  ? 'var(--theme-error-50, rgba(239, 68, 68, 0.06))'
                                  : undefined,
                              color:
                                change.before !== '—'
                                  ? 'var(--theme-error-700, #b91c1c)'
                                  : 'var(--theme-elevation-400, #9ca3af)',
                            }}
                          >
                            {change.before !== '—' ? (
                              <del style={{ textDecorationColor: 'currentColor' }}>
                                {change.before}
                              </del>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td
                            className="ai-diff-table__after"
                            style={{
                              padding: cellPad,
                              verticalAlign: 'top',
                              background: 'var(--theme-success-50, rgba(22, 163, 74, 0.07))',
                              color: 'var(--theme-success-700, #15803d)',
                              fontWeight: 500,
                            }}
                          >
                            <ins style={{ textDecoration: 'none' }}>{change.after}</ins>
                            {hasFullView && (
                              <div style={{ marginTop: '5px' }}>
                                <button
                                  type="button"
                                  onClick={() => toggleRow(rowKey)}
                                  style={{
                                    padding: '2px 7px',
                                    borderRadius: '5px',
                                    border: '1px solid var(--theme-elevation-250, #d1d5db)',
                                    background: 'var(--theme-bg, #fff)',
                                    color: 'var(--theme-text, #111)',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {isExpanded
                                    ? 'Hide full content ▴'
                                    : `📖 Read full content (${lengthMetric}) ▾`}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>

                        {/* Full-width reading pane for long/rich fields */}
                        {hasFullView && isExpanded && (
                          <tr
                            style={{
                              borderBottom: '1px solid var(--theme-elevation-150, #e5e7eb)',
                              background: 'var(--theme-elevation-50, #f9fafb)',
                            }}
                          >
                            <td colSpan={colSpanCount} style={{ padding: '0 10px 10px 10px' }}>
                              <div
                                style={{
                                  borderRadius: '8px',
                                  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                                  background: 'var(--theme-bg, #fff)',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    flexWrap: 'wrap',
                                    padding: '6px 12px',
                                    background: 'var(--theme-elevation-100, #f3f4f6)',
                                    borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
                                    fontSize: '11.5px',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: 600,
                                        color: 'var(--theme-text, #111)',
                                      }}
                                    >
                                      {change.label}
                                    </span>
                                    <span style={{ color: 'var(--theme-elevation-500, #6b7280)' }}>
                                      {activeContent.kind === 'json'
                                        ? `${activeContent.charCount.toLocaleString()} chars`
                                        : `${activeContent.wordCount.toLocaleString()} words`}
                                    </span>
                                    {hasBeforeContent && (
                                      <div style={{ display: 'inline-flex', gap: '4px' }}>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setActiveSide((p) => ({ ...p, [rowKey]: 'after' }))
                                          }
                                          style={{
                                            padding: '2px 7px',
                                            borderRadius: '4px',
                                            border: '1px solid var(--theme-elevation-250, #d1d5db)',
                                            background:
                                              chosenSide === 'after'
                                                ? 'var(--theme-success-50, #f0fdf4)'
                                                : 'var(--theme-bg, #fff)',
                                            color:
                                              chosenSide === 'after'
                                                ? 'var(--theme-success-700, #15803d)'
                                                : 'var(--theme-elevation-600, #4b5563)',
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                          }}
                                        >
                                          Proposed
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setActiveSide((p) => ({ ...p, [rowKey]: 'before' }))
                                          }
                                          style={{
                                            padding: '2px 7px',
                                            borderRadius: '4px',
                                            border: '1px solid var(--theme-elevation-250, #d1d5db)',
                                            background:
                                              chosenSide === 'before'
                                                ? 'var(--theme-error-50, #fef2f2)'
                                                : 'var(--theme-bg, #fff)',
                                            color:
                                              chosenSide === 'before'
                                                ? 'var(--theme-error-700, #b91c1c)'
                                                : 'var(--theme-elevation-600, #4b5563)',
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                          }}
                                        >
                                          Current
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyContent(rowKey, activeContent.content)
                                    }
                                    style={{
                                      border: 'none',
                                      background: 'transparent',
                                      color:
                                        copiedKey === rowKey
                                          ? 'var(--theme-success-600, #16a34a)'
                                          : 'var(--theme-elevation-500, #6b7280)',
                                      fontSize: '11px',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      padding: '2px 4px',
                                    }}
                                  >
                                    {copiedKey === rowKey ? '✓ Copied' : 'Copy'}
                                  </button>
                                </div>

                                <div
                                  style={{
                                    maxHeight: '460px',
                                    overflowY: 'auto',
                                    padding: '14px 16px',
                                    background: 'var(--theme-bg, #fff)',
                                  }}
                                >
                                  {activeContent.kind === 'json' ? (
                                    <pre
                                      style={{
                                        margin: 0,
                                        whiteSpace: 'pre-wrap',
                                        wordBreak: 'break-word',
                                        fontFamily:
                                          'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                                        fontSize: '11.5px',
                                        lineHeight: 1.5,
                                        color: 'var(--theme-text, #111)',
                                      }}
                                    >
                                      <code>{activeContent.content}</code>
                                    </pre>
                                  ) : (
                                    <MarkdownContent content={activeContent.content} />
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })
                ) : (
                  <tr style={{ borderBottom: '1px solid var(--theme-elevation-100, #f3f4f6)' }}>
                    {onToggle && <td style={{ padding: cellPad }} />}
                    <td
                      colSpan={3}
                      style={{
                        padding: cellPad,
                        fontStyle: 'italic',
                        color: 'var(--theme-elevation-500, #6b7280)',
                      }}
                    >
                      {ACTION_ONLY_DESCRIPTIONS[operation] ?? 'No field diff recorded'}
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
