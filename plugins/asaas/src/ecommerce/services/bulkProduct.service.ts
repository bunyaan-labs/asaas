import 'only-server'

import type { Payload } from 'payload'
import { getCategoriesByRootSlug } from '@bunyaan/payload-categorization'
import {
  asaasEcommerceCurrencies,
  CURRENCY_MAP,
  resolveStoreEnabledCurrencies,
} from '../../core/static/currencies'
import { fromSmallestUnit, toSmallestUnit } from '../../core/utils/currency'
import { resolveActiveCurrency } from '../../core/utils/getActiveCurrency'
import { collectionHasDrafts } from '../../content/utils/drafts'
import { sortVariantsSystematically } from '../admin/bulk-editor/types'
import { computeParentInventoryFromVariants, INFINITE_INVENTORY } from '../utils/inventory'
import { extractRefId, isVariantMatchingProductTypes } from '../utils/variantVisibility'
import { buildActiveVariantsWhere, collectionHasTrash } from '../utils/syncVariantVisibility'

export { sortVariantsSystematically }

export type BulkCurrencyFields = {
  [key: `priceIn${string}`]: number | boolean | null | undefined
  [key: `compareAtPriceIn${string}`]: number | null | undefined
}

export interface BulkMediaItem {
  id: string
  url?: string
  thumbnailURL?: string
  alt?: string
  filename?: string
}

export interface BulkVariantItem extends BulkCurrencyFields {
  id: string
  productId: string
  title: string
  optionsTitle: string
  priceInUSD: number | null
  compareAtPriceInUSD: number | null
  prices: Record<string, number | null>
  compareAtPrices: Record<string, number | null>
  priceEnabled: Record<string, boolean>
  inventory: number | null
  _status: 'published' | 'draft'
  /** Variation schema stores a single `image` upload field. */
  image: BulkMediaItem | null
  updatedAt: string
}

export interface BulkProductItem extends BulkCurrencyFields {
  id: string
  title: string
  slug: string
  priceInUSD: number | null
  compareAtPriceInUSD: number | null
  prices: Record<string, number | null>
  compareAtPrices: Record<string, number | null>
  priceEnabled: Record<string, boolean>
  inventory: number | null
  _status: 'published' | 'draft'
  categories: Array<{ id: string; title: string }>
  thumbnail: BulkMediaItem | null
  gallery: BulkMediaItem[]
  shippingRule: 'all' | 'custom' | 'digital' | null
  enableVariants?: boolean
  variants?: BulkVariantItem[]
  updatedAt: string
}

export interface BulkProductsQueryParams {
  page?: number
  limit?: number
  productId?: string
  search?: string
  categoryId?: string
  status?: 'all' | 'published' | 'draft'
  stockStatus?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  sort?: string
}

export interface BulkProductsFetchResult {
  docs: BulkProductItem[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
  defaultCurrency: string
  enabledCurrencies: string[]
}

export interface BulkProductUpdateData extends BulkCurrencyFields {
  title?: string
  slug?: string
  priceInUSD?: number | null
  compareAtPriceInUSD?: number | null
  prices?: Record<string, number | null>
  compareAtPrices?: Record<string, number | null>
  inventory?: number | null
  _status?: 'published' | 'draft'
  categories?: string[]
  /** Parent `products` schema primary thumbnail upload ID. */
  thumbnail?: string | null
  /** Parent `products` schema gallery upload IDs (`hasMany: true`). */
  gallery?: string[]
  /** Variation `variants` schema image upload ID. */
  image?: string | null
  shippingRule?: 'all' | 'custom' | 'digital'
}

export interface BulkProductUpdatePayload {
  id: string
  isVariant?: boolean
  data: BulkProductUpdateData
}

export interface BulkUpdateResult {
  total: number
  updated: number
  failed: number
  errors: Array<{ id: string; title?: string; error: string }>
}

const ALL_CURRENCY_CODES = asaasEcommerceCurrencies.map((c) => c.code.toUpperCase())

const CURRENCY_SELECT_FIELDS: Record<string, true> = {}
for (const code of ALL_CURRENCY_CODES) {
  CURRENCY_SELECT_FIELDS[`priceIn${code}`] = true
  CURRENCY_SELECT_FIELDS[`compareAtPriceIn${code}`] = true
  CURRENCY_SELECT_FIELDS[`priceIn${code}Enabled`] = true
}

function sanitizeSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizeMediaRelationId(raw: unknown): string | null {
  const id = extractRefId(raw)
  if (!id || id === 'custom') return null
  return id
}

function formatMediaItem(raw: any, fallbackTitle?: string): BulkMediaItem | null {
  if (!raw) return null
  if (typeof raw === 'object') {
    if (raw.value != null && raw.id == null && raw._id == null && raw.url == null) {
      return formatMediaItem(raw.value, fallbackTitle)
    }
    const id = extractRefId(raw)
    if (!id || id === 'custom') return null
    return {
      id,
      url: raw.sizes?.thumbnail?.url || raw.thumbnailURL || raw.url,
      thumbnailURL: raw.thumbnailURL || raw.sizes?.thumbnail?.url || raw.url,
      alt: raw.alt || fallbackTitle || raw.filename,
      filename: raw.filename,
    }
  }
  const id = normalizeMediaRelationId(raw)
  if (!id) return null
  return {
    id,
    url: `/api/product-media/${id}`,
    alt: fallbackTitle,
  }
}

function formatMediaGallery(raw: any, fallbackTitle?: string): BulkMediaItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray(raw.docs)
      ? raw.docs
      : []
  const seen = new Set<string>()
  const formatted: BulkMediaItem[] = []
  for (const entry of list) {
    const item = formatMediaItem(entry, fallbackTitle)
    if (item && !seen.has(item.id)) {
      seen.add(item.id)
      formatted.push(item)
    }
  }
  return formatted
}

/**
 * Converts persisted integer smallest-unit `priceIn<CUR>` / `compareAtPriceIn<CUR>` fields
 * into major display units via `fromSmallestUnit(raw, code)` (respecting `0`, `2`, and `3` decimal currencies
 * as well as `priceIn<CUR>Enabled === false`).
 */
export function extractMajorUnitCurrencyFields(rawDoc: Record<string, unknown>): {
  prices: Record<string, number | null>
  compareAtPrices: Record<string, number | null>
  priceEnabled: Record<string, boolean>
  flatFields: BulkCurrencyFields
} {
  const prices: Record<string, number | null> = {}
  const compareAtPrices: Record<string, number | null> = {}
  const priceEnabled: Record<string, boolean> = {}
  const flatFields: BulkCurrencyFields = {}

  for (const code of ALL_CURRENCY_CODES) {
    const priceKey = `priceIn${code}` as const
    const compareKey = `compareAtPriceIn${code}` as const
    const enabledKey = `priceIn${code}Enabled` as const

    const hasEnabled = Object.prototype.hasOwnProperty.call(rawDoc, enabledKey)
    const isExplicitlyDisabled = hasEnabled && rawDoc[enabledKey] === false

    const rawPrice = rawDoc[priceKey]
    const rawCompare = rawDoc[compareKey]

    const majorPrice =
      !isExplicitlyDisabled && typeof rawPrice === 'number' && Number.isFinite(rawPrice)
        ? fromSmallestUnit(rawPrice, code)
        : null
    const majorCompare =
      !isExplicitlyDisabled && typeof rawCompare === 'number' && Number.isFinite(rawCompare)
        ? fromSmallestUnit(rawCompare, code)
        : null

    const enabled = hasEnabled ? rawDoc[enabledKey] === true : majorPrice !== null && majorPrice >= 0

    prices[code] = majorPrice
    compareAtPrices[code] = majorCompare
    priceEnabled[code] = enabled

    flatFields[priceKey] = majorPrice
    flatFields[compareKey] = majorCompare
    flatFields[enabledKey] = enabled
  }

  return {
    prices,
    compareAtPrices,
    priceEnabled,
    flatFields,
  }
}

/**
 * Converts major-unit spreadsheet edits back into integer smallest units via `toSmallestUnit(major, code)`,
 * automatically activating `priceIn<CUR>Enabled = true` when a positive price is set and disabling it when cleared.
 */
export function applySmallestUnitCurrencyUpdates(
  inputData: BulkProductUpdateData,
  targetData: Record<string, unknown>,
): void {
  const priceUpdates = new Map<string, unknown>()
  const compareUpdates = new Map<string, unknown>()
  const enabledUpdates = new Map<string, boolean>()

  if (inputData.prices && typeof inputData.prices === 'object') {
    for (const [rawCode, val] of Object.entries(inputData.prices)) {
      const code = rawCode.trim().toUpperCase()
      if (CURRENCY_MAP[code]) {
        priceUpdates.set(code, val)
      }
    }
  }

  if (inputData.compareAtPrices && typeof inputData.compareAtPrices === 'object') {
    for (const [rawCode, val] of Object.entries(inputData.compareAtPrices)) {
      const code = rawCode.trim().toUpperCase()
      if (CURRENCY_MAP[code]) {
        compareUpdates.set(code, val)
      }
    }
  }

  for (const [key, val] of Object.entries(inputData)) {
    if (val === undefined) continue

    if (key.startsWith('priceIn') && key.endsWith('Enabled')) {
      const code = key.slice('priceIn'.length, -'Enabled'.length).toUpperCase()
      if (CURRENCY_MAP[code] && typeof val === 'boolean') {
        enabledUpdates.set(code, val)
      }
      continue
    }

    if (key.startsWith('priceIn')) {
      const code = key.slice('priceIn'.length).toUpperCase()
      if (CURRENCY_MAP[code]) {
        priceUpdates.set(code, val)
      }
      continue
    }

    if (key.startsWith('compareAtPriceIn')) {
      const code = key.slice('compareAtPriceIn'.length).toUpperCase()
      if (CURRENCY_MAP[code]) {
        compareUpdates.set(code, val)
      }
    }
  }

  for (const [code, rawVal] of priceUpdates.entries()) {
    if (rawVal === null || rawVal === '' || Number.isNaN(Number(rawVal))) {
      targetData[`priceIn${code}`] = null
      if (!enabledUpdates.has(code)) {
        targetData[`priceIn${code}Enabled`] = false
      }
    } else {
      const num = Number(rawVal)
      if (num < 0) {
        throw new Error(`Selling Price in ${code} cannot be less than 0.`)
      }
      const smallest = toSmallestUnit(num, code)
      targetData[`priceIn${code}`] = smallest
      if (!enabledUpdates.has(code)) {
        targetData[`priceIn${code}Enabled`] = true
      }
    }
  }

  for (const [code, rawVal] of compareUpdates.entries()) {
    if (rawVal === null || rawVal === '' || Number.isNaN(Number(rawVal))) {
      targetData[`compareAtPriceIn${code}`] = null
    } else {
      const num = Number(rawVal)
      if (num < 0) {
        throw new Error(`Compare-at Price in ${code} cannot be less than 0.`)
      }
      targetData[`compareAtPriceIn${code}`] = toSmallestUnit(num, code)
    }
  }

  for (const [code, enabled] of enabledUpdates.entries()) {
    targetData[`priceIn${code}Enabled`] = enabled
  }
}

async function resolveBulkEditorStoreCurrencies(payload: Payload): Promise<{
  defaultCurrency: string
  enabledCurrencies: string[]
}> {
  let settings: Record<string, unknown> | null = null
  if (typeof payload.findGlobal === 'function') {
    try {
      settings = (await payload.findGlobal({
        slug: 'settings' as any,
        depth: 0,
        overrideAccess: true,
      })) as Record<string, unknown>
    } catch {
      settings = null
    }
  }
  const defaultCurrency = resolveActiveCurrency(settings)
  const enabledCurrencies = resolveStoreEnabledCurrencies(settings, defaultCurrency)
  return { defaultCurrency, enabledCurrencies }
}

/**
 * Fetches products for the bulk editor spreadsheet with filtering, pagination, and linked variants
 */
export async function fetchProductsForBulkEditor(
  payload: Payload,
  params: BulkProductsQueryParams = {},
): Promise<BulkProductsFetchResult> {
  const {
    page = 1,
    limit = 25,
    productId,
    search = '',
    categoryId,
    status = 'all',
    stockStatus = 'all',
    sort = '-createdAt',
  } = params

  const { defaultCurrency, enabledCurrencies } = await resolveBulkEditorStoreCurrencies(payload)

  const whereConditions: any[] = []

  // 0. Exact Product ID Filter (e.g., when opened from a specific Product document page)
  if (productId && productId.trim().length > 0) {
    whereConditions.push({
      id: { equals: productId.trim() },
    })
  }

  // 1. Text Search (Title or Slug)
  if (search && search.trim().length > 0) {
    const cleanSearch = search.trim()
    whereConditions.push({
      or: [{ title: { like: cleanSearch } }, { slug: { like: cleanSearch } }],
    })
  }

  // 2. Category Filter
  if (categoryId && categoryId !== 'all') {
    whereConditions.push({
      categories: { contains: categoryId },
    })
  }

  // 3. Status Filter
  if (status === 'published' || status === 'draft') {
    whereConditions.push({
      _status: { equals: status },
    })
  }

  // 4. Stock Status Filter
  if (stockStatus === 'in_stock') {
    whereConditions.push({
      or: [{ inventory: { greater_than: 0 } }, { inventory: { equals: INFINITE_INVENTORY } }],
    })
  } else if (stockStatus === 'low_stock') {
    whereConditions.push({
      and: [{ inventory: { greater_than: 0 } }, { inventory: { less_than_equal: 5 } }],
    })
  } else if (stockStatus === 'out_of_stock') {
    whereConditions.push({
      inventory: { equals: 0 },
    })
  }

  const where =
    whereConditions.length > 0
      ? whereConditions.length === 1
        ? whereConditions[0]
        : { and: whereConditions }
      : undefined

  const result = await payload.find({
    collection: 'products' as any,
    page,
    limit,
    sort,
    where,
    depth: 1,
    draft: true,
    select: {
      title: true,
      slug: true,
      ...CURRENCY_SELECT_FIELDS,
      inventory: true,
      _status: true,
      categories: true,
      thumbnail: true,
      gallery: true,
      shippingRule: true,
      enableVariants: true,
      variantTypes: true,
      updatedAt: true,
    },
  })

  // 1. Batch fetch variants for all variable products on this page in ONE query (eliminates N+1)
  const parentDocsById = new Map<string, any>()
  for (const d of result.docs as any[]) {
    if (d.enableVariants) {
      parentDocsById.set(String(d.id), d)
    }
  }
  const parentIds = Array.from(parentDocsById.keys())

  const variantsByProductId = new Map<string, BulkVariantItem[]>()

  if (parentIds.length > 0) {
    try {
      const variantsHaveDrafts = collectionHasDrafts(payload, 'variants')
      const variantsHaveTrash = collectionHasTrash(payload, 'variants')
      const variantsResult = await payload.find({
        collection: 'variants' as any,
        where: buildActiveVariantsWhere(
          payload,
          [{ product: { in: parentIds } }, { hiddenByVariantTypes: { not_equals: true } }],
          'variants',
        ),
        depth: 1,
        draft: true,
        pagination: false,
        limit: Math.max(2500, parentIds.length * 100),
        select: {
          product: true,
          title: true,
          options: true,
          hiddenByVariantTypes: true,
          ...(variantsHaveTrash ? { deletedAt: true } : {}),
          ...CURRENCY_SELECT_FIELDS,
          inventory: true,
          ...(variantsHaveDrafts ? { _status: true } : {}),
          image: true,
          updatedAt: true,
        },
      })

      if (variantsResult?.docs?.length > 0) {
        for (const v of variantsResult.docs as any[]) {
          const prodId =
            typeof v.product === 'object' && v.product !== null
              ? String(v.product.id)
              : String(v.product)

          const parentDoc = parentDocsById.get(prodId)
          if (parentDoc && !isVariantMatchingProductTypes(v, parentDoc.variantTypes)) {
            continue
          }

          const optionsTitle = Array.isArray(v.options)
            ? v.options
                .map((opt: any) =>
                  typeof opt === 'object' ? opt.label || opt.value || opt.id : opt,
                )
                .filter(Boolean)
                .join(' / ')
            : v.title || 'Variant'

          const vCurrencies = extractMajorUnitCurrencyFields(v)

          const variantItem: BulkVariantItem = {
            ...vCurrencies.flatFields,
            id: String(v.id),
            productId: prodId,
            title: v.title || optionsTitle,
            optionsTitle: optionsTitle || v.title || 'Variant',
            priceInUSD: vCurrencies.prices.USD ?? null,
            compareAtPriceInUSD: vCurrencies.compareAtPrices.USD ?? null,
            prices: vCurrencies.prices,
            compareAtPrices: vCurrencies.compareAtPrices,
            priceEnabled: vCurrencies.priceEnabled,
            inventory: typeof v.inventory === 'number' ? v.inventory : INFINITE_INVENTORY,
            _status: variantsHaveDrafts
              ? v._status === 'published'
                ? 'published'
                : 'draft'
              : parentDoc?._status === 'draft'
                ? 'draft'
                : 'published',
            image: formatMediaItem(v.image, v.title || optionsTitle),
            updatedAt: v.updatedAt || new Date().toISOString(),
          }

          let list = variantsByProductId.get(prodId)
          if (!list) {
            list = []
            variantsByProductId.set(prodId, list)
          }
          list.push(variantItem)
        }
      }
    } catch {
      // Continue if variants collection is not active
    }
  }

  // 2. Format docs to clean BulkProductItem representation
  const docs: BulkProductItem[] = []

  for (const doc of result.docs as any[]) {
    const formattedThumbnail = formatMediaItem(doc.thumbnail, doc.title)
    const formattedGallery = formatMediaGallery(doc.gallery, doc.title)

    const formattedCategories = Array.isArray(doc.categories)
      ? doc.categories.map((c: any) => {
          if (typeof c === 'object' && c !== null) {
            return { id: String(c.id), title: c.title || 'Category' }
          }
          return { id: String(c), title: 'Category' }
        })
      : []

    const rawVariants = variantsByProductId.get(String(doc.id)) || []
    const variants = sortVariantsSystematically(rawVariants)
    const docCurrencies = extractMajorUnitCurrencyFields(doc)

    const computedParentInventory =
      Boolean(doc.enableVariants) && variants.length > 0
        ? computeParentInventoryFromVariants(variants)
        : typeof doc.inventory === 'number'
          ? doc.inventory
          : INFINITE_INVENTORY

    docs.push({
      ...docCurrencies.flatFields,
      id: String(doc.id),
      title: doc.title || '',
      slug: doc.slug || '',
      priceInUSD: docCurrencies.prices.USD ?? null,
      compareAtPriceInUSD: docCurrencies.compareAtPrices.USD ?? null,
      prices: docCurrencies.prices,
      compareAtPrices: docCurrencies.compareAtPrices,
      priceEnabled: docCurrencies.priceEnabled,
      inventory: computedParentInventory,
      _status: doc._status === 'published' ? 'published' : 'draft',
      categories: formattedCategories,
      thumbnail: formattedThumbnail,
      gallery: formattedGallery,
      shippingRule: doc.shippingRule || 'all',
      enableVariants: Boolean(doc.enableVariants),
      variants: variants.length > 0 ? variants : undefined,
      updatedAt: doc.updatedAt || new Date().toISOString(),
    })
  }

  return {
    docs,
    totalDocs: result.totalDocs,
    totalPages: result.totalPages,
    page: result.page || 1,
    limit: result.limit || limit,
    hasNextPage: result.hasNextPage,
    hasPrevPage: result.hasPrevPage,
    defaultCurrency,
    enabledCurrencies,
  }
}

let categoriesCache: {
  at: number
  data: Array<{ id: string; title: string; slug: string; parent: string | null }>
} | null = null

const CATEGORIES_CACHE_TTL_MS = 300_000 // 5 minutes

/**
 * Manually invalidates the in-memory product categories cache
 */
export function invalidateProductCategoriesCache(): void {
  categoriesCache = null
}

/**
 * Fetches available product categories for dropdown selectors with 5-minute memory cache
 */
export async function fetchProductCategories(payload: Payload) {
  if (categoriesCache && Date.now() - categoriesCache.at < CATEGORIES_CACHE_TTL_MS) {
    return categoriesCache.data
  }

  try {
    const categoriesRes = await getCategoriesByRootSlug('products', { depth: 1 }, payload)
    const categories = Array.isArray(categoriesRes)
      ? categoriesRes
      : ((categoriesRes as any)?.docs ?? [])
    const mapped = categories.map((cat: any) => ({
      id: String(cat.id),
      title: cat.title || 'Category',
      slug: cat.slug || '',
      parent: cat.parent
        ? typeof cat.parent === 'object'
          ? String(cat.parent.id)
          : String(cat.parent)
        : null,
    }))
    categoriesCache = { at: Date.now(), data: mapped }
    return mapped
  } catch (err) {
    payload.logger.error(`[BulkProductService] Error fetching categories: ${err}`)
    return []
  }
}

/**
 * Fetches media gallery from product-media collection for thumbnail picker
 */
export async function fetchProductMediaList(
  payload: Payload,
  { page = 1, limit = 20, search = '' }: { page?: number; limit?: number; search?: string } = {},
) {
  try {
    const where: any = search?.trim()
      ? {
          or: [{ filename: { like: search.trim() } }, { alt: { like: search.trim() } }],
        }
      : undefined

    const result = await payload.find({
      collection: 'product-media' as any,
      page,
      limit,
      where,
      sort: '-createdAt',
      depth: 0,
    })

    return {
      docs: result.docs.map((item: any) => ({
        id: String(item.id),
        filename: item.filename,
        alt: item.alt || item.filename,
        url: item.sizes?.thumbnail?.url || item.thumbnailURL || item.url,
        thumbnailURL: item.thumbnailURL || item.sizes?.thumbnail?.url || item.url,
        mimeType: item.mimeType,
        filesize: item.filesize,
      })),
      totalDocs: result.totalDocs,
      totalPages: result.totalPages,
      page: result.page || 1,
    }
  } catch (err) {
    payload.logger.error(`[BulkProductService] Error fetching product media: ${err}`)
    return { docs: [], totalDocs: 0, totalPages: 0, page: 1 }
  }
}

/**
 * Creates a new media record in 'product-media' collection from an uploaded file buffer
 */
export async function uploadDirectProductMedia(
  payload: Payload,
  {
    buffer,
    filename,
    mimeType,
    alt,
  }: {
    buffer: Buffer
    filename: string
    mimeType: string
    alt?: string
  },
) {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()

  const doc = await payload.create({
    collection: 'product-media' as any,
    data: {
      alt: alt || safeFilename.replace(/\.[^/.]+$/, ''),
    },
    file: {
      data: buffer,
      mimetype: mimeType,
      name: safeFilename,
      size: buffer.length,
    },
  })

  return {
    id: String(doc.id),
    filename: doc.filename,
    alt: (doc as any).alt || doc.filename,
    url: (doc as any).sizes?.thumbnail?.url || (doc as any).thumbnailURL || (doc as any).url,
    thumbnailURL:
      (doc as any).thumbnailURL || (doc as any).sizes?.thumbnail?.url || (doc as any).url,
  }
}

/**
 * Executes batch updates on products and variants using bounded parallel batching (concurrency = 5)
 * to maximize throughput while avoiding database connection pool exhaustion.
 */
export async function executeBulkUpdateProducts(
  payload: Payload,
  updates: BulkProductUpdatePayload[],
  options?: { batchSize?: number },
): Promise<BulkUpdateResult> {
  const result: BulkUpdateResult = {
    total: updates.length,
    updated: 0,
    failed: 0,
    errors: [],
  }

  const batchSize = Math.max(1, options?.batchSize ?? 5)

  const processSingleUpdate = async (update: BulkProductUpdatePayload) => {
    if (!update.id) {
      return { success: false, id: 'unknown', error: 'Missing document ID' }
    }

    try {
      if (update.isVariant) {
        const variantData: Record<string, any> = {}

        if (typeof update.data.title === 'string' && update.data.title.trim()) {
          variantData.title = update.data.title.trim()
        }

        applySmallestUnitCurrencyUpdates(update.data, variantData)

        if (update.data.inventory !== undefined) {
          variantData.inventory =
            update.data.inventory === null || isNaN(Number(update.data.inventory))
              ? INFINITE_INVENTORY
              : Math.max(INFINITE_INVENTORY, Math.floor(Number(update.data.inventory)))
        }

        const variantsHaveDrafts = collectionHasDrafts(payload, 'variants')
        if (
          variantsHaveDrafts &&
          (update.data._status === 'published' || update.data._status === 'draft')
        ) {
          variantData._status = update.data._status
        }

        // Variants schema uses `image` exclusively (no `thumbnail` or `gallery`)
        const variantImageInput =
          update.data.image !== undefined ? update.data.image : update.data.thumbnail
        if (variantImageInput !== undefined) {
          variantData.image = normalizeMediaRelationId(variantImageInput)
        }

        await payload.update({
          collection: 'variants' as any,
          id: update.id,
          data: variantData,
          ...(variantsHaveDrafts ? { draft: variantData._status === 'draft' } : {}),
        })

        return { success: true, id: update.id }
      } else {
        const dataToUpdate: Record<string, any> = {}

        if (typeof update.data.title === 'string' && update.data.title.trim()) {
          dataToUpdate.title = update.data.title.trim()
        }

        if (typeof update.data.slug === 'string' && update.data.slug.trim()) {
          dataToUpdate.slug = sanitizeSlug(update.data.slug)
        }

        applySmallestUnitCurrencyUpdates(update.data, dataToUpdate)

        if (update.data.inventory !== undefined) {
          const existingDoc =
            typeof payload.findByID === 'function'
              ? await payload
                  .findByID({
                    collection: 'products' as any,
                    id: update.id,
                    depth: 0,
                    overrideAccess: true,
                  })
                  .catch(() => null)
              : null

          const hasVariants =
            Boolean((existingDoc as any)?.enableVariants) &&
            Array.isArray((existingDoc as any)?.variants?.docs ?? (existingDoc as any)?.variants) &&
            ((existingDoc as any)?.variants?.docs ?? (existingDoc as any)?.variants).length > 0

          if (!hasVariants) {
            dataToUpdate.inventory =
              update.data.inventory === null || isNaN(Number(update.data.inventory))
                ? INFINITE_INVENTORY
                : Math.max(INFINITE_INVENTORY, Math.floor(Number(update.data.inventory)))
          }
        }

        if (update.data._status === 'published' || update.data._status === 'draft') {
          dataToUpdate._status = update.data._status
        }

        if (Array.isArray(update.data.categories)) {
          dataToUpdate.categories = update.data.categories.filter(Boolean)
        }

        // Parent product schema uses `thumbnail` and `gallery` exclusively
        const productThumbInput =
          update.data.thumbnail !== undefined ? update.data.thumbnail : update.data.image
        if (productThumbInput !== undefined) {
          dataToUpdate.thumbnail = normalizeMediaRelationId(productThumbInput)
        }

        if (Array.isArray(update.data.gallery)) {
          const seenGalleryIds = new Set<string>()
          const galleryIds: string[] = []
          for (const item of update.data.gallery) {
            const mediaId = normalizeMediaRelationId(item)
            if (mediaId && !seenGalleryIds.has(mediaId)) {
              seenGalleryIds.add(mediaId)
              galleryIds.push(mediaId)
            }
          }
          dataToUpdate.gallery = galleryIds
        }

        if (
          update.data.shippingRule === 'all' ||
          update.data.shippingRule === 'custom' ||
          update.data.shippingRule === 'digital'
        ) {
          dataToUpdate.shippingRule = update.data.shippingRule
        }

        await payload.update({
          collection: 'products' as any,
          id: update.id,
          data: dataToUpdate,
          draft: dataToUpdate._status === 'draft',
        })

        return { success: true, id: update.id }
      }
    } catch (err: any) {
      return {
        success: false,
        id: update.id,
        title: update.data?.title,
        error: err?.message || 'Failed to update document',
      }
    }
  }

  // Execute in bounded parallel chunks of `batchSize`
  for (let i = 0; i < updates.length; i += batchSize) {
    const chunk = updates.slice(i, i + batchSize)
    const chunkResults = await Promise.all(chunk.map(processSingleUpdate))
    for (const res of chunkResults) {
      if (res.success) {
        result.updated++
      } else {
        result.failed++
        result.errors.push({
          id: res.id,
          title: res.title,
          error: res.error || 'Failed to update document',
        })
      }
    }
  }

  return result
}
