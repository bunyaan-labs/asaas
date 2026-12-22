'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useLocale, detectClientLocale } from '../utils/useLocale'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { useRouter } from 'next/navigation'
import {
  resolveMediaUrl,
  resolveMediaAlt,
  resolveMediaDimensions,
  isSvgMedia,
  sanitizeImageUrl,
} from '../utils/media'
import { EmptyImagePlaceholder } from './EmptyImagePlaceholder'
import { MediaLibraryPicker, type MediaLibraryItem } from './MediaLibraryPicker'
import Image from 'next/image'
import { EDIT_BUTTON_Z_INDEX, POPOVER_Z_INDEX } from '../utils/constants'
import { getCsrfHeaders } from '../utils/csrfClient'

// ─── Image Error Boundary ───────────────────────────────────────────────────

interface ImageErrorBoundaryProps {
  fallback: React.ReactNode
  children: React.ReactNode
}

interface ImageErrorBoundaryState {
  hasError: boolean
}

class ImageErrorBoundary extends React.Component<ImageErrorBoundaryProps, ImageErrorBoundaryState> {
  constructor(props: ImageErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ImageErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        '[EditableImage] Caught image render error, displaying empty image fallback:',
        error,
      )
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MediaValue {
  id?: string | number
  url?: string | null
  alt?: string | null
  filename?: string | null
  mimeType?: string | null
  width?: number | null
  height?: number | null
}

type ImageFit = 'cover' | 'contain' | 'fill'

export interface EditableImageProps {
  /** Current media group object, upload object, or plain URL string */
  value: any
  /** ID of the Page document this block belongs to */
  pageId: string | number
  /** ID of the block inside page.layout[] */
  blockId: string
  /** Field name inside the block (e.g. 'image') */
  field: string
  /**
   * Name of the companion fit field on the block (e.g. 'imageFit').
   * Created automatically by editableImageField() as `${name}Fit`.
   */
  fitField?: string
  /** Current value of the fit field */
  fit?: ImageFit | string | null
  /** Locale code to save to (e.g. Applocale). If omitted, defaults to active website locale. */
  locale?: string
  /** Alt text override (falls back to media.alt) */
  alt?: string
  /** Classes applied to the <img> element in all states */
  className?: string
  /** Optional Next.js Image quality (1–100, requires matching next.config images.qualities) */
  quality?: number
  /** Optional responsive sizes attribute forwarded to Next.js <Image> */
  sizes?: string
  /** Bypass Next.js image optimization (always enabled automatically for SVGs, data URIs, and blobs) */
  unoptimized?: boolean
  /** Target upload collection (e.g. 'page-media', 'product-media') */
  collection?: string
  /** Called after a successful save */
  onSave?: (media: { id: string; url: string; alt?: string; fit?: string }) => void
}

// ─── Component ───────────────────────────────────────────────────────────────

export const EditableImage: React.FC<EditableImageProps> = ({
  value,
  pageId,
  blockId,
  field,
  fitField,
  fit,
  locale,
  alt: altProp,
  className = '',
  quality,
  sizes,
  unoptimized,
  collection,
  onSave,
}) => {
  const { canEdit, editModeActive, locale: contextLocale } = useFrontendEdit()
  const { locale: activeLocale } = useLocale(locale || contextLocale)
  const effectiveLocale = locale || contextLocale || activeLocale || 'en'
  const isArabic = isRtlLocale(effectiveLocale)
  const router = useRouter()

  const actualValue = value && typeof value === 'object' && 'image' in value ? value.image : value
  const actualFit =
    value && typeof value === 'object' && 'fit' in value && value.fit ? value.fit : fit || 'cover'

  const currentUrl = resolveMediaUrl(actualValue)
  const altText = altProp ?? resolveMediaAlt(actualValue)

  const isGroup = Boolean(
    value &&
    typeof value === 'object' &&
    'image' in value &&
    !('url' in value || 'filename' in value || 'mimeType' in value || 'id' in value),
  )

  const effectiveUploadField = field.endsWith('.image') ? field : isGroup ? `${field}.image` : field

  const effectiveFitField =
    fitField ||
    (isGroup
      ? `${field}.fit`
      : field.includes('.')
        ? `${field.replace(/\.[^.]+$/, '')}.fit`
        : `${field}Fit`)

  const [isEditing, setIsEditing] = useState(false)
  const [sourceTab, setSourceTab] = useState<'upload' | 'library'>('upload')
  const [displayUrl, setDisplayUrl] = useState<string | null>(currentUrl)
  const [displayFit, setDisplayFit] = useState<string>(actualFit)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedExistingMedia, setSelectedExistingMedia] = useState<MediaLibraryItem | null>(null)
  const [resolvedMediaCollection, setResolvedMediaCollection] = useState<string>(collection || '')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [altDraft, setAltDraft] = useState(altText)
  const [fitDraft, setFitDraft] = useState<ImageFit>(actualFit as ImageFit)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imageLoadError, setImageLoadError] = useState(false)
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number
    left: number
    placement: 'bottom' | 'top'
  } | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const justSaved = useRef(false)
  const saveAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      saveAbortRef.current?.abort()
    }
  }, [])

  // Sync with incoming value unless we just saved
  useEffect(() => {
    if (!isEditing) {
      if (justSaved.current) {
        justSaved.current = false
        return
      }
      setDisplayUrl(resolveMediaUrl(actualValue))
      setAltDraft(altProp ?? resolveMediaAlt(actualValue))
      setDisplayFit(actualFit)
      setFitDraft(actualFit as ImageFit)
      setImageLoadError(false)
    }
  }, [actualValue, actualFit, altProp, isEditing])

  // Revoke object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  // Dynamically position the inplace popover attached to the trigger button
  const updateCoords = useCallback(() => {
    const anchor = buttonRef.current || containerRef.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    const margin = 12
    const maxViewportHeight = Math.max(200, window.innerHeight - margin * 2)
    const popoverWidth = Math.min(352, Math.max(260, window.innerWidth - margin * 2))
    const fallbackHeight = sourceTab === 'library' ? 580 : 340
    const measuredHeight = popoverRef.current?.offsetHeight || fallbackHeight
    const effectiveHeight = Math.min(measuredHeight, maxViewportHeight)

    let left = isArabic ? rect.left : rect.right - popoverWidth

    // Clamp horizontally within viewport
    if (left < margin) left = margin
    if (left + popoverWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - popoverWidth - margin)
    }

    // Prefer below the anchor, otherwise above if clipped, then clamp strictly inside viewport
    let top = rect.bottom + 8
    let placement: 'bottom' | 'top' = 'bottom'

    if (
      top + effectiveHeight > window.innerHeight - margin &&
      rect.top > effectiveHeight + 8
    ) {
      top = Math.max(margin, rect.top - effectiveHeight - 8)
      placement = 'top'
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - margin - effectiveHeight))

    setPopoverCoords((prev) =>
      prev &&
      Math.abs(prev.top - top) < 1 &&
      Math.abs(prev.left - left) < 1 &&
      prev.placement === placement
        ? prev
        : { top, left, placement },
    )
  }, [isArabic, sourceTab])

  // Reposition on scroll and resize while editing
  useEffect(() => {
    if (!isEditing) {
      setPopoverCoords(null)
      return
    }
    updateCoords()
    const rafId =
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(updateCoords) : 0

    window.addEventListener('scroll', updateCoords, true)
    window.addEventListener('resize', updateCoords)
    return () => {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', updateCoords, true)
      window.removeEventListener('resize', updateCoords)
    }
  }, [isEditing, updateCoords])

  // Re-clamp once the popover mounts and whenever its height changes (e.g. Library images load)
  const hasPopoverCoords = Boolean(popoverCoords)
  useEffect(() => {
    if (!isEditing || !hasPopoverCoords) return
    const el = popoverRef.current
    if (!el) return
    updateCoords()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => updateCoords())
    ro.observe(el)
    return () => ro.disconnect()
  }, [isEditing, hasPopoverCoords, updateCoords])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setSelectedFile(file)
    setSelectedExistingMedia(null)
    setError(null)
    setImageLoadError(false)
    if (file) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      // Pre-fill alt from filename (strip extension)
      setAltDraft((prev) => prev || file.name.replace(/\.[^.]+$/, ''))
    } else {
      setPreviewUrl(null)
    }
  }, [])

  const handleSelectExistingMedia = useCallback(
    (item: MediaLibraryItem, resolvedCol: string) => {
      setSelectedFile(null)
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
      setPreviewUrl(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setSelectedExistingMedia(item)
      if (resolvedCol) setResolvedMediaCollection(resolvedCol)
      setAltDraft(item.alt || item.filename.replace(/\.[^.]+$/, ''))
      setError(null)
      setImageLoadError(false)
    },
    [previewUrl],
  )

  // Explicitly cancel: revert all draft selections and close popover without saving
  const handleCancel = useCallback(() => {
    setIsEditing(false)
    setSourceTab('upload')
    setSelectedFile(null)
    setSelectedExistingMedia(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setError(null)
    setImageLoadError(false)
    // Reset drafts back to active values
    setAltDraft(altText)
    setFitDraft((actualFit as ImageFit) || 'cover')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [altText, actualFit, previewUrl])

  // Click outside to cancel
  useEffect(() => {
    if (!isEditing) return
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        handleCancel()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [isEditing, handleCancel])

  // Escape key to cancel
  useEffect(() => {
    if (!isEditing) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isEditing, handleCancel])

  const handleSave = useCallback(async () => {
    const mediaId = actualValue && typeof actualValue === 'object' ? actualValue.id : null
    const currentMediaIdStr = mediaId != null ? String(mediaId) : ''
    const hasExistingSelection = Boolean(
      selectedExistingMedia && selectedExistingMedia.id !== currentMediaIdStr,
    )
    const fitChanged = fitDraft !== actualFit
    const altChanged = selectedExistingMedia
      ? altDraft !== (selectedExistingMedia.alt ?? '')
      : altDraft !== altText
    const hasFile = !!selectedFile

    if (!hasFile && !hasExistingSelection && !fitChanged && !altChanged) {
      setIsEditing(false)
      return
    }
    saveAbortRef.current?.abort()
    saveAbortRef.current = new AbortController()
    const { signal } = saveAbortRef.current

    setLoading(true)
    setError(null)

    try {
      const targetSaveLocale =
        locale || contextLocale || activeLocale || detectClientLocale() || 'en'
      if (hasFile || (hasExistingSelection && selectedExistingMedia)) {
        // ── Upload new file OR link an existing server media document ──────
        const form = new FormData()
        if (hasFile) {
          form.append('file', selectedFile!)
          form.append('alt', altDraft || selectedFile!.name)
        } else if (selectedExistingMedia) {
          form.append('mediaId', selectedExistingMedia.id)
        }
        form.append('pageId', String(pageId))
        form.append('blockId', blockId)
        form.append('field', effectiveUploadField)
        form.append('locale', targetSaveLocale)
        if (collection) {
          form.append('collection', collection)
        }
        if (effectiveFitField) {
          form.append('fitField', effectiveFitField)
          form.append('fitValue', fitDraft)
        }

        const res = await fetch('/api/inline-edit-image', {
          method: 'POST',
          headers: { ...getCsrfHeaders() },
          credentials: 'include',
          signal,
          body: form,
        })
        if (signal.aborted) return
        if (!res.ok) {
          const d = await res.json().catch(() => ({}))
          throw new Error(d?.error || `HTTP ${res.status}`)
        }
        const { media, collection: returnedCol } = await res.json()

        // If user selected an existing image AND edited its alt text, persist alt too
        const targetCol = returnedCol || resolvedMediaCollection || collection || 'page-media'
        if (!hasFile && selectedExistingMedia && altChanged) {
          const altRes = await fetch(`/api/${targetCol}/${selectedExistingMedia.id}`, {
            method: 'PATCH',
            credentials: 'include',
            signal,
            headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
            body: JSON.stringify({ alt: altDraft }),
          })
          if (signal.aborted) return
          if (!altRes.ok) {
            const d = await altRes.json().catch(() => ({}))
            throw new Error(d?.error || `HTTP ${altRes.status}`)
          }
        }

        justSaved.current = true
        setDisplayUrl(media.url)
        setDisplayFit(fitDraft)
        setIsEditing(false)
        setSourceTab('upload')
        setSelectedFile(null)
        setSelectedExistingMedia(null)
        setPreviewUrl(null)
        onSave?.({
          id: String(media.id),
          url: media.url,
          alt: hasFile ? media.alt : altDraft,
          fit: fitDraft,
        })
      } else {
        // ── Metadata only: save fit and/or alt without a new upload ────────
        const tasks: Promise<Response>[] = []
        const csrfHeaders = getCsrfHeaders()

        if (fitChanged && effectiveFitField) {
          tasks.push(
            fetch('/api/inline-edit', {
              method: 'POST',
              credentials: 'include',
              signal,
              headers: { 'Content-Type': 'application/json', ...csrfHeaders },
              body: JSON.stringify({
                pageId: String(pageId),
                blockId,
                field: effectiveFitField,
                value: fitDraft,
                locale: targetSaveLocale,
              }),
            }),
          )
        }

        if (altChanged && mediaId) {
          const col = collection || 'page-media'
          tasks.push(
            fetch(`/api/${col}/${mediaId}`, {
              method: 'PATCH',
              credentials: 'include',
              signal,
              headers: { 'Content-Type': 'application/json', ...csrfHeaders },
              body: JSON.stringify({ alt: altDraft }),
            }),
          )
        }

        const results = await Promise.all(tasks)
        if (signal.aborted) return
        for (const res of results) {
          if (!res.ok) {
            const d = await res.json().catch(() => ({}))
            throw new Error(d?.error || `HTTP ${res.status}`)
          }
        }

        justSaved.current = true
        setDisplayFit(fitDraft)
        setIsEditing(false)
        onSave?.({
          id: String(mediaId || ''),
          url: displayUrl || '',
          fit: fitDraft,
        })
      }

      router.refresh()
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setLoading(false)
    }
  }, [
    selectedFile,
    selectedExistingMedia,
    resolvedMediaCollection,
    actualValue,
    pageId,
    blockId,
    effectiveUploadField,
    effectiveFitField,
    collection,
    fitDraft,
    actualFit,
    altDraft,
    altText,
    displayUrl,
    locale,
    contextLocale,
    activeLocale,
    onSave,
    router,
  ])

  const imageDimensions = resolveMediaDimensions(actualValue)

  const renderNextImage = (
    src: string,
    alt: string,
    objectFit: ImageFit,
    extraStyle?: React.CSSProperties,
  ) => {
    const isUnoptimized =
      Boolean(unoptimized) ||
      src.startsWith('blob:') ||
      src.startsWith('data:') ||
      isSvgMedia(src, actualValue)

    return (
      <Image
        src={src}
        alt={alt}
        className={className}
        style={{ ...extraStyle, objectFit }}
        width={imageDimensions.width}
        height={imageDimensions.height}
        {...(sizes ? { sizes } : {})}
        {...(!isUnoptimized && quality !== undefined ? { quality } : {})}
        {...(isUnoptimized ? { unoptimized: true } : {})}
        onError={() => setImageLoadError(true)}
      />
    )
  }

  // ── Render: non-edit mode ──────────────────────────────────────────────────
  if (!canEdit || !editModeActive) {
    const validUrl = sanitizeImageUrl(displayUrl)

    if (!validUrl || imageLoadError) {
      return (
        <EmptyImagePlaceholder
          className={className}
          style={{ objectFit: (displayFit as ImageFit) || 'cover' }}
          alt={altText}
          isArabic={isArabic}
        />
      )
    }

    return (
      <ImageErrorBoundary
        key={validUrl}
        fallback={
          <EmptyImagePlaceholder
            className={className}
            style={{ objectFit: (displayFit as ImageFit) || 'cover' }}
            alt={altText}
            isArabic={isArabic}
          />
        }
      >
        {renderNextImage(validUrl, altText, (displayFit as ImageFit) || 'cover')}
      </ImageErrorBoundary>
    )
  }

  // Active live image source and fit — ONLY use preview drafts while actively editing!
  const currentMediaIdStr =
    actualValue && typeof actualValue === 'object' && actualValue.id != null
      ? String(actualValue.id)
      : ''
  const hasExistingSelection = Boolean(
    selectedExistingMedia && selectedExistingMedia.id !== currentMediaIdStr,
  )
  const altHasChanged = selectedExistingMedia
    ? altDraft !== (selectedExistingMedia.alt ?? '')
    : altDraft !== altText
  const liveUrl = isEditing
    ? previewUrl || selectedExistingMedia?.url || displayUrl
    : displayUrl
  const liveFit = isEditing
    ? (fitDraft as ImageFit) || (displayFit as ImageFit) || 'cover'
    : (displayFit as ImageFit) || 'cover'

  // ── Inplace Floating Popover ─────────────────────────────────────────────
  const popoverNode =
    isEditing && popoverCoords ? (
      <div
        ref={popoverRef}
        className="fixed z-[2147483645] rounded-2xl border border-border/80 bg-background/95 p-4 shadow-2xl backdrop-blur-xl transition-all animate-in fade-in zoom-in-95 duration-150"
        style={{
          position: 'fixed',
          top: popoverCoords.top,
          left: popoverCoords.left,
          width: 'min(352px, calc(100vw - 24px))',
          maxHeight: 'calc(100vh - 24px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          zIndex: POPOVER_Z_INDEX,
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
        dir={isArabic ? 'rtl' : 'ltr'}
        role="region"
        aria-label={isArabic ? 'إعدادات الصورة' : 'Image Settings'}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between pb-2.5 mb-3 border-b border-border/70"
          style={{ flexShrink: 0 }}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </span>
            <span>{isArabic ? 'تعديل الصورة (معاينة حية)' : 'Edit Image (Live Preview)'}</span>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label={isArabic ? 'إغلاق' : 'Close'}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <div
          className="space-y-3"
          style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingInlineEnd: '2px' }}
        >
          {/* Source mode tabs: Upload from device vs Choose from server library */}
          <div
            className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
            role="tablist"
            aria-label={isArabic ? 'مصدر الصورة' : 'Image source'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'upload'}
              data-testid="image-tab-upload"
              onClick={() => setSourceTab('upload')}
              className={
                'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ' +
                (sourceTab === 'upload'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              {isArabic ? 'رفع من الجهاز' : 'Upload'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'library'}
              data-testid="image-tab-library"
              onClick={() => setSourceTab('library')}
              className={
                'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ' +
                (sourceTab === 'library'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              {isArabic ? 'مكتبة الخادم' : 'Library'}
            </button>
          </div>

          {sourceTab === 'upload' ? (
            <div>
              <label className="block text-[11px] font-semibold text-muted-foreground mb-1.5">
                {isArabic ? 'ملف الصورة' : 'Image File'}
              </label>
              {selectedFile ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm">📎</span>
                    <span className="truncate text-xs font-semibold text-foreground">
                      {selectedFile.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-bold text-primary hover:underline shrink-0 cursor-pointer"
                  >
                    {isArabic ? 'تغيير' : 'Change'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  <span>{isArabic ? 'اختيار صورة من الجهاز' : 'Choose image from device'}</span>
                </button>
              )}
            </div>
          ) : (
            <MediaLibraryPicker
              pageId={pageId}
              blockId={blockId}
              field={effectiveUploadField}
              collection={collection}
              locale={effectiveLocale}
              selectedMediaId={selectedExistingMedia?.id || currentMediaIdStr || null}
              isArabic={isArabic}
              onSelect={handleSelectExistingMedia}
            />
          )}

          {/* Image Position / Fit Option (Cover, Fit, Contain) — ALWAYS available */}
          <div>
            <label
              htmlFor="popover-img-fit"
              className="block text-[11px] font-semibold text-muted-foreground mb-1.5"
            >
              {isArabic
                ? 'موضع وملاءمة الصورة (Cover, Fit, Contain)'
                : 'Image Position / Fit (Cover, Contain, Fill)'}
            </label>
            <select
              id="popover-img-fit"
              value={fitDraft}
              onChange={(e) => setFitDraft(e.target.value as ImageFit)}
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
            >
              <option value="cover">
                {isArabic ? 'تغطية (Cover — ملء الحاوية مع القص)' : 'Cover (fill container, crop)'}
              </option>
              <option value="contain">
                {isArabic ? 'احتواء (Fit / Contain — كامل الصورة)' : 'Fit / Contain (entire image)'}
              </option>
              <option value="fill">
                {isArabic ? 'تمديد (Fill — تمديد كامل الأبعاد)' : 'Fill (stretch to edges)'}
              </option>
            </select>
          </div>

          {/* Alt Text Input */}
          <div>
            <label
              htmlFor="popover-img-alt"
              className="block text-[11px] font-semibold text-muted-foreground mb-1.5"
            >
              {isArabic ? 'النص البديل (Alt)' : 'Alt Text'}
            </label>
            <input
              id="popover-img-alt"
              type="text"
              value={altDraft}
              onChange={(e) => setAltDraft(e.target.value)}
              placeholder={isArabic ? 'وصف الصورة…' : 'Describe image…'}
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all"
            />
          </div>

          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

          {/* Save / Cancel Actions */}
          <div className="flex items-center gap-2 pt-2 border-t border-border/70">
            <button
              type="button"
              onClick={handleSave}
              disabled={
                loading ||
                (!selectedFile && !hasExistingSelection && fitDraft === actualFit && !altHasChanged)
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40 shadow-sm cursor-pointer transition-opacity"
            >
              {loading ? (
                <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
              ) : (
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
              <span>
                {loading ? (isArabic ? 'جارٍ الحفظ…' : 'Saving…') : isArabic ? 'حفظ' : 'Save'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer transition-colors"
            >
              {isArabic ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      </div>
    ) : null

  const editWrapperSizeClasses = [
    /\bw-full\b/.test(className) ? 'w-full' : '',
    /\bh-full\b/.test(className) ? 'h-full' : '',
  ]
    .filter(Boolean)
    .join(' ')

  // ── Render: edit mode ──────────────────────────────────────────────────────
  return (
    <>
      <div
        ref={containerRef}
        className={
          editWrapperSizeClasses
            ? `group relative block ${editWrapperSizeClasses}`
            : 'group relative block'
        }
        data-editable="image"
        style={{
          outline: isEditing ? '2px solid #3b82f6' : '2px dashed #3b82f6',
          outlineOffset: '2px',
          borderRadius: 'inherit',
          position: 'relative',
          overflow: 'visible',
        }}
      >
        {(() => {
          const validLiveUrl = sanitizeImageUrl(liveUrl)
          const shouldRenderImage = Boolean(validLiveUrl && !imageLoadError)

          if (shouldRenderImage && validLiveUrl) {
            return (
              <ImageErrorBoundary
                key={validLiveUrl}
                fallback={
                  <EmptyImagePlaceholder
                    className={className}
                    style={{
                      display: 'block',
                      objectFit: liveFit,
                    }}
                    alt={altDraft || altText}
                    isArabic={isArabic}
                    showLabel={true}
                  />
                }
              >
                {renderNextImage(validLiveUrl, altDraft || altText, liveFit, {
                  display: 'block',
                  transition: 'object-fit 0.2s ease',
                })}
              </ImageErrorBoundary>
            )
          }

          return (
            <EmptyImagePlaceholder
              className={className}
              style={{
                display: 'block',
                objectFit: liveFit,
              }}
              alt={altDraft || altText}
              isArabic={isArabic}
              showLabel={true}
            />
          )
        })()}

        {/* Camera / Edit Trigger Button — when editing, acts strictly as CANCEL without saving */}
        <button
          ref={buttonRef}
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (isEditing) {
              handleCancel()
            } else {
              setIsEditing(true)
            }
          }}
          data-editable-control="button"
          title={
            isEditing ? (isArabic ? 'إلغاء' : 'Cancel') : isArabic ? 'تعديل الصورة' : 'Edit image'
          }
          className={
            'absolute end-2 top-2 z-[2147483640] flex h-8 w-8 items-center justify-center rounded-full ' +
            'bg-primary text-primary-foreground shadow-xl ' +
            'transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer pointer-events-auto ' +
            (isEditing
              ? 'ring-2 ring-white ring-offset-2 ring-offset-primary shadow-primary/40'
              : 'opacity-90 hover:opacity-100')
          }
          style={{ zIndex: EDIT_BUTTON_Z_INDEX }}
          aria-label={
            isEditing ? (isArabic ? 'إلغاء' : 'Cancel') : isArabic ? 'تعديل الصورة' : 'Edit image'
          }
          aria-expanded={isEditing}
        >
          {isEditing ? (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          )}
        </button>
      </div>

      {popoverNode && typeof document !== 'undefined'
        ? createPortal(popoverNode, document.body)
        : popoverNode}
    </>
  )
}
