'use client'

import React, { useState } from 'react'
import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import {
  Film,
  Music,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileArchive,
  FileCode,
  File as FileGeneric,
  Image as ImageIcon,
  ExternalLink,
  Download,
  Maximize2,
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
import { MediaPreviewModal } from './MediaPreviewModal'
import { OfficeDocumentViewer } from './OfficeDocumentViewer'
import { TextCodeViewer } from './TextCodeViewer'

export interface MediaPreviewFieldProps {
  field?: any
  path?: string
  [key: string]: any
}

/**
 * Field component for the document edit view.
 * Embeds the full media content directly inside Payload's edit page
 * (e.g. playable video player for videos, high-res viewer for images,
 * interactive audio player, or inline PDF reader) without requiring a download!
 */
export const MediaPreviewField: React.FC<MediaPreviewFieldProps> = (props) => {
  const [modalOpen, setModalOpen] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [stagedBlobUrl, setStagedBlobUrl] = useState<string | null>(null)

  const docInfo = useDocumentInfo()
  const docData = (docInfo?.data || props?.data || {}) as Record<string, any>

  // Read live form fields in case user modified or just selected a file before saving
  const formFieldData = useFormFields(([fields]) => {
    if (!fields) return {}
    return {
      filename: fields.filename?.value,
      url: fields.url?.value,
      mimeType: fields.mimeType?.value,
      filesize: fields.filesize?.value,
      thumbnailURL: fields.thumbnailURL?.value,
      width: fields.width?.value,
      height: fields.height?.value,
      file: fields.file?.value,
      _file: (fields as any)._file?.value,
    }
  })

  // Detect File selected in create view before saving
  const stagedFile: File | null =
    formFieldData.file instanceof File
      ? formFieldData.file
      : (formFieldData as any)._file instanceof File
        ? (formFieldData as any)._file
        : null

  React.useEffect(() => {
    if (stagedFile) {
      const url = URL.createObjectURL(stagedFile)
      setStagedBlobUrl(url)
      return () => URL.revokeObjectURL(url)
    } else {
      setStagedBlobUrl(null)
    }
  }, [stagedFile])

  const mergedDoc: MediaItemDoc = {
    ...docData,
    ...(formFieldData.filename !== undefined ? { filename: formFieldData.filename as string } : {}),
    ...(formFieldData.url !== undefined ? { url: formFieldData.url as string } : {}),
    ...(formFieldData.mimeType !== undefined ? { mimeType: formFieldData.mimeType as string } : {}),
    ...(formFieldData.filesize !== undefined ? { filesize: formFieldData.filesize as number } : {}),
    ...(formFieldData.thumbnailURL !== undefined ? { thumbnailURL: formFieldData.thumbnailURL as string } : {}),
    ...(formFieldData.width !== undefined ? { width: formFieldData.width as number } : {}),
    ...(formFieldData.height !== undefined ? { height: formFieldData.height as number } : {}),
  }

  const isArabic = isArabicLocale()
  const fileUrl = stagedBlobUrl || resolveMediaUrl(mergedDoc)
  const filename = stagedFile?.name || mergedDoc.filename || ''
  const mimeType = stagedFile?.type || mergedDoc.mimeType || ''
  const filesize = stagedFile?.size || mergedDoc.filesize
  const mediaType: MediaType = getMediaType(mimeType, filename)
  const formattedSize = formatFileSize(filesize)

  // Don't render anything if no file has been uploaded or selected yet
  if (!fileUrl || !filename) {
    return null
  }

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
        const subtype = getOfficeSubtype(filename, mergedDoc.mimeType)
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

  const renderEmbeddedContent = () => {
    if (!fileUrl) {
      return (
        <div
          style={{
            padding: '2rem',
            textAlign: 'center',
            color: 'var(--theme-elevation-500)',
          }}
        >
          <AlertCircle size={36} style={{ color: '#ef4444', marginBottom: '8px' }} />
          <p style={{ margin: 0 }}>
            {isArabic ? 'رابط الملف غير متاح للمعاينة' : 'File URL is not available for preview.'}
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
                padding: '2rem',
                textAlign: 'center',
                color: 'var(--theme-elevation-600)',
              }}
            >
              <Film size={42} style={{ color: '#3b82f6', marginBottom: '8px' }} />
              <p style={{ margin: '0 0 12px' }}>
                {isArabic
                  ? 'تعذر تشغيل الفيديو داخل الصفحة مباشرة'
                  : 'Unable to stream this video format directly on the page.'}
              </p>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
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
                  <span>{isArabic ? 'تنزيل' : 'Download'}</span>
                </button>
              </div>
            </div>
          )
        }
        return (
          <div
            style={{
              width: '100%',
              background: '#000000',
              borderRadius: '8px',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <video
              src={fileUrl}
              controls
              playsInline
              preload="metadata"
              onError={() => setVideoError(true)}
              style={{
                width: '100%',
                maxHeight: '520px',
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
              padding: '2rem 1.5rem',
              gap: '1rem',
              width: '100%',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 16px -4px rgba(139, 92, 246, 0.3)',
              }}
            >
              <Music size={28} style={{ color: '#fff' }} />
            </div>
            <p style={{ margin: 0, fontWeight: 600, fontSize: '0.95rem' }}>
              {filename}
            </p>
            <audio
              src={fileUrl}
              controls
              style={{ width: '100%', maxWidth: '480px', outline: 'none' }}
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
                padding: '2rem',
                textAlign: 'center',
                color: 'var(--theme-elevation-600)',
              }}
            >
              <ImageIcon size={42} style={{ color: '#10b981', marginBottom: '8px' }} />
              <p style={{ margin: '0 0 12px' }}>
                {isArabic ? 'تعذر عرض الصورة' : 'Failed to display image.'}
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
              padding: '1rem',
              background: 'var(--theme-elevation-50)',
              borderRadius: '8px',
            }}
          >
            <img
              src={fileUrl}
              alt={mergedDoc.alt || filename}
              onError={() => setImageError(true)}
              style={{
                maxWidth: '100%',
                maxHeight: '480px',
                objectFit: 'contain',
                borderRadius: '6px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              }}
            />
          </div>
        )

      case 'pdf':
        return (
          <div
            style={{
              width: '100%',
              height: '520px',
              borderRadius: '8px',
              overflow: 'hidden',
              background: 'var(--theme-elevation-50)',
            }}
          >
            <iframe
              src={fileUrl}
              title={filename}
              style={{ width: '100%', height: '100%', border: 'none' }}
            />
          </div>
        )

      case 'office':
        return (
          <OfficeDocumentViewer
            fileUrl={fileUrl}
            filename={filename}
            mimeType={mimeType}
            filesize={filesize}
            isArabic={isArabic}
            height="520px"
            onDownload={handleDownload}
            onOpenNewTab={handleOpenNewTab}
          />
        )

      case 'text':
        return (
          <TextCodeViewer
            fileUrl={fileUrl}
            filename={filename}
            mimeType={mimeType}
            filesize={filesize}
            isArabic={isArabic}
            height="420px"
            onDownload={handleDownload}
            onOpenNewTab={handleOpenNewTab}
          />
        )

      default:
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2.5rem 1.5rem',
              gap: '1rem',
              textAlign: 'center',
            }}
          >
            <FileGeneric size={48} style={{ color: 'var(--theme-elevation-500)' }} />
            <div>
              <p style={{ margin: '0 0 4px', fontWeight: 600, fontSize: '0.95rem' }}>
                {filename}
              </p>
              <p style={{ margin: 0, fontSize: '0.825rem', color: 'var(--theme-elevation-500)' }}>
                {mergedDoc.mimeType || 'File'}
                {formattedSize ? ` • ${formattedSize}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleOpenNewTab}
                style={secondaryBtnStyle}
              >
                <ExternalLink size={14} />
                <span>{isArabic ? 'فتح' : 'Open'}</span>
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

  return (
    <>
      <div
        style={{
          marginTop: '1.5rem',
          marginBottom: '1.5rem',
          border: '1px solid var(--theme-elevation-150, #e2e8f0)',
          borderRadius: '10px',
          background: 'var(--theme-elevation-0, #ffffff)',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
          direction: isArabic ? 'rtl' : 'ltr',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem 1rem',
            borderBottom: '1px solid var(--theme-elevation-150, #e2e8f0)',
            background: 'var(--theme-elevation-50, #f8fafc)',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              minWidth: 0,
              flex: 1,
            }}
          >
            {renderTypeIcon()}
            <span
              style={{
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--theme-text)',
              }}
            >
              {isArabic ? 'معاينة الملف الكاملة' : 'Full File Preview'}
            </span>
            {mergedDoc.mimeType && (
              <span
                style={{
                  fontSize: '0.7rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: 'var(--theme-elevation-150, #e2e8f0)',
                  color: 'var(--theme-elevation-700, #334155)',
                  fontWeight: 500,
                }}
              >
                {mergedDoc.mimeType}
              </span>
            )}
            {formattedSize && (
              <span
                style={{
                  fontSize: '0.725rem',
                  color: 'var(--theme-elevation-500)',
                }}
              >
                {formattedSize}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              title={isArabic ? 'شاشة كاملة' : 'Full Screen'}
              style={headerActionBtnStyle}
            >
              <Maximize2 size={14} />
              <span>{isArabic ? 'تكبير' : 'Full Screen'}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenNewTab}
              title={isArabic ? 'فتح في علامة تبويب جديدة' : 'Open in New Tab'}
              style={headerActionBtnStyle}
            >
              <ExternalLink size={14} />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              title={isArabic ? 'تنزيل' : 'Download'}
              style={headerActionBtnStyle}
            >
              <Download size={14} />
            </button>
          </div>
        </div>

        {/* Content body */}
        <div style={{ padding: '0.75rem' }}>{renderEmbeddedContent()}</div>
      </div>

      <MediaPreviewModal
        doc={mergedDoc}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </>
  )
}

const headerActionBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 8px',
  borderRadius: '5px',
  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
  background: 'var(--theme-elevation-0, #ffffff)',
  color: 'var(--theme-elevation-700, #334155)',
  fontSize: '0.75rem',
  fontWeight: 500,
  cursor: 'pointer',
  transition: 'background 0.15s ease',
}

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 14px',
  borderRadius: '6px',
  background: 'var(--theme-primary-500, #2563eb)',
  color: '#ffffff',
  border: 'none',
  fontSize: '0.825rem',
  fontWeight: 500,
  cursor: 'pointer',
}

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 14px',
  borderRadius: '6px',
  background: 'var(--theme-elevation-100, #f1f5f9)',
  color: 'var(--theme-elevation-800, #1e293b)',
  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
  fontSize: '0.825rem',
  fontWeight: 500,
  cursor: 'pointer',
}

export default MediaPreviewField
