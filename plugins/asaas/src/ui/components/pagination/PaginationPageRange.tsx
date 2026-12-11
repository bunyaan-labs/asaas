'use client'

/**
 * Asaas Pagination — Page Range Info Component
 *
 * Displays "Showing X–Y of Z results" with RTL / i18n support.
 * Follows the Asaas theming system via CSS variables.
 *
 * This component can be completely replaced by passing a custom
 * `renderPageRange` to `<PaginatedCollection>`.
 *
 * @module components/asaas/pagination/PaginationPageRange
 */

import React from 'react'
import { cn } from '@/core'
import { useLocale } from '../../hooks/useLocale'
import { useTranslation } from './useTranslation'
import type { PageRangeRenderProps } from './types'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PaginationPageRangeProps extends PageRangeRenderProps {
  /** Additional CSS classes for the wrapper. */
  className?: string
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const PaginationPageRange: React.FC<PaginationPageRangeProps> = ({
  startItem,
  endItem,
  totalDocs,
  collection,
  className,
}) => {
  const { dir } = useLocale()
  const { tf } = useTranslation()

  if (totalDocs === 0) return null

  const showingLabel = tf('pagination.showing', 'Showing')
  const ofLabel = tf('pagination.of', 'of')
  const resultsLabel = tf(`pagination.collection.${collection}`, collection.replace(/-/g, ' '))

  return (
    <p
      dir={dir}
      className={cn(
        'text-sm text-[var(--muted-foreground,hsl(var(--muted-foreground)))]',
        'select-none',
        className,
      )}
    >
      {showingLabel}{' '}
      <span className="font-medium text-[var(--foreground,hsl(var(--foreground)))]">
        {startItem}–{endItem}
      </span>{' '}
      {ofLabel}{' '}
      <span className="font-medium text-[var(--foreground,hsl(var(--foreground)))]">
        {totalDocs}
      </span>{' '}
      {resultsLabel}
    </p>
  )
}

PaginationPageRange.displayName = 'PaginationPageRange'
