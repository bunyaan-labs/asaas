export interface SearchableSiteLike {
  name?: string
  siteId?: string
  url?: string
  clientGroup?: string | null
}

/**
 * Normalizes titles and slugs into hyphenated lowercase tokens so
 * searching `alpha-store` matches `"Alpha Store"` and `alpha store` matches `alpha-store`.
 */
export function normalizeSlugToken(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Matches a managed site against a free-text query by title (`name`),
 * slug (`siteId`), domain/URL, client group, or normalized slug form.
 */
export function matchesSiteQuery(site: SearchableSiteLike, rawQuery: string): boolean {
  const trimmed = String(rawQuery || '').trim()
  if (!trimmed) return true

  const q = trimmed.toLowerCase()
  const name = String(site.name || '').toLowerCase()
  const siteId = String(site.siteId || '').toLowerCase()
  const url = String(site.url || '').toLowerCase()
  const clientGroup = String(site.clientGroup || '').toLowerCase()

  if (
    name.includes(q) ||
    siteId.includes(q) ||
    url.includes(q) ||
    clientGroup.includes(q)
  ) {
    return true
  }

  const normalizedQuery = normalizeSlugToken(trimmed)
  if (!normalizedQuery) return false

  return (
    normalizeSlugToken(name).includes(normalizedQuery) ||
    normalizeSlugToken(siteId).includes(normalizedQuery)
  )
}

export interface PaginatedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  startIndex: number
  endIndex: number
}

/**
 * Slices items into a bounded page, clamping out-of-range page numbers cleanly.
 */
export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  requestedPageSize: number,
): PaginatedResult<T> {
  const pageSize = Math.max(1, Math.floor(Number(requestedPageSize) || 12))
  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const page = Math.min(Math.max(1, Math.floor(Number(requestedPage) || 1)), totalPages)
  const startOffset = (page - 1) * pageSize
  const paged = items.slice(startOffset, startOffset + pageSize)

  return {
    items: paged,
    page,
    pageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: totalItems === 0 ? 0 : startOffset + paged.length,
  }
}

/**
 * Generates compact page number controls with `'ellipsis'` markers for large fleets.
 */
export function buildPageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | 'ellipsis'> {
  const safeTotal = Math.max(1, Math.floor(totalPages))
  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1)
  }

  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal)
  const result: Array<number | 'ellipsis'> = [1]

  const windowStart = Math.max(2, safeCurrent - 1)
  const windowEnd = Math.min(safeTotal - 1, safeCurrent + 1)

  if (windowStart > 2) {
    result.push('ellipsis')
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    result.push(p)
  }

  if (windowEnd < safeTotal - 1) {
    result.push('ellipsis')
  }

  result.push(safeTotal)
  return result
}
