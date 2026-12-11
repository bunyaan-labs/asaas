'use client'

import React from 'react'

export interface AlertsPaginationProps {
  /** Current active page number (1-indexed). */
  currentPage: number
  /** Total number of pages. */
  totalPages: number
  /** Total count of alerts matching the current filter. */
  totalCount: number
  /** Starting index of the current page's slice (0-indexed). */
  startIndex: number
  /** Ending index of the current page's slice (1-indexed). */
  endIndex: number
  /** Callback invoked when the user selects a page. */
  onPageChange: (page: number) => void
  /** Whether the active locale is Arabic (RTL). Defaults to false. */
  isArabic?: boolean
  /** Optional custom CSS class name. */
  className?: string
  /** Optional container style overrides. */
  style?: React.CSSProperties
}

/**
 * Calculates page numbers with smart ellipsis for pagination display.
 */
function getPageNumbers(currentPage: number, totalPages: number): (number | '...')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages: (number | '...')[] = [1]

  if (currentPage > 3) {
    pages.push('...')
  }

  const start = Math.max(2, currentPage - 1)
  const end = Math.min(totalPages - 1, currentPage + 1)

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }

  if (currentPage < totalPages - 2) {
    pages.push('...')
  }

  pages.push(totalPages)
  return pages
}

/**
 * AlertsPagination — Dedicated pagination controls bar for the Alerts page.
 * Displays range info ("Showing X - Y of Z alerts"), previous/next buttons with RTL mirroring,
 * and numbered page buttons with smart ellipsis.
 */
export const AlertsPagination: React.FC<AlertsPaginationProps> = ({
  currentPage,
  totalPages,
  totalCount,
  startIndex,
  endIndex,
  onPageChange,
  isArabic = false,
  className,
  style,
}) => {
  // If there is only 1 page or none, do not render controls
  if (totalPages <= 1) {
    return null
  }

  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages)

  return (
    <div
      className={className}
      style={{
        marginTop: '1.25rem',
        paddingTop: '1rem',
        borderTop: '1px solid var(--theme-elevation-150, #e2e8f0)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        direction: isArabic ? 'rtl' : 'ltr',
        ...style,
      }}
    >
      {/* Range Info Text */}
      <div
        style={{
          fontSize: '0.8125rem',
          color: 'var(--theme-elevation-600, #64748b)',
          fontWeight: 500,
        }}
      >
        {isArabic ? (
          <>
            عرض{' '}
            <strong style={{ color: 'var(--theme-text, #0f172a)' }}>
              {startIndex + 1} - {endIndex}
            </strong>{' '}
            من أصل{' '}
            <strong style={{ color: 'var(--theme-text, #0f172a)' }}>
              {totalCount}
            </strong>{' '}
            تنبيه
          </>
        ) : (
          <>
            Showing{' '}
            <strong style={{ color: 'var(--theme-text, #0f172a)' }}>
              {startIndex + 1} - {endIndex}
            </strong>{' '}
            of{' '}
            <strong style={{ color: 'var(--theme-text, #0f172a)' }}>
              {totalCount}
            </strong>{' '}
            alerts
          </>
        )}
      </div>

      {/* Navigation Buttons: Previous, Page Numbers, Next */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Previous Button */}
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
          disabled={safeCurrentPage <= 1}
          title={isArabic ? 'السابق' : 'Previous'}
          aria-label={isArabic ? 'السابق' : 'Previous'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.4rem 0.75rem',
            fontSize: '0.8125rem',
            fontWeight: 500,
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-200, #cbd5e1)',
            background:
              safeCurrentPage <= 1
                ? 'var(--theme-elevation-100, #f8fafc)'
                : 'var(--theme-elevation-0, #ffffff)',
            color:
              safeCurrentPage <= 1
                ? 'var(--theme-elevation-400, #94a3b8)'
                : 'var(--theme-text, #0f172a)',
            cursor: safeCurrentPage <= 1 ? 'not-allowed' : 'pointer',
            opacity: safeCurrentPage <= 1 ? 0.6 : 1,
            transition: 'all 0.15s ease',
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isArabic ? 'scaleX(-1)' : 'none',
            }}
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span>{isArabic ? 'السابق' : 'Previous'}</span>
        </button>

        {/* Numeric Page Buttons */}
        {getPageNumbers(safeCurrentPage, totalPages).map((p, idx) =>
          p === '...' ? (
            <span
              key={`ellipsis-${idx}`}
              style={{
                padding: '0.4rem 0.5rem',
                fontSize: '0.8125rem',
                color: 'var(--theme-elevation-400, #94a3b8)',
              }}
            >
              ...
            </span>
          ) : (
            <button
              key={`page-${p}`}
              type="button"
              onClick={() => onPageChange(p as number)}
              aria-current={p === safeCurrentPage ? 'page' : undefined}
              style={{
                minWidth: '32px',
                height: '32px',
                padding: '0 0.5rem',
                fontSize: '0.8125rem',
                fontWeight: p === safeCurrentPage ? 700 : 500,
                borderRadius: '6px',
                border:
                  p === safeCurrentPage
                    ? '1px solid #2563eb'
                    : '1px solid var(--theme-elevation-200, #cbd5e1)',
                background:
                  p === safeCurrentPage
                    ? '#2563eb'
                    : 'var(--theme-elevation-0, #ffffff)',
                color:
                  p === safeCurrentPage
                    ? '#ffffff'
                    : 'var(--theme-text, #0f172a)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
            >
              {p}
            </button>
          ),
        )}

        {/* Next Button */}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safeCurrentPage + 1))}
          disabled={safeCurrentPage >= totalPages}
          title={isArabic ? 'التالي' : 'Next'}
          aria-label={isArabic ? 'التالي' : 'Next'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.4rem 0.75rem',
            fontSize: '0.8125rem',
            fontWeight: 500,
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-200, #cbd5e1)',
            background:
              safeCurrentPage >= totalPages
                ? 'var(--theme-elevation-100, #f8fafc)'
                : 'var(--theme-elevation-0, #ffffff)',
            color:
              safeCurrentPage >= totalPages
                ? 'var(--theme-elevation-400, #94a3b8)'
                : 'var(--theme-text, #0f172a)',
            cursor: safeCurrentPage >= totalPages ? 'not-allowed' : 'pointer',
            opacity: safeCurrentPage >= totalPages ? 0.6 : 1,
            transition: 'all 0.15s ease',
          }}
        >
          <span>{isArabic ? 'التالي' : 'Next'}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isArabic ? 'scaleX(-1)' : 'none',
            }}
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export default AlertsPagination
