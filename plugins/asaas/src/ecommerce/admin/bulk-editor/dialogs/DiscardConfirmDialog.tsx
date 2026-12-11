'use client'

import React from 'react'
import { AlertTriangle, RotateCcw, X } from 'lucide-react'
import type { SpreadsheetProductRow } from '../types'

interface DiscardConfirmDialogProps {
  isOpen: boolean
  dirtyRows: SpreadsheetProductRow[]
  onConfirm: () => void
  onCancel: () => void
}

const DiscardConfirmDialogComponent: React.FC<DiscardConfirmDialogProps> = ({
  isOpen,
  dirtyRows,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null

  const parentCount = dirtyRows.filter((r) => !r.isVariant).length
  const variantCount = dirtyRows.filter((r) => r.isVariant).length
  const dirtyCount = dirtyRows.length

  return (
    <div
      className="asaas-bulk-overlay"
      style={{ zIndex: 100000 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        className="asaas-bulk-popover"
        style={{
          width: '100%',
          maxWidth: '540px',
          padding: '24px',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              className="asaas-bulk-icon-danger"
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle style={{ width: '22px', height: '22px' }} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                Discard Unsaved Changes?
              </h3>
              <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Revert all modified cells on this page back to their last saved state.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '4px',
              borderRadius: '6px',
            }}
            title="Cancel"
          >
            <X style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        {/* Warning Summary Box */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: 'var(--theme-elevation-50, #f8fafc)',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            marginBottom: '16px',
            fontSize: '13px',
            lineHeight: 1.5,
          }}
        >
          <p style={{ margin: 0, color: 'var(--theme-text, #0f172a)' }}>
            You have <strong>{dirtyCount}</strong> item{dirtyCount > 1 ? 's' : ''} with unsaved changes (
            {parentCount > 0 && `${parentCount} product${parentCount > 1 ? 's' : ''}`}
            {parentCount > 0 && variantCount > 0 && ', '}
            {variantCount > 0 && `${variantCount} variation${variantCount > 1 ? 's' : ''}`}).
          </p>
          <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
            ⚠️ All unsaved edits made during this session will be permanently discarded.
          </p>
        </div>

        {/* List of Affected Items */}
        <div
          style={{
            maxHeight: '180px',
            overflowY: 'auto',
            borderRadius: '10px',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            marginBottom: '20px',
            fontSize: '12px',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  background: 'var(--theme-elevation-100, #f1f5f9)',
                  borderBottom: '1px solid var(--theme-elevation-200, #e2e8f0)',
                }}
              >
                <th style={{ padding: '8px 12px', fontWeight: 600 }}>Item</th>
                <th style={{ padding: '8px 12px', fontWeight: 600 }}>Type</th>
                <th style={{ padding: '8px 12px', fontWeight: 600 }}>Modified Fields</th>
              </tr>
            </thead>
            <tbody>
              {dirtyRows.map((row) => {
                const changedFields = Object.keys(row._dirtyFields || {}).join(', ')
                return (
                  <tr
                    key={row.id}
                    style={{ borderBottom: '1px solid var(--theme-elevation-150, #f1f5f9)' }}
                  >
                    <td style={{ padding: '8px 12px', fontWeight: 600 }}>
                      {row.isVariant ? `↳ ${row.optionsTitle || row.title}` : row.title}
                    </td>
                    <td
                      style={{
                        padding: '8px 12px',
                        color: row.isVariant ? '#7c3aed' : '#2563eb',
                        fontWeight: 500,
                      }}
                    >
                      {row.isVariant ? 'Variation' : 'Product'}
                    </td>
                    <td
                      style={{
                        padding: '8px 12px',
                        color: '#d97706',
                        fontFamily: 'monospace',
                        fontSize: '11px',
                      }}
                    >
                      {changedFields || 'Modified'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="asaas-bulk-btn"
            style={{
              background: 'var(--theme-elevation-0, #ffffff)',
              color: 'var(--theme-text, #0f172a)',
              border: '1px solid var(--theme-elevation-250, #cbd5e1)',
              padding: '8px 16px',
            }}
          >
            Keep Editing
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="asaas-bulk-btn asaas-bulk-btn-danger"
            style={{
              padding: '8px 18px',
              fontWeight: 600,
            }}
          >
            <RotateCcw style={{ width: '15px', height: '15px' }} />
            <span>Discard {dirtyCount} Change{dirtyCount > 1 ? 's' : ''}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export const DiscardConfirmDialog = React.memo(DiscardConfirmDialogComponent)
