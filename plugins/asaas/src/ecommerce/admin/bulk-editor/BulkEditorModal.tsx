'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useNav } from '@payloadcms/ui'
import { X, Save, RotateCcw, CheckCircle2, AlertCircle, Loader2, Table2 } from 'lucide-react'
import { asaasEcommerceCurrencies } from '../../../core/static/currencies'
import { useAdminStoreCurrency } from '../../../core/admin/useAdminStoreCurrency'
import type {
  SpreadsheetProductRow,
  BulkCurrencyFields,
  BulkFilterState,
  BulkMediaItem,
  CategoryOption,
} from './types'
import { normalizeBulkCurrencyCode, sortVariantsSystematically } from './types'
import {
  getBulkProductsAction,
  getBulkProductCategoriesAction,
  executeBulkUpdateProductsAction,
} from '../../actions/bulkProducts.action'
import { BulkEditorToolbar, ALL_SPREADSHEET_COLUMNS } from './BulkEditorToolbar'
import { ProductJSpreadsheet } from './ProductJSpreadsheet'
import { SaveConfirmDialog } from './dialogs/SaveConfirmDialog'
import { UnsavedChangesGuardDialog } from './dialogs/UnsavedChangesGuardDialog'
import { DiscardConfirmDialog } from './dialogs/DiscardConfirmDialog'
import { ImagePickerModal } from './dialogs/ImagePickerModal'

export interface BulkEditorCloseMeta {
  hasSavedChanges: boolean
  savedParentProduct: boolean
}

export interface BulkEditorModalProps {
  isOpen: boolean
  onClose: (meta?: BulkEditorCloseMeta) => void
  initialProductId?: string | null
  initialProductTitle?: string | null
  /** Defaults to `true` (Products list view). Pass `false` when embedded on a Product doc page. */
  reloadOnSaveClose?: boolean
}

function buildDefaultFilters(productId?: string | null): BulkFilterState {
  const cleanId =
    productId !== undefined && productId !== null && String(productId).trim()
      ? String(productId).trim()
      : undefined
  return {
    search: '',
    categoryId: 'all',
    status: 'all',
    stockStatus: 'all',
    sort: '-createdAt',
    page: 1,
    limit: 20,
    ...(cleanId ? { productId: cleanId } : {}),
  }
}

function cloneMediaItem(media: BulkMediaItem | null | undefined): BulkMediaItem | null {
  if (!media?.id) return null
  return {
    id: media.id,
    url: media.url,
    thumbnailURL: media.thumbnailURL,
    alt: media.alt,
    filename: media.filename,
  }
}

function snapshotRow(row: Partial<SpreadsheetProductRow>): Record<string, any> {
  const isVariant = Boolean(row.isVariant)
  const snap: Record<string, any> = {
    title: row.title,
    slug: row.slug,
    inventory: row.inventory,
    _status: row._status,
    categories: (row.categories || [])
      .map((c: any) => (typeof c === 'object' && c ? c.id : c))
      .sort(),
    // Preserve exact collection schema: variants only have `image`; parent products have `thumbnail` + `gallery`.
    ...(isVariant
      ? { image: cloneMediaItem(row.image) }
      : {
          thumbnail: cloneMediaItem(row.thumbnail),
          gallery: (row.gallery || [])
            .map((g) => cloneMediaItem(g))
            .filter((g): g is BulkMediaItem => Boolean(g)),
        }),
    shippingRule: row.shippingRule,
  }

  for (const key of Object.keys(row)) {
    if (
      (key.startsWith('priceIn') && !key.endsWith('Enabled')) ||
      key.startsWith('compareAtPriceIn')
    ) {
      snap[key] = (row as Record<string, any>)[key] ?? null
    }
  }

  return snap
}

const BulkEditorModalComponent: React.FC<BulkEditorModalProps> = ({
  isOpen,
  onClose,
  initialProductId = null,
  initialProductTitle = null,
  reloadOnSaveClose = true,
}) => {
  let navOpen = false
  let setNavOpen: ((val: boolean) => void) | null = null

  try {
    const nav = useNav()
    navOpen = nav.navOpen
    setNavOpen = nav.setNavOpen
  } catch {
    // NavContext fallback if rendered outside NavProvider
  }

  const originalNavOpenRef = useRef<boolean | null>(null)

  // Toggle admin side menu minimized on open, restore on close
  useEffect(() => {
    if (isOpen) {
      originalNavOpenRef.current = navOpen
      if (navOpen && setNavOpen) {
        setNavOpen(false)
      }
    } else {
      if (originalNavOpenRef.current === true && setNavOpen) {
        setNavOpen(true)
      }
      originalNavOpenRef.current = null
    }

    return () => {
      if (originalNavOpenRef.current === true && setNavOpen) {
        setNavOpen(true)
      }
    }
  }, [isOpen])

  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [_hasSavedChangesSession, setHasSavedChangesSession] = useState(false)
  const hasSavedChangesRef = useRef(false)
  const hasSavedParentProductRef = useRef(false)
  // Track cells that were edited and saved within the current session (displayed in bold)
  const [sessionSavedCells, setSessionSavedCells] = useState<
    Record<string, Record<string, boolean>>
  >({})

  const { defaultCurrency: storeDefaultCurrency, enabledCurrencies: storeEnabledCurrencies } =
    useAdminStoreCurrency()

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [rows, setRows] = useState<SpreadsheetProductRow[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [expandedProductIds, setExpandedProductIds] = useState<Set<string>>(new Set())
  const [activeCurrency, setActiveCurrency] = useState<string>(
    () => storeDefaultCurrency || 'USD',
  )
  const [enabledCurrencies, setEnabledCurrencies] = useState<string[]>(() =>
    storeEnabledCurrencies && storeEnabledCurrencies.length > 0
      ? storeEnabledCurrencies
      : [storeDefaultCurrency || 'USD'],
  )
  const userSelectedCurrencyRef = useRef<string | null>(null)
  const isInitialLoadRef = useRef<boolean>(true)

  useEffect(() => {
    if (storeDefaultCurrency && !userSelectedCurrencyRef.current) {
      setActiveCurrency(storeDefaultCurrency)
    }
  }, [storeDefaultCurrency])

  // Reset session saved tracking when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSessionSavedCells({})
      setHasSavedChangesSession(false)
      hasSavedChangesRef.current = false
      hasSavedParentProductRef.current = false
      setSaveResult(null)
      userSelectedCurrencyRef.current = null
    }
  }, [isOpen])

  // Configurable Columns
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() =>
    ALL_SPREADSHEET_COLUMNS.map((c) => c.id),
  )

  // Dialog States
  const [isSaveConfirmOpen, setIsSaveConfirmOpen] = useState(false)
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false)
  const [isGuardOpen, setIsGuardOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)

  // Image Picker Dialog State
  const [imagePickerTarget, setImagePickerTarget] = useState<{
    row: SpreadsheetProductRow
    mode: 'primary' | 'gallery'
  } | null>(null)

  const [saveResult, setSaveResult] = useState<{
    success: boolean
    message: string
  } | null>(null)

  const [filters, setFilters] = useState<BulkFilterState>(() => buildDefaultFilters(initialProductId))

  const [totalDocs, setTotalDocs] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const filtersRef = useRef(filters)
  filtersRef.current = filters

  // Fetch categories on mount
  useEffect(() => {
    if (!isOpen) return
    getBulkProductCategoriesAction().then((res) => {
      if (res.success && res.categories) {
        setCategories(res.categories)
      }
    })
  }, [isOpen])

  // Fetch products & variations with stable reference
  const loadProducts = useCallback(async (activeFilters?: BulkFilterState) => {
    const f = activeFilters || filtersRef.current
    setIsLoading(true)
    setSaveResult(null)
    try {
      const res = await getBulkProductsAction({
        page: f.page,
        limit: f.limit,
        productId: f.productId || undefined,
        search: f.search,
        categoryId: f.categoryId === 'all' ? undefined : f.categoryId,
        status: f.status === 'all' ? undefined : f.status,
        stockStatus: f.stockStatus === 'all' ? undefined : f.stockStatus,
        sort: f.sort,
      })

      if (res.success && res.data) {
        const storeDefault = normalizeBulkCurrencyCode(res.data.defaultCurrency)
        const storeEnabled =
          Array.isArray(res.data.enabledCurrencies) && res.data.enabledCurrencies.length > 0
            ? res.data.enabledCurrencies.map((c) => normalizeBulkCurrencyCode(c))
            : [storeDefault]
        setEnabledCurrencies(storeEnabled)

        const preferred = userSelectedCurrencyRef.current
        if (preferred && storeEnabled.includes(preferred)) {
          setActiveCurrency(preferred)
        } else {
          setActiveCurrency(storeDefault)
        }

        const allRegistryCodes = asaasEcommerceCurrencies.map((c) => c.code.toUpperCase())
        const flattenedRows: SpreadsheetProductRow[] = []
        const expandedSet = new Set<string>()

        for (const doc of res.data.docs) {
          const rawVariantsList = doc.variants || []
          const variantsList = sortVariantsSystematically(rawVariantsList)
          const hasVariants = Boolean(doc.enableVariants && variantsList.length > 0)

          const parentCurrencyFields: BulkCurrencyFields = {}
          for (const code of allRegistryCodes) {
            const pKey = `priceIn${code}` as const
            const cKey = `compareAtPriceIn${code}` as const
            parentCurrencyFields[pKey] =
              doc.prices?.[code] ?? (typeof doc[pKey] === 'number' ? (doc[pKey] as number) : null)
            parentCurrencyFields[cKey] =
              doc.compareAtPrices?.[code] ??
              (typeof doc[cKey] === 'number' ? (doc[cKey] as number) : null)
          }

          const parentBase = {
            ...parentCurrencyFields,
            id: doc.id,
            productId: doc.id,
            isVariant: false,
            isParentWithVariants: hasVariants,
            variantsCount: variantsList.length,
            title: doc.title,
            slug: doc.slug,
            priceInUSD: (parentCurrencyFields.priceInUSD as number | null) ?? null,
            compareAtPriceInUSD:
              (parentCurrencyFields.compareAtPriceInUSD as number | null) ?? null,
            prices: doc.prices ? { ...doc.prices } : undefined,
            compareAtPrices: doc.compareAtPrices ? { ...doc.compareAtPrices } : undefined,
            priceEnabled: doc.priceEnabled ? { ...doc.priceEnabled } : undefined,
            inventory: doc.inventory,
            _status: doc._status,
            categories: doc.categories,
            thumbnail: doc.thumbnail ?? null,
            gallery: Array.isArray(doc.gallery) ? doc.gallery : [],
            image: null,
            shippingRule: doc.shippingRule,
          }

          // 1. Parent Product Row
          flattenedRows.push({
            ...parentBase,
            _isDirty: false,
            _dirtyFields: {},
            _original: snapshotRow(parentBase),
          })

          // 2. Child Variation Rows (Grouped and Sorted)
          if (hasVariants) {
            expandedSet.add(doc.id) // Default to expanded for visibility
            for (const v of variantsList) {
              const variantCurrencyFields: BulkCurrencyFields = {}
              for (const code of allRegistryCodes) {
                const pKey = `priceIn${code}` as const
                const cKey = `compareAtPriceIn${code}` as const
                const vPrice =
                  v.prices?.[code] ?? (typeof v[pKey] === 'number' ? (v[pKey] as number) : null)
                const vCompare =
                  v.compareAtPrices?.[code] ??
                  (typeof v[cKey] === 'number' ? (v[cKey] as number) : null)
                variantCurrencyFields[pKey] =
                  vPrice ?? (parentCurrencyFields[pKey] as number | null) ?? null
                variantCurrencyFields[cKey] =
                  vCompare ?? (parentCurrencyFields[cKey] as number | null) ?? null
              }

              const variantBase = {
                ...variantCurrencyFields,
                id: v.id,
                productId: doc.id,
                isVariant: true,
                isParentWithVariants: false,
                variantsCount: 0,
                title: `${doc.title} (${v.optionsTitle || v.title})`,
                optionsTitle: v.optionsTitle || v.title,
                slug: v.optionsTitle || v.title,
                priceInUSD: (variantCurrencyFields.priceInUSD as number | null) ?? null,
                compareAtPriceInUSD:
                  (variantCurrencyFields.compareAtPriceInUSD as number | null) ?? null,
                prices: v.prices ? { ...v.prices } : undefined,
                compareAtPrices: v.compareAtPrices ? { ...v.compareAtPrices } : undefined,
                priceEnabled: v.priceEnabled ? { ...v.priceEnabled } : undefined,
                inventory: v.inventory,
                _status: v._status,
                categories: doc.categories,
                thumbnail: null,
                gallery: [],
                image: v.image ?? null,
                shippingRule: doc.shippingRule,
              }

              flattenedRows.push({
                ...variantBase,
                _isDirty: false,
                _dirtyFields: {},
                _original: snapshotRow(variantBase),
              })
            }
          }
        }

        setRows(flattenedRows)
        if (isInitialLoadRef.current) {
          isInitialLoadRef.current = false
          setExpandedProductIds(expandedSet)
        } else {
          // Preserve existing user choices for expanded / collapsed variations
          setExpandedProductIds((prev) => {
            const next = new Set<string>()
            for (const id of prev) {
              if (expandedSet.has(id)) {
                next.add(id)
              }
            }
            return next
          })
        }
        setTotalDocs(res.data.totalDocs)
        setTotalPages(res.data.totalPages)
        setSelectedIds([])
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Initial load when modal opens
  useEffect(() => {
    if (isOpen) {
      hasSavedChangesRef.current = false
      hasSavedParentProductRef.current = false
      setHasSavedChangesSession(false)
      setSessionSavedCells({})
      const nextFilters = buildDefaultFilters(initialProductId)
      filtersRef.current = nextFilters
      setFilters(nextFilters)
      isInitialLoadRef.current = true
      loadProducts(nextFilters)
    }
  }, [isOpen, initialProductId, loadProducts])

  // Refetch when filters change while modal is open
  useEffect(() => {
    if (!isOpen) return
    if (isInitialLoadRef.current) return
    loadProducts(filters)
  }, [filters, isOpen, loadProducts])

  // Dirty count
  const dirtyRows = useMemo(() => rows.filter((r) => r._isDirty), [rows])
  const dirtyCount = dirtyRows.length

  // Toggle Column Visibility
  const handleToggleColumn = useCallback((colId: string) => {
    setVisibleColumns((prev) => {
      if (prev.includes(colId)) {
        if (prev.length <= 1) return prev // Keep at least one column
        return prev.filter((id) => id !== colId)
      }
      return [...prev, colId]
    })
  }, [])

  // Toggle parent product variations collapse / expand
  const handleToggleExpand = useCallback((productId: string) => {
    setExpandedProductIds((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }, [])

  // Collapse all variations across all products
  const handleCollapseAllVariations = useCallback(() => {
    setExpandedProductIds(new Set())
  }, [])

  // Expand all variations across all products
  const handleExpandAllVariations = useCallback(() => {
    setExpandedProductIds((_prev) => {
      const parentIds = new Set(rows.filter((r) => r.isParentWithVariants).map((r) => r.id))
      return parentIds
    })
  }, [rows])

  const hasProductsWithVariants = useMemo(
    () => rows.some((r) => r.isParentWithVariants),
    [rows],
  )
  const allVariationsCollapsed = expandedProductIds.size === 0

  // Handle cell edit with identity stability on no-op edits
  const handleCellChange = useCallback(
    (id: string, _isVariant: boolean, field: string, value: any) => {
      setRows((prev) => {
        let hasChanged = false
        const next = prev.map((row) => {
          if (row.id !== id) return row

          if ((row as Record<string, any>)[field] === value) {
            return row
          }

          hasChanged = true
          const updatedRow = { ...row, [field]: value }
          const original = row._original

          const dirtyFields = { ...(row._dirtyFields || {}) }
          let isFieldDirty = false

          if (original) {
            if (field === 'thumbnail' || field === 'image') {
              const prevMedia = original[field] as BulkMediaItem | null | undefined
              const origId = prevMedia?.id || null
              const newId = value?.id || null
              const origUrl = prevMedia?.thumbnailURL || prevMedia?.url || ''
              const newUrl = value?.thumbnailURL || value?.url || ''
              isFieldDirty =
                origId !== newId || (Boolean(origId || newId) && origUrl !== newUrl)
            } else if (field === 'gallery') {
              const origIds = ((original.gallery || []) as BulkMediaItem[])
                .map((g) => g.id)
                .join(',')
              const newIds = ((value || []) as BulkMediaItem[]).map((g) => g.id).join(',')
              isFieldDirty = origIds !== newIds
            } else if (field === 'categories') {
              const origIds = (original.categories || [])
                .map((c: any) => (typeof c === 'object' && c ? c.id : c))
                .sort()
                .join(',')
              const newIds = (value || [])
                .map((c: any) => (typeof c === 'object' && c ? c.id : c))
                .sort()
                .join(',')
              isFieldDirty = origIds !== newIds
            } else {
              isFieldDirty = original[field] !== value
            }
          } else {
            isFieldDirty = true
          }

          if (isFieldDirty) {
            dirtyFields[field] = true
          } else {
            delete dirtyFields[field]
          }

          const isRowDirty = Object.keys(dirtyFields).length > 0

          return {
            ...updatedRow,
            _isDirty: isRowDirty,
            _dirtyFields: dirtyFields,
          }
        })

        return hasChanged ? next : prev
      })
    },
    [],
  )

  // Revert single row using snapshot
  const handleRevertRow = useCallback((id: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id || !row._original) return row
        return {
          ...row,
          ...row._original,
          _isDirty: false,
          _dirtyFields: {},
        } as SpreadsheetProductRow
      }),
    )
  }, [])

  // Request Discard all changes (opens themed confirmation dialog)
  const handleRequestDiscardAll = useCallback(() => {
    setIsDiscardConfirmOpen(true)
  }, [])

  // Confirm Discard all changes
  const handleConfirmDiscardAll = useCallback(() => {
    setIsDiscardConfirmOpen(false)
    setRows((prev) =>
      prev.map((row) => {
        if (!row._original) return row
        return {
          ...row,
          ...row._original,
          _isDirty: false,
          _dirtyFields: {},
        } as SpreadsheetProductRow
      }),
    )
  }, [])

  // Guard view/filter change if dirty changes exist
  const handleFilterChangeWithGuard = useCallback(
    (newFilters: Partial<BulkFilterState>) => {
      if (dirtyCount > 0) {
        setPendingAction(() => () => {
          setFilters((prev) => ({ ...prev, ...newFilters }))
        })
        setIsGuardOpen(true)
        return
      }
      setFilters((prev) => ({ ...prev, ...newFilters }))
    },
    [dirtyCount],
  )

  // Guard modal close & optionally reload products list on close if changes were saved
  const handleCloseModal = useCallback(() => {
    const finalizeClose = () => {
      const meta: BulkEditorCloseMeta = {
        hasSavedChanges: hasSavedChangesRef.current,
        savedParentProduct: hasSavedParentProductRef.current,
      }
      setSessionSavedCells({})
      onClose(meta)
      if (reloadOnSaveClose && meta.hasSavedChanges) {
        window.location.reload()
      }
    }

    if (dirtyCount > 0) {
      setPendingAction(() => finalizeClose)
      setIsGuardOpen(true)
      return
    }
    finalizeClose()
  }, [dirtyCount, onClose, reloadOnSaveClose])

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !isSaveConfirmOpen &&
        !isDiscardConfirmOpen &&
        !isGuardOpen &&
        !imagePickerTarget
      ) {
        e.preventDefault()
        handleCloseModal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isSaveConfirmOpen, isDiscardConfirmOpen, isGuardOpen, imagePickerTarget, handleCloseModal])

  // Execute Save Action after confirmation
  const handleConfirmSave = useCallback(async () => {
    if (dirtyRows.length === 0) return

    setIsSaving(true)
    setSaveResult(null)

    try {
      const updates = dirtyRows.map((row) => {
        const updateData: any = {}
        const dirtyFields = row._dirtyFields || {}

        if (dirtyFields.title) updateData.title = row.title
        if (!row.isVariant && dirtyFields.slug) updateData.slug = row.slug
        if (dirtyFields.inventory) updateData.inventory = row.inventory
        if (dirtyFields._status) updateData._status = row._status
        if (!row.isVariant && dirtyFields.categories) {
          updateData.categories = (row.categories || []).map((c) => c.id)
        }
        if (row.isVariant) {
          if (dirtyFields.image) updateData.image = row.image?.id || null
        } else {
          if (dirtyFields.thumbnail) updateData.thumbnail = row.thumbnail?.id || null
          if (dirtyFields.gallery) {
            updateData.gallery = (row.gallery || []).map((g) => g.id).filter(Boolean)
          }
        }
        if (!row.isVariant && dirtyFields.shippingRule) updateData.shippingRule = row.shippingRule

        for (const fieldKey of Object.keys(dirtyFields)) {
          if (
            (fieldKey.startsWith('priceIn') && !fieldKey.endsWith('Enabled')) ||
            fieldKey.startsWith('compareAtPriceIn')
          ) {
            updateData[fieldKey] = (row as Record<string, any>)[fieldKey] ?? null
          }
        }

        return {
          id: row.id,
          isVariant: row.isVariant,
          data: updateData,
        }
      })

      const res = await executeBulkUpdateProductsAction(updates)

      if (res.success && res.result) {
        setIsSaveConfirmOpen(false)
        setHasSavedChangesSession(true)

        const failedIdSet = new Set((res.result.errors || []).map((e) => e.id))
        if (res.result.updated > 0) {
          hasSavedChangesRef.current = true
          if (dirtyRows.some((row) => !failedIdSet.has(row.id) && !row.isVariant)) {
            hasSavedParentProductRef.current = true
          }
        }

        // Track successfully saved cells in current session to display in bold
        setSessionSavedCells((prev) => {
          const next = { ...prev }
          for (const row of dirtyRows) {
            if (
              !failedIdSet.has(row.id) &&
              row._dirtyFields &&
              Object.keys(row._dirtyFields).length > 0
            ) {
              next[row.id] = {
                ...(next[row.id] || {}),
                ...row._dirtyFields,
              }
            }
          }
          return next
        })

        // Update rows in-place: maintain exact same row order, variations, and scroll!
        setRows((prev) =>
          prev.map((row) => {
            if (!row._isDirty || failedIdSet.has(row.id)) return row
            return {
              ...row,
              _isDirty: false,
              _dirtyFields: {},
              _original: snapshotRow(row),
            }
          }),
        )

        if (res.result.failed === 0) {
          setSaveResult({
            success: true,
            message: `Successfully saved ${res.result.updated} item(s)!`,
          })
          if (pendingAction) {
            pendingAction()
            setPendingAction(null)
          }
        } else {
          setSaveResult({
            success: false,
            message: `Updated ${res.result.updated} items, but ${res.result.failed} failed: ${res.result.errors[0]?.error || ''}`,
          })
        }
      } else {
        setSaveResult({
          success: false,
          message: res.error || 'Failed to save changes.',
        })
      }
    } catch (err: any) {
      setSaveResult({
        success: false,
        message: err?.message || 'Error occurred while saving.',
      })
    } finally {
      setIsSaving(false)
    }
  }, [dirtyRows, pendingAction])

  // Guard Dialog Actions
  const handleGuardSaveAndProceed = async () => {
    setIsGuardOpen(false)
    await handleConfirmSave()
  }

  const handleGuardDiscardAndProceed = () => {
    setIsGuardOpen(false)
    if (pendingAction) {
      pendingAction()
      setPendingAction(null)
    }
  }

  if (!isOpen) return null

  const modalContent = (
    <div className="asaas-bulk-overlay">
      <div
        className="asaas-bulk-modal"
        style={{
          height: 'calc(90vh - 40px)',
          maxWidth: '93vw',
        }}
      >
        {/* Header */}
        <div className="asaas-bulk-header">
          <div className="asaas-bulk-title-group">
            <div className="asaas-bulk-icon-badge">
              <Table2 style={{ width: '22px', height: '22px' }} />
            </div>
            <div>
              <h2 className="asaas-bulk-title">
                <span>Products & Variations Bulk Spreadsheet</span>
                <span className="asaas-bulk-badge">Jspreadsheet Grid</span>
              </h2>
              <p className="asaas-bulk-subtitle">
                Drag values across rows, click headers to sort, manage photos, and edit variations.
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="asaas-bulk-header-actions">
            {dirtyCount > 0 && (
              <button
                type="button"
                onClick={handleRequestDiscardAll}
                disabled={isSaving}
                className="asaas-bulk-btn asaas-bulk-btn-discard"
              >
                <RotateCcw style={{ width: '15px', height: '15px' }} />
                <span>Discard Changes</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSaveConfirmOpen(true)}
              disabled={dirtyCount === 0 || isSaving}
              className="asaas-bulk-btn asaas-bulk-btn-primary"
            >
              {isSaving ? (
                <>
                  <Loader2 style={{ width: '15px', height: '15px' }} className="animate-spin" />
                  <span>Saving {dirtyCount} items...</span>
                </>
              ) : (
                <>
                  <Save style={{ width: '15px', height: '15px' }} />
                  <span>Save Changes {dirtyCount > 0 ? `(${dirtyCount})` : ''}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCloseModal}
              className="asaas-bulk-btn asaas-bulk-btn-icon"
              title="Close editor"
            >
              <X style={{ width: '18px', height: '18px' }} />
            </button>
          </div>
        </div>

        {/* Feedback Alert Banner */}
        {saveResult && (
          <div
            className={`asaas-bulk-alert ${
              saveResult.success ? 'asaas-bulk-alert-success' : 'asaas-bulk-alert-error'
            }`}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {saveResult.success ? (
                <CheckCircle2 style={{ width: '18px', height: '18px', color: '#10b981' }} />
              ) : (
                <AlertCircle style={{ width: '18px', height: '18px', color: '#ef4444' }} />
              )}
              <span>{saveResult.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveResult(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
            >
              <X style={{ width: '15px', height: '15px' }} />
            </button>
          </div>
        )}

        {/* Toolbar */}
        <BulkEditorToolbar
          filters={filters}
          onFilterChange={handleFilterChangeWithGuard}
          categories={categories}
          totalDocs={totalDocs}
          totalPages={totalPages}
          isLoading={isLoading}
          onRefresh={loadProducts}
          dirtyCount={dirtyCount}
          visibleColumns={visibleColumns}
          onToggleColumn={handleToggleColumn}
          activeCurrency={activeCurrency}
          enabledCurrencies={enabledCurrencies}
          onCurrencyChange={(nextCurrency) => {
            const normalized = normalizeBulkCurrencyCode(nextCurrency)
            userSelectedCurrencyRef.current = normalized
            setActiveCurrency(normalized)
          }}
          hasProductsWithVariants={hasProductsWithVariants}
          allVariationsCollapsed={allVariationsCollapsed}
          onCollapseAllVariations={handleCollapseAllVariations}
          onExpandAllVariations={handleExpandAllVariations}
          scopedProductTitle={initialProductTitle}
        />

        {/* Jspreadsheet Data Grid */}
        <ProductJSpreadsheet
          rows={rows}
          categories={categories}
          selectedIds={selectedIds}
          expandedProductIds={expandedProductIds}
          visibleColumns={visibleColumns}
          activeCurrency={activeCurrency}
          sessionSavedCells={sessionSavedCells}
          resetScrollKey={`${filters.productId || ''}|${filters.search}|${filters.categoryId}|${filters.status}|${filters.stockStatus}|${filters.sort}|${filters.page}`}
          onToggleExpand={handleToggleExpand}
          onCellChange={handleCellChange}
          onRevertRow={handleRevertRow}
          onOpenImagePicker={(row, mode = 'primary') => setImagePickerTarget({ row, mode })}
          isLoading={isLoading}
        />

        {/* Save Confirmation Dialog */}
        <SaveConfirmDialog
          isOpen={isSaveConfirmOpen}
          dirtyRows={dirtyRows}
          isSaving={isSaving}
          onConfirm={handleConfirmSave}
          onCancel={() => setIsSaveConfirmOpen(false)}
        />

        {/* Discard All Changes Confirmation Dialog */}
        <DiscardConfirmDialog
          isOpen={isDiscardConfirmOpen}
          dirtyRows={dirtyRows}
          onConfirm={handleConfirmDiscardAll}
          onCancel={() => setIsDiscardConfirmOpen(false)}
        />

        {/* Unsaved Changes Guard Dialog */}
        <UnsavedChangesGuardDialog
          isOpen={isGuardOpen}
          dirtyCount={dirtyCount}
          onSaveAndProceed={handleGuardSaveAndProceed}
          onDiscardAndProceed={handleGuardDiscardAndProceed}
          onCancel={() => {
            setIsGuardOpen(false)
            setPendingAction(null)
          }}
        />

        {/* Image Picker Modal */}
        <ImagePickerModal
          isOpen={Boolean(imagePickerTarget)}
          row={imagePickerTarget?.row ?? null}
          mode={imagePickerTarget?.mode ?? 'primary'}
          onClose={() => setImagePickerTarget(null)}
          onSelectImage={(media) => {
            if (imagePickerTarget) {
              const targetField = imagePickerTarget.row.isVariant ? 'image' : 'thumbnail'
              handleCellChange(
                imagePickerTarget.row.id,
                imagePickerTarget.row.isVariant,
                targetField,
                media,
              )
            }
          }}
          onSelectGallery={(items) => {
            if (imagePickerTarget && !imagePickerTarget.row.isVariant) {
              handleCellChange(imagePickerTarget.row.id, false, 'gallery', items)
            }
          }}
        />
      </div>
    </div>
  )

  return typeof document !== 'undefined' && document.body
    ? createPortal(modalContent, document.body)
    : modalContent
}

export const BulkEditorModal = React.memo(BulkEditorModalComponent)
