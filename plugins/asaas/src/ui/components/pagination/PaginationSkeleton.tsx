'use client'

/**
 * Asaas Pagination — Loading Skeleton Component
 *
 * Displayed during the initial load or page transitions.
 * This version re-uses Shadcn's `<Skeleton>` component from `@/components/ui/skeleton`.
 *
 * @module components/asaas/pagination/PaginationSkeleton
 */

import React from 'react'
import { cn } from '@/core'
import { Skeleton } from '../../ui/skeleton'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PaginationSkeletonProps {
  /** Number of skeleton cards to show. @default 6 */
  count?: number
  /** Additional CSS classes for the wrapper grid. */
  className?: string
  /** Additional CSS classes for each skeleton card. */
  cardClassName?: string
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const PaginationSkeleton: React.FC<PaginationSkeletonProps> = ({
  count = 6,
  className,
  cardClassName,
}) => {
  return (
    <div
      data-slot="asaas-pagination-skeleton"
      className={cn('grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3', className)}
    >
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn('h-48 rounded-lg', cardClassName)} aria-hidden="true" />
      ))}
    </div>
  )
}

PaginationSkeleton.displayName = 'PaginationSkeleton'
