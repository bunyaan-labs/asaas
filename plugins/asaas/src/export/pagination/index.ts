/**
 * Asaas Pagination, Search & Filter Subsystem
 *
 * Full-featured suite for paginating, searching, and filtering ANY Payload CMS collection
 * with support for standard page-by-page navigation or infinite scroll / load more.
 */

import type React from 'react'
import type { FetchPaginatedParams } from '../../ui/components/pagination/action'
import type { BuildCollectionWhereQueryOptions } from './buildWhereQuery'

// ── 1. UI Components ────────────────────────────────────────────────────────
export {
  PaginatedCollection,
  type PaginatedCollectionProps,
} from '../../ui/components/pagination/PaginatedCollection'

export {
  PaginationControls,
  PaginationControls as Pagination,
  type PaginationControlsProps,
} from '../../ui/components/pagination/PaginationControls'

export {
  PaginationPageRange,
  type PaginationPageRangeProps,
} from '../../ui/components/pagination/PaginationPageRange'

export {
  PaginationSkeleton,
  type PaginationSkeletonProps,
} from '../../ui/components/pagination/PaginationSkeleton'

// ── 2. Search & Filter Components ───────────────────────────────────────────
export {
  SearchBar,
  ActiveSearchIndicator,
  type SearchBarProps,
} from '../../ui/components/filters/SearchBar'

export {
  CategoryFilter,
  type CategoryFilterProps,
  type CategoryOption,
} from '../../ui/components/filters/CategoryFilter'

export {
  SelectFilter,
  type SelectFilterProps,
  type FilterOption,
} from '../../ui/components/filters/SelectFilter'

export { MyFavouritesFilter } from '../../ui/components/filters/MyFavouritesFilter'

// ── 3. Client Hooks ─────────────────────────────────────────────────────────
export { usePagination } from '../../ui/components/pagination/usePagination'
export { useSearch } from '../../ui/hooks/useSearch'
export { useDebounce } from '../../ui/hooks/useDebounce'

// ── 4. Server Action ────────────────────────────────────────────────────────
export { fetchPaginated, type FetchPaginatedParams } from '../../ui/components/pagination/action'

// ── 5. Reusable Query Builder Helper ────────────────────────────────────────
export { buildCollectionWhereQuery, type BuildCollectionWhereQueryOptions } from './buildWhereQuery'

// ── 6. Shared Types ─────────────────────────────────────────────────────────
export type {
  PaginationConfig,
  PaginatedResult,
  UsePaginationReturn,
  PageRangeRenderProps,
  PaginationControlsRenderProps,
} from '../../ui/components/pagination/types'

// Type Aliases for Developer Ergonomics
export type UsePaginationOptions = import('../../ui/components/pagination/types').PaginationConfig
export type FetchPaginatedOptions = FetchPaginatedParams
export type CollectionWhereQueryOptions = BuildCollectionWhereQueryOptions
export type PaginationFilterConfig = import('../../ui/components/pagination/types').PaginationConfig
export type PaginationItemRenderer<T = any> = (doc: T, index: number) => React.ReactNode
