'use client'

import React from 'react'

export interface EmptyImagePlaceholderProps {
  className?: string
  style?: React.CSSProperties
  alt?: string
  isArabic?: boolean
  showLabel?: boolean
  iconSize?: 'sm' | 'md' | 'lg'
}

/**
 * Empty image placeholder displayed when an image URL is missing, invalid,
 * unpopulated, or fails to load (404/network error).
 * Prevents page crashes and preserves layout integrity.
 */
export const EmptyImagePlaceholder: React.FC<EmptyImagePlaceholderProps> = ({
  className = '',
  style,
  alt,
  isArabic = false,
  showLabel = false,
  iconSize = 'md',
}) => {
  const iconDimensions =
    iconSize === 'sm' ? 'h-6 w-6' : iconSize === 'lg' ? 'h-14 w-14' : 'h-10 w-10'

  return (
    <div
      role="img"
      aria-label={alt || (isArabic ? 'صورة فارغة' : 'Empty image')}
      className={`relative flex flex-col items-center justify-center bg-muted/40 text-muted-foreground select-none overflow-hidden ${className}`}
      style={{
        minWidth: 80,
        minHeight: 80,
        ...style,
      }}
    >
      <svg
        className={`${iconDimensions} text-muted-foreground/35 shrink-0 transition-opacity`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.25}
          d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M13.5 12h.008v.008H13.5V12zm-3.75 9h9a2.25 2.25 0 002.25-2.25V7.5a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 007.5 7.5v11.25A2.25 2.25 0 009.75 21z"
        />
      </svg>
      {showLabel ? (
        <span className="mt-1 text-xs opacity-60">
          {isArabic ? 'لا توجد صورة' : 'No image'}
        </span>
      ) : null}
    </div>
  )
}

