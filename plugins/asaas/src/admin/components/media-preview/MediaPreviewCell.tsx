'use client'

import React, { useState } from 'react'
import { Eye, Film, Music, FileText, Image as ImageIcon } from 'lucide-react'
import {
  type MediaItemDoc,
  type MediaType,
  getMediaType,
  isArabicLocale,
} from './types'
import { MediaPreviewModal } from './MediaPreviewModal'

export interface MediaPreviewCellProps {
  cellData?: unknown
  rowData?: Record<string, unknown>
  [key: string]: any
}

/**
 * Cell component for the `mediaPreview` column in collection list views.
 * Renders a clean "Preview" button that opens a comprehensive file preview modal
 * supporting video, audio, image, PDF, and office documents.
 */
export const MediaPreviewCell: React.FC<MediaPreviewCellProps> = ({ rowData }) => {
  const [isOpen, setIsOpen] = useState(false)

  const doc = (rowData || {}) as MediaItemDoc
  const isArabic = isArabicLocale()
  const mediaType: MediaType = getMediaType(doc.mimeType, doc.filename)

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    setIsOpen(true)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  const renderIcon = () => {
    switch (mediaType) {
      case 'video':
        return <Film size={13} style={{ color: '#3b82f6', flexShrink: 0 }} />
      case 'audio':
        return <Music size={13} style={{ color: '#8b5cf6', flexShrink: 0 }} />
      case 'pdf':
        return <FileText size={13} style={{ color: '#ef4444', flexShrink: 0 }} />
      case 'image':
        return <ImageIcon size={13} style={{ color: '#10b981', flexShrink: 0 }} />
      default:
        return <Eye size={13} style={{ color: 'var(--theme-elevation-700)', flexShrink: 0 }} />
    }
  }

  return (
    <>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleOpen}
          aria-label={isArabic ? 'معاينة الملف' : 'Preview file'}
          title={isArabic ? 'معاينة الملف' : 'Preview file'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            height: '28px',
            borderRadius: '6px',
            background: 'var(--theme-elevation-50, #f8fafc)',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            color: 'var(--theme-elevation-800, #1e293b)',
            fontSize: '12px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--theme-elevation-100, #f1f5f9)'
            e.currentTarget.style.borderColor = 'var(--theme-elevation-300, #cbd5e1)'
            e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.08)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--theme-elevation-50, #f8fafc)'
            e.currentTarget.style.borderColor = 'var(--theme-elevation-200, #e2e8f0)'
            e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.04)'
          }}
        >
          {renderIcon()}
          <span>{isArabic ? 'معاينة' : 'Preview'}</span>
        </button>
      </div>

      <MediaPreviewModal doc={doc} isOpen={isOpen} onClose={handleClose} />
    </>
  )
}

export default MediaPreviewCell
