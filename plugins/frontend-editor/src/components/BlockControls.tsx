'use client'

import React, { useState, useCallback } from 'react'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useRouter } from 'next/navigation'
import { EDIT_BUTTON_Z_INDEX } from '../utils/constants'
import { getCsrfHeaders } from '../utils/csrfClient'

export interface BlockControlsProps {
  /** ID of the Page document this block belongs to */
  pageId: string | number
  /** ID of the block inside page.layout[] */
  blockId: string
  /** Zero-based index of this block in the layout array */
  blockIndex: number
  /** Total number of blocks in the layout array */
  totalBlocks: number
  /** Locale code to pass to the endpoint */
  locale?: string
  /** Child content (the block itself) */
  children: React.ReactNode
  /** Extra class names applied to the wrapper */
  className?: string
}

/**
 * BlockControls — Wraps a block with up/down reorder buttons visible in edit mode.
 *
 * When edit mode is inactive or the user lacks edit permissions, renders children
 * directly without any wrapper (passthrough mode).
 */
export const BlockControls: React.FC<BlockControlsProps> = ({
  pageId,
  blockId,
  blockIndex,
  totalBlocks,
  locale,
  children,
  className,
}) => {
  const { canEdit, editModeActive, locale: contextLocale } = useFrontendEdit()
  const router = useRouter()
  const [isMoving, setIsMoving] = useState(false)

  // Debug logging to understand why controls might not be visible
  if (typeof window !== 'undefined') {
    const isEditable = canEdit && editModeActive
    if (isEditable && !isMoving) {
      console.log('[BlockControls] Edit mode active:', {
        pageId,
        blockId,
        blockIndex,
        totalBlocks,
        canEdit,
        editModeActive,
        contextLocale,
      })
    }
  }

  const effectiveLocale = locale || contextLocale || 'en'

  const handleMove = useCallback(
    async (direction: 'up' | 'down') => {
      if (isMoving) return

      setIsMoving(true)
      try {
        const res = await fetch('/api/inline-move-block', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
          credentials: 'include',
          body: JSON.stringify({
            pageId: String(pageId),
            blockId,
            direction,
            locale: effectiveLocale,
          }),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          console.error('[BlockControls] Move failed:', data?.error || res.statusText)
          return
        }

        // Refresh the page to reflect the new order
        router.refresh()
      } catch (err) {
        console.error('[BlockControls] Network error:', err)
      } finally {
        setIsMoving(false)
      }
    },
    [isMoving, pageId, blockId, effectiveLocale, router],
  )

  // Passthrough when not editable
  if (!canEdit || !editModeActive) {
    return <>{children}</>
  }

  const isFirst = blockIndex === 0
  const isLast = blockIndex === totalBlocks - 1

  return (
    <div
      className={`group/block relative w-full bg-red-50/5 dark:bg-red-900/5 ${className || ''}`}
      style={{
        position: 'relative',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'visible',
      }}
    >
      {/* Controls panel — positioned inside the block at the top-start corner */}
      <div
        className="absolute start-4 top-4 flex flex-col gap-1 rounded-lg p-1 shadow-lg opacity-0 transition-opacity duration-200 group-hover/block:opacity-100 pointer-events-none group-hover/block:pointer-events-auto"
        style={{
          zIndex: EDIT_BUTTON_Z_INDEX,
          backgroundColor: 'hsl(var(--primary))',
          position: 'absolute',
          left: '1rem',
          top: '1rem',
        }}
        data-editable-control="block-reorder"
      >
        {/* Move Up Button */}
        <button
          type="button"
          onClick={() => handleMove('up')}
          disabled={isFirst || isMoving}
          title="Move block up"
          aria-label="Move block up"
          className={
            'flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 cursor-pointer ' +
            'text-primary-foreground hover:bg-white/20 active:scale-95 ' +
            'disabled:opacity-40 disabled:cursor-not-allowed'
          }
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>

        {/* Move Down Button */}
        <button
          type="button"
          onClick={() => handleMove('down')}
          disabled={isLast || isMoving}
          title="Move block down"
          aria-label="Move block down"
          className={
            'flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 cursor-pointer ' +
            'text-primary-foreground hover:bg-white/20 active:scale-95 ' +
            'disabled:opacity-40 disabled:cursor-not-allowed'
          }
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Loading overlay */}
      {isMoving && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/50"
          style={{ zIndex: EDIT_BUTTON_Z_INDEX - 1 }}
        >
          <svg
            className="h-8 w-8 animate-spin text-primary"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
        </div>
      )}

      {children}
    </div>
  )
}
