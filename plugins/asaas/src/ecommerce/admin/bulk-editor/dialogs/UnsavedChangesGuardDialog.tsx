'use client'

import React from 'react'
import {
  AlertTriangle,
  Check,
  RotateCcw,
  X,
} from 'lucide-react'

interface UnsavedChangesGuardDialogProps {
  isOpen: boolean
  dirtyCount: number
  onSaveAndProceed: () => void
  onDiscardAndProceed: () => void
  onCancel: () => void
}

const UnsavedChangesGuardDialogComponent: React.FC<UnsavedChangesGuardDialogProps> = ({
  isOpen,
  dirtyCount,
  onSaveAndProceed,
  onDiscardAndProceed,
  onCancel,
}) => {
  if (!isOpen) return null

  return (
    <div className="asaas-bulk-overlay" style={{ zIndex: 100000 }}>
      <div
        className="asaas-bulk-popover"
        style={{
          width: '100%',
          maxWidth: '520px',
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
            gap: '14px',
            marginBottom: '16px',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: '#fef3c7',
              color: '#d97706',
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
              Unsaved Changes Detected
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b', lineHeight: 1.4 }}>
              You have <strong>{dirtyCount}</strong> unsaved modification{dirtyCount > 1 ? 's' : ''} in the spreadsheet.
              Changing the filter or page will reset the current view.
            </p>
          </div>
        </div>

        {/* Action Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
          {/* Save & Proceed */}
          <button
            type="button"
            onClick={onSaveAndProceed}
            className="asaas-bulk-btn asaas-bulk-btn-primary"
            style={{ width: '100%', padding: '10px 16px', fontSize: '13px', justifyContent: 'flex-start' }}
          >
            <Check style={{ width: '16px', height: '16px' }} />
            <span>Save Changes & Proceed</span>
          </button>

          {/* Discard & Proceed */}
          <button
            type="button"
            onClick={onDiscardAndProceed}
            className="asaas-bulk-btn asaas-bulk-btn-discard"
            style={{ width: '100%', padding: '10px 16px', fontSize: '13px', justifyContent: 'flex-start' }}
          >
            <RotateCcw style={{ width: '16px', height: '16px' }} />
            <span>Discard Changes & Proceed</span>
          </button>

          {/* Cancel */}
          <button
            type="button"
            onClick={onCancel}
            className="asaas-bulk-btn"
            style={{
              width: '100%',
              padding: '10px 16px',
              fontSize: '13px',
              justifyContent: 'flex-start',
              background: 'transparent',
              border: '1px solid var(--theme-elevation-250, #cbd5e1)',
              color: 'inherit',
            }}
          >
            <X style={{ width: '16px', height: '16px' }} />
            <span>Stay on Current View</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export const UnsavedChangesGuardDialog = React.memo(UnsavedChangesGuardDialogComponent)
