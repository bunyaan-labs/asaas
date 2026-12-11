'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Music,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileArchive,
  FileCode,
  File as FileGeneric,
  AlertCircle,
} from 'lucide-react'
import {
  type MediaItemDoc,
  type MediaType,
  getMediaType,
  getOfficeSubtype,
  resolveMediaUrl,
  formatFileSize,
  isArabicLocale,
} from './types'
import { OfficeDocumentViewer } from './OfficeDocumentViewer'
import { TextCodeViewer } from './TextCodeViewer'

export interface MediaPreviewModalProps {
  doc: MediaItemDoc | null
  isOpen: boolean
  onClose: () => void
}

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  doc,
  isOpen,
  onClose,
}) => {
  const [mounted, setMounted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Reset error states when doc changes
  useEffect(() => {
    setVideoError(false)
    setImageError(false)
  }, [doc])

  if (!isOpen || !doc || !mounted) {
    return null
  }

  const isArabic = isArabicLocale()
  const mediaType: MediaType = getMediaType(doc.mimeType, doc.filename)
  const fileUrl = resolveMediaUrl(doc)
  const filename = doc.filename || 'media-file'
  const formattedSize = formatFileSize(doc.filesize)

  const handleDownload = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (!fileUrl) return

    const link = document.createElement('a')
    link.href = fileUrl
    link.download = filename
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleOpenNewTab = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    if (!fileUrl) return
    window.open(fileUrl, '_blank', 'noopener,noreferrer')
  }

  const renderTypeIcon = () => {
    switch (mediaType) {
      case 'video':
        return <Film size={18} style={{ color: '#3b82f6' }} />
      case 'image':
        return <ImageIcon size={18} style={{ color: '#10b981' }} />
      case 'audio':
        return <Music size={18} style={{ color: '#8b5cf6' }} />
      case 'pdf':
        return <FileText size={18} style={{ color: '#ef4444' }} />
      case 'office': {
        const subtype = getOfficeSubtype(filename, doc.mimeType)
        if (subtype === 'powerpoint') return <Presentation size={18} style={{ color: '#f59e0b' }} />
        if (subtype === 'excel') return <FileSpreadsheet size={18} style={{ color: '#10b981' }} />
        return <FileText size={18} style={{ color: '#3b82f6' }} />
      }
      case 'text':
        return <FileCode size={18} style={{ color: '#6366f1' }} />
      case 'archive':
        return <FileArchive size={18} style={{ color: '#ec4899' }} />
      default:
        return <FileGeneric size={18} style={{ color: '#64748b' }} />
    }
  }

  const renderContent = () => {
    if (!fileUrl) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '3rem',
            color: 'var(--theme-elevation-500)',
            gap: '12px',
          }}
        >
          <AlertCircle size={48} style={{ color: '#ef4444' }} />
          <p style={{ margin: 0, fontSize: '1rem', fontWeight: 500 }}>
            {isArabic ? 'رابط الملف غير متاح' : 'File URL is not available'}
          </p>
        </div>
      )
    }

    switch (mediaType) {
      case 'video':
        if (videoError) {
          return (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem',
                gap: '1rem',
                color: 'var(--theme-elevation-600)',
              }}
            >
              <Film size={54} style={{ color: '#3b82f6' }} />
              <p style={{ margin: 0, fontSize: '0.95rem' }}>
                {isArabic
                  ? 'تعذر تشغيل الفيديو داخل المعاينة مباشرة'
                  : 'Unable to stream this video format directly in preview.'}
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleOpenNewTab}
                  style={secondaryBtnStyle}
                >
                  <ExternalLink size={14} />
                  <span>{isArabic ? 'فتح في علامة تبويب جديدة' : 'Open in New Tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  style={primaryBtnStyle}
                >
                  <Download size={14} />
                  <span>{isArabic ? 'تنزيل الفيديو' : 'Download Video'}</span>
                </button>
              </div>
            </div>
          )
        }
        return (
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#000',
              borderRadius: '8px',
              overflow: 'hidden',
              minHeight: '360px',
            }}
          >
            <video
              src={fileUrl}
              controls
              autoPlay
              playsInline
              preload="metadata"
              onError={() => setVideoError(true)}
              style={{
                width: '100%',
                maxHeight: '75vh',
                objectFit: 'contain',
                outline: 'none',
              }}
            >
              {isArabic
                ? 'متصفحك لا يدعم تشغيل هذا الفيديو.'
                : 'Your browser does not support HTML5 video.'}
            </video>
          </div>
        )

      case 'audio':
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3rem 2rem',
              gap: '1.5rem',
              width: '100%',
            }}
          >
            <div
              style={{
                width: '96px',
                height: '96px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 25px -5px rgba(139, 92, 246, 0.4)',
              }}
            >
              <Music size={42} style={{ color: '#fff' }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 600 }}>
                {filename}
              </p>
              {formattedSize && (
                <span
                  style={{
                    fontSize: '0.85rem',
                    color: 'var(--theme-elevation-500)',
                  }}
                >
                  {formattedSize}
                </span>
              )}
            </div>
            <audio
              src={fileUrl}
              controls
              autoPlay
              style={{ width: '100%', maxWidth: '520px', outline: 'none' }}
            >
              {isArabic
                ? 'متصفحك لا يدعم تشغيل هذا الملف الصوتي.'
                : 'Your browser does not support HTML5 audio.'}
            </audio>
          </div>
        )

      case 'image':
        if (imageError) {
          return (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem',
                gap: '12px',
                color: 'var(--theme-elevation-600)',
              }}
            >
              <ImageIcon size={54} style={{ color: '#10b981' }} />
              <p style={{ margin: 0, fontSize: '0.95rem' }}>
                {isArabic ? 'تعذر تحميل الصورة' : 'Failed to render image preview.'}
              </p>
              <button type="button" onClick={handleDownload} style={primaryBtnStyle}>
                <Download size={14} />
                <span>{isArabic ? 'تنزيل الصورة' : 'Download Image'}</span>
              </button>
            </div>
          )
        }
        return (
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--theme-elevation-50)',
              borderRadius: '8px',
              padding: '1rem',
              overflow: 'auto',
            }}
          >
            <img
              src={fileUrl}
              alt={doc.alt || filename}
              onError={() => setImageError(true)}
              style={{
                maxWidth: '100%',
                maxHeight: '75vh',
                objectFit: 'contain',
                borderRadius: '6px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              }}
            />
          </div>
        )

      case 'pdf':
        return (
          <div
            style={{
              width: '100%',
              height: '75vh',
              background: 'var(--theme-elevation-50)',
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            <iframe
              src={fileUrl}
              title={filename}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
              }}
            />
          </div>
        )

      case 'office':
        return (
          <div
            style={{
              width: '100%',
              height: '100%',
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <OfficeDocumentViewer
              fileUrl={fileUrl}
              filename={filename}
              mimeType={doc.mimeType}
              filesize={doc.filesize}
              isArabic={isArabic}
              height="100%"
              onDownload={handleDownload}
              onOpenNewTab={handleOpenNewTab}
            />
          </div>
        )

      case 'text':
        return (
          <div
            style={{
              width: '100%',
              height: '100%',
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <TextCodeViewer
              fileUrl={fileUrl}
              filename={filename}
              mimeType={doc.mimeType}
              filesize={doc.filesize}
              isArabic={isArabic}
              height="100%"
              onDownload={handleDownload}
              onOpenNewTab={handleOpenNewTab}
            />
          </div>
        )

      default:
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3.5rem 2rem',
              gap: '1.25rem',
              width: '100%',
              maxWidth: '550px',
              margin: '0 auto',
            }}
          >
            <div
              style={{
                width: '80px',
                height: '80px',
                borderRadius: '16px',
                background: 'var(--theme-elevation-100)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {renderTypeIcon()}
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 6px', fontSize: '1.1rem', fontWeight: 600 }}>
                {filename}
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.85rem',
                  color: 'var(--theme-elevation-500)',
                }}
              >
                {doc.mimeType || 'Unknown MIME'}
                {formattedSize ? ` • ${formattedSize}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={handleOpenNewTab}
                style={secondaryBtnStyle}
              >
                <ExternalLink size={14} />
                <span>{isArabic ? 'فتح الملف' : 'Open File'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                style={primaryBtnStyle}
              >
                <Download size={14} />
                <span>{isArabic ? 'تنزيل' : 'Download'}</span>
              </button>
            </div>
          </div>
        )
    }
  }

  const modalNode = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        animation: 'asaasFadeIn 0.18s ease-out',
      }}
      onClick={onClose}
    >
      <style
        dangerouslySetInnerHTML={{
          __html:
            '@keyframes asaasFadeIn { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: scale(1); } }',
        }}
      />
      <div
        style={{
          background: 'var(--theme-elevation-0, #ffffff)',
          color: 'var(--theme-text, #0f172a)',
          width: '100%',
          maxWidth:
            mediaType === 'pdf' || mediaType === 'office' || mediaType === 'text'
              ? '1200px'
              : '1000px',
          maxHeight: '92vh',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          border: '1px solid var(--theme-elevation-150, #e2e8f0)',
          direction: isArabic ? 'rtl' : 'ltr',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.875rem 1.25rem',
            borderBottom: '1px solid var(--theme-elevation-150, #e2e8f0)',
            background: 'var(--theme-elevation-50, #f8fafc)',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              minWidth: 0,
              flex: 1,
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--theme-elevation-100, #f1f5f9)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {renderTypeIcon()}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  color: 'var(--theme-text)',
                }}
                title={filename}
              >
                {filename}
              </h3>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.725rem',
                  color: 'var(--theme-elevation-500)',
                  marginTop: '2px',
                  flexWrap: 'wrap',
                }}
              >
                {doc.mimeType && (
                  <span
                    style={{
                      background: 'var(--theme-elevation-150, #e2e8f0)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontWeight: 500,
                    }}
                  >
                    {doc.mimeType}
                  </span>
                )}
                {formattedSize && <span>{formattedSize}</span>}
                {doc.width && doc.height && (
                  <span>
                    {doc.width} × {doc.height}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {fileUrl && (
              <>
                <button
                  type="button"
                  onClick={handleOpenNewTab}
                  title={isArabic ? 'فتح في علامة تبويب جديدة' : 'Open in New Tab'}
                  style={iconBtnStyle}
                >
                  <ExternalLink size={16} />
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  title={isArabic ? 'تنزيل الملف' : 'Download File'}
                  style={iconBtnStyle}
                >
                  <Download size={16} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              title={isArabic ? 'إغلاق' : 'Close'}
              style={{
                ...iconBtnStyle,
                color: 'var(--theme-elevation-600)',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div
          style={{
            flex: 1,
            overflow:
              mediaType === 'pdf' || mediaType === 'office' || mediaType === 'text'
                ? 'hidden'
                : 'auto',
            background: 'var(--theme-elevation-0, #ffffff)',
            display: 'flex',
            flexDirection: 'column',
            alignItems:
              mediaType === 'pdf' || mediaType === 'office' || mediaType === 'text'
                ? 'stretch'
                : 'center',
            justifyContent:
              mediaType === 'pdf' || mediaType === 'office' || mediaType === 'text'
                ? 'flex-start'
                : 'center',
            padding:
              mediaType === 'pdf' || mediaType === 'office' || mediaType === 'text'
                ? 0
                : '1.5rem',
            minHeight: '400px',
            height: '75vh',
          }}
        >
          {renderContent()}
        </div>
      </div>
    </div>
  )

  return createPortal(modalNode, document.body)
}

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 16px',
  borderRadius: '6px',
  background: 'var(--theme-primary-500, #2563eb)',
  color: '#ffffff',
  border: 'none',
  fontSize: '0.85rem',
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'opacity 0.15s ease',
}

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 16px',
  borderRadius: '6px',
  background: 'var(--theme-elevation-100, #f1f5f9)',
  color: 'var(--theme-elevation-800, #1e293b)',
  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
  fontSize: '0.85rem',
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'background 0.15s ease',
}

const iconBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '32px',
  height: '32px',
  borderRadius: '6px',
  background: 'transparent',
  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
  color: 'var(--theme-elevation-700, #334155)',
  cursor: 'pointer',
  transition: 'background 0.15s ease, color 0.15s ease',
}

export default MediaPreviewModal
