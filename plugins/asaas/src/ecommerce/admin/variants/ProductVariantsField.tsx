'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FieldDescription,
  FieldLabel,
  toast,
  useAuth,
  useConfig,
  useDocumentDrawer,
  useDocumentInfo,
  useField,
  useFormFields,
  withCondition,
} from '@payloadcms/ui'
import { EyeOff, Image as ImageIcon, Info, Loader2, Pencil, Plus, Sparkles, Table2, Trash2 } from 'lucide-react'
import type { BulkEditorCloseMeta } from '../bulk-editor/BulkEditorModal'
import { useAdminStoreCurrency } from '../../../core/admin/useAdminStoreCurrency'
import { resolveAdminProductPriceDisplay } from '../ProductPriceCell'
import { isInfiniteInventory } from '../../utils/inventory'
import {
  extractPopulatedVariantOptions,
  extractRefId,
  extractVariantTypeIds,
  formatOrdinalSortLabel,
  formatVariantTypeAdminTitle,
  haveSameVariantTypeSet,
  normalizeDocsList,
  partitionVariantsByProductTypes,
  reorderVariantTypeIds,
  sortVariantOptionsByDefinitionOrder,
  sortVariantsByVariantTypesOrder,
  VARIANTS_CHANGED_EVENT,
} from '../../utils/variantVisibility'

const LazyBulkEditorModal = React.lazy(() =>
  import('../bulk-editor/BulkEditorModal').then((mod) => ({
    default: mod.BulkEditorModal,
  })),
)

interface VariantDoc {
  id: string | number
  title?: string | null
  options?: Array<
    | string
    | number
    | {
        id: string | number
        label?: string | null
        value?: string | null
        variantType?: string | number | { id: string | number; label?: string | null } | null
      }
  > | null
  inventory?: number | null
  image?: any
  _status?: 'draft' | 'published' | null
  deletedAt?: string | null
  hiddenByVariantTypes?: boolean | null
  [key: string]: any
}

function extractMediaDocUrl(media: unknown): { url: string | null; alt: string | null } {
  if (!media) return { url: null, alt: null }
  if (typeof media === 'string') {
    const trimmed = media.trim()
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/')
    ) {
      return { url: trimmed, alt: null }
    }
    return { url: null, alt: null }
  }
  if (typeof media === 'object') {
    const obj = media as Record<string, any>
    const rawUrl = obj?.sizes?.thumbnail?.url || obj?.thumbnailURL || obj?.url
    const url = typeof rawUrl === 'string' && rawUrl.trim() ? rawUrl.trim() : null
    const rawAlt = obj?.alt ?? obj?.filename
    const alt = typeof rawAlt === 'string' && rawAlt.trim() ? rawAlt.trim() : null
    return { url, alt }
  }
  return { url: null, alt: null }
}

/**
 * Resolves the admin row preview image for a variation from `variant.image`.
 */
export function resolveVariantAdminThumbnail(variant: VariantDoc): {
  url: string | null
  alt: string
} {
  const fallbackAlt = String(variant?.title || variant?.id || 'Variation image')
  const image = extractMediaDocUrl(variant?.image)
  if (image.url) {
    return { url: image.url, alt: image.alt || fallbackAlt }
  }
  return { url: null, alt: fallbackAlt }
}

function VariantRowThumbnail({
  variantId,
  variant,
  isRtl,
}: {
  variantId: string
  variant: VariantDoc
  isRtl: boolean
}) {
  const { url, alt } = resolveVariantAdminThumbnail(variant)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const effectiveUrl = url && url !== failedUrl ? url : null

  if (!effectiveUrl) {
    return (
      <span
        data-testid={`variant-thumb-placeholder-${variantId}`}
        aria-hidden="true"
        title={isRtl ? 'لا توجد صورة' : 'No image'}
        style={{
          width: '36px',
          height: '36px',
          borderRadius: '6px',
          backgroundColor: 'var(--theme-elevation-100, #f3f4f6)',
          border: '1px solid var(--theme-elevation-200, #e2e8f0)',
          color: 'var(--theme-elevation-400, #94a3b8)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <ImageIcon size={16} style={{ opacity: 0.5 }} />
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveUrl}
      alt={alt}
      width={36}
      height={36}
      data-testid={`variant-thumb-${variantId}`}
      onError={() => setFailedUrl(effectiveUrl)}
      style={{
        width: '36px',
        height: '36px',
        objectFit: 'cover',
        borderRadius: '6px',
        border: '1px solid var(--theme-elevation-200, #e2e8f0)',
        display: 'block',
        flexShrink: 0,
      }}
    />
  )
}

interface VariantTypeDoc {
  id: string
  label?: string | null
  name?: string | null
  adminTitle?: string | null
  options?: any[]
}

function getOrderedOptionLabels(
  variant: VariantDoc,
  orderedVariantTypes: readonly VariantTypeDoc[],
): string[] {
  const opts = normalizeDocsList<any>(variant.options)
  if (opts.length === 0) return []

  const optionToTypeId = new Map<string, string>()
  for (const vt of orderedVariantTypes) {
    for (const opt of extractPopulatedVariantOptions<any>(vt.options)) {
      const optId = extractRefId(opt)
      if (optId) optionToTypeId.set(optId, vt.id)
    }
  }

  const entries = opts
    .map((opt) => {
      const optId = extractRefId(opt)
      const label =
        opt && typeof opt === 'object'
          ? String(opt.label || opt.value || opt.id || '').trim()
          : opt != null
            ? String(opt).trim()
            : ''
      const directTypeId =
        opt && typeof opt === 'object' ? extractRefId(opt.variantType) : null
      const typeId = (optId ? optionToTypeId.get(optId) : null) ?? directTypeId
      return { label, typeId }
    })
    .filter((entry) => Boolean(entry.label))

  if (orderedVariantTypes.length === 0) {
    return entries.map((e) => e.label)
  }

  const ordered: string[] = []
  const usedIndices = new Set<number>()

  for (const vt of orderedVariantTypes) {
    entries.forEach((entry, idx) => {
      if (!usedIndices.has(idx) && entry.typeId === vt.id) {
        ordered.push(entry.label)
        usedIndices.add(idx)
      }
    })
  }

  entries.forEach((entry, idx) => {
    if (!usedIndices.has(idx)) {
      ordered.push(entry.label)
    }
  })

  return ordered
}

/**
 * Invokes `POST /api/products/populate-variants` to generate all remaining
 * variation combinations (0 stock, inheriting parent product price).
 */
export async function populateRemainingVariations({
  apiRoute,
  docID,
  collectionSlug = 'products',
  isRtl = false,
  fetchFn = fetch,
}: {
  apiRoute: string
  docID: string | number
  collectionSlug?: string
  isRtl?: boolean
  fetchFn?: typeof fetch
}): Promise<{ createdCount: number; message: string }> {
  const res = await fetchFn(`${apiRoute}/${collectionSlug || 'products'}/populate-variants`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ productId: String(docID) }),
  })

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(
      json?.error ||
        json?.message ||
        (isRtl ? 'تعذر توليد المتغيرات المتبقية.' : 'Failed to populate variations.'),
    )
  }

  return {
    createdCount: Number(json?.createdCount) || 0,
    message:
      typeof json?.message === 'string' && json.message
        ? json.message
        : isRtl
          ? 'تم توليد المتغيرات بنجاح.'
          : 'Variations populated.',
  }
}

export interface BulkDeleteVariantsResult {
  deletedIds: string[]
  failedCount: number
  errorMessage?: string
}

/**
 * Deletes multiple variation documents in chunks using Payload's REST
 * `DELETE /api/variants?where[id][in][0]=...&where[product][equals]=...` endpoint.
 */
export async function bulkDeleteVariants({
  apiRoute,
  docID,
  variantIds,
  batchSize = 25,
  fetchFn = fetch,
}: {
  apiRoute: string
  docID?: string | number | null
  variantIds: readonly (string | number)[]
  batchSize?: number
  fetchFn?: typeof fetch
}): Promise<BulkDeleteVariantsResult> {
  const uniqueIds = Array.from(
    new Set(variantIds.map((id) => String(id).trim()).filter(Boolean)),
  )
  if (uniqueIds.length === 0) {
    return { deletedIds: [], failedCount: 0 }
  }

  const size = Math.max(1, Math.floor(batchSize))
  const deletedIds: string[] = []
  let failedCount = 0
  let errorMessage: string | undefined

  for (let i = 0; i < uniqueIds.length; i += size) {
    const chunk = uniqueIds.slice(i, i + size)
    const params = new URLSearchParams()
    chunk.forEach((id, idx) => {
      params.append(`where[id][in][${idx}]`, id)
    })
    if (docID !== undefined && docID !== null && String(docID).trim()) {
      params.append('where[product][equals]', String(docID).trim())
    }

    const res = await fetchFn(`${apiRoute}/variants?${params.toString()}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })
    const json = await res.json().catch(() => null)

    const chunkDeleted: string[] = Array.isArray(json?.docs)
      ? json.docs
          .map((d: any) => extractRefId(d))
          .filter((id: string | null): id is string => Boolean(id))
      : res.ok
        ? chunk
        : []

    deletedIds.push(...chunkDeleted)

    if (Array.isArray(json?.errors) && json.errors.length > 0) {
      failedCount += json.errors.length
      if (!errorMessage) {
        errorMessage = json.errors[0]?.message || json.message
      }
    } else if (!res.ok) {
      failedCount += Math.max(0, chunk.length - chunkDeleted.length)
      if (!errorMessage) {
        errorMessage = json?.errors?.[0]?.message || json?.message || `HTTP ${res.status}`
      }
    }
  }

  return {
    deletedIds,
    failedCount,
    ...(errorMessage ? { errorMessage } : {}),
  }
}

function formatVariantInventory(inventory: number | null | undefined, isRtl: boolean): string {
  if (isInfiniteInventory(inventory)) {
    return isRtl ? '∞ غير محدود' : '∞ Unlimited'
  }
  if (typeof inventory === 'number' && inventory <= 0) {
    return isRtl ? 'نفد المخزون (0)' : 'Out of stock (0)'
  }
  return String(inventory)
}

const ProductVariantsFieldComponent: React.FC<any> = (props) => {
  const { field, path = 'variants' } = props
  const { id: docID, collectionSlug, initialData, savedDocumentData } = useDocumentInfo()
  const { permissions } = useAuth()
  const { config } = useConfig()
  const apiRoute = config?.routes?.api || '/api'
  const { defaultCurrency } = useAdminStoreCurrency()

  const variantTypesFieldPath = useMemo(
    () => (path.includes('.') ? path.replace(/[^.]+$/, 'variantTypes') : 'variantTypes'),
    [path],
  )
  const { value: variantTypesFieldValue, setValue: setVariantTypesValue } = useField<any[]>({
    path: variantTypesFieldPath,
  })
  const enableVariants = useFormFields(([fields]) => Boolean(fields?.enableVariants?.value))
  const fallbackLiveVariantTypes = useFormFields(
    ([fields]) => fields?.variantTypes?.value as any[] | null | undefined,
  )
  const liveVariantTypes =
    variantTypesFieldValue !== undefined ? variantTypesFieldValue : fallbackLiveVariantTypes
  const liveProductTitle = useFormFields(([fields]) => fields?.title?.value)

  const resolvedProductTitle = useMemo(() => {
    const raw =
      typeof liveProductTitle === 'string' && liveProductTitle.trim()
        ? liveProductTitle
        : typeof (savedDocumentData as any)?.title === 'string' &&
            (savedDocumentData as any).title.trim()
          ? (savedDocumentData as any).title
          : (initialData as any)?.title
    return typeof raw === 'string' ? raw.trim() : ''
  }, [initialData, liveProductTitle, savedDocumentData])

  const savedVariantTypes = useMemo(() => {
    const saved = (savedDocumentData as any)?.variantTypes
    if (saved !== undefined) return saved
    return (initialData as any)?.variantTypes
  }, [savedDocumentData, initialData])

  const liveVariantTypeIds = useMemo(
    () => extractVariantTypeIds(liveVariantTypes) ?? [],
    [liveVariantTypes],
  )

  const savedEnableVariantsRaw =
    (savedDocumentData as any)?.enableVariants !== undefined
      ? (savedDocumentData as any)?.enableVariants
      : (initialData as any)?.enableVariants

  const hasUnsavedEnableVariantsChange = useMemo(() => {
    if (!docID) return false
    return enableVariants && savedEnableVariantsRaw === false
  }, [docID, enableVariants, savedEnableVariantsRaw])

  const hasUnsavedVariantTypeSetChange = useMemo(() => {
    if (!docID) return false
    return !haveSameVariantTypeSet(liveVariantTypes, savedVariantTypes)
  }, [docID, liveVariantTypes, savedVariantTypes])

  const hasUnsavedVariantTypesChange =
    hasUnsavedEnableVariantsChange || hasUnsavedVariantTypeSetChange

  const [isRtl, setIsRtl] = useState(false)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const dir = document.documentElement.dir?.toLowerCase()
      const lang = document.documentElement.lang?.toLowerCase()
      setIsRtl(dir === 'rtl' || (Boolean(lang) && lang.startsWith('ar')))
    }
  }, [])

  const [allVariants, setAllVariants] = useState<VariantDoc[]>([])
  const [variantTypesById, setVariantTypesById] = useState<Record<string, VariantTypeDoc>>({})
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(docID))
  const [loadError, setLoadError] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const variantPermissions = (permissions as any)?.collections?.variants
  const canCreate = Boolean(docID) && (variantPermissions?.create ?? true)
  const canUpdate = variantPermissions?.update ?? true
  const canDelete = variantPermissions?.delete ?? true

  // DocumentDrawer state for creating & editing variants
  const openDrawerWhenIdChanges = useRef(false)
  const [currentDrawerID, setCurrentDrawerID] = useState<string | undefined>(undefined)
  const [isPopulating, setIsPopulating] = useState<boolean>(false)
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([])
  const [isConfirmingBulkDelete, setIsConfirmingBulkDelete] = useState<boolean>(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false)
  const [isBulkEditorOpen, setIsBulkEditorOpen] = useState<boolean>(false)
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null)
  const [DocumentDrawer, , { closeDrawer, isDrawerOpen, openDrawer }] = useDocumentDrawer({
    id: currentDrawerID,
    collectionSlug: 'variants',
  })

  const notifyVariantsChanged = useCallback(() => {
    if (typeof window !== 'undefined' && docID) {
      window.dispatchEvent(
        new CustomEvent(VARIANTS_CHANGED_EVENT, {
          detail: { productId: String(docID) },
        }),
      )
    }
  }, [docID])

  const fetchVariants = useCallback(async () => {
    if (!docID) {
      setAllVariants([])
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setLoadError(null)
    try {
      const url = `${apiRoute}/variants?where[product][equals]=${encodeURIComponent(
        String(docID),
      )}&depth=2&draft=true&pagination=false&limit=0`
      const res = await fetch(url, {
        cache: 'no-store',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const json = await res.json()
      const docs: VariantDoc[] = Array.isArray(json?.docs) ? json.docs : []
      setAllVariants(docs)
    } catch (err: any) {
      setLoadError(
        err?.message || (isRtl ? 'تعذر تحميل المتغيرات.' : 'Failed to load product variations.'),
      )
    } finally {
      setIsLoading(false)
    }
  }, [apiRoute, docID, isRtl])

  // Re-fetch when product ID changes or after product is saved
  const savedUpdatedAt = (savedDocumentData as any)?.updatedAt ?? (initialData as any)?.updatedAt
  useEffect(() => {
    void fetchVariants()
  }, [fetchVariants, savedUpdatedAt])

  // Fetch populated variantTypes (with options sorted by their values definition order).
  // Keyed on sorted IDs so changing sort dropdown priority never triggers a redundant network call.
  const sortedVariantTypeIdsKey = useMemo(
    () => [...liveVariantTypeIds].sort().join(','),
    [liveVariantTypeIds],
  )
  useEffect(() => {
    if (!sortedVariantTypeIdsKey) {
      setVariantTypesById({})
      return
    }
    let cancelled = false
    const url = `${apiRoute}/variantTypes?where[id][in]=${encodeURIComponent(
      sortedVariantTypeIdsKey,
    )}&depth=1&limit=100&joins[options][sort]=_variantOptions_options_order&joins[options][limit]=500`

    void fetch(url, {
      cache: 'no-store',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !Array.isArray(json?.docs)) return
        const nextMap: Record<string, VariantTypeDoc> = {}
        for (const vt of json.docs) {
          const id = extractRefId(vt)
          if (!id || typeof vt !== 'object') continue
          nextMap[id] = {
            id,
            label: vt.label ?? null,
            name: vt.name ?? null,
            adminTitle: vt.adminTitle ?? null,
            options: sortVariantOptionsByDefinitionOrder(
              extractPopulatedVariantOptions(vt.options),
            ),
          }
        }
        setVariantTypesById(nextMap)
      })
      .catch(() => null)

    return () => {
      cancelled = true
    }
  }, [apiRoute, sortedVariantTypeIdsKey, savedUpdatedAt])

  const initialVariantTypesById = useMemo(() => {
    const map: Record<string, VariantTypeDoc> = {}
    const sources = [
      (initialData as any)?.variantTypes,
      (savedDocumentData as any)?.variantTypes,
      liveVariantTypes,
    ]
    for (const src of sources) {
      for (const item of normalizeDocsList<any>(src)) {
        if (!item || typeof item !== 'object') continue
        const id = extractRefId(item)
        if (!id) continue
        map[id] = {
          id,
          label: item.label ?? map[id]?.label ?? null,
          name: item.name ?? map[id]?.name ?? null,
          adminTitle: item.adminTitle ?? map[id]?.adminTitle ?? null,
          options:
            extractPopulatedVariantOptions(item.options).length > 0
              ? sortVariantOptionsByDefinitionOrder(extractPopulatedVariantOptions(item.options))
              : map[id]?.options ?? [],
        }
      }
    }
    return map
  }, [initialData, liveVariantTypes, savedDocumentData])

  const orderedVariantTypes = useMemo<VariantTypeDoc[]>(
    () =>
      liveVariantTypeIds.map((id) => {
        const doc = variantTypesById[id] ?? initialVariantTypesById[id]
        return doc ?? { id, label: id, name: id, options: [] }
      }),
    [initialVariantTypesById, liveVariantTypeIds, variantTypesById],
  )

  const variantTypeLabelCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const vt of orderedVariantTypes) {
      const key = String(vt.label || vt.name || vt.id)
        .trim()
        .toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return counts
  }, [orderedVariantTypes])

  const getVariantTypeDisplayLabel = useCallback(
    (vt: VariantTypeDoc) => {
      const rawLabel = String(vt.label || vt.name || vt.id).trim()
      const duplicate = (variantTypeLabelCounts.get(rawLabel.toLowerCase()) ?? 0) > 1
      if (duplicate) {
        return formatVariantTypeAdminTitle(vt.label, vt.name) || rawLabel
      }
      return rawLabel
    },
    [variantTypeLabelCounts],
  )

  useEffect(() => {
    if (openDrawerWhenIdChanges.current) {
      openDrawerWhenIdChanges.current = false
      openDrawer()
    }
  }, [openDrawer])

  useEffect(() => {
    if (!isDrawerOpen) {
      setCurrentDrawerID(undefined)
    }
  }, [isDrawerOpen])

  const { visible: visibleVariants, hidden: hiddenVariants } = useMemo(
    () => partitionVariantsByProductTypes(allVariants, liveVariantTypes),
    [allVariants, liveVariantTypes],
  )

  const sortedVisibleVariants = useMemo(
    () => sortVariantsByVariantTypesOrder(visibleVariants, orderedVariantTypes),
    [orderedVariantTypes, visibleVariants],
  )

  const handleSortPriorityChange = useCallback(
    (slotIndex: number, chosenTypeId: string) => {
      if (!canUpdate || isPopulating || !chosenTypeId) return
      const nextIds = reorderVariantTypeIds(liveVariantTypeIds, slotIndex, chosenTypeId)
      const changed =
        nextIds.length === liveVariantTypeIds.length &&
        nextIds.some((id, idx) => id !== liveVariantTypeIds[idx])
      if (!changed) return

      const rawList = normalizeDocsList<any>(liveVariantTypes)
      const itemById = new Map<string, any>()
      for (const item of rawList) {
        const id = extractRefId(item)
        if (id && !itemById.has(id)) {
          itemById.set(id, item)
        }
      }
      const nextRawValue = nextIds.map((id) => itemById.get(id) ?? id)
      setVariantTypesValue(nextRawValue)
    },
    [canUpdate, isPopulating, liveVariantTypeIds, liveVariantTypes, setVariantTypesValue],
  )

  const handleAddNew = useCallback(() => {
    if (!canCreate || hasUnsavedVariantTypesChange || isPopulating) return
    if (currentDrawerID === undefined) {
      openDrawer()
    } else {
      openDrawerWhenIdChanges.current = true
      setCurrentDrawerID(undefined)
    }
  }, [canCreate, currentDrawerID, hasUnsavedVariantTypesChange, isPopulating, openDrawer])

  const handlePopulateVariations = useCallback(async () => {
    if (!canCreate || !docID || hasUnsavedVariantTypesChange || isPopulating) return
    setIsPopulating(true)
    try {
      const res = await populateRemainingVariations({
        apiRoute,
        docID,
        collectionSlug: collectionSlug || 'products',
        isRtl,
      })
      toast.success(res.message)
      if (res.createdCount > 0) {
        await fetchVariants()
        notifyVariantsChanged()
      }
    } catch (err: any) {
      toast.error(
        err?.message ||
          (isRtl ? 'تعذر توليد المتغيرات المتبقية.' : 'Failed to populate variations.'),
      )
    } finally {
      setIsPopulating(false)
    }
  }, [
    apiRoute,
    canCreate,
    collectionSlug,
    docID,
    fetchVariants,
    hasUnsavedVariantTypesChange,
    isPopulating,
    isRtl,
    notifyVariantsChanged,
  ])

  const handleEditVariant = useCallback(
    (variantId: string) => {
      if (currentDrawerID === variantId) {
        openDrawer()
      } else {
        openDrawerWhenIdChanges.current = true
        setCurrentDrawerID(variantId)
      }
    },
    [currentDrawerID, openDrawer],
  )

  const handleDrawerSave = useCallback(
    ({ operation }: { doc: any; operation: 'create' | 'update' }) => {
      if (operation === 'create') {
        closeDrawer()
      }
      void fetchVariants()
      notifyVariantsChanged()
    },
    [closeDrawer, fetchVariants, notifyVariantsChanged],
  )

  const handleDrawerDelete = useCallback(
    (args?: { id?: string | number }) => {
      const deletedId = extractRefId(args?.id ?? currentDrawerID)
      if (deletedId) {
        setAllVariants((prev) => prev.filter((v) => String(v.id) !== deletedId))
        setSelectedVariantIds((prev) => prev.filter((id) => id !== deletedId))
      }
      setCurrentDrawerID(undefined)
      notifyVariantsChanged()
      void fetchVariants()
    },
    [currentDrawerID, fetchVariants, notifyVariantsChanged],
  )

  const handleDeleteVariant = useCallback(
    async (variant: VariantDoc) => {
      const variantId = extractRefId(variant.id)
      if (!variantId || !canDelete) return

      setDeletingId(variantId)
      try {
        const res = await fetch(`${apiRoute}/variants/${encodeURIComponent(variantId)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
        })

        if (!res.ok) {
          const errJson = await res.json().catch(() => null)
          const errMsg =
            errJson?.errors?.[0]?.message ||
            errJson?.message ||
            (isRtl ? 'تعذر حذف المتغير.' : 'Failed to delete variation.')
          toast.error(errMsg)
          return
        }

        setAllVariants((prev) => prev.filter((v) => String(v.id) !== variantId))
        setSelectedVariantIds((prev) => prev.filter((id) => id !== variantId))
        setConfirmDeleteId(null)
        toast.success(
          isRtl
            ? `تم حذف المتغير "${variant.title || variantId}" بنجاح.`
            : `Deleted variation "${variant.title || variantId}".`,
        )
        notifyVariantsChanged()
        void fetchVariants()
      } catch (err: any) {
        toast.error(err?.message || (isRtl ? 'تعذر حذف المتغير.' : 'Failed to delete variation.'))
      } finally {
        setDeletingId(null)
      }
    },
    [apiRoute, canDelete, fetchVariants, isRtl, notifyVariantsChanged],
  )

  // Sort-by priority handles order cleanly via `sortedVisibleVariants` and `handleSortPriorityChange`
  const visibleVariantIds = useMemo(
    () => sortedVisibleVariants.map((v) => String(v.id)),
    [sortedVisibleVariants],
  )
  const selectedVisibleIds = useMemo(() => {
    const selectedSet = new Set(selectedVariantIds)
    return visibleVariantIds.filter((id) => selectedSet.has(id))
  }, [selectedVariantIds, visibleVariantIds])
  const selectedVisibleSet = useMemo(() => new Set(selectedVisibleIds), [selectedVisibleIds])
  const allVisibleSelected =
    visibleVariantIds.length > 0 && selectedVisibleIds.length === visibleVariantIds.length
  const someVisibleSelected =
    selectedVisibleIds.length > 0 && selectedVisibleIds.length < visibleVariantIds.length

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected
    }
  }, [someVisibleSelected])

  useEffect(() => {
    if (selectedVisibleIds.length === 0) {
      setIsConfirmingBulkDelete(false)
    }
  }, [selectedVisibleIds.length])

  const handleToggleSelectAll = useCallback(() => {
    if (!canDelete || isBulkDeleting) return
    setIsConfirmingBulkDelete(false)
    if (allVisibleSelected) {
      setSelectedVariantIds([])
    } else {
      setSelectedVariantIds(visibleVariantIds)
    }
  }, [allVisibleSelected, canDelete, isBulkDeleting, visibleVariantIds])

  const handleToggleSelectVariant = useCallback(
    (variantId: string) => {
      if (!canDelete || isBulkDeleting) return
      setIsConfirmingBulkDelete(false)
      setSelectedVariantIds((prev) =>
        prev.includes(variantId) ? prev.filter((id) => id !== variantId) : [...prev, variantId],
      )
    },
    [canDelete, isBulkDeleting],
  )

  const handleClearSelection = useCallback(() => {
    setSelectedVariantIds([])
    setIsConfirmingBulkDelete(false)
  }, [])

  const handleConfirmBulkDelete = useCallback(async () => {
    if (!canDelete || selectedVisibleIds.length === 0 || isBulkDeleting) return
    setIsBulkDeleting(true)
    try {
      const { deletedIds, failedCount, errorMessage } = await bulkDeleteVariants({
        apiRoute,
        docID,
        variantIds: selectedVisibleIds,
      })

      if (deletedIds.length > 0) {
        const deletedSet = new Set(deletedIds)
        setAllVariants((prev) => prev.filter((v) => !deletedSet.has(String(v.id))))
        setSelectedVariantIds((prev) => prev.filter((id) => !deletedSet.has(id)))
        notifyVariantsChanged()
        void fetchVariants()
      }
      setIsConfirmingBulkDelete(false)

      if (failedCount > 0) {
        toast.error(
          errorMessage ||
            (isRtl
              ? `تم حذف ${deletedIds.length} متغير وتعذر حذف ${failedCount}.`
              : `Deleted ${deletedIds.length} variation(s), failed to delete ${failedCount}.`),
        )
      } else if (deletedIds.length > 0) {
        toast.success(
          isRtl
            ? `تم حذف ${deletedIds.length} متغير بنجاح.`
            : `Deleted ${deletedIds.length} ${
                deletedIds.length === 1 ? 'variation' : 'variations'
              }.`,
        )
      }
    } catch (err: any) {
      toast.error(err?.message || (isRtl ? 'تعذر حذف المتغيرات المحددة.' : 'Failed to delete selected variations.'))
    } finally {
      setIsBulkDeleting(false)
    }
  }, [apiRoute, canDelete, docID, fetchVariants, isBulkDeleting, isRtl, notifyVariantsChanged, selectedVisibleIds])

  const handleOpenBulkEditor = useCallback(() => {
    if (!docID || hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting) return
    setIsBulkEditorOpen(true)
  }, [docID, hasUnsavedVariantTypesChange, isBulkDeleting, isPopulating])

  const handleCloseBulkEditor = useCallback(
    (meta?: BulkEditorCloseMeta) => {
      setIsBulkEditorOpen(false)
      if (meta?.savedParentProduct) {
        if (typeof window !== 'undefined') {
          window.location.reload()
        }
        return
      }
      if (meta?.hasSavedChanges) {
        void fetchVariants()
        notifyVariantsChanged()
      }
    },
    [fetchVariants, notifyVariantsChanged],
  )

  const initialDrawerData = useMemo(() => {
    if (!docID) return undefined
    if (currentDrawerID !== undefined) {
      return { product: docID }
    }
    return resolvedProductTitle ? { product: docID, title: resolvedProductTitle } : { product: docID }
  }, [currentDrawerID, docID, resolvedProductTitle])

  if (!enableVariants || liveVariantTypeIds.length === 0) {
    return null
  }

  const label = field?.label || (isRtl ? 'متغيرات المنتج ورموز SKU' : 'Product Variations & SKUs')
  const description = field?.admin?.description

  return (
    <div
      className="field-type join asaas-product-variants-field"
      id={`field-${String(path).replace(/\./g, '__')}`}
      style={{
        marginTop: '1rem',
        marginBottom: '1.5rem',
        direction: isRtl ? 'rtl' : 'ltr',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>
            <FieldLabel as="span" label={label} path={path} required={field?.required} />
          </h4>
          {!isLoading && docID && (
            <span
              style={{
                fontSize: '12px',
                padding: '2px 8px',
                borderRadius: '999px',
                backgroundColor: 'var(--theme-elevation-100, rgba(0, 0, 0, 0.06))',
                color: 'var(--theme-elevation-700, #475569)',
                fontWeight: 500,
              }}
            >
              {sortedVisibleVariants.length}
            </span>
          )}
        </div>

        {Boolean(docID) && (canCreate || canUpdate) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {canUpdate && (
              <button
                type="button"
                onClick={handleOpenBulkEditor}
                disabled={hasUnsavedVariantTypesChange || isPopulating || isLoading || isBulkDeleting}
                data-testid="open-bulk-editor-btn"
                title={
                  hasUnsavedVariantTypesChange
                    ? isRtl
                      ? 'احفظ المنتج أولاً قبل فتح محرر المنتجات المجمع'
                      : 'Save the product first before opening Bulk Products Editor'
                    : isRtl
                      ? 'فتح محرر المنتجات المجمع لهذا المنتج وجميع متغيراته فقط'
                      : 'Open Bulk Products Editor filtered to this product and all of its variations'
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                  backgroundColor:
                    hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                      ? 'var(--theme-elevation-100, #f1f5f9)'
                      : 'var(--theme-elevation-0, #ffffff)',
                  color:
                    hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                      ? 'var(--theme-elevation-450, #94a3b8)'
                      : 'var(--theme-text, #0f172a)',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor:
                    hasUnsavedVariantTypesChange || isPopulating || isLoading || isBulkDeleting
                      ? 'not-allowed'
                      : 'pointer',
                  opacity: hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting ? 0.7 : 1,
                }}
              >
                <Table2 size={14} />
                <span>{isRtl ? 'محرر المنتجات المجمع' : 'Bulk Products Editor'}</span>
              </button>
            )}

            {canCreate && (
              <>
                <button
                  type="button"
                  onClick={() => void handlePopulateVariations()}
                  disabled={hasUnsavedVariantTypesChange || isPopulating || isLoading || isBulkDeleting}
                  data-testid="populate-variants-btn"
                  title={
                    hasUnsavedVariantTypesChange
                      ? isRtl
                        ? 'احفظ المنتج أولاً قبل توليد متغيرات الخصائص المحدثة'
                        : 'Save the product first before populating variations for updated attributes'
                      : isRtl
                        ? 'توليد جميع المتغيرات المتبقية بمخزون 0 (ترث سعر المنتج)'
                        : 'Generate all remaining variation combinations with 0 stock (following parent price)'
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                    backgroundColor:
                      hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                        ? 'var(--theme-elevation-100, #f1f5f9)'
                        : 'var(--theme-elevation-0, #ffffff)',
                    color:
                      hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                        ? 'var(--theme-elevation-450, #94a3b8)'
                        : 'var(--theme-text, #0f172a)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor:
                      hasUnsavedVariantTypesChange || isPopulating || isLoading || isBulkDeleting
                        ? 'not-allowed'
                        : 'pointer',
                    opacity: hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting ? 0.7 : 1,
                  }}
                >
                  {isPopulating ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>
                    {isPopulating
                      ? isRtl
                        ? 'جاري التوليد...'
                        : 'Populating...'
                      : isRtl
                        ? 'توليد المتغيرات'
                        : 'Populate Variations'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleAddNew}
                  disabled={hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting}
                  title={
                    hasUnsavedVariantTypesChange
                      ? isRtl
                        ? 'احفظ المنتج أولاً قبل إضافة متغيرات للخصائص الجديدة'
                        : 'Save the product first before adding variations for the updated attributes'
                      : isRtl
                        ? 'إضافة متغير جديد'
                        : 'Add new variation / SKU'
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                    backgroundColor:
                      hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                        ? 'var(--theme-elevation-100, #f1f5f9)'
                        : 'var(--theme-elevation-0, #ffffff)',
                    color:
                      hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                        ? 'var(--theme-elevation-450, #94a3b8)'
                        : 'var(--theme-text, #0f172a)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor:
                      hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting
                        ? 'not-allowed'
                        : 'pointer',
                    opacity: hasUnsavedVariantTypesChange || isPopulating || isBulkDeleting ? 0.7 : 1,
                  }}
                >
                  <Plus size={14} />
                  <span>{isRtl ? 'إضافة جديد' : 'Add New'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Unsaved Product Notice */}
      {!docID ? (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '8px',
            border: '1px dashed var(--theme-elevation-250, #cbd5e1)',
            backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
            fontSize: '13px',
            color: 'var(--theme-elevation-650, #475569)',
          }}
        >
          {isRtl
            ? 'احفظ المنتج أولاً لتتمكن من إضافة وإدارة المتغيرات ورموز SKU.'
            : 'Save this product first to add and manage variations & SKUs.'}
        </div>
      ) : (
        <>
          {/* Unsaved Variant Types Change Notice */}
          {hasUnsavedVariantTypesChange && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                marginBottom: '10px',
                borderRadius: '6px',
                border: '1px solid var(--theme-warning-300, #fcd34d)',
                backgroundColor: 'var(--theme-warning-50, rgba(245, 158, 11, 0.1))',
                color: 'var(--theme-text, #0f172a)',
                fontSize: '12.5px',
                lineHeight: 1.45,
              }}
            >
              <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                {hasUnsavedEnableVariantsChange && !hasUnsavedVariantTypeSetChange
                  ? isRtl
                    ? 'لقد قمت بتفعيل متغيرات المنتج. احفظ المنتج أولاً قبل إضافة أو توليد المتغيرات.'
                    : 'You enabled Product Variants. Save the product to apply this change before adding or populating variations.'
                  : isRtl
                    ? 'لقد قمت بتعديل خصائص المنتج (Variant Types). احفظ المنتج لتطبيق التغييرات وتفعيل إضافة متغيرات جديدة للخصائص المحددة.'
                    : 'You modified the product’s Variant Types. Save the product to apply these attribute changes before adding new variations.'}
              </span>
            </div>
          )}

          {/* Hidden Mismatched Variations Banner (Non-Destructive Notice) */}
          {hiddenVariants.length > 0 && (
            <div
              role="status"
              data-testid="hidden-variants-notice"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                marginBottom: '10px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-200, #cbd5e1)',
                backgroundColor: 'var(--theme-elevation-50, rgba(100, 116, 139, 0.08))',
                color: 'var(--theme-elevation-750, #334155)',
                fontSize: '12.5px',
                lineHeight: 1.45,
              }}
            >
              <EyeOff size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                {isRtl
                  ? `تم إخفاء ${hiddenVariants.length} من المتغيرات لأنها لا تطابق خصائص المنتج المحددة حالياً. لم يتم حذفها وستظهر تلقائياً عند إعادة اختيار خصائصها.`
                  : `${hiddenVariants.length} ${
                      hiddenVariants.length === 1 ? 'variation is' : 'variations are'
                    } hidden because ${
                      hiddenVariants.length === 1 ? 'its attributes no longer match' : 'their attributes no longer match'
                    } the currently selected Variant Types. ${
                      hiddenVariants.length === 1 ? 'It is' : 'They are'
                    } safely preserved and will reappear automatically if you re-select ${
                      hiddenVariants.length === 1 ? 'its' : 'their'
                    } attribute(s).`}
              </span>
            </div>
          )}

          {/* Error Banner */}
          {loadError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                marginBottom: '10px',
                borderRadius: '6px',
                border: '1px solid var(--theme-error-400, #f87171)',
                backgroundColor: 'var(--theme-error-50, rgba(239, 68, 68, 0.08))',
                color: 'var(--theme-error-600, #dc2626)',
                fontSize: '13px',
              }}
            >
              {loadError}
            </div>
          )}

          {/* Variation Type Sort Controls & Values Definition Note (2+ variant types) */}
          {liveVariantTypeIds.length >= 2 && (
            <div
              data-testid="variant-sort-controls"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '10px 12px',
                marginBottom: '12px',
                borderRadius: '8px',
                border: '1px solid var(--theme-elevation-150, #e2e8f0)',
                backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                {orderedVariantTypes.map((vt, idx) => {
                  const selectId = `${String(path).replace(/\./g, '__')}-sort-${idx}`
                  return (
                    <div
                      key={`${vt.id}-${idx}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        minWidth: '170px',
                        flex: '1 1 170px',
                        maxWidth: '260px',
                      }}
                    >
                      <label
                        htmlFor={selectId}
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          color: 'var(--theme-elevation-700, #475569)',
                        }}
                      >
                        {formatOrdinalSortLabel(idx, isRtl)}
                      </label>
                      <select
                        id={selectId}
                        data-testid={`variant-sort-select-${idx}`}
                        value={vt.id}
                        disabled={!canUpdate || isPopulating}
                        onChange={(e) => handleSortPriorityChange(idx, e.target.value)}
                        style={{
                          height: '34px',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                          backgroundColor: 'var(--theme-elevation-0, #ffffff)',
                          color: 'var(--theme-text, #0f172a)',
                          fontSize: '13px',
                          cursor: !canUpdate || isPopulating ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {orderedVariantTypes.map((optVt) => (
                          <option key={optVt.id} value={optVt.id}>
                            {getVariantTypeDisplayLabel(optVt)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                })}
              </div>

              <div
                role="note"
                data-testid="variant-values-order-note"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  lineHeight: 1.4,
                  color: 'var(--theme-elevation-650, #475569)',
                }}
              >
                <Info size={14} style={{ flexShrink: 0, opacity: 0.75 }} />
                <span>
                  {isRtl
                    ? 'ترتيب قيم كل متغير يعتمد على الطريقة التي قمت بترتيبها بها في صفحة تعريف قيم المتغير.'
                    : "The order of each variation's values is based on how you sorted them in their values definition page."}
                </span>
              </div>
            </div>
          )}

          {/* Table / Empty / Loading State */}
          {isLoading ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid var(--theme-elevation-150, #e2e8f0)',
                backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
                fontSize: '13px',
                color: 'var(--theme-elevation-600, #64748b)',
              }}
            >
              <Loader2 size={15} className="animate-spin" />
              <span>{isRtl ? 'جاري تحميل المتغيرات...' : 'Loading variations...'}</span>
            </div>
          ) : sortedVisibleVariants.length === 0 ? (
            <div
              style={{
                padding: '20px 16px',
                borderRadius: '8px',
                border: '1px dashed var(--theme-elevation-200, #cbd5e1)',
                backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
                textAlign: 'center',
              }}
            >
              <p
                style={{
                  margin: '0 0 8px 0',
                  fontSize: '13.5px',
                  fontWeight: 500,
                  color: 'var(--theme-text, #0f172a)',
                }}
              >
                {isRtl
                  ? 'لا توجد متغيرات نشطة للخصائص المحددة حالياً.'
                  : 'No active variations for the currently selected attributes.'}
              </p>
              {canCreate && !hasUnsavedVariantTypesChange && (
                <button
                  type="button"
                  onClick={handleAddNew}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    border: '1px solid var(--theme-elevation-300, #cbd5e1)',
                    backgroundColor: 'var(--theme-elevation-0, #ffffff)',
                    color: 'var(--theme-text, #0f172a)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} />
                  <span>{isRtl ? 'إنشاء متغير جديد' : 'Create new Variation'}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {canDelete && selectedVisibleIds.length > 0 && (
                <div
                  data-testid="variant-bulk-actions-bar"
                  role="region"
                  aria-label={isRtl ? 'إجراءات المتغيرات المحددة' : 'Bulk variation actions'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    padding: '8px 12px',
                    marginBottom: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                    backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600 }}>
                      {isRtl
                        ? `${selectedVisibleIds.length} محدد`
                        : `${selectedVisibleIds.length} selected`}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      disabled={isBulkDeleting}
                      data-testid="clear-variant-selection-btn"
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                        backgroundColor: 'transparent',
                        color: 'var(--theme-text, #0f172a)',
                        fontSize: '12px',
                        cursor: isBulkDeleting ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {isRtl ? 'إلغاء التحديد' : 'Clear'}
                    </button>
                  </div>

                  {isConfirmingBulkDelete ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        disabled={isBulkDeleting}
                        onClick={() => void handleConfirmBulkDelete()}
                        data-testid="confirm-bulk-delete-variants-btn"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 12px',
                          borderRadius: '5px',
                          border: '1px solid var(--theme-error-500, #dc2626)',
                          backgroundColor: 'var(--theme-error-500, #dc2626)',
                          color: '#ffffff',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          cursor: isBulkDeleting ? 'wait' : 'pointer',
                        }}
                      >
                        {isBulkDeleting ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        <span>
                          {isRtl
                            ? `تأكيد حذف (${selectedVisibleIds.length})`
                            : `Confirm Delete (${selectedVisibleIds.length})`}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkDeleting}
                        onClick={() => setIsConfirmingBulkDelete(false)}
                        data-testid="cancel-bulk-delete-variants-btn"
                        style={{
                          padding: '5px 10px',
                          borderRadius: '5px',
                          border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                          backgroundColor: 'var(--theme-elevation-0, #ffffff)',
                          color: 'var(--theme-text, #0f172a)',
                          fontSize: '12.5px',
                          cursor: isBulkDeleting ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {isRtl ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBulkDeleting}
                      onClick={() => setIsConfirmingBulkDelete(true)}
                      data-testid="bulk-delete-variants-btn"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 12px',
                        borderRadius: '5px',
                        border: '1px solid var(--theme-error-400, #ef4444)',
                        backgroundColor: 'var(--theme-error-50, rgba(239, 68, 68, 0.08))',
                        color: 'var(--theme-error-600, #dc2626)',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: isBulkDeleting ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <Trash2 size={13} />
                      <span>
                        {isRtl
                          ? `حذف المحدد (${selectedVisibleIds.length})`
                          : `Delete Selected (${selectedVisibleIds.length})`}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <div
                style={{
                  overflowX: 'auto',
                  borderRadius: '8px',
                  border: '1px solid var(--theme-elevation-150, #e2e8f0)',
                  backgroundColor: 'var(--theme-elevation-0, #ffffff)',
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13px',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
                        borderBottom: '1px solid var(--theme-elevation-150, #e2e8f0)',
                        textAlign: isRtl ? 'right' : 'left',
                      }}
                    >
                      {canDelete && (
                        <th style={{ width: '38px', padding: '10px 10px', textAlign: 'center' }}>
                          <input
                            ref={selectAllCheckboxRef}
                            type="checkbox"
                            checked={allVisibleSelected}
                            disabled={isBulkDeleting || visibleVariantIds.length === 0}
                            onChange={handleToggleSelectAll}
                            aria-label={isRtl ? 'تحديد كل المتغيرات' : 'Select all variations'}
                            data-testid="select-all-variants-checkbox"
                            style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                        </th>
                      )}
                      <th style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {isRtl ? 'الاسم / SKU' : 'Title'}
                      </th>
                      <th style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {isRtl ? 'خيارات المتغير' : 'Options'}
                      </th>
                      <th style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {isRtl ? 'المخزون' : 'Inventory'}
                      </th>
                      <th style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {isRtl ? 'السعر' : 'Price'}
                      </th>
                      <th
                        style={{
                          padding: '10px 12px',
                          fontWeight: 600,
                          textAlign: isRtl ? 'left' : 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isRtl ? 'الإجراءات' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedVisibleVariants.map((variant) => {
                      const variantId = String(variant.id)
                      const optionLabels = getOrderedOptionLabels(variant, orderedVariantTypes)
                      const isConfirming = confirmDeleteId === variantId
                      const isDeleting = deletingId === variantId
                      const isSelected = selectedVisibleSet.has(variantId)
                      const priceDisplay = defaultCurrency
                        ? resolveAdminProductPriceDisplay(variant, defaultCurrency)
                        : null
                      const priceText =
                        priceDisplay?.status === 'priced'
                          ? priceDisplay.formattedPrice
                          : priceDisplay?.status === 'fallback'
                            ? priceDisplay.formattedFallbackPrice
                            : isRtl
                              ? 'يرث سعر المنتج'
                              : 'Inherits product'

                      return (
                        <tr
                          key={variantId}
                          data-testid={`variant-row-${variantId}`}
                          style={{
                            borderBottom: '1px solid var(--theme-elevation-100, #f1f5f9)',
                            verticalAlign: 'middle',
                            backgroundColor: isSelected
                              ? 'var(--theme-elevation-50, rgba(59, 130, 246, 0.06))'
                              : undefined,
                          }}
                        >
                          {canDelete && (
                            <td style={{ width: '38px', padding: '10px 10px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                disabled={isBulkDeleting}
                                onChange={() => handleToggleSelectVariant(variantId)}
                                aria-label={
                                  isRtl
                                    ? `تحديد ${variant.title || variantId}`
                                    : `Select ${variant.title || variantId}`
                                }
                                data-testid={`select-variant-${variantId}`}
                                style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                              />
                            </td>
                          )}
                          <td style={{ padding: '10px 12px', fontWeight: 500 }}>
                          <button
                            type="button"
                            onClick={() => handleEditVariant(variantId)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '10px',
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              color: 'var(--theme-text, #0f172a)',
                              fontWeight: 500,
                              cursor: 'pointer',
                              textAlign: isRtl ? 'right' : 'left',
                            }}
                          >
                            <VariantRowThumbnail
                              variantId={variantId}
                              variant={variant}
                              isRtl={isRtl}
                            />
                            <span
                              style={{
                                textDecoration: 'underline',
                                textUnderlineOffset: '3px',
                              }}
                            >
                              {variant.title || variantId}
                            </span>
                          </button>
                        </td>

                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {optionLabels.length > 0 ? (
                              optionLabels.map((optLabel, idx) => (
                                <span
                                  key={`${variantId}-opt-${idx}`}
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    fontSize: '12px',
                                    backgroundColor:
                                      'var(--theme-elevation-100, rgba(0, 0, 0, 0.06))',
                                    color: 'var(--theme-text, #0f172a)',
                                  }}
                                >
                                  {optLabel}
                                </span>
                              ))
                            ) : (
                              <span style={{ color: 'var(--theme-elevation-500, #94a3b8)' }}>
                                —
                              </span>
                            )}
                          </div>
                        </td>

                        <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          {formatVariantInventory(variant.inventory, isRtl)}
                        </td>

                        <td
                          style={{
                            padding: '10px 12px',
                            whiteSpace: 'nowrap',
                            color:
                              priceDisplay?.status === 'priced'
                                ? 'var(--theme-text, #0f172a)'
                                : 'var(--theme-elevation-550, #64748b)',
                          }}
                        >
                          {priceText}
                        </td>

                        <td
                          style={{
                            padding: '10px 12px',
                            textAlign: isRtl ? 'left' : 'right',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isConfirming ? (
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleDeleteVariant(variant)}
                                data-testid={`confirm-delete-variant-${variantId}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '4px 10px',
                                  borderRadius: '4px',
                                  border: '1px solid var(--theme-error-500, #dc2626)',
                                  backgroundColor: 'var(--theme-error-500, #dc2626)',
                                  color: '#ffffff',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: isDeleting ? 'wait' : 'pointer',
                                }}
                              >
                                {isDeleting ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Trash2 size={12} />
                                )}
                                <span>{isRtl ? 'تأكيد الحذف' : 'Confirm'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                                  backgroundColor: 'transparent',
                                  color: 'var(--theme-text, #0f172a)',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                              >
                                {isRtl ? 'إلغاء' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() => handleEditVariant(variantId)}
                                  aria-label={isRtl ? 'تعديل المتغير' : 'Edit variation'}
                                  title={isRtl ? 'تعديل' : 'Edit'}
                                  data-testid={`edit-variant-${variantId}`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '5px',
                                    border: '1px solid var(--theme-elevation-200, #cbd5e1)',
                                    backgroundColor: 'transparent',
                                    color: 'var(--theme-text, #0f172a)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Pencil size={13} />
                                </button>
                              )}

                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(variantId)}
                                  aria-label={isRtl ? 'حذف المتغير' : 'Delete variation'}
                                  title={isRtl ? 'حذف المتغير' : 'Delete variation'}
                                  data-testid={`delete-variant-${variantId}`}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '5px',
                                    border:
                                      '1px solid var(--theme-error-300, rgba(239, 68, 68, 0.4))',
                                    backgroundColor: 'transparent',
                                    color: 'var(--theme-error-500, #dc2626)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </>
      )}

      {description && <FieldDescription description={description} path={path} />}

      <DocumentDrawer
        initialData={initialDrawerData}
        onDelete={handleDrawerDelete}
        onSave={handleDrawerSave}
      />

      {isBulkEditorOpen && docID && (
        <React.Suspense fallback={null}>
          <LazyBulkEditorModal
            isOpen={isBulkEditorOpen}
            initialProductId={String(docID)}
            initialProductTitle={resolvedProductTitle || String(docID)}
            reloadOnSaveClose={false}
            onClose={handleCloseBulkEditor}
          />
        </React.Suspense>
      )}
    </div>
  )
}

export const ProductVariantsField = withCondition(ProductVariantsFieldComponent)
export default ProductVariantsField
