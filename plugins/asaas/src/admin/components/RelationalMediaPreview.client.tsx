'use client'

import React, { useState } from 'react'
import {
  FileText,
  Download,
  Maximize2,
  X,
  RefreshCw,
  Loader2,
} from 'lucide-react'

export interface MediaDoc {
  id: string
  url?: string
  filename?: string
  mimeType?: string
  filesize?: number
  alt?: string
  [key: string]: any
}

export interface RelationalMediaPreviewClientProps {
  documents: MediaDoc[]
  title?: string | Record<string, string>
  isLoading?: boolean
  onRefresh?: () => void
}

export const RelationalMediaPreviewClient: React.FC<RelationalMediaPreviewClientProps> = ({
  documents,
  title,
  isLoading,
  onRefresh,
}) => {
  const [selectedDoc, setSelectedDoc] = useState<MediaDoc | null>(null)

  const isImage = (mimeType = '', filename = '') =>
    mimeType.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|svg|avif)$/i.test(filename || '')

  const isPdf = (mimeType = '', filename = '') =>
    mimeType.includes('pdf') || /\.pdf$/i.test(filename || '')

  const resolveDocUrl = (doc: MediaDoc): string => {
    if (!doc) return ''
    if (
      doc.url &&
      (doc.url.startsWith('http://') ||
        doc.url.startsWith('https://') ||
        doc.url.startsWith('/media/'))
    ) {
      return doc.url
    }
    if (
      doc.thumbnailURL &&
      (doc.thumbnailURL.startsWith('http://') ||
        doc.thumbnailURL.startsWith('https://') ||
        doc.thumbnailURL.startsWith('/media/'))
    ) {
      return doc.thumbnailURL
    }
    if (doc.filename) {
      return `/media/${doc.filename}`
    }
    return doc.url || doc.thumbnailURL || ''
  }

  const displayTitle =
    typeof title === 'object' && title !== null
      ? (title as Record<string, string>).en ||
        Object.values(title as Record<string, string>)[0] ||
        'Document Previews'
      : (title as string) || 'Document Previews'

  const handleDownload = (doc: MediaDoc, e: React.MouseEvent) => {
    e.stopPropagation()
    const url = resolveDocUrl(doc)
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = doc.filename || 'download'
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div
      style={{
        marginTop: '1rem',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: '8px',
        padding: '1rem',
        background: 'var(--theme-elevation-50)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
        }}
      >
        <h3 style={{ fontSize: '1.125rem', fontWeight: 600, margin: 0 }}>
          {displayTitle}
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isLoading && (
            <span
              style={{
                fontSize: '0.8125rem',
                color: 'var(--theme-elevation-500)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
              Updating...
            </span>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh Previews"
              style={{
                background: 'transparent',
                border: '1px solid var(--theme-elevation-200)',
                borderRadius: '4px',
                cursor: 'pointer',
                padding: '4px 8px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                color: 'var(--theme-elevation-700)',
              }}
            >
              <RefreshCw size={12} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
          gap: '12px',
          marginTop: '1rem',
        }}
      >
        {documents.map((doc) => (
          <div
            key={doc.id}
            onClick={() => setSelectedDoc(doc)}
            style={{
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '8px',
              border: '1px solid var(--theme-elevation-150)',
              borderRadius: '8px',
              background: 'var(--theme-elevation-0)',
              position: 'relative',
            }}
            onMouseEnter={(e) => {
              const overlay = e.currentTarget.querySelector('.overlay') as HTMLElement
              if (overlay) overlay.style.opacity = '1'
            }}
            onMouseLeave={(e) => {
              const overlay = e.currentTarget.querySelector('.overlay') as HTMLElement
              if (overlay) overlay.style.opacity = '0'
            }}
          >
            <div
              style={{
                width: '100%',
                aspectRatio: '1/1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--theme-elevation-50)',
                borderRadius: '6px',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              {isImage(doc.mimeType, doc.filename) && resolveDocUrl(doc) ? (
                <img
                  src={resolveDocUrl(doc)}
                  alt={doc.alt || doc.filename || 'Preview'}
                  onError={(e) => {
                    if (doc.filename) {
                      const fallback = `/media/${doc.filename}`
                      if (e.currentTarget.src !== fallback && !e.currentTarget.src.endsWith(fallback)) {
                        e.currentTarget.src = fallback
                      }
                    }
                  }}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : isPdf(doc.mimeType, doc.filename) ? (
                <FileText style={{ width: '32px', height: '32px', color: '#ef4444' }} />
              ) : (
                <FileText style={{ width: '32px', height: '32px', color: '#6b7280' }} />
              )}

              <div
                className="overlay"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(0,0,0,0.4)',
                  opacity: 0,
                  transition: 'opacity 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <button
                  type="button"
                  style={{
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    border: 'none',
                    background: 'white',
                    color: 'black',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelectedDoc(doc)
                  }}
                >
                  <Maximize2 size={16} />
                </button>
                <button
                  type="button"
                  style={{
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    border: 'none',
                    background: 'white',
                    color: 'black',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onClick={(e) => handleDownload(doc, e)}
                >
                  <Download size={16} />
                </button>
              </div>
            </div>

            <div style={{ marginTop: '8px', width: '100%', textAlign: 'center' }}>
              <p
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  margin: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={doc.filename}
              >
                {doc.filename}
              </p>
              {doc.filesize && (
                <p style={{ fontSize: '0.65rem', color: 'var(--theme-elevation-400)', margin: 0 }}>
                  {(doc.filesize / 1024 / 1024).toFixed(2)} MB
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {selectedDoc && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
          onClick={() => setSelectedDoc(null)}
        >
          <div
            style={{
              background: 'var(--theme-elevation-0)',
              width: '100%',
              maxWidth: '900px',
              maxHeight: '90vh',
              borderRadius: '12px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem',
                borderBottom: '1px solid var(--theme-elevation-150)',
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.125rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  paddingRight: '1rem',
                }}
              >
                {selectedDoc.filename}
              </h2>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 12px',
                    border: '1px solid var(--theme-elevation-200)',
                    borderRadius: '6px',
                    background: 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                  }}
                  onClick={(e) => handleDownload(selectedDoc, e)}
                >
                  <Download size={16} /> Download
                </button>
                <button
                  type="button"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '34px',
                    height: '34px',
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                  }}
                  onClick={() => setSelectedDoc(null)}
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div
              style={{
                flex: 1,
                overflow: 'auto',
                background: 'var(--theme-elevation-50)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '50vh',
                padding: '1rem',
              }}
            >
              {isImage(selectedDoc.mimeType, selectedDoc.filename) && resolveDocUrl(selectedDoc) ? (
                <img
                  src={resolveDocUrl(selectedDoc)}
                  alt={selectedDoc.alt || selectedDoc.filename || 'Full preview'}
                  onError={(e) => {
                    if (selectedDoc.filename) {
                      const fallback = `/media/${selectedDoc.filename}`
                      if (e.currentTarget.src !== fallback && !e.currentTarget.src.endsWith(fallback)) {
                        e.currentTarget.src = fallback
                      }
                    }
                  }}
                  style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }}
                />
              ) : isPdf(selectedDoc.mimeType, selectedDoc.filename) && resolveDocUrl(selectedDoc) ? (
                <iframe
                  src={resolveDocUrl(selectedDoc)}
                  style={{ width: '100%', height: '70vh', border: 'none', borderRadius: '8px' }}
                  title={selectedDoc.filename || 'PDF Preview'}
                />
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    color: 'var(--theme-elevation-400)',
                  }}
                >
                  <FileText size={64} style={{ marginBottom: '1rem' }} />
                  <p>Preview not available for this file type.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
