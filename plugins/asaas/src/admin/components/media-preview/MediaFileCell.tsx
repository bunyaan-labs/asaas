'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useListDrawerContext } from '@payloadcms/ui'
import {
  Film,
  Play,
  Music,
  FileText,
  FileSpreadsheet,
  FileCode,
  File as FileGeneric,
  Image as ImageIcon,
} from 'lucide-react'
import {
  type MediaItemDoc,
  type MediaType,
  getMediaType,
  resolveMediaUrl,
  isArabicLocale,
} from './types'

export interface MediaFileCellProps {
  cellData?: unknown
  rowData?: Record<string, unknown>
  collectionConfig?: any
  collectionSlug?: string
  field?: any
  link?: boolean
  linkURL?: string
  onClick?: (args: {
    cellData?: unknown
    collectionSlug?: string
    rowData?: Record<string, unknown>
  }) => void
  [key: string]: any
}

/**
 * Enhanced Cell component for the `filename` column.
 * - Displays a real video frame thumbnail with play badge for video files.
 * - Displays image thumbnails for images.
 * - Displays proper file icons for other document types.
 * - Inside a Payload ListDrawer (e.g. "Choose from existing" upload picker) or when `onClick` is
 *   provided, clicking selects the media item and returns to the parent form instead of navigating away.
 * - In normal collection list views (`link !== false`), clicking navigates to the document's edit page,
 *   NOT the preview dialog (which is triggered via the dedicated Preview column).
 */
export const MediaFileCell: React.FC<MediaFileCellProps> = ({
  cellData,
  rowData,
  collectionConfig,
  collectionSlug,
  link,
  linkURL,
  onClick,
}) => {
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const { drawerSlug, onSelect } = useListDrawerContext()

  const isArabic = isArabicLocale()

  if (!rowData) {
    return <span>{String(cellData || '')}</span>
  }

  const doc = rowData as MediaItemDoc
  const filename = String(cellData || doc.filename || '')
  const mediaType: MediaType = getMediaType(doc.mimeType, filename)
  const fileUrl = resolveMediaUrl(doc)

  // Use thumbnailURL for images if available, else full url
  const imageSrc = doc.thumbnailURL || doc.sizes?.thumbnail?.url || fileUrl

  // Determine the edit URL for this media item (slug / id edit view)
  const docId =
    rowData?.id !== undefined && rowData?.id !== null && rowData?.id !== ''
      ? String(rowData.id)
      : null
  const colSlug =
    collectionSlug ||
    collectionConfig?.slug ||
    (doc as any)?.collection ||
    'page-media'
  const editHref =
    linkURL ||
    (docId ? `/admin/collections/${colSlug}/${encodeURIComponent(docId)}` : null)

  const renderThumbnail = () => {
    switch (mediaType) {
      case 'video':
        if (!fileUrl || videoError) {
          return (
            <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Film size={14} style={{ color: '#ffffff' }} />
              </div>
            </div>
          )
        }
        return (
          <div
            className="media-file-cell__thumbnail"
            style={{
              ...thumbnailBoxStyle,
              background: '#000000',
            }}
          >
            <video
              src={`${fileUrl}#t=0.5`}
              preload="metadata"
              muted
              playsInline
              onError={() => setVideoError(true)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                pointerEvents: 'none',
              }}
            />
            {/* Play badge overlay */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.28)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 0.15s ease',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.92)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
                }}
              >
                <Play
                  size={8}
                  style={{ color: '#0f172a', fill: '#0f172a', marginLeft: '1px' }}
                />
              </div>
            </div>
          </div>
        )

      case 'image':
        if (!imageSrc || imgError) {
          return (
            <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  background: 'var(--theme-elevation-100)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title={isArabic ? 'تعذر تحميل الصورة' : 'Image unavailable or missing'}
              >
                <ImageIcon size={18} style={{ color: 'var(--theme-elevation-400)', opacity: 0.7 }} />
              </div>
            </div>
          )
        }
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            {!imgLoaded && !imgError && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'var(--theme-elevation-100)',
                  animation: 'pulse 1.5s infinite',
                }}
              />
            )}
            <img
              ref={(node) => {
                if (node && node.complete) {
                  if (node.naturalWidth > 0 && !imgLoaded) {
                    setImgLoaded(true)
                  } else if (node.naturalWidth === 0 && !imgError) {
                    setImgError(true)
                  }
                }
              }}
              src={imageSrc}
              alt={filename}
              loading="eager"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: imgLoaded ? 1 : 0,
                display: 'block',
                transition: 'opacity 0.2s ease',
              }}
            />
          </div>
        )

      case 'audio':
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Music size={14} style={{ color: '#ffffff' }} />
            </div>
          </div>
        )

      case 'pdf':
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileText size={15} style={{ color: '#ef4444' }} />
            </div>
          </div>
        )

      case 'office':
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileSpreadsheet size={15} style={{ color: '#f59e0b' }} />
            </div>
          </div>
        )

      case 'text':
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'rgba(99, 102, 241, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileCode size={14} style={{ color: '#6366f1' }} />
            </div>
          </div>
        )

      default:
        return (
          <div className="media-file-cell__thumbnail" style={thumbnailBoxStyle}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'var(--theme-elevation-100)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileGeneric size={14} style={{ color: 'var(--theme-elevation-500)' }} />
            </div>
          </div>
        )
    }
  }

  const innerContent = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        maxWidth: '100%',
      }}
    >
      {renderThumbnail()}
      <span
        style={{
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          fontWeight: 500,
          color: 'var(--theme-text, inherit)',
        }}
        title={filename}
      >
        {filename}
      </span>
    </div>
  )

  const interactiveStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    maxWidth: '100%',
    textDecoration: 'none',
    color: 'inherit',
    cursor: 'pointer',
  }

  // Respect explicit cell `onClick` first, then Payload's `ListDrawer` context `onSelect`
  // so clicking a media row in an upload/relation drawer selects it rather than navigating away.
  const selectionHandler: (() => void) | null =
    typeof onClick === 'function'
      ? () => onClick({ cellData, collectionSlug: colSlug, rowData })
      : drawerSlug && typeof onSelect === 'function' && onClick !== null
        ? () =>
            onSelect({
              collectionSlug: colSlug as any,
              doc: rowData as any,
              docID: docId ?? '',
            })
        : null

  if (selectionHandler) {
    return (
      <button
        type="button"
        onClick={selectionHandler}
        style={{
          ...interactiveStyle,
          background: 'transparent',
          border: 0,
          padding: 0,
          margin: 0,
          font: 'inherit',
          textAlign: 'start',
        }}
        className="hover:underline"
      >
        {innerContent}
      </button>
    )
  }

  if (!drawerSlug && editHref && link !== false) {
    return (
      <Link href={editHref} style={interactiveStyle} className="hover:underline">
        {innerContent}
      </Link>
    )
  }

  return innerContent
}

const thumbnailBoxStyle: React.CSSProperties = {
  width: 'var(--media-thumbnail-size, 48px)',
  height: 'var(--media-thumbnail-size, 48px)',
  minWidth: 'var(--media-thumbnail-size, 48px)',
  minHeight: 'var(--media-thumbnail-size, 48px)',
  borderRadius: '8px',
  overflow: 'hidden',
  position: 'relative',
  flexShrink: 0,
  border: '1px solid var(--theme-elevation-150, rgba(0,0,0,0.08))',
  background: 'var(--theme-elevation-50, #f8fafc)',
  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

export default MediaFileCell
