'use client'

/**
 * Asaas Pagination — Controls Component
 *
 * The main pagination navigation bar. Theme-aware (light/dark via CSS vars),
 * RTL-aware (chevron direction flips automatically), and fully i18n'd.
 *
 * This version re-uses Shadcn UI components from `@/components/ui/pagination`
 * to maintain consistent design tokens across the application.
 *
 * This component can be completely replaced by passing a custom
 * `renderControls` to `<PaginatedCollection>`.
 *
 * @module components/asaas/pagination/PaginationControls
 */

import React, { useMemo } from 'react'
import { cn } from '@/core'
import { useLocale } from '../../hooks/useLocale'
import { useTranslation } from './useTranslation'
import type { PaginationControlsRenderProps } from './types'
import {
  Pagination as ShadcnPagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../../ui/pagination'

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PaginationControlsProps extends PaginationControlsRenderProps {
  /** Maximum visible page buttons (including ellipses). @default 7 */
  maxVisiblePages?: number
  /** Additional CSS classes for the outer `<nav>` wrapper. */
  className?: string
  /** Additional CSS classes applied to each page button. */
  buttonClassName?: string
}

// ---------------------------------------------------------------------------
// Page number builder (with ellipsis)
// ---------------------------------------------------------------------------

type PageSlot = number | 'ellipsis'

function buildPageNumbers(current: number, total: number, max: number): PageSlot[] {
  if (total <= max) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const slots: PageSlot[] = [1]

  // Show up to (max - 3) pages around the current page: this leaves room
  // for first page, last page, and two potential ellipses.
  const sideCount = Math.floor((max - 3) / 2)
  const rangeStart = Math.max(2, current - sideCount)
  const rangeEnd = Math.min(total - 1, current + sideCount)

  if (rangeStart > 2) slots.push('ellipsis')
  for (let i = rangeStart; i <= rangeEnd; i++) slots.push(i)
  if (rangeEnd < total - 1) slots.push('ellipsis')

  slots.push(total)
  return slots
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  page,
  totalPages,
  hasNextPage,
  hasPrevPage,
  goToPage,
  nextPage,
  prevPage,
  isFetching,
  maxVisiblePages = 7,
  className,
  buttonClassName,
}) => {
  const { dir } = useLocale()
  const { tf } = useTranslation()

  const pageSlots = useMemo(
    () => buildPageNumbers(page, totalPages, maxVisiblePages),
    [page, totalPages, maxVisiblePages],
  )

  if (totalPages <= 1) return null

  const prevLabel = tf('pagination.previous', 'Previous')
  const nextLabel = tf('pagination.next', 'Next')
  const pageLabel = tf('pagination.page', 'Page')
  const ariaLabel = tf('pagination.ariaLabel', 'Pagination')

  const disabled = isFetching

  return (
    <ShadcnPagination dir={dir} aria-label={ariaLabel} className={className}>
      <PaginationContent>
        {/* ── Previous ─────────────────────────────────────────────────── */}
        <PaginationItem>
          <PaginationPrevious
            href="#"
            onClick={(e) => {
              e.preventDefault()
              if (!hasPrevPage || disabled) return
              prevPage()
            }}
            text={prevLabel}
            aria-disabled={!hasPrevPage || disabled}
            aria-label={prevLabel}
            className={cn(
              (!hasPrevPage || disabled) && 'pointer-events-none opacity-40',
              '[&>svg]:rtl:-scale-x-100',
              buttonClassName,
            )}
          />
        </PaginationItem>

        {/* ── Page numbers ─────────────────────────────────────────────── */}
        {pageSlots.map((slot, index) =>
          slot === 'ellipsis' ? (
            <PaginationItem key={`ellipsis-${index}`} aria-hidden="true">
              <PaginationEllipsis className={cn(buttonClassName)} />
            </PaginationItem>
          ) : (
            <PaginationItem key={slot}>
              <PaginationLink
                href="#"
                onClick={(e) => {
                  e.preventDefault()
                  if (disabled) return
                  goToPage(slot)
                }}
                isActive={slot === page}
                aria-current={slot === page ? 'page' : undefined}
                aria-disabled={disabled}
                aria-label={`${pageLabel} ${slot}`}
                className={cn(disabled && 'pointer-events-none opacity-40', buttonClassName)}
              >
                {slot}
              </PaginationLink>
            </PaginationItem>
          ),
        )}

        {/* ── Next ─────────────────────────────────────────────────────── */}
        <PaginationItem>
          <PaginationNext
            href="#"
            onClick={(e) => {
              e.preventDefault()
              if (!hasNextPage || disabled) return
              nextPage()
            }}
            text={nextLabel}
            aria-disabled={!hasNextPage || disabled}
            aria-label={nextLabel}
            className={cn(
              (!hasNextPage || disabled) && 'pointer-events-none opacity-40',
              '[&>svg]:rtl:-scale-x-100',
              buttonClassName,
            )}
          />
        </PaginationItem>
      </PaginationContent>
    </ShadcnPagination>
  )
}

PaginationControls.displayName = 'PaginationControls'
