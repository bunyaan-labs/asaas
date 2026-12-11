'use client'

import React, { useState } from 'react'
import { Table2 } from 'lucide-react'
import { BulkEditorModal } from './BulkEditorModal'

export const BulkEditProductsButton: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <style>{`
        .asaas-bulk-edit-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 600;
          font-family: inherit;
          border-radius: 8px;
          background: var(--theme-elevation-100, #f1f5f9);
          color: var(--theme-text, #0f172a);
          border: 1px solid var(--theme-elevation-250, var(--theme-border-color, #cbd5e1));
          cursor: pointer;
          transition: all 0.15s ease-in-out;
          box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
          outline: none;
        }
        .asaas-bulk-edit-btn:hover {
          background: var(--theme-elevation-150, #e2e8f0);
          border-color: var(--theme-elevation-400, #94a3b8);
          transform: translateY(-1px);
        }
      `}</style>

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="asaas-bulk-edit-btn"
        title="Open Spreadsheet Bulk Editor for Products"
      >
        <Table2
          style={{ width: '16px', height: '16px', color: 'var(--theme-primary-500, #3b82f6)' }}
        />
        <span>Bulk Editor</span>
      </button>

      {isOpen && <BulkEditorModal isOpen={isOpen} onClose={() => setIsOpen(false)} />}
    </>
  )
}

export default BulkEditProductsButton
