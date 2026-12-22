'use client'

/**
 * EditableBackground
 *
 * A container component (renders any HTML element) that doubles as an inline
 * background-image editor for admin/editor users when edit mode is active.
 *
 * The parent supplies a `buildStyle` factory function that maps the current
 * media URL → full CSS style object. This keeps gradient computations, overlay
 * tints, and other background logic inside the parent block — the component
 * only swaps the URL and re-invokes the factory.
 *
 * Live in-page editing: as the user changes variant, fit, or picks a new photo,
 * the section background updates in real-time on the page before saving.
 */

import React, { useState, useRef, useCallback, useEffect, type ElementType } from 'react'
import { createPortal } from 'react-dom'
import type { PageMedia } from '../types'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useLocale, detectClientLocale } from '../utils/useLocale'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { resolveMediaUrl } from '../utils/media'
import { useRouter } from 'next/navigation'
import { EDIT_BUTTON_Z_INDEX, POPOVER_Z_INDEX } from '../utils/constants'
import { getCsrfHeaders } from '../utils/csrfClient'
import { MediaLibraryPicker, type MediaLibraryItem } from './MediaLibraryPicker'

// ─── Types ───────────────────────────────────────────────────────────────────

interface EditableConfig {
  /** ID of the Page document */
  pageId: string | number
  /** ID of the block inside page.layout[] */
  blockId: string
  /** Upload field name on the block (e.g. 'backgroundImage') */
  field: string
  /** Field name for the background variant, if any (e.g. 'variant') */
  variantField?: string
  /** Field name for the background image fit, if any (e.g. 'backgroundImageFit') */
  fitField?: string
  /** Locale code. If omitted, defaults to active website locale. */
  locale?: string
  /** Target upload collection (e.g. 'page-media') */
  collection?: string
}

export interface EditableBackgroundProps {
  /** The Payload group field value — or PageMedia/string */
  src: any
  /** The current background variant (e.g. 'simple', 'gradient', 'image') */
  variant?: string
  /** Editable config — when provided, inline upload controls appear for editors */
  editable?: EditableConfig
  /** The HTML element to render as (default: 'section') */
  as?: ElementType
  className?: string
  dir?: string
  id?: string
  children?: React.ReactNode
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resolveUrl(src: PageMedia | string | null | undefined): string | null {
  return resolveMediaUrl(src as any)
}

// ─── Component ───────────────────────────────────────────────────────────────

export const EditableBackground: React.FC<EditableBackgroundProps> = ({
  src,
  variant = 'simple',
  editable,
  as: Tag = 'section',
  className = '',
  dir,
  id,
  children,
}) => {
  const { canEdit, editModeActive, locale: contextLocale } = useFrontendEdit()
  const { locale: activeLocale } = useLocale(editable?.locale || contextLocale)
  const effectiveLocale = editable?.locale || contextLocale || activeLocale || 'en'
  const isArabic = isRtlLocale(effectiveLocale)
  const router = useRouter()
  const primary = 'var(--primary, #3b82f6)'
  const accent = 'var(--accent, #8b5cf6)'

  const buildStyle = useCallback(
    (url: string | null, varDraft: string, fitDraft: string): React.CSSProperties => {
      if (varDraft === 'image' && url) {
        const mappedFit = fitDraft === 'fill' ? '100% 100%' : fitDraft
        return {
          backgroundImage: `linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0.55)), url(${url})`,
          backgroundSize: mappedFit,
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      }
      if (varDraft === 'gradient') {
        return { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
      }
      return { backgroundColor: primary }
    },
    [primary, accent],
  )

  const actualSrc = src && typeof src === 'object' && 'image' in src ? (src as any).image : src
  const actualFit = src && typeof src === 'object' && 'fit' in src ? (src as any).fit : 'cover'

  const initialUrl = resolveUrl(actualSrc)
  const mediaId = actualSrc && typeof actualSrc === 'object' ? (actualSrc as PageMedia).id : null
  const currentAlt =
    actualSrc && typeof actualSrc === 'object' ? (actualSrc as PageMedia).alt || '' : ''

  const [displayUrl, setDisplayUrl] = useState<string | null>(initialUrl)
  const [displayVariant, setDisplayVariant] = useState(variant)
  const [displayFit, setDisplayFit] = useState(actualFit)

  const [computedStyle, setComputedStyle] = useState<React.CSSProperties>(() =>
    buildStyle(initialUrl, variant, actualFit),
  )

  const [isEditing, setIsEditing] = useState(false)
  const [sourceTab, setSourceTab] = useState<'upload' | 'library'>('upload')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedExistingMedia, setSelectedExistingMedia] = useState<MediaLibraryItem | null>(null)
  const [resolvedMediaCollection, setResolvedMediaCollection] = useState<string>(
    editable?.collection || '',
  )
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [altDraft, setAltDraft] = useState(currentAlt)
  const [variantDraft, setVariantDraft] = useState(variant)
  const [fitDraft, setFitDraft] = useState(actualFit)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number
    left: number
    placement: 'bottom' | 'top'
  } | null>(null)

  const containerRef = useRef<HTMLElement>(null)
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

  const isGroup = Boolean(
    src &&
    typeof src === 'object' &&
    'image' in src &&
    !('url' in src || 'filename' in src || 'mimeType' in src || 'id' in src),
  )

  const effectiveUploadField = editable?.field.endsWith('.image')
    ? editable.field
    : isGroup
      ? `${editable?.field}.image`
      : (editable?.field ?? '')

  const effectiveFitField =
    editable?.fitField || (isGroup && editable ? `${editable.field}.fit` : undefined)

  // Sync with incoming props unless we just saved (optimistic update protection)
  useEffect(() => {
    if (justSaved.current) {
      justSaved.current = false
      return
    }
    const url = resolveUrl(actualSrc)
    setDisplayUrl(url)
    setDisplayVariant(variant)
    setDisplayFit(actualFit)
    setVariantDraft(variant)
    setFitDraft(actualFit)
    setAltDraft(currentAlt)
    setComputedStyle(buildStyle(url, variant, actualFit))
  }, [actualSrc, variant, actualFit, buildStyle, currentAlt])

  // Revoke object URLs to prevent memory leaks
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
    const fallbackHeight = sourceTab === 'library' && variantDraft === 'image' ? 620 : 380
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
  }, [isArabic, sourceTab, variantDraft])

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
    if (file) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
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
    },
    [previewUrl],
  )

  const handleCancel = useCallback(() => {
    setIsEditing(false)
    setSourceTab('upload')
    setSelectedFile(null)
    setSelectedExistingMedia(null)
    setPreviewUrl(null)
    setError(null)
    setAltDraft(currentAlt)
    setVariantDraft(displayVariant)
    setFitDraft(displayFit)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [currentAlt, displayVariant, displayFit])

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
    if (!editable) return

    const currentMediaIdStr = mediaId != null ? String(mediaId) : ''
    const hasExistingSelection = Boolean(
      selectedExistingMedia && selectedExistingMedia.id !== currentMediaIdStr,
    )
    const fitChanged = fitDraft !== displayFit
    const variantChanged = variantDraft !== displayVariant
    const altChanged = selectedExistingMedia
      ? altDraft !== (selectedExistingMedia.alt ?? '')
      : altDraft !== currentAlt

    const hasChanges =
      !!selectedFile || hasExistingSelection || fitChanged || variantChanged || altChanged
    if (!hasChanges) {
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
        editable?.locale || contextLocale || activeLocale || detectClientLocale() || 'en'
      if (selectedFile || (hasExistingSelection && selectedExistingMedia)) {
        // Upload new file OR link an existing server media document + metadata
        const form = new FormData()
        if (selectedFile) {
          form.append('file', selectedFile)
          form.append('alt', altDraft || selectedFile.name)
        } else if (selectedExistingMedia) {
          form.append('mediaId', selectedExistingMedia.id)
        }
        form.append('pageId', String(editable.pageId))
        form.append('blockId', editable.blockId)
        form.append('field', effectiveUploadField)
        form.append('locale', targetSaveLocale)
        if (editable.collection) {
          form.append('collection', editable.collection)
        }
        if (effectiveFitField) {
          form.append('fitField', effectiveFitField)
          form.append('fitValue', fitDraft)
        }
        if (editable.variantField) {
          form.append('variantField', editable.variantField)
          form.append('variantValue', variantDraft)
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

        const targetCol =
          returnedCol || resolvedMediaCollection || editable.collection || 'page-media'
        if (!selectedFile && selectedExistingMedia && altChanged) {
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
        setDisplayVariant(variantDraft)
        setDisplayFit(fitDraft)
        setComputedStyle(buildStyle(media.url, variantDraft, fitDraft))
        setIsEditing(false)
        setSourceTab('upload')
        setSelectedFile(null)
        setSelectedExistingMedia(null)
        setPreviewUrl(null)
      } else {
        // Metadata only
        const tasks: Promise<Response>[] = []
        const csrfHeaders = getCsrfHeaders()

        if (variantChanged && editable.variantField) {
          tasks.push(
            fetch('/api/inline-edit', {
              method: 'POST',
              credentials: 'include',
              signal,
              headers: { 'Content-Type': 'application/json', ...csrfHeaders },
              body: JSON.stringify({
                pageId: String(editable.pageId),
                blockId: editable.blockId,
                field: editable.variantField,
                value: variantDraft,
                locale: targetSaveLocale,
              }),
            }),
          )
        }

        if (fitChanged && effectiveFitField) {
          tasks.push(
            fetch('/api/inline-edit', {
              method: 'POST',
              credentials: 'include',
              signal,
              headers: { 'Content-Type': 'application/json', ...csrfHeaders },
              body: JSON.stringify({
                pageId: String(editable.pageId),
                blockId: editable.blockId,
                field: effectiveFitField,
                value: fitDraft,
                locale: targetSaveLocale,
              }),
            }),
          )
        }

        if (altChanged && mediaId) {
          const col = editable.collection || 'page-media'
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
        setDisplayVariant(variantDraft)
        setDisplayFit(fitDraft)
        setComputedStyle(buildStyle(displayUrl, variantDraft, fitDraft))
        setIsEditing(false)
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
    altDraft,
    variantDraft,
    displayVariant,
    fitDraft,
    displayFit,
    displayUrl,
    currentAlt,
    mediaId,
    editable,
    effectiveUploadField,
    effectiveFitField,
    contextLocale,
    activeLocale,
    buildStyle,
    router,
  ])

  const isEditable = Boolean(editable && canEdit && editModeActive)

  const currentMediaIdStr = mediaId != null ? String(mediaId) : ''
  const hasExistingSelection = Boolean(
    selectedExistingMedia && selectedExistingMedia.id !== currentMediaIdStr,
  )
  const altHasChanged = selectedExistingMedia
    ? altDraft !== (selectedExistingMedia.alt ?? '')
    : altDraft !== currentAlt

  // Live background computed style during in-place editing
  const liveStyle =
    isEditable && isEditing
      ? buildStyle(previewUrl || selectedExistingMedia?.url || displayUrl, variantDraft, fitDraft)
      : computedStyle

  // ── Inplace Floating Popover ─────────────────────────────────────────────
  const popoverNode =
    isEditable && isEditing && popoverCoords ? (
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
        aria-label={isArabic ? 'إعدادات الخلفية' : 'Background Settings'}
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
            <span>{isArabic ? 'تعديل الخلفية (معاينة حية)' : 'Edit Background (Live)'}</span>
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
          {/* Variant Type */}
          {editable?.variantField && (
            <div>
              <label className="block text-[11px] font-semibold text-muted-foreground mb-1.5">
                {isArabic ? 'نوع الخلفية' : 'Background Type'}
              </label>
              <select
                value={variantDraft}
                onChange={(e) => setVariantDraft(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
              >
                <option value="simple">
                  {isArabic ? 'لون موحد (Solid Color)' : 'Solid Color'}
                </option>
                <option value="gradient">{isArabic ? 'تدرج لوني (Gradient)' : 'Gradient'}</option>
                <option value="image">
                  {isArabic ? 'صورة / فيديو (Image / Video)' : 'Image / Video'}
                </option>
              </select>
            </div>
          )}

          {variantDraft === 'image' && (
            <>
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
                  data-testid="bg-tab-upload"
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
                  data-testid="bg-tab-library"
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
                    {isArabic ? 'صورة الخلفية' : 'Background Image'}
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
                editable && (
                  <MediaLibraryPicker
                    pageId={editable.pageId}
                    blockId={editable.blockId}
                    field={effectiveUploadField}
                    collection={editable.collection}
                    locale={effectiveLocale}
                    selectedMediaId={selectedExistingMedia?.id || currentMediaIdStr || null}
                    isArabic={isArabic}
                    onSelect={handleSelectExistingMedia}
                  />
                )
              )}

              {/* Alt text */}
              <div>
                <label
                  htmlFor="popover-bg-alt"
                  className="block text-[11px] font-semibold text-muted-foreground mb-1.5"
                >
                  {isArabic ? 'النص البديل (Alt)' : 'Alt Text'}
                </label>
                <input
                  id="popover-bg-alt"
                  type="text"
                  value={altDraft}
                  onChange={(e) => setAltDraft(e.target.value)}
                  placeholder={isArabic ? 'وصف صورة الخلفية…' : 'Describe background image…'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>

              {/* Fit (Cover, Fit, Contain) */}
              <div>
                <label
                  htmlFor="popover-bg-fit"
                  className="block text-[11px] font-semibold text-muted-foreground mb-1.5"
                >
                  {isArabic
                    ? 'موضع وملاءمة الصورة (Cover, Fit, Contain)'
                    : 'Image Position / Fit (Cover, Contain, Fill)'}
                </label>
                <select
                  id="popover-bg-fit"
                  value={fitDraft}
                  onChange={(e) => setFitDraft(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
                >
                  <option value="cover">
                    {isArabic ? 'تغطية (Cover — ملء كامل)' : 'Cover (fill container)'}
                  </option>
                  <option value="contain">
                    {isArabic
                      ? 'احتواء (Fit / Contain — احتواء كامل)'
                      : 'Fit / Contain (fit entirely)'}
                  </option>
                  <option value="fill">
                    {isArabic ? 'تمديد (Fill — تمديد 100%)' : 'Fill (stretch 100%)'}
                  </option>
                </select>
              </div>
            </>
          )}

          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2 border-t border-border/70">
            <button
              type="button"
              onClick={handleSave}
              disabled={
                loading ||
                (!selectedFile &&
                  !hasExistingSelection &&
                  variantDraft === displayVariant &&
                  fitDraft === displayFit &&
                  !altHasChanged)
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
                {loading
                  ? isArabic
                    ? 'جارٍ الحفظ…'
                    : 'Saving…'
                  : isArabic
                    ? 'حفظ الخلفية'
                    : 'Save background'}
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

  // ── Render: keep a stable <Tag> root so toggling edit mode never remounts children ──
  return (
    <>
      <Tag
        ref={containerRef}
        className={className}
        {...(isEditable ? { 'data-editable': 'background' } : {})}
        style={
          isEditable
            ? {
                ...liveStyle,
                outline: isEditing ? '2px solid #3b82f6' : '2px dashed #3b82f6',
                outlineOffset: '2px',
                position: 'relative' as const,
                overflow: 'visible',
                transition: 'background-image 0.2s ease, background-color 0.2s ease',
              }
            : computedStyle
        }
        dir={dir}
        id={id}
      >
        {children}

        {/* ── Camera button (edit mode) ──────────────────────────────────── */}
        {isEditable ? (
          <button
            ref={buttonRef}
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setIsEditing((prev) => !prev)
            }}
            data-editable-control="button"
            title={isArabic ? 'تغيير صورة الخلفية' : 'Change background image'}
            className={
              'absolute end-4 top-4 z-[2147483640] flex h-10 w-10 items-center justify-center rounded-full ' +
              'bg-primary text-primary-foreground shadow-xl ' +
              'transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer pointer-events-auto ' +
              (isEditing
                ? 'ring-2 ring-white ring-offset-2 ring-offset-primary shadow-primary/40'
                : 'opacity-90 hover:opacity-100')
            }
            style={{ zIndex: EDIT_BUTTON_Z_INDEX }}
            aria-label={isArabic ? 'تغيير صورة الخلفية' : 'Change background image'}
            aria-expanded={isEditing}
          >
            {isEditing ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            )}
          </button>
        ) : null}
      </Tag>

      {isEditable && popoverNode
        ? typeof document !== 'undefined'
          ? createPortal(popoverNode, document.body)
          : popoverNode
        : null}
    </>
  )
}
