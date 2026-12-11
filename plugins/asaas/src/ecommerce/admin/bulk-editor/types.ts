import { getCurrencyMeta } from '../../../core/static/currencies'
import { getCurrencyDecimals } from '../../../core/utils/currency'
import type {
  BulkCurrencyFields,
  BulkMediaItem,
  BulkProductItem,
  BulkVariantItem,
} from '../../services/bulkProduct.service'

export type { BulkCurrencyFields, BulkMediaItem, BulkProductItem, BulkVariantItem }

export interface SpreadsheetProductRow extends BulkCurrencyFields {
  id: string
  productId: string // same as id for parent, parent's id for variant
  isVariant: boolean
  isParentWithVariants: boolean
  variantsCount: number
  isExpanded?: boolean

  // Display & Edit Fields
  title: string
  optionsTitle?: string
  slug: string
  priceInUSD: number | null
  compareAtPriceInUSD: number | null
  prices?: Record<string, number | null>
  compareAtPrices?: Record<string, number | null>
  priceEnabled?: Record<string, boolean>
  inventory: number | null
  _status: 'published' | 'draft'
  categories: Array<{ id: string; title: string }>
  /** Parent `products` schema thumbnail upload (null for variation rows). */
  thumbnail: BulkMediaItem | null
  /** Parent `products` schema gallery uploads (`[]` for variation rows). */
  gallery: BulkMediaItem[]
  /** Variation `variants` schema image upload (null for parent product rows). */
  image: BulkMediaItem | null
  shippingRule: 'all' | 'custom' | 'digital' | null

  // Dirty State
  _isDirty?: boolean
  _dirtyFields?: Record<string, boolean>
  _original?: Record<string, any>
}

export interface BulkProductRow extends BulkProductItem {
  _isDirty?: boolean
  _dirtyFields?: Record<string, boolean>
  _original?: BulkProductItem
}

export interface CategoryOption {
  id: string
  title: string
  slug?: string
  parent?: string | null
}

export interface MediaOption {
  id: string
  filename?: string
  alt?: string
  url?: string
  thumbnailURL?: string
  mimeType?: string
  filesize?: number
}

export interface BulkFilterState {
  productId?: string
  search: string
  categoryId: string
  status: 'all' | 'published' | 'draft'
  stockStatus: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  sort: string
  page: number
  limit: number
}

/**
 * Systematically sorts variants by standard size hierarchy (XXS -> XS -> S -> M -> L -> XL -> 2XL -> 3XL)
 * followed by alphabetical options title comparison.
 */
export function sortVariantsSystematically<T extends { title?: string; optionsTitle?: string }>(
  variants: T[],
): T[] {
  // Ordered from most-specific multi-word / long tokens down to single words
  // so that "extra large" matches before "large", "extra small" before "small", etc.
  const sizePriorityRules: Array<{ regex: RegExp; score: number }> = [
    { regex: /\b(xxxl|3xl)\b/i, score: 8 },
    { regex: /\b(xxl|2xl)\b/i, score: 7 },
    { regex: /\b(extra\s*large|xl|1xl)\b/i, score: 6 },
    { regex: /\b(large|l)\b/i, score: 5 },
    { regex: /\b(medium|med|m)\b/i, score: 4 },
    { regex: /\b(xxs)\b/i, score: 1 },
    { regex: /\b(extra\s*small|xs)\b/i, score: 2 },
    { regex: /\b(small|s)\b/i, score: 3 },
  ]

  const getScore = (text: string): number => {
    for (const rule of sizePriorityRules) {
      if (rule.regex.test(text)) {
        return rule.score
      }
    }
    return 999
  }

  return [...variants].sort((a, b) => {
    const aText = (a.optionsTitle || a.title || '').toLowerCase()
    const bText = (b.optionsTitle || b.title || '').toLowerCase()

    const aSizeScore = getScore(aText)
    const bSizeScore = getScore(bText)

    if (aSizeScore !== bSizeScore) {
      return aSizeScore - bSizeScore
    }

    return aText.localeCompare(bText, undefined, { numeric: true, sensitivity: 'base' })
  })
}

export function normalizeBulkCurrencyCode(currency?: string | null): string {
  const trimmed = typeof currency === 'string' ? currency.trim().toUpperCase() : ''
  return trimmed || 'USD'
}

export function getPriceFieldForCurrency(currency?: string | null): `priceIn${string}` {
  return `priceIn${normalizeBulkCurrencyCode(currency)}`
}

export function getComparePriceFieldForCurrency(
  currency?: string | null,
): `compareAtPriceIn${string}` {
  return `compareAtPriceIn${normalizeBulkCurrencyCode(currency)}`
}

export function getColKeyToFieldMap(activeCurrency?: string | null): Record<string, string> {
  const code = normalizeBulkCurrencyCode(activeCurrency)
  return {
    title: 'title',
    image: 'thumbnail',
    gallery: 'gallery',
    slug: 'slug',
    price: `priceIn${code}`,
    comparePrice: `compareAtPriceIn${code}`,
    inventory: 'inventory',
    status: '_status',
    category: 'categories',
    shipping: 'shippingRule',
  }
}

/**
 * Resolves the underlying schema field name for a spreadsheet column taking
 * parent-product (`thumbnail`, `gallery`) vs. variation (`image`) schemas into account.
 */
export function resolveSpreadsheetCellField(
  colKey: string,
  isVariant: boolean,
  activeCurrency?: string | null,
): string {
  if (colKey === 'image') {
    return isVariant ? 'image' : 'thumbnail'
  }
  if (colKey === 'gallery') {
    return 'gallery'
  }
  const map = getColKeyToFieldMap(activeCurrency)
  return map[colKey] || colKey
}

/**
 * Returns the primary single-image media item for a spreadsheet row
 * (`row.image` for variations, `row.thumbnail` for parent products).
 */
export function getRowPrimaryMedia(
  row: Pick<SpreadsheetProductRow, 'isVariant' | 'image' | 'thumbnail'>,
): BulkMediaItem | null {
  return row.isVariant ? (row.image ?? null) : (row.thumbnail ?? null)
}

export function getCurrencyInputStep(currency?: string | null): string {
  const decimals = getCurrencyDecimals(normalizeBulkCurrencyCode(currency))
  if (decimals <= 0) return '1'
  return `0.${'0'.repeat(decimals - 1)}1`
}

export function getCurrencyInputPlaceholder(currency?: string | null): string {
  const decimals = getCurrencyDecimals(normalizeBulkCurrencyCode(currency))
  if (decimals <= 0) return '0'
  return `0.${'0'.repeat(decimals)}`
}

/**
 * Builds a Jspreadsheet / jsuites numeric mask for `currency` using its registry decimals
 * (`0`, `2`, `3`) and placement (`prefix` vs `suffix`).
 *
 * When a native symbol contains jsuites mask metacharacters (`[.#0,-]`, such as Arabic dotted
 * symbols `ر.س` or `د.ك`), falls back to the uppercase ISO code in the numeric cell mask so
 * jsuites never misinterprets the symbol's `.` as a decimal separator.
 */
export function buildJspreadsheetCurrencyMask(currency?: string | null): string {
  const code = normalizeBulkCurrencyCode(currency)
  const meta = getCurrencyMeta(code)
  const decimals = getCurrencyDecimals(code)
  const numPattern = decimals <= 0 ? '#,##0' : `#,##0.${'0'.repeat(decimals)}`

  const symbol = meta?.symbol?.trim() || code
  const hasMaskMetaChar = /[.#0,-]/.test(symbol)
  if (hasMaskMetaChar) {
    return `${code} ${numPattern}`
  }

  return meta?.placement === 'suffix' ? `${numPattern} ${symbol}` : `${symbol} ${numPattern}`
}

export const COL_KEY_TO_FIELD: Record<string, string> = getColKeyToFieldMap('USD')

export const FIELD_TO_COL_KEY: Record<string, string> = {
  title: 'title',
  thumbnail: 'image',
  image: 'image',
  gallery: 'gallery',
  slug: 'slug',
  priceInUSD: 'price',
  compareAtPriceInUSD: 'comparePrice',
  inventory: 'inventory',
  _status: 'status',
  categories: 'category',
  shippingRule: 'shipping',
}
