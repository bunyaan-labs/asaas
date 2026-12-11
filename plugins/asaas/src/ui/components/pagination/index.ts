/**
 * Asaas Pagination System — Public API
 *
 * Import everything from this barrel:
 *
 * ```ts
 * import {
 *   PaginatedCollection,
 *   PaginationControls,
 *   PaginationPageRange,
 *   PaginationSkeleton,
 *   usePagination,
 *   fetchPaginated,
 * } from '@/components/asaas/pagination'
 * ```
 *
 * ## Architecture
 *
 * ```
 * pagination/
 * ├── index.ts              ← this barrel (public API)
 * ├── types.ts              ← shared type definitions
 * ├── action.ts             ← server action (data fetching)
 * ├── usePagination.ts      ← client hook (state management)
 * ├── PaginatedCollection.tsx ← all-in-one wrapper component
 * ├── PaginationControls.tsx  ← navigation buttons
 * ├── PaginationPageRange.tsx ← "Showing X–Y of Z" info bar
 * └── PaginationSkeleton.tsx  ← loading placeholder
 * ```
 *
 * ## Quick Start
 *
 * ### Option 1: Drop-in component
 * ```tsx
 * <PaginatedCollection
 *   collection="posts"
 *   limit={12}
 *   renderItem={(doc) => <PostCard post={doc} key={doc.id} />}
 * />
 * ```
 *
 * ### Option 2: Custom UI with the hook
 * ```tsx
 * const { docs, page, totalPages, goToPage, isLoading } = usePagination({
 *   collection: 'products',
 *   limit: 20,
 *   where: { status: { equals: 'published' } },
 * })
 * ```
 *
 * ### Option 3: Server-only data fetching
 * ```tsx
 * const data = await fetchPaginated({ collection: 'posts', page: 1, limit: 10 })
 * ```
 *
 * @module components/asaas/pagination
 */

// ── Types ───────────────────────────────────────────────────────────────────
export type {
  PaginationConfig,
  PaginatedResult,
  UsePaginationReturn,
  PageRangeRenderProps,
  PaginationControlsRenderProps,
} from './types'

// ── Server Action ───────────────────────────────────────────────────────────
export { fetchPaginated } from './action'
export type { FetchPaginatedParams } from './action'

// ── Client Hook ─────────────────────────────────────────────────────────────
export { usePagination } from './usePagination'
export { useTranslation } from './useTranslation'

// ── UI Components ───────────────────────────────────────────────────────────
export { PaginatedCollection } from './PaginatedCollection'
export type { PaginatedCollectionProps } from './PaginatedCollection'

export { PaginationControls } from './PaginationControls'
export type { PaginationControlsProps } from './PaginationControls'

export { PaginationPageRange } from './PaginationPageRange'
export type { PaginationPageRangeProps } from './PaginationPageRange'

export { PaginationSkeleton } from './PaginationSkeleton'
export type { PaginationSkeletonProps } from './PaginationSkeleton'
