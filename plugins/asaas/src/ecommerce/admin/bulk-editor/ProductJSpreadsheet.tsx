'use client'

import React, { useEffect, useRef, useMemo, useCallback } from 'react'
import { Loader2 } from 'lucide-react'
import { getCurrencyMeta } from '../../../core/static/currencies'
import type { BulkMediaItem, SpreadsheetProductRow, CategoryOption } from './types'
import {
  buildJspreadsheetCurrencyMask,
  getColKeyToFieldMap,
  getComparePriceFieldForCurrency,
  getPriceFieldForCurrency,
  getRowPrimaryMedia,
  normalizeBulkCurrencyCode,
  resolveSpreadsheetCellField,
} from './types'
import { extractRefId } from '../../utils/variantVisibility'
import 'jspreadsheet-ce/dist/jspreadsheet.css'
import 'jsuites/dist/jsuites.css'

interface ProductJSpreadsheetProps {
  rows: SpreadsheetProductRow[]
  categories: CategoryOption[]
  selectedIds: string[]
  expandedProductIds: Set<string>
  visibleColumns: string[]
  activeCurrency?: string
  sessionSavedCells?: Record<string, Record<string, boolean>>
  resetScrollKey?: string | number
  onToggleExpand: (productId: string) => void
  onCellChange: (id: string, isVariant: boolean, field: string, value: any) => void
  onRevertRow: (id: string) => void
  onOpenImagePicker: (row: SpreadsheetProductRow, mode?: 'primary' | 'gallery') => void
  isLoading: boolean
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function decodeHtmlAttr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function normalizeUrlPath(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed)
      return `${parsed.pathname}${parsed.search}`
    }
  } catch {
    // ignore malformed URL
  }
  return trimmed
}

function buildMediaLookupByUrl(referenceRows: readonly SpreadsheetProductRow[]): Map<string, BulkMediaItem> {
  const map = new Map<string, BulkMediaItem>()
  const register = (media: BulkMediaItem | null | undefined) => {
    if (!media?.id) return
    for (const candidate of [media.thumbnailURL, media.url]) {
      if (typeof candidate === 'string' && candidate.trim()) {
        const trimmed = candidate.trim()
        if (!map.has(trimmed)) map.set(trimmed, media)
        const pathKey = normalizeUrlPath(trimmed)
        if (pathKey && !map.has(pathKey)) map.set(pathKey, media)
      }
    }
  }
  for (const r of referenceRows) {
    register(r.thumbnail)
    register(r.image)
    if (Array.isArray(r.gallery)) {
      for (const g of r.gallery) register(g)
    }
  }
  return map
}

export function renderPrimaryImageCellHtml(media: BulkMediaItem | null | undefined): string {
  const imgUrl = media?.thumbnailURL || media?.url || ''
  if (imgUrl && media?.id) {
    const escapedId = escapeHtmlAttr(media.id)
    const escapedUrl = escapeHtmlAttr(imgUrl)
    return `<div class="jss-image-cell" data-media-id="${escapedId}" data-media-url="${escapedUrl}" style="display:flex;align-items:center;justify-content:center;height:100%;user-select:none;"><img src="${escapedUrl}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;pointer-events:none;" /></div>`
  }
  return `<div class="jss-image-cell" data-media-id="" style="display:flex;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:11px;user-select:none;">No photo</div>`
}

export function renderGalleryCellHtml(gallery: readonly BulkMediaItem[] | null | undefined): string {
  const items = Array.isArray(gallery) ? gallery.filter((g) => Boolean(g?.id)) : []
  if (items.length === 0) {
    return `<div class="jss-gallery-cell" data-gallery-items="" style="display:flex;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:11px;user-select:none;">No gallery</div>`
  }
  const encoded = escapeHtmlAttr(
    encodeURIComponent(
      JSON.stringify(
        items.map((g) => ({
          id: g.id,
          url: g.thumbnailURL || g.url || `/api/product-media/${g.id}`,
        })),
      ),
    ),
  )
  const thumbsHtml = items
    .slice(0, 3)
    .map((g, idx) => {
      const thumbUrl = g.thumbnailURL || g.url || ''
      if (!thumbUrl) return ''
      return `<img src="${escapeHtmlAttr(thumbUrl)}" style="width:24px;height:24px;object-fit:cover;border-radius:5px;border:1.5px solid #ffffff;box-shadow:0 0 0 1px #cbd5e1;margin-left:${idx === 0 ? '0' : '-6px'};background:#f8fafc;pointer-events:none;" />`
    })
    .filter(Boolean)
    .join('')

  return `<div class="jss-gallery-cell" data-gallery-items="${encoded}" style="display:flex;align-items:center;justify-content:center;gap:4px;height:100%;user-select:none;"><div style="display:flex;align-items:center;">${thumbsHtml}</div><span style="font-size:11px;font-weight:600;color:#475569;padding:1px 5px;border-radius:999px;background:#f1f5f9;">${items.length}</span></div>`
}

/**
 * Parses a spreadsheet primary image cell value (after drag-fill, copy/paste, or clearing)
 * back into a normalized `BulkMediaItem` without losing the media relationship ID or
 * inventing invalid `'custom'` IDs.
 */
export function parseImageCellValue(
  newValue: unknown,
  referenceRows: readonly SpreadsheetProductRow[] = [],
): BulkMediaItem | null {
  if (!newValue) return null
  if (typeof newValue === 'object') {
    const id = extractRefId(newValue)
    if (!id || id === 'custom') return null
    const obj = newValue as Record<string, any>
    const url = obj.thumbnailURL || obj.url || `/api/product-media/${id}`
    return {
      id,
      url,
      thumbnailURL: url,
      ...(obj.alt ? { alt: obj.alt } : {}),
      ...(obj.filename ? { filename: obj.filename } : {}),
    }
  }
  if (typeof newValue !== 'string') return null

  const trimmed = newValue.trim()
  if (!trimmed || trimmed === '-' || /^no photo$/i.test(trimmed)) {
    return null
  }

  const idMatch = trimmed.match(/data-media-id\s*=\s*["']([^"']*)["']/i)
  const rawId = idMatch?.[1] ? decodeHtmlAttr(idMatch[1]).trim() : ''

  const dataUrlMatch = trimmed.match(/data-media-url\s*=\s*["']([^"']+)["']/i)
  const srcMatch = trimmed.match(/src\s*=\s*["']([^"']+)["']/i)
  const rawUrlCandidate = dataUrlMatch?.[1]
    ? decodeHtmlAttr(dataUrlMatch[1])
    : srcMatch?.[1]
      ? decodeHtmlAttr(srcMatch[1])
      : /^(https?:\/\/|\/)/.test(trimmed)
        ? trimmed
        : (trimmed.match(/(https?:\/\/[^\s"'<>]+)/i)?.[1] ?? '')

  const extractedUrl = rawUrlCandidate.trim()

  if (rawId && rawId !== 'custom') {
    const resolvedUrl = extractedUrl || `/api/product-media/${rawId}`
    return {
      id: rawId,
      url: resolvedUrl,
      thumbnailURL: resolvedUrl,
    }
  }

  if (extractedUrl) {
    const lookup = buildMediaLookupByUrl(referenceRows)
    const matched = lookup.get(extractedUrl) || lookup.get(normalizeUrlPath(extractedUrl))
    if (matched) {
      return {
        id: matched.id,
        url: matched.url || extractedUrl,
        thumbnailURL: matched.thumbnailURL || extractedUrl,
        ...(matched.alt ? { alt: matched.alt } : {}),
        ...(matched.filename ? { filename: matched.filename } : {}),
      }
    }

    const apiIdMatch = extractedUrl.match(/\/api\/product-media\/([^/?#]+)(?:$|\?)/i)
    if (apiIdMatch?.[1] && apiIdMatch[1] !== 'file' && apiIdMatch[1] !== 'custom') {
      return {
        id: apiIdMatch[1],
        url: extractedUrl,
        thumbnailURL: extractedUrl,
      }
    }
  }

  return null
}

/**
 * Parses a spreadsheet gallery cell value back into an ordered, deduplicated `BulkMediaItem[]`.
 */
export function parseGalleryCellValue(
  newValue: unknown,
  referenceRows: readonly SpreadsheetProductRow[] = [],
): BulkMediaItem[] {
  if (!newValue) return []
  if (Array.isArray(newValue)) {
    const seen = new Set<string>()
    const result: BulkMediaItem[] = []
    for (const entry of newValue) {
      const parsed = parseImageCellValue(entry, referenceRows)
      if (parsed && !seen.has(parsed.id)) {
        seen.add(parsed.id)
        result.push(parsed)
      }
    }
    return result
  }
  if (typeof newValue !== 'string') return []
  const trimmed = newValue.trim()
  if (!trimmed || trimmed === '-' || /^no gallery$/i.test(trimmed)) return []

  const attrMatch = trimmed.match(/data-gallery-items\s*=\s*["']([^"']*)["']/i)
  if (!attrMatch?.[1]) return []

  try {
    const parsedJson = JSON.parse(decodeURIComponent(decodeHtmlAttr(attrMatch[1])))
    if (!Array.isArray(parsedJson)) return []
    const seen = new Set<string>()
    const items: BulkMediaItem[] = []
    for (const entry of parsedJson) {
      const id = extractRefId(entry?.id)
      if (!id || id === 'custom' || seen.has(id)) continue
      seen.add(id)
      const url =
        typeof entry?.url === 'string' && entry.url.trim()
          ? entry.url.trim()
          : `/api/product-media/${id}`
      items.push({ id, url, thumbnailURL: url })
    }
    return items
  } catch {
    return []
  }
}

function areMatricesEqual(a: any[][] | null | undefined, b: any[][] | null | undefined): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.length !== b.length) return false
  for (let r = 0; r < a.length; r++) {
    const rowA = a[r]
    const rowB = b[r]
    if (!rowA || !rowB || rowA.length !== rowB.length) return false
    for (let c = 0; c < rowA.length; c++) {
      if (rowA[c] !== rowB[c]) return false
    }
  }
  return true
}

const ProductJSpreadsheetComponent: React.FC<ProductJSpreadsheetProps> = ({
  rows,
  categories,
  selectedIds: _selectedIds,
  expandedProductIds,
  visibleColumns,
  activeCurrency = 'USD',
  sessionSavedCells = {},
  resetScrollKey,
  onToggleExpand,
  onCellChange,
  onRevertRow: _onRevertRow,
  onOpenImagePicker,
  isLoading,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const spreadsheetInstanceRef = useRef<any>(null)
  const isUpdatingFromProps = useRef<boolean>(false)
  const isInternalEditRef = useRef<boolean>(false)
  const pendingSyncRef = useRef<number | null>(null)
  const lastToggledProductRef = useRef<{ productId: string; isExpanding: boolean } | null>(null)
  const expandedProductIdsRef = useRef<Set<string>>(expandedProductIds)
  expandedProductIdsRef.current = expandedProductIds
  const prevMatrixRef = useRef<any[][] | null>(null)
  const prevResetScrollKeyRef = useRef<string | number | undefined>(resetScrollKey)

  const getScrollState = useCallback(() => {
    if (!containerRef.current) return null
    const parent = containerRef.current.parentElement
    const jssContent = (containerRef.current.querySelector('.jss_content') ||
      containerRef.current.querySelector('.jexcel_content') ||
      containerRef.current.querySelector('.jss_container') ||
      containerRef.current.querySelector('.jexcel_container')) as HTMLElement | null

    return {
      parentTop: parent?.scrollTop ?? 0,
      parentLeft: parent?.scrollLeft ?? 0,
      jssTop: jssContent?.scrollTop ?? 0,
      jssLeft: jssContent?.scrollLeft ?? 0,
    }
  }, [])

  const restoreScrollState = useCallback(
    (state: { parentTop: number; parentLeft: number; jssTop: number; jssLeft: number } | null) => {
      if (!state || !containerRef.current) return
      const parent = containerRef.current.parentElement
      const jssContent = (containerRef.current.querySelector('.jss_content') ||
        containerRef.current.querySelector('.jexcel_content') ||
        containerRef.current.querySelector('.jss_container') ||
        containerRef.current.querySelector('.jexcel_container')) as HTMLElement | null

      const apply = () => {
        if (parent) {
          if (state.parentTop > 0) parent.scrollTop = state.parentTop
          if (state.parentLeft > 0) parent.scrollLeft = state.parentLeft
        }
        if (jssContent) {
          if (state.jssTop > 0) jssContent.scrollTop = state.jssTop
          if (state.jssLeft > 0) jssContent.scrollLeft = state.jssLeft
        }
      }

      apply()
      requestAnimationFrame(apply)
      setTimeout(apply, 25)
      setTimeout(apply, 60)
    },
    [],
  )

  const resetScrollToTop = useCallback(() => {
    if (!containerRef.current) return
    const targets = [
      containerRef.current.parentElement,
      containerRef.current.querySelector('.jss_content') as HTMLElement,
      containerRef.current.querySelector('.jexcel_content') as HTMLElement,
      containerRef.current.querySelector('.jss_container') as HTMLElement,
      containerRef.current.querySelector('.jexcel_container') as HTMLElement,
      containerRef.current,
    ].filter(Boolean) as HTMLElement[]

    const apply = () => {
      for (const el of targets) {
        el.scrollTop = 0
        el.scrollLeft = 0
      }
    }

    apply()
    requestAnimationFrame(apply)
    setTimeout(apply, 25)
    setTimeout(apply, 60)
  }, [])

  // Reset scroll to top immediately when a search or filter operation occurs
  useEffect(() => {
    if (prevResetScrollKeyRef.current !== resetScrollKey) {
      resetScrollToTop()
    }
  }, [resetScrollKey, resetScrollToTop])

  // Memoize visible rows calculation with O(N) Map lookup (avoids O(N^2) filter inside loop)
  const visibleRows = useMemo(() => {
    const variantsByParent = new Map<string, SpreadsheetProductRow[]>()
    for (const row of rows) {
      if (row.isVariant && row.productId) {
        let list = variantsByParent.get(row.productId)
        if (!list) {
          list = []
          variantsByParent.set(row.productId, list)
        }
        list.push(row)
      }
    }

    const result: SpreadsheetProductRow[] = []
    for (const row of rows) {
      if (!row.isVariant) {
        result.push(row)
        if (row.isParentWithVariants && expandedProductIds.has(row.id)) {
          const variants = variantsByParent.get(row.id)
          if (variants) {
            result.push(...variants)
          }
        }
      }
    }
    return result
  }, [rows, expandedProductIds])

  const resolvedCurrency = useMemo(
    () => normalizeBulkCurrencyCode(activeCurrency),
    [activeCurrency],
  )
  const currencyMeta = useMemo(() => getCurrencyMeta(resolvedCurrency), [resolvedCurrency])
  const currencySymbol = currencyMeta?.symbol || resolvedCurrency
  const currencyMask = useMemo(
    () => buildJspreadsheetCurrencyMask(resolvedCurrency),
    [resolvedCurrency],
  )
  const priceFieldKey = useMemo(
    () => getPriceFieldForCurrency(resolvedCurrency),
    [resolvedCurrency],
  )
  const compareFieldKey = useMemo(
    () => getComparePriceFieldForCurrency(resolvedCurrency),
    [resolvedCurrency],
  )
  const colKeyToFieldMap = useMemo(() => getColKeyToFieldMap(resolvedCurrency), [resolvedCurrency])

  // Define All Column Configs
  const columnConfigs: Record<string, any> = useMemo(
    () => ({
      title: {
        type: 'html',
        title: 'Product / Variation Title',
        width: 340,
        align: 'left',
      },
      image: {
        type: 'html',
        title: 'Image / Thumb',
        width: 92,
        align: 'center',
      },
      gallery: {
        type: 'html',
        title: 'Gallery',
        width: 120,
        align: 'center',
      },
      slug: {
        type: 'text',
        title: 'Slug / Option',
        width: 140,
        align: 'left',
      },
      price: {
        type: 'numeric',
        title: `Price (${currencySymbol})`,
        width: 115,
        mask: currencyMask,
        decimal: '.',
      },
      comparePrice: {
        type: 'numeric',
        title: `Compare (${currencySymbol})`,
        width: 115,
        mask: currencyMask,
        decimal: '.',
      },
      inventory: {
        type: 'numeric',
        title: 'Stock',
        width: 90,
      },
      status: {
        type: 'dropdown',
        title: 'Status',
        width: 120,
        source: [
          { id: 'published', name: 'Published' },
          { id: 'draft', name: 'Draft' },
        ],
      },
      category: {
        type: 'text',
        title: 'Categories',
        width: 190,
      },
      shipping: {
        type: 'dropdown',
        title: 'Shipping',
        width: 150,
        source: [
          { id: 'all', name: 'Standard (All)' },
          { id: 'custom', name: 'Specific Zones' },
          { id: 'digital', name: 'Digital / None' },
        ],
      },
    }),
    [currencyMask, currencySymbol],
  )

  // Active columns (Title is always included first)
  const activeCols = useMemo(
    () => ['title', ...visibleColumns.filter((c) => c !== 'title' && columnConfigs[c])],
    [visibleColumns, columnConfigs],
  )
  const activeJssColumns = useMemo(
    () => activeCols.map((c) => columnConfigs[c]),
    [activeCols, columnConfigs],
  )

  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const visibleRowsRef = useRef(visibleRows)
  visibleRowsRef.current = visibleRows

  const activeColsRef = useRef(activeCols)
  activeColsRef.current = activeCols

  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  const onCellChangeRef = useRef(onCellChange)
  onCellChangeRef.current = onCellChange

  const onOpenImagePickerRef = useRef(onOpenImagePicker)
  onOpenImagePickerRef.current = onOpenImagePicker

  const sessionSavedCellsRef = useRef(sessionSavedCells)
  sessionSavedCellsRef.current = sessionSavedCells

  const activeCurrencyRef = useRef(resolvedCurrency)
  activeCurrencyRef.current = resolvedCurrency

  const colKeyToFieldMapRef = useRef(colKeyToFieldMap)
  colKeyToFieldMapRef.current = colKeyToFieldMap

  // Build matrix according to active visible columns with in-table [+] / [-] toggle buttons
  const buildDataMatrix = useCallback(
    (items: SpreadsheetProductRow[]) => {
      return items.map((row) => {
        const primaryMedia = getRowPrimaryMedia(row)
        const categoryTitles = (row.categories || []).map((c) => c.title).join(', ')
        const isExpanded = expandedProductIds.has(row.id)
        const priceVal = row[priceFieldKey]
        const compareVal = row[compareFieldKey]

        return activeCols.map((colKey) => {
          switch (colKey) {
            case 'title':
              if (row.isVariant) {
                return `<div style="display:flex;align-items:center;padding-left:28px;gap:6px;padding:2px 0;font-weight:400;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;vertical-align:middle;display:inline-block;"><polyline points="15 10 20 15 15 20"></polyline><path d="M4 4v7a4 4 0 0 0 4 4h12"></path></svg><span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:4px;background:var(--theme-elevation-150,#f1f5f9);color:var(--theme-text,#334155);font-weight:400;font-size:13px;border:1px solid var(--theme-elevation-250,#cbd5e1);">${row.optionsTitle || row.title}</span></div>`
              }
              if (row.isParentWithVariants) {
                return `<div style="display:flex;align-items:center;gap:8px;font-weight:700;padding:2px 0;"><button type="button" data-toggle-product-id="${row.id}" class="jss-tree-toggle-btn" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;border:1.5px solid ${isExpanded ? '#2563eb' : '#64748b'};background:${isExpanded ? '#eff6ff' : '#ffffff'};color:${isExpanded ? '#1d4ed8' : '#334155'};font-size:14px;font-weight:800;cursor:pointer;padding:0;line-height:1;margin-right:2px;" title="${isExpanded ? 'Collapse variations' : 'Expand variations'}">${isExpanded ? '−' : '+'}</button><span style="font-size:14px;color:var(--theme-text,#0f172a);font-weight:700;">${row.title}</span><span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:5px;background:#dbeafe;color:#1d4ed8;margin-left:2px;">${row.variantsCount} vars</span></div>`
              }
              return `<div style="display:flex;align-items:center;gap:8px;font-weight:700;padding:2px 0;"><span style="display:inline-block;width:22px;text-align:center;color:#cbd5e1;font-size:14px;">•</span><span style="font-size:14px;color:var(--theme-text,#0f172a);font-weight:700;">${row.title}</span></div>`
            case 'image':
              return renderPrimaryImageCellHtml(primaryMedia)
            case 'gallery':
              return row.isVariant ? '-' : renderGalleryCellHtml(row.gallery)
            case 'slug':
              return row.isVariant ? row.optionsTitle || 'Variant' : row.slug
            case 'price':
              return typeof priceVal === 'number' ? priceVal : ''
            case 'comparePrice':
              return typeof compareVal === 'number' ? compareVal : ''
            case 'inventory':
              return row.inventory ?? -1
            case 'status':
              return row._status === 'published' ? 'published' : 'draft'
            case 'category':
              return row.isVariant ? '-' : categoryTitles
            case 'shipping':
              return row.isVariant ? '-' : row.shippingRule || 'all'
            default:
              return ''
          }
        })
      })
    },
    [expandedProductIds, activeCols, priceFieldKey, compareFieldKey],
  )

  // Synchronize CSS classes on Jspreadsheet DOM rows with requestAnimationFrame coalescing
  const syncRowClasses = useCallback(() => {
    if (pendingSyncRef.current !== null) return // Coalesce bursts within same frame
    pendingSyncRef.current = requestAnimationFrame(() => {
      pendingSyncRef.current = null
      if (!containerRef.current) return
      const trElements = containerRef.current.querySelectorAll(
        '.jss_worksheet > tbody > tr, .jexcel > tbody > tr, tbody > tr',
      )
      const currentVisibleRows = visibleRowsRef.current
      const currentActiveCols = activeColsRef.current
      const currentSessionSaved = sessionSavedCellsRef.current

      trElements.forEach((tr, index) => {
        const rowData = currentVisibleRows[index]
        if (!rowData) return

        const isNextRowParent =
          index === currentVisibleRows.length - 1 || !currentVisibleRows[index + 1]?.isVariant

        const isVariant = Boolean(rowData.isVariant)
        if (tr.classList.contains('jss-variant-row') !== isVariant) {
          tr.classList.toggle('jss-variant-row', isVariant)
          tr.classList.toggle('jss-parent-row', !isVariant)
        }
        tr.classList.toggle('jss-group-end', isNextRowParent)

        // Sync Cell Classes for unsaved and session-saved styling
        const tdElements = tr.querySelectorAll('td[data-x]')
        tdElements.forEach((td) => {
          const colAttr = td.getAttribute('data-x')
          if (colAttr == null) return
          const colIndex = parseInt(colAttr, 10)
          const colKey = currentActiveCols[colIndex]
          if (!colKey) return

          const fieldName = resolveSpreadsheetCellField(
            colKey,
            isVariant,
            activeCurrencyRef.current,
          )
          const isUnsaved = Boolean(rowData._dirtyFields && rowData._dirtyFields[fieldName])
          const isSessionSaved = Boolean(currentSessionSaved?.[rowData.id]?.[fieldName])
          const isVariantReadonly =
            (isVariant &&
              (colKey === 'slug' ||
                colKey === 'shipping' ||
                colKey === 'category' ||
                colKey === 'gallery')) ||
            (Boolean(rowData.isParentWithVariants) && colKey === 'inventory')

          td.classList.toggle('jss-cell-unsaved', isUnsaved)
          td.classList.toggle('jss-cell-session-saved', isSessionSaved)
          td.classList.toggle('jss-cell-readonly', isVariantReadonly)
          td.classList.toggle('readonly', isVariantReadonly)
        })
      })
    })
  }, [])

  // Parse and apply cell modifications safely using live refs (immune to stale React closures)
  const processCellChange = useCallback((colIndex: number, rowIndex: number, newValue: any) => {
    const currentVisibleRows = visibleRowsRef.current
    const currentActiveCols = activeColsRef.current
    const targetRow = currentVisibleRows[rowIndex]
    if (!targetRow) return

    const colKey = currentActiveCols[colIndex]
    if (!colKey) return

    // Guard: Variation rows cannot edit slug, shippingRule, categories, or product gallery,
    // and parent products with variations have read-only aggregated inventory.
    if (
      (targetRow.isVariant &&
        (colKey === 'slug' ||
          colKey === 'shipping' ||
          colKey === 'category' ||
          colKey === 'gallery')) ||
      (targetRow.isParentWithVariants && colKey === 'inventory')
    ) {
      return
    }

    let fieldName = ''
    let parsedValue: any = newValue

    if (colKey === 'title') {
      fieldName = 'title'
      parsedValue = String(newValue)
        .replace(/<[^>]*>?/gm, '')
        .replace(/^(\s*↳\s*)/, '')
        .replace(/^(\s*[+−•]\s*)/, '')
        .trim()
    } else if (colKey === 'image') {
      fieldName = resolveSpreadsheetCellField('image', targetRow.isVariant)
      parsedValue = parseImageCellValue(newValue, rowsRef.current)
      const currentMedia = getRowPrimaryMedia(targetRow)
      if ((currentMedia?.id || null) === (parsedValue?.id || null)) {
        return
      }
    } else if (colKey === 'gallery') {
      fieldName = 'gallery'
      parsedValue = parseGalleryCellValue(newValue, rowsRef.current)
      const currentIds = (targetRow.gallery || []).map((g) => g.id).join(',')
      const nextIds = (parsedValue as BulkMediaItem[]).map((g) => g.id).join(',')
      if (currentIds === nextIds) {
        return
      }
    } else if (colKey === 'slug') {
      fieldName = 'slug'
      parsedValue = String(newValue).trim()
    } else if (colKey === 'price') {
      fieldName = getPriceFieldForCurrency(activeCurrencyRef.current)
      const num = parseFloat(String(newValue).replace(/[^0-9.-]+/g, ''))
      parsedValue = isNaN(num) ? null : num
    } else if (colKey === 'comparePrice') {
      fieldName = getComparePriceFieldForCurrency(activeCurrencyRef.current)
      const num = parseFloat(String(newValue).replace(/[^0-9.-]+/g, ''))
      parsedValue = isNaN(num) ? null : num
    } else if (colKey === 'inventory') {
      fieldName = 'inventory'
      const num = parseInt(String(newValue), 10)
      parsedValue = isNaN(num) ? -1 : Math.max(-1, num)
    } else if (colKey === 'status') {
      fieldName = '_status'
      parsedValue = String(newValue).toLowerCase().includes('pub') ? 'published' : 'draft'
    } else if (colKey === 'category') {
      if (targetRow.isVariant) return
      fieldName = 'categories'
      const rawInput = String(newValue || '').trim()
      if (!rawInput || rawInput === '-' || rawInput.toLowerCase() === 'none') {
        parsedValue = []
      } else {
        const availableCategories = categoriesRef.current || []
        const parts = rawInput
          .split(',')
          .map((p) => p.trim().toLowerCase())
          .filter(Boolean)
        const matched: Array<{ id: string; title: string }> = []
        for (const part of parts) {
          const match = availableCategories.find(
            (c) =>
              c.title.toLowerCase() === part ||
              (c.slug && c.slug.toLowerCase() === part) ||
              c.id === part,
          )
          if (match) {
            matched.push({ id: match.id, title: match.title })
          }
        }
        parsedValue = matched
      }
    } else if (colKey === 'shipping') {
      fieldName = 'shippingRule'
      parsedValue = String(newValue).toLowerCase().includes('cust')
        ? 'custom'
        : String(newValue).toLowerCase().includes('dig')
          ? 'digital'
          : 'all'
    }

    if (fieldName && (targetRow as Record<string, any>)[fieldName] !== parsedValue) {
      isInternalEditRef.current = true
      // Instantly highlight cell as unsaved in DOM for zero-latency visual feedback
      if (containerRef.current) {
        const cellEl = containerRef.current.querySelector(
          `td[data-x="${colIndex}"][data-y="${rowIndex}"]`,
        )
        if (cellEl) {
          cellEl.classList.add('jss-cell-unsaved')
        }
      }
      onCellChangeRef.current(targetRow.id, targetRow.isVariant, fieldName, parsedValue)
    }
  }, [])

  const handleChanges = useCallback(
    (_worksheet: any, records: any[]) => {
      if (isUpdatingFromProps.current || !Array.isArray(records)) return

      for (const change of records) {
        const rowIndex = parseInt(change.y ?? change.row, 10)
        const colIndex = parseInt(change.x ?? change.col, 10)
        if (!isNaN(rowIndex) && !isNaN(colIndex)) {
          processCellChange(colIndex, rowIndex, change.value)
        }
      }

      syncRowClasses()
    },
    [processCellChange, syncRowClasses],
  )

  // Precise auto-scroll calculation taking into account all cases (top, middle, bottom, last product)
  const executeAutoScroll = () => {
    if (!lastToggledProductRef.current || !containerRef.current) return

    const { productId, isExpanding } = lastToggledProductRef.current
    lastToggledProductRef.current = null

    setTimeout(() => {
      if (!containerRef.current) return

      const scrollContainer =
        (containerRef.current.querySelector('.jss_content') as HTMLElement) ||
        (containerRef.current.querySelector('.jexcel_content') as HTMLElement) ||
        (containerRef.current.querySelector('.jss_container') as HTMLElement) ||
        (containerRef.current.querySelector('.jexcel_container') as HTMLElement) ||
        containerRef.current

      const toggleBtn = containerRef.current.querySelector(
        `button[data-toggle-product-id="${productId}"]`,
      )
      const parentTr = toggleBtn?.closest('tr') as HTMLElement | null
      if (!parentTr || !scrollContainer) return

      const parentRow = rows.find((r) => !r.isVariant && r.id === productId)
      const variantsCount = parentRow?.variantsCount || 0

      // Exact viewport geometry via getBoundingClientRect (immune to nesting and offsetParent quirks)
      const containerRect = scrollContainer.getBoundingClientRect()
      const trRect = parentTr.getBoundingClientRect()
      const currentRelativeTop = trRect.top - containerRect.top
      const currentScrollTop = scrollContainer.scrollTop

      if (isExpanding) {
        // When expanding:
        // If product has >= 3 variations, align root product near top of viewport (20px breathing room)
        // so all child variations flow down in plain view.
        if (variantsCount >= 3) {
          const targetScroll = currentScrollTop + currentRelativeTop - 20
          scrollContainer.scrollTo({
            top: Math.max(0, targetScroll),
            behavior: 'smooth',
          })
        } else {
          // If only 1 or 2 variations, center the parent in viewport
          const targetScroll =
            currentScrollTop + currentRelativeTop - (containerRect.height / 2 - trRect.height / 2)
          scrollContainer.scrollTo({
            top: Math.max(0, targetScroll),
            behavior: 'smooth',
          })
        }
      } else {
        // When collapsing:
        // Smoothly position the parent product directly at the vertical center of the viewport
        const targetScroll =
          currentScrollTop + currentRelativeTop - (containerRect.height / 2 - trRect.height / 2)
        scrollContainer.scrollTo({
          top: Math.max(0, targetScroll),
          behavior: 'smooth',
        })
      }
    }, 60)
  }

  // Initialize Jspreadsheet
  useEffect(() => {
    let isMounted = true

    const initSpreadsheet = async () => {
      if (!containerRef.current) return

      try {
        const jspreadsheetModule = await import('jspreadsheet-ce')
        const jspreadsheet = jspreadsheetModule.default || jspreadsheetModule

        if (!isMounted || !containerRef.current) return

        const savedScroll = getScrollState()

        // Clean up previous instance
        containerRef.current.innerHTML = ''

        const dataMatrix = buildDataMatrix(visibleRows)
        prevMatrixRef.current = dataMatrix

        const instance = jspreadsheet(containerRef.current, {
          worksheets: [
            {
              data: dataMatrix,
              columns: activeJssColumns,
              allowFill: true, // Excel drag handle for all cells including images!
              columnSorting: false, // Server-side sorting is used to preserve tree hierarchies & prevent row index desync
              allowInsertRow: false,
              allowManualInsertRow: false,
              allowDeleteRow: false,
              allowInsertColumn: false,
              allowManualInsertColumn: false,
              allowDeleteColumn: false,
              tableOverflow: true,
              tableHeight: '100%',
              tableWidth: '100%',
              onafterchanges: handleChanges,
            },
          ],
          onload: () => {
            syncRowClasses()
            restoreScrollState(savedScroll)
          },
          onafterchanges: handleChanges,
        })

        spreadsheetInstanceRef.current = instance
        syncRowClasses()
        restoreScrollState(savedScroll)
      } catch (err) {
        console.error('[ProductJSpreadsheet] Error initializing spreadsheet:', err)
      }
    }

    initSpreadsheet()

    return () => {
      isMounted = false
      if (pendingSyncRef.current !== null) {
        cancelAnimationFrame(pendingSyncRef.current)
        pendingSyncRef.current = null
      }
      if (spreadsheetInstanceRef.current) {
        try {
          if (Array.isArray(spreadsheetInstanceRef.current)) {
            spreadsheetInstanceRef.current.forEach((ws) => ws?.destroy?.())
          } else if (spreadsheetInstanceRef.current?.destroy) {
            spreadsheetInstanceRef.current.destroy()
          }
        } catch {
          // ignore
        }
      }
    }
  }, [visibleColumns, categories, resolvedCurrency])

  // Update data when visibleRows change without resetting instance
  useEffect(() => {
    if (!spreadsheetInstanceRef.current) return
    const dataMatrix = buildDataMatrix(visibleRows)

    if (isInternalEditRef.current) {
      isInternalEditRef.current = false
      prevMatrixRef.current = dataMatrix
      syncRowClasses()
      return
    }

    const isFilterOrSearchChange = prevResetScrollKeyRef.current !== resetScrollKey
    if (isFilterOrSearchChange) {
      prevResetScrollKeyRef.current = resetScrollKey
    }

    // If visible matrix data has not changed (e.g. after save where only dirty flags/sessionSavedCells changed),
    // skip destructive worksheet.setData() to preserve table DOM and scroll position!
    if (
      !isFilterOrSearchChange &&
      prevMatrixRef.current &&
      areMatricesEqual(prevMatrixRef.current, dataMatrix)
    ) {
      syncRowClasses()
      return
    }

    const scrollState = isFilterOrSearchChange ? null : getScrollState()
    isUpdatingFromProps.current = true
    try {
      const worksheet = Array.isArray(spreadsheetInstanceRef.current)
        ? spreadsheetInstanceRef.current[0]
        : spreadsheetInstanceRef.current?.worksheets?.[0] || spreadsheetInstanceRef.current

      if (worksheet && typeof worksheet.setData === 'function') {
        worksheet.setData(dataMatrix)
      }
      prevMatrixRef.current = dataMatrix
      syncRowClasses()

      if (isFilterOrSearchChange) {
        resetScrollToTop()
      } else if (lastToggledProductRef.current) {
        executeAutoScroll()
      } else {
        restoreScrollState(scrollState)
      }
    } catch {
      // ignore
    } finally {
      requestAnimationFrame(() => {
        isUpdatingFromProps.current = false
      })
    }
  }, [
    rows,
    expandedProductIds,
    visibleRows,
    resetScrollKey,
    buildDataMatrix,
    syncRowClasses,
    getScrollState,
    restoreScrollState,
    resetScrollToTop,
  ])

  // Synchronize unsaved & session-saved cell styles whenever sessionSavedCells, visibleColumns, or currency update
  useEffect(() => {
    syncRowClasses()
  }, [
    sessionSavedCells,
    visibleColumns,
    resolvedCurrency,
    syncRowClasses,
  ])

  // Native capture event listener for [+]/[−] variation tree toggle to bypass any spreadsheet event traps
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleNativeToggleClick = (e: MouseEvent) => {
      const toggleBtn = (e.target as HTMLElement).closest(
        '.jss-tree-toggle-btn',
      ) as HTMLElement | null
      if (toggleBtn) {
        e.preventDefault()
        e.stopPropagation()
        const productId = toggleBtn.getAttribute('data-toggle-product-id')
        if (productId) {
          const isCurrentlyExpanded = expandedProductIdsRef.current.has(productId)
          lastToggledProductRef.current = {
            productId,
            isExpanding: !isCurrentlyExpanded,
          }
          onToggleExpand(productId)
        }
      }
    }

    container.addEventListener('click', handleNativeToggleClick, true)
    return () => {
      container.removeEventListener('click', handleNativeToggleClick, true)
    }
  }, [onToggleExpand])

  // Handle in-table clicks: tree toggle [+] / [-] button fallback
  const handleContainerClick = (e: React.MouseEvent) => {
    const toggleBtn = (e.target as HTMLElement).closest(
      '.jss-tree-toggle-btn',
    ) as HTMLElement | null
    if (toggleBtn) {
      e.stopPropagation()
      const productId = toggleBtn.getAttribute('data-toggle-product-id')
      if (productId) {
        const isCurrentlyExpanded = expandedProductIdsRef.current.has(productId)
        lastToggledProductRef.current = {
          productId,
          isExpanding: !isCurrentlyExpanded,
        }
        onToggleExpand(productId)
      }
    }
  }

  // Open Image Picker on Double Click Only (allowing single click to select & drag)
  const handleContainerDoubleClick = (e: React.MouseEvent) => {
    const td = (e.target as HTMLElement).closest('td') as HTMLElement | null
    if (!td) return

    const colAttr = td.getAttribute('data-x')
    const rowAttr = td.getAttribute('data-y')
    if (colAttr != null && rowAttr != null) {
      const colIndex = parseInt(colAttr, 10)
      const rowIndex = parseInt(rowAttr, 10)

      const colKey = activeColsRef.current[colIndex]
      if (colKey === 'image') {
        const targetRow = visibleRowsRef.current[rowIndex]
        if (targetRow) {
          onOpenImagePickerRef.current(targetRow, 'primary')
        }
      } else if (colKey === 'gallery') {
        const targetRow = visibleRowsRef.current[rowIndex]
        if (targetRow && !targetRow.isVariant) {
          onOpenImagePickerRef.current(targetRow, 'gallery')
        }
      }
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
      }}
      onClick={handleContainerClick}
      onDoubleClick={handleContainerDoubleClick}
    >
      <style>{`
        /* ── Unsaved Modified Cells (Light Yellow Highlight) ── */
        .jss_worksheet > tbody > tr > td.jss-cell-unsaved,
        .jexcel > tbody > tr > td.jss-cell-unsaved,
        td.jss-cell-unsaved {
          background-color: #fef9c3 !important;
          color: #713f12 !important;
          box-shadow: inset 0 0 0 1px #fde047 !important;
        }
        .jss_worksheet > tbody > tr > td.jss-cell-unsaved.jss_selected,
        .jexcel > tbody > tr > td.jss-cell-unsaved.jexcel_selected,
        td.jss-cell-unsaved.jss_selected,
        td.jss-cell-unsaved.jexcel_selected {
          background-color: #fef08a !important;
        }
        [data-theme='dark'] .jss_worksheet > tbody > tr > td.jss-cell-unsaved,
        [data-theme='dark'] .jexcel > tbody > tr > td.jss-cell-unsaved,
        [data-theme='dark'] td.jss-cell-unsaved {
          background-color: #451a03 !important;
          color: #fef08a !important;
          box-shadow: inset 0 0 0 1px #92400e !important;
        }
        [data-theme='dark'] .jss_worksheet > tbody > tr > td.jss-cell-unsaved.jss_selected,
        [data-theme='dark'] .jexcel > tbody > tr > td.jss-cell-unsaved.jexcel_selected,
        [data-theme='dark'] td.jss-cell-unsaved.jss_selected,
        [data-theme='dark'] td.jss-cell-unsaved.jexcel_selected {
          background-color: #542204 !important;
        }

        /* ── Session-Saved Cells (Displayed in Bold + Green Dot) ── */
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved,
        .jexcel > tbody > tr > td.jss-cell-session-saved,
        td.jss-cell-session-saved,
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved *,
        .jexcel > tbody > tr > td.jss-cell-session-saved *,
        td.jss-cell-session-saved *,
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved span,
        .jexcel > tbody > tr > td.jss-cell-session-saved span,
        td.jss-cell-session-saved span,
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved div,
        .jexcel > tbody > tr > td.jss-cell-session-saved div,
        td.jss-cell-session-saved div {
          font-weight: 800 !important;
        }
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved,
        .jexcel > tbody > tr > td.jss-cell-session-saved,
        td.jss-cell-session-saved {
          position: relative !important;
        }
        .jss_worksheet > tbody > tr > td.jss-cell-session-saved::after,
        .jexcel > tbody > tr > td.jss-cell-session-saved::after,
        td.jss-cell-session-saved::after {
          content: '' !important;
          position: absolute !important;
          top: 3px !important;
          right: 3px !important;
          width: 6px !important;
          height: 6px !important;
          border-radius: 50% !important;
          background-color: #10b981 !important;
          opacity: 0.9 !important;
          pointer-events: none !important;
        }
        td.jss-cell-unsaved::after {
          display: none !important;
        }

        /* ── Non-bold Variation Rows ── */
        .jss_worksheet > tbody > tr.jss-variant-row > td,
        .jexcel > tbody > tr.jss-variant-row > td,
        tr.jss-variant-row > td {
          font-weight: 400 !important;
        }

        /* ── Read-only Variation Cells (Slug, Shipping, Category) ── */
        .jss_worksheet > tbody > tr > td.jss-cell-readonly,
        .jexcel > tbody > tr > td.jss-cell-readonly,
        td.jss-cell-readonly {
          pointer-events: none !important;
          opacity: 0.55 !important;
          background-color: var(--theme-elevation-100, #f8fafc) !important;
          cursor: not-allowed !important;
          user-select: none !important;
        }
        [data-theme='dark'] .jss_worksheet > tbody > tr > td.jss-cell-readonly,
        [data-theme='dark'] .jexcel > tbody > tr > td.jss-cell-readonly,
        [data-theme='dark'] td.jss-cell-readonly {
          background-color: var(--theme-elevation-100, #1e293b) !important;
          opacity: 0.45 !important;
        }
      `}</style>
      {/* Jspreadsheet Container */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          position: 'relative',
          background: 'var(--theme-elevation-0, #ffffff)',
        }}
      >
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(255, 255, 255, 0.75)',
              backdropFilter: 'blur(2px)',
              zIndex: 30,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                padding: '18px 28px',
                borderRadius: '14px',
                background: 'var(--theme-elevation-0, #ffffff)',
                border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '14px',
                fontWeight: '600',
              }}
            >
              <Loader2
                style={{ width: '22px', height: '22px' }}
                className="animate-spin text-blue-600"
              />
              <span>Loading spreadsheet grid...</span>
            </div>
          </div>
        )}

        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Spreadsheet Instructions Hint Footer */}
      <div
        style={{
          padding: '8px 20px',
          background: 'var(--theme-elevation-50, #f8fafc)',
          borderTop: '1px solid var(--theme-elevation-200, #e2e8f0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: 'var(--theme-elevation-600, #64748b)',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span
              style={{
                display: 'inline-block',
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: '#fef08a',
                border: '1px solid #eab308',
              }}
            />
            <span>
              <strong style={{ color: 'var(--theme-text, #0f172a)' }}>Yellow:</strong> Unsaved
              changes
            </span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span
              style={{
                display: 'inline-block',
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#10b981',
              }}
            />
            <span>
              <strong style={{ color: 'var(--theme-text, #0f172a)', fontWeight: 800 }}>
                Bold:
              </strong>{' '}
              Saved this session
            </span>
          </span>
          <span>
            • <strong>[+] / [−]:</strong> Variations
          </span>
          <span>
            • <strong>Drag-to-Fill:</strong> Copy cell values
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>
            Double-click or press{' '}
            <kbd
              style={{
                background: 'var(--theme-elevation-200, #e2e8f0)',
                color: 'var(--theme-text, #0f172a)',
                padding: '2px 5px',
                borderRadius: '4px',
              }}
            >
              Enter
            </kbd>{' '}
            to edit cells.
          </span>
        </div>
      </div>
    </div>
  )
}

export const ProductJSpreadsheet = React.memo(ProductJSpreadsheetComponent)
