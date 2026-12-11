/**
 * Asaas Pagination System — Type Definitions
 *
 * All types used by the pagination system are defined here for easy reference
 * and to keep each module focused. Developers can extend these types when
 * building custom pagination UIs.
 *
 * @module components/asaas/pagination/types
 */

// ---------------------------------------------------------------------------
// Core pagination config
// ---------------------------------------------------------------------------

/**
 * Configuration object passed to `usePagination` or `<PaginatedCollection>`.
 *
 * Works with any Payload CMS collection. Only `collection` is required —
 * everything else has sensible defaults.
 */
export interface PaginationConfig {
  /** Payload collection slug (e.g. 'posts', 'products'). */
  collection: string
  /** Number of documents per page. @default 10 */
  limit?: number
  /** Starting page number (1-indexed). @default 1 */
  initialPage?: number
  /** Payload `where` query for filtering. */
  where?: Record<string, unknown>
  /** Field sort string (e.g. '-createdAt'). @default '-createdAt' */
  sort?: string
  /** Depth for population of relationships. @default 1 */
  depth?: number
  /**
   * Payload `select` object — pick only the fields you need.
   * When omitted every field is returned.
   */
  select?: Record<string, boolean>
  /**
   * Whether to use URL search params for page state.
   * When true the current page is synced to `?page=N` in the URL,
   * enabling browser back/forward navigation.
   * @default false
   */
  syncUrl?: boolean
  /**
   * URL search-param key to use when `syncUrl` is true.
   * @default 'page'
   */
  urlParamKey?: string
  /**
   * Override access control on the Payload query.
   * @default false
   */
  overrideAccess?: boolean
  /**
   * Payload locale to use for the query (e.g. 'en', 'ar').
   * When omitted the server action reads from the `language` cookie.
   */
  locale?: string
  /**
   * The behavior mode for pagination:
   *  - 'page': Standard page-by-page replacement.
   *  - 'infinite': Appends new pages to the existing list (Load More / Infinite Scroll).
   * @default 'page'
   */
  mode?: 'page' | 'infinite'
}

// ---------------------------------------------------------------------------
// Paginated result
// ---------------------------------------------------------------------------

/**
 * Shape returned by the pagination server action.
 * Mirrors Payload's paginated response with a few additions.
 */
export interface PaginatedResult<T = Record<string, unknown>> {
  /** Array of documents for the current page. */
  docs: T[]
  /** Total number of matching documents across all pages. */
  totalDocs: number
  /** Total number of pages. */
  totalPages: number
  /** Current page number (1-indexed). */
  page: number
  /** Number of documents per page. */
  limit: number
  /** Whether there is a next page. */
  hasNextPage: boolean
  /** Whether there is a previous page. */
  hasPrevPage: boolean
  /** Next page number, or null if on the last page. */
  nextPage: number | null
  /** Previous page number, or null if on the first page. */
  prevPage: number | null
  /** Number of documents actually returned on this page (may be < limit on last page). */
  pagingCounter: number
}

// ---------------------------------------------------------------------------
// Hook return type
// ---------------------------------------------------------------------------

/**
 * Shape returned by the `usePagination` hook.
 * Provides data, loading states, and navigation helpers.
 */
export interface UsePaginationReturn<T = Record<string, unknown>> {
  // ── Data ──────────────────────────────────────────────────────────────────
  /** Documents for the current page. */
  docs: T[]
  /** Full paginated result from the server (includes totalDocs, etc.). */
  result: PaginatedResult<T> | null

  // ── State ─────────────────────────────────────────────────────────────────
  /** Current page number. */
  page: number
  /** Total pages available. */
  totalPages: number
  /** Total number of matching documents. */
  totalDocs: number
  /** True during the initial fetch before any data is available. */
  isLoading: boolean
  /** True during any subsequent page navigation fetch. */
  isFetching: boolean
  /** Error message from the last failed fetch, or null. */
  error: string | null

  // ── Navigation ────────────────────────────────────────────────────────────
  /** Go to a specific page number. */
  goToPage: (page: number) => void
  /** Go to the next page (no-op on the last page). */
  nextPage: () => void
  /** Go to the previous page (no-op on the first page). */
  prevPage: () => void
  /** Go to the first page. */
  firstPage: () => void
  /** Go to the last page. */
  lastPage: () => void
  /** Re-fetch the current page (resets to page 1 in infinite mode). */
  refresh: () => void
  /** Alias for nextPage, useful semantically in infinite mode. */
  loadMore: () => void
  /** True if there is a next page available. */
  hasNextPage: boolean
}

// ---------------------------------------------------------------------------
// Render slot types (for composable / replaceable UI)
// ---------------------------------------------------------------------------

/** Props forwarded to a custom page-range renderer. */
export interface PageRangeRenderProps {
  /** 1-indexed start item number. */
  startItem: number
  /** 1-indexed end item number. */
  endItem: number
  /** Total number of matching documents. */
  totalDocs: number
  /** Current page number. */
  page: number
  /** Total pages. */
  totalPages: number
  /** Collection slug. */
  collection: string
}

/** Props forwarded to a custom pagination-controls renderer. */
export interface PaginationControlsRenderProps {
  page: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
  goToPage: (page: number) => void
  nextPage: () => void
  prevPage: () => void
  /** Whether a fetch is in progress. */
  isFetching: boolean
}
