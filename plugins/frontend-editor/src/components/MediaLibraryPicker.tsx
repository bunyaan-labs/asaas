'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { sanitizeImageUrl } from '../utils/media'

export interface MediaLibraryItem {
  id: string
  url: string | null
  thumbnailURL: string | null
  alt: string
  filename: string
  mimeType: string | null
  width: number | null
  height: number | null
}

interface MediaLibraryResponse {
  success: boolean
  collection?: string
  docs?: MediaLibraryItem[]
  totalDocs?: number
  page?: number
  totalPages?: number
  hasNextPage?: boolean
  error?: string
}

export interface MediaLibraryPickerProps {
  pageId: string | number
  blockId: string
  field: string
  collection?: string
  locale?: string
  selectedMediaId?: string | null
  isArabic: boolean
  onSelect: (item: MediaLibraryItem, resolvedCollection: string) => void
}

const PAGE_LIMIT = 16
const SEARCH_DEBOUNCE_MS = 250

export const MediaLibraryPicker: React.FC<MediaLibraryPickerProps> = ({
  pageId,
  blockId,
  field,
  collection,
  locale,
  selectedMediaId,
  isArabic,
  onSelect,
}) => {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<MediaLibraryItem[]>([])
  const [resolvedCollection, setResolvedCollection] = useState<string>(collection || '')
  const [totalPages, setTotalPages] = useState(1)
  const [totalDocs, setTotalDocs] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput])

  const fetchItems = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        pageId: String(pageId),
        blockId,
        field,
        page: String(page),
        limit: String(PAGE_LIMIT),
      })
      if (collection) params.set('collection', collection)
      if (locale) params.set('locale', locale)
      if (debouncedQuery) params.set('q', debouncedQuery)

      const res = await fetch(`/api/inline-edit-image?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })

      const data: MediaLibraryResponse = await res.json().catch(() => ({
        success: false,
        error: `HTTP ${res.status}`,
      }))

      if (controller.signal.aborted) return

      if (!res.ok || !data.success) {
        throw new Error(
          data.error ||
            (isArabic ? 'تعذر تحميل الصور من الخادم' : 'Failed to load images from server'),
        )
      }

      setItems(Array.isArray(data.docs) ? data.docs : [])
      setResolvedCollection(data.collection || collection || '')
      setTotalPages(Math.max(1, data.totalPages ?? 1))
      setTotalDocs(data.totalDocs ?? 0)
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(
        err instanceof Error
          ? err.message
          : isArabic
            ? 'تعذر تحميل الصور من الخادم'
            : 'Failed to load images from server',
      )
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [pageId, blockId, field, collection, locale, page, debouncedQuery, isArabic])

  useEffect(() => {
    void fetchItems()
    return () => {
      abortRef.current?.abort()
    }
  }, [fetchItems, reloadNonce])

  return (
    <div
      data-testid="media-library-picker"
      style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}
    >
      {/* Collection badge + total count */}
      <div
        className="text-muted-foreground"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '11px',
          lineHeight: '1.3',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {resolvedCollection
            ? isArabic
              ? `المجموعة: ${resolvedCollection}`
              : `Collection: ${resolvedCollection}`
            : isArabic
              ? 'مكتبة الصور'
              : 'Media library'}
        </span>
        {!loading && !error && (
          <span style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
            {isArabic ? `${totalDocs} صورة` : `${totalDocs} images`}
          </span>
        )}
      </div>

      {/* Search input */}
      <div style={{ position: 'relative' }}>
        <svg
          className="text-muted-foreground"
          style={{
            position: 'absolute',
            top: '50%',
            transform: 'translateY(-50%)',
            insetInlineStart: '9px',
            width: '13px',
            height: '13px',
            pointerEvents: 'none',
          }}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
          />
        </svg>
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={isArabic ? 'ابحث باسم الملف أو النص البديل…' : 'Search by filename or alt…'}
          aria-label={isArabic ? 'البحث في مكتبة الصور' : 'Search media library'}
          className="rounded-lg border border-border bg-background text-foreground outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          style={{
            width: '100%',
            height: '32px',
            fontSize: '12px',
            paddingBlock: '4px',
            paddingInlineStart: '28px',
            paddingInlineEnd: '10px',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Loading state */}
      {loading && (
        <div
          className="text-muted-foreground"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '136px',
          }}
        >
          <svg
            className="h-5 w-5 animate-spin"
            style={{ width: '20px', height: '20px' }}
            fill="none"
            viewBox="0 0 24 24"
            aria-label={isArabic ? 'جارٍ التحميل…' : 'Loading…'}
          >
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
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div
          className="rounded-lg border border-red-200 bg-red-50/80 text-red-700"
          style={{
            padding: '8px 10px',
            fontSize: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <p style={{ margin: 0 }}>{error}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            style={{
              alignSelf: 'flex-start',
              fontWeight: 600,
              textDecoration: 'underline',
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              padding: 0,
              cursor: 'pointer',
            }}
          >
            {isArabic ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && items.length === 0 && (
        <div
          className="rounded-xl border border-dashed border-border text-muted-foreground"
          style={{
            padding: '24px 12px',
            textAlign: 'center',
            fontSize: '12px',
          }}
        >
          {isArabic ? 'لم يتم العثور على صور' : 'No images found'}
        </div>
      )}

      {/* Compact 4-column thumbnail grid (explicit inline sizes prevent overflow even without Tailwind scan) */}
      {!loading && !error && items.length > 0 && (
        <div
          role="listbox"
          aria-label={isArabic ? 'صور الخادم' : 'Server images'}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
            maxHeight: '206px',
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: '2px',
            alignContent: 'start',
          }}
        >
          {items.map((item) => {
            const thumb = sanitizeImageUrl(item.thumbnailURL || item.url)
            const isSelected = Boolean(selectedMediaId && String(selectedMediaId) === item.id)
            const label = item.alt || item.filename || item.id

            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`media-library-item-${item.id}`}
                title={label}
                onClick={() => onSelect(item, resolvedCollection)}
                className="group bg-muted focus:outline-none"
                style={{
                  position: 'relative',
                  display: 'block',
                  width: '100%',
                  height: '62px',
                  padding: 0,
                  overflow: 'hidden',
                  borderRadius: '7px',
                  border: isSelected ? '2px solid #3b82f6' : '1px solid var(--border, #cbd5e1)',
                  boxShadow: isSelected ? '0 0 0 2px rgba(59, 130, 246, 0.25)' : 'none',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={label}
                    loading="lazy"
                    style={{
                      display: 'block',
                      width: '100%',
                      height: '100%',
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <span
                    className="text-muted-foreground"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '100%',
                      height: '100%',
                      padding: '0 4px',
                      fontSize: '10px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.filename || '—'}
                  </span>
                )}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '3px',
                      insetInlineEnd: '3px',
                      width: '16px',
                      height: '16px',
                      borderRadius: '9999px',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
                    }}
                  >
                    <svg
                      style={{ width: '10px', height: '10px' }}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={3}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            paddingTop: '2px',
            fontSize: '11px',
          }}
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-md border border-border text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{ padding: '3px 8px', fontSize: '11px', fontWeight: 500 }}
          >
            {isArabic ? 'السابق' : 'Prev'}
          </button>
          <span className="text-muted-foreground" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-md border border-border text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{ padding: '3px 8px', fontSize: '11px', fontWeight: 500 }}
          >
            {isArabic ? 'التالي' : 'Next'}
          </button>
        </div>
      )}
    </div>
  )
}
