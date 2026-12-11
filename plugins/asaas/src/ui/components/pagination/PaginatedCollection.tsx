'use client'

/**
 * Asaas Pagination — PaginatedCollection (all-in-one wrapper)
 *
 * A higher-level component that combines `usePagination`, the page-range
 * display, pagination controls, and a loading skeleton into a single,
 * drop-in component that works with any Payload collection.
 *
 * **Extensibility**: Every visual section (page range, items, controls,
 * skeleton, empty state) can be replaced via render props. The underlying
 * data fetching logic remains the same regardless of the UI.
 *
 * @example
 * **Basic Usage:**
 * ```tsx
 * import { PaginatedCollection } from '@/components/asaas/pagination'
 *
 * <PaginatedCollection
 *   collection="posts"
 *   limit={12}
 *   renderItem={(doc) => <PostCard post={doc} key={doc.id} />}
 * />
 * ```
 *
 * @example
 * **Advanced Usage (Custom UI via Render Props):**
 * ```tsx
 * <PaginatedCollection
 *   collection="products"
 *   limit={20}
 *   syncUrl={true}
 *   sort="-createdAt"
 *   where={{ status: { equals: 'published' } }}
 *   renderItem={(product) => <ProductCard product={product} key={product.id} />}
 *   renderControls={({ page, totalPages, goToPage, hasNextPage, hasPrevPage, nextPage, prevPage }) => (
 *     <MyCustomPaginationBar
 *       current={page}
 *       total={totalPages}
 *       onNext={nextPage}
 *       onPrev={prevPage}
 *       canNext={hasNextPage}
 *       canPrev={hasPrevPage}
 *       onGoTo={goToPage}
 *     />
 *   )}
 *   renderPageRange={null}
 *   renderSkeleton={({ limit }) => <MyCustomGridSkeleton items={limit} />}
 *   renderEmpty={() => <div>No products match this filter.</div>}
 * />
 * ```
 *
 * @module components/asaas/pagination/PaginatedCollection
 */

import React, { Suspense } from 'react'
import { cn } from '../../../core'
import { useLocale } from '../../hooks/useLocale'

import type { PaginationConfig, PageRangeRenderProps, PaginationControlsRenderProps } from './types'
import { usePagination } from './usePagination'
import { useTranslation } from './useTranslation'
import { PaginationPageRange } from './PaginationPageRange'
import { PaginationControls } from './PaginationControls'
import { PaginationSkeleton } from './PaginationSkeleton'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PaginatedCollectionProps<T = Record<string, unknown>> extends PaginationConfig {
  // ── Render slots ────────────────────────────────────────────────────────
  /**
   * Render function for each document. Receives the typed document.
   * This is the primary render slot and is **required**.
   */
  renderItem: (doc: T, index: number) => React.ReactNode

  /**
   * Replace the page-range info bar.
   * Receives `PageRangeRenderProps`. Pass `null` to hide the default.
   */
  renderPageRange?: ((props: PageRangeRenderProps) => React.ReactNode) | null

  /**
   * Replace the pagination controls.
   * Receives `PaginationControlsRenderProps`. Pass `null` to hide the default.
   */
  renderControls?: ((props: PaginationControlsRenderProps) => React.ReactNode) | null

  /**
   * Replace the loading skeleton.
   * Receives `{ limit: number }`. Pass `null` to hide the default.
   */
  renderSkeleton?: ((props: { limit: number }) => React.ReactNode) | null

  /**
   * Replace the Load More button shown in 'infinite' mode.
   * Pass `null` to hide the default.
   */
  renderLoadMore?:
    | ((props: {
        hasNextPage: boolean
        loadMore: () => void
        isFetching: boolean
      }) => React.ReactNode)
    | null

  /**
   * Replace the empty-state UI shown when there are no results.
   * Receives `{ collection: string }`. Pass `null` to hide the default.
   */
  renderEmpty?: ((props: { collection: string }) => React.ReactNode) | null

  /**
   * Replace the error-state UI.
   * Receives `{ error: string; retry: () => void }`.
   */
  renderError?: ((props: { error: string; retry: () => void }) => React.ReactNode) | null

  // ── Layout ──────────────────────────────────────────────────────────────
  /** CSS classes for the outer wrapper. */
  className?: string
  /** CSS classes for the items grid / list container. */
  itemsClassName?: string
  /** Whether to show the page-range info bar. @default true */
  showPageRange?: boolean
  /** Whether to show the pagination controls. @default true */
  showControls?: boolean
  /** Number of skeleton cards during loading. @default limit */
  skeletonCount?: number
  /** Max visible page buttons in controls. @default 7 */
  maxVisiblePages?: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Render-slot resolver: returns `null` if the slot is `null`, the slot result if defined, or the default fallback. */
function resolveSlot<R, D>(
  slot: ((props: R) => React.ReactNode) | null | undefined,
  defaultNode: React.ReactNode,
  props: R,
): React.ReactNode {
  if (slot === null) return null
  if (slot !== undefined) return slot(props)
  return defaultNode
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function PaginatedCollectionInner<T = Record<string, unknown>>(props: PaginatedCollectionProps<T>) {
  const {
    // Pagination config
    collection,
    limit = 10,
    initialPage,
    where,
    sort,
    depth,
    select,
    syncUrl,
    urlParamKey,
    overrideAccess,
    locale,
    mode = 'page',

    // Render slots
    renderItem,
    renderPageRange,
    renderControls,
    renderSkeleton,
    renderEmpty,
    renderError,
    renderLoadMore,

    // Layout
    className,
    itemsClassName,
    showPageRange = true,
    showControls = true,
    skeletonCount,
    maxVisiblePages = 7,
  } = props

  const { dir } = useLocale()
  const { tf } = useTranslation()

  const pagination = usePagination<T>({
    collection,
    limit,
    initialPage,
    where,
    sort,
    depth,
    select,
    syncUrl,
    urlParamKey,
    overrideAccess,
    locale,
    mode,
  })

  const {
    docs,
    page,
    totalPages,
    totalDocs,
    isLoading,
    isFetching,
    error,
    goToPage,
    nextPage,
    prevPage,
    refresh,
    result,
    loadMore,
    hasNextPage,
  } = pagination

  const startItem = totalDocs > 0 ? (page - 1) * limit + 1 : 0
  const endItem = Math.min(page * limit, totalDocs)

  const pageRangeProps: PageRangeRenderProps = {
    startItem,
    endItem,
    totalDocs,
    page,
    totalPages,
    collection,
  }

  const controlsProps: PaginationControlsRenderProps = {
    page,
    totalPages,
    hasNextPage: result?.hasNextPage ?? false,
    hasPrevPage: result?.hasPrevPage ?? false,
    goToPage,
    nextPage,
    prevPage,
    isFetching,
  }

  // ── Error state ───────────────────────────────────────────────────────
  if (error && !isLoading) {
    if (renderError) {
      return <>{renderError({ error, retry: refresh })}</>
    }

    return (
      <div
        dir={dir}
        className={cn('flex flex-col items-center justify-center gap-3 py-12', className)}
      >
        <p className="text-sm text-[var(--destructive,hsl(var(--destructive)))]">
          {tf('pagination.errorLoading', 'Failed to load data.')}
        </p>
        <button
          type="button"
          onClick={refresh}
          className={cn(
            'rounded-md px-4 py-2 text-sm font-medium transition-opacity',
            'bg-[var(--primary,hsl(var(--primary)))]',
            'text-[var(--primary-foreground,hsl(var(--primary-foreground)))]',
            'hover:opacity-90',
          )}
        >
          {tf('pagination.retry', 'Retry')}
        </button>
      </div>
    )
  }

  // ── Loading state ─────────────────────────────────────────────────────
  if (isLoading) {
    if (renderSkeleton === null) return null
    if (renderSkeleton) return <>{renderSkeleton({ limit: skeletonCount ?? limit })}</>
    return (
      <div dir={dir} className={className}>
        <PaginationSkeleton count={skeletonCount ?? limit} className={itemsClassName} />
      </div>
    )
  }

  // ── Empty state ───────────────────────────────────────────────────────
  if (docs.length === 0) {
    if (renderEmpty) return <>{renderEmpty({ collection })}</>
    if (renderEmpty === null) return null

    return (
      <div
        dir={dir}
        className={cn(
          'py-12 text-center',
          'text-[var(--muted-foreground,hsl(var(--muted-foreground)))]',
          className,
        )}
      >
        {tf('pagination.noResults', 'No results found.')}
      </div>
    )
  }

  // ── Main render ───────────────────────────────────────────────────────
  return (
    <div dir={dir} data-slot="asaas-paginated-collection" className={cn('w-full', className)}>
      {showPageRange && (
        <div className="mb-4">
          {resolveSlot(
            renderPageRange,
            <PaginationPageRange {...pageRangeProps} />,
            pageRangeProps,
          )}
        </div>
      )}

      <div
        className={cn(
          'relative',
          isFetching && 'opacity-60 pointer-events-none transition-opacity duration-200',
          itemsClassName,
        )}
      >
        {docs.map((doc, index) => renderItem(doc, index))}
      </div>

      {showControls && mode === 'page' && (
        <div className="mt-6">
          {resolveSlot(
            renderControls,
            <PaginationControls {...controlsProps} maxVisiblePages={maxVisiblePages} />,
            controlsProps,
          )}
        </div>
      )}

      {mode === 'infinite' && (
        <div className="mt-6 flex justify-center">
          {renderLoadMore === null
            ? null
            : renderLoadMore
              ? renderLoadMore({ hasNextPage, loadMore, isFetching })
              : hasNextPage && (
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={isFetching}
                    className={cn(
                      'rounded-md px-6 py-2.5 text-sm font-medium shadow-sm transition-all',
                      'bg-[var(--primary,hsl(var(--primary)))] text-[var(--primary-foreground,hsl(var(--primary-foreground)))]',
                      'hover:opacity-90',
                      'disabled:opacity-50 disabled:pointer-events-none',
                    )}
                  >
                    {isFetching
                      ? tf('pagination.loading', 'Loading…')
                      : tf('pagination.loadMore', 'Load More')}
                  </button>
                )}
        </div>
      )}
    </div>
  )
}

/**
 * PaginatedCollection — wraps the inner component in a `<Suspense>` boundary
 * to handle `useSearchParams()` which requires a Suspense ancestor.
 */
export function PaginatedCollection<T = Record<string, unknown>>(
  props: PaginatedCollectionProps<T>,
) {
  return (
    <Suspense fallback={<PaginationSkeleton count={props.skeletonCount ?? props.limit ?? 10} />}>
      <PaginatedCollectionInner<T> {...props} />
    </Suspense>
  )
}

PaginatedCollection.displayName = 'PaginatedCollection'
