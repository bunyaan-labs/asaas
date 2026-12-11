'use client'

import React from 'react'
import {
  AlertCircle,
  Check,
  Loader2,
  Save,
  X,
} from 'lucide-react'
import type { SpreadsheetProductRow } from '../types'

interface SaveConfirmDialogProps {
  isOpen: boolean
  dirtyRows: SpreadsheetProductRow[]
  isSaving: boolean
  onConfirm: () => void
  onCancel: () => void
}

const SaveConfirmDialogComponent: React.FC<SaveConfirmDialogProps> = ({
  isOpen,
  dirtyRows,
  isSaving,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null

  const parentCount = dirtyRows.filter((r) => !r.isVariant).length
  const variantCount = dirtyRows.filter((r) => r.isVariant).length

  return (
    <div className="asaas-bulk-overlay" style={{ zIndex: 100000 }}>
      <div
        className="asaas-bulk-popover"
        style={{
          width: '100%',
          maxWidth: '560px',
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
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: '#dbeafe',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Save style={{ width: '20px', height: '20px' }} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                Confirm Batch Product Updates
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                Review modified products and variations before saving.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '4px',
            }}
          >
            <X style={{ width: '16px', height: '16px' }} />
          </button>
        </div>

        {/* Summary Info Box */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: 'var(--theme-elevation-50, #f8fafc)',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            marginBottom: '16px',
            fontSize: '12px',
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>
            You are saving <strong>{dirtyRows.length}</strong> total item(s):
          </p>
          <div style={{ display: 'flex', gap: '16px', marginTop: '6px', color: '#64748b' }}>
            <span>• Products: <strong>{parentCount}</strong></span>
            <span>• Variations: <strong>{variantCount}</strong></span>
          </div>
        </div>

        {/* Preview List of Changes */}
        <div
          style={{
            maxHeight: '220px',
            overflowY: 'auto',
            borderRadius: '10px',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            marginBottom: '20px',
            fontSize: '11px',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'var(--theme-elevation-100, #f1f5f9)', borderBottom: '1px solid var(--theme-elevation-200, #e2e8f0)' }}>
                <th style={{ padding: '8px 10px', fontWeight: 600 }}>Item</th>
                <th style={{ padding: '8px 10px', fontWeight: 600 }}>Type</th>
                <th style={{ padding: '8px 10px', fontWeight: 600 }}>Modified Fields</th>
              </tr>
            </thead>
            <tbody>
              {dirtyRows.map((row) => {
                const changedFields = Object.keys(row._dirtyFields || {}).join(', ')
                return (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--theme-elevation-150, #f1f5f9)' }}>
                    <td style={{ padding: '8px 10px', fontWeight: 600 }}>
                      {row.isVariant ? `↳ ${row.optionsTitle || row.title}` : row.title}
                    </td>
                    <td style={{ padding: '8px 10px', color: row.isVariant ? '#7c3aed' : '#2563eb' }}>
                      {row.isVariant ? 'Variation' : 'Product'}
                    </td>
                    <td style={{ padding: '8px 10px', color: '#d97706', fontFamily: 'monospace' }}>
                      {changedFields || 'Modified'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="asaas-bulk-btn asaas-bulk-btn-discard"
            style={{ color: 'inherit' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className="asaas-bulk-btn asaas-bulk-btn-primary"
            style={{ padding: '8px 20px', fontSize: '13px' }}
          >
            {isSaving ? (
              <>
                <Loader2 style={{ width: '14px', height: '14px' }} className="animate-spin" />
                <span>Saving to database...</span>
              </>
            ) : (
              <>
                <Check style={{ width: '14px', height: '14px' }} />
                <span>Confirm & Save</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export const SaveConfirmDialog = React.memo(SaveConfirmDialogComponent)
