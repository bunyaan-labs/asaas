'use client'

import React, { useState, useCallback } from 'react'
import { useFrontendEdit } from '../FrontendEdit.provider'
import { useRouter } from 'next/navigation'
import { EDIT_BUTTON_Z_INDEX } from '../utils/constants'
import { getCsrfHeaders } from '../utils/csrfClient'
import { BlockSettingsPopup } from './BlockSettingsPopup'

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
  /** Callback when settings popup opens (for managing single popup at a time) */
  onSettingsOpen?: (blockId: string) => void
  /** Currently open settings popup block ID (for managing single popup at a time) */
  openSettingsBlockId?: string | null
}

/**
 * BlockControls — Wraps a block with up/down reorder buttons visible in edit mode.
 *
 * Always keeps a stable root wrapper element (`display: contents` when edit mode
 * is inactive) and stable sibling slot for `children` so toggling edit mode never
 * unmounts/remounts blocks, resets fetched client state, or breaks scroll anchoring.
 */
export const BlockControls: React.FC<BlockControlsProps> = ({
  pageId,
  blockId,
  blockIndex,
  totalBlocks,
  locale,
  children,
  className,
  onSettingsOpen,
  openSettingsBlockId,
}) => {
  const {
    canEdit,
    editModeActive,
    locale: contextLocale,
    openSettingsBlockId: contextOpenSettingsBlockId,
    setOpenSettingsBlockId: setContextOpenSettingsBlockId,
  } = useFrontendEdit()
  const router = useRouter()
  const [isMoving, setIsMoving] = useState(false)

  // Use externally managed popup state if supplied, otherwise coordinate via FrontendEditProvider
  // so only one block settings panel can be open across the page at a time.
  const isExternallyControlled = openSettingsBlockId !== undefined
  const settingsOpen = isExternallyControlled
    ? openSettingsBlockId === blockId
    : contextOpenSettingsBlockId === blockId

  const handleSettingsOpenChange = useCallback(
    (open: boolean) => {
      if (isExternallyControlled) {
        if (onSettingsOpen) {
          onSettingsOpen(open ? blockId : '')
        }
        return
      }
      if (open) {
        setContextOpenSettingsBlockId(blockId)
      } else if (contextOpenSettingsBlockId === blockId) {
        setContextOpenSettingsBlockId(null)
      }
    },
    [
      blockId,
      isExternallyControlled,
      onSettingsOpen,
      contextOpenSettingsBlockId,
      setContextOpenSettingsBlockId,
    ],
  )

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

  const isEditable = canEdit && editModeActive
  const isFirst = blockIndex === 0
  const isLast = blockIndex === totalBlocks - 1

  return (
    <div
      className={
        isEditable ? `group/block relative w-full max-w-full ${className || ''}`.trim() : 'contents'
      }
    >
      {/* Controls panel — positioned inside the block at the top-start corner */}
      {isEditable ? (
        <div
          className="flex flex-col gap-1 rounded-lg p-1 shadow-lg"
          style={{
            position: 'absolute',
            left: '1rem',
            top: '1rem',
            zIndex: EDIT_BUTTON_Z_INDEX,
            backgroundColor: '#1f2937', // neutral dark gray (gray-800)
            border: '1px solid rgba(255, 255, 255, 0.3)',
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
            className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 cursor-pointer hover:bg-white/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ color: '#ffffff' }}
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
            className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 cursor-pointer hover:bg-white/20 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ color: '#ffffff' }}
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

          {/* Block Settings Button */}
          <BlockSettingsPopup
            pageId={pageId}
            blockId={blockId}
            locale={effectiveLocale}
            open={settingsOpen}
            onOpenChange={handleSettingsOpenChange}
          />
        </div>
      ) : null}

      {/* Loading overlay */}
      {isEditable && isMoving ? (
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
      ) : null}

      {children}
    </div>
  )
}
