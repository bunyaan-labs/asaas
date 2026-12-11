'use client'

import { useCallback, useEffect, useState } from 'react'

export interface ExplainModeOverlayProps {
  /** Whether explain mode is currently active */
  isActive: boolean
  /** Callback when explain mode is toggled */
  onToggle: () => void
  /** Callback when a field is clicked for explanation */
  onFieldClick: (fieldPath: string) => void
}

/**
 * ExplainModeOverlay - Toggleable overlay for field explanations.
 *
 * When active:
 * - Outlines all fields with `#field-<path>` selectors
 * - Clicking a field sends the path to the copilot with an explanation prompt
 * - ESC key exits explain mode
 *
 * The overlay is toggled via the "?" button in the Copilot panel or via
 * a quick action.
 */
export function ExplainModeOverlay({
  isActive,
  onToggle,
  onFieldClick,
}: ExplainModeOverlayProps) {
  const [hoveredField, setHoveredField] = useState<string | null>(null)

  // Handle field clicks
  const handleClick = useCallback(
    (e: MouseEvent) => {
      if (!isActive) return

      const target = e.target as HTMLElement
      const fieldWrapper = target.closest('[id^="field-"]') as HTMLElement | null

      if (fieldWrapper && fieldWrapper.id) {
        e.preventDefault()
        e.stopPropagation()

        // Extract field path from id (e.g., 'field-meta-description' → 'meta.description')
        const fieldPath = fieldWrapper.id.replace('field-', '').replace(/-/g, '.')
        onFieldClick(fieldPath)
      }
    },
    [isActive, onFieldClick],
  )

  // Handle hover for visual feedback
  const handleMouseOver = useCallback(
    (e: MouseEvent) => {
      if (!isActive) return

      const target = e.target as HTMLElement
      const fieldWrapper = target.closest('[id^="field-"]') as HTMLElement | null

      if (fieldWrapper && fieldWrapper.id) {
        const fieldPath = fieldWrapper.id.replace('field-', '').replace(/-/g, '.')
        setHoveredField(fieldPath)
      } else {
        setHoveredField(null)
      }
    },
    [isActive],
  )

  // Handle ESC to exit
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isActive) {
        onToggle()
      }
    },
    [isActive, onToggle],
  )

  // Add event listeners when active
  useEffect(() => {
    if (!isActive) return

    document.addEventListener('click', handleClick, true)
    document.addEventListener('mouseover', handleMouseOver)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('click', handleClick, true)
      document.removeEventListener('mouseover', handleMouseOver)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isActive, handleClick, handleMouseOver, handleKeyDown])

  // Apply styles when active
  useEffect(() => {
    if (!isActive) return

    // Add class to body for global styling
    document.body.classList.add('ai-explain-mode')

    // Inject styles for field highlighting
    const styleId = 'ai-explain-mode-styles'
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null

    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = styleId
      document.head.appendChild(styleEl)
    }

    styleEl.textContent = `
      body.ai-explain-mode [id^="field-"] {
        outline: 2px dashed var(--theme-elevation-400, #ccc);
        outline-offset: 2px;
        cursor: help !important;
        transition: outline-color 0.15s ease;
      }
      
      body.ai-explain-mode [id^="field-"]:hover {
        outline-color: var(--theme-success-500, #22c55e);
        outline-style: solid;
      }
      
      body.ai-explain-mode::after {
        content: 'Explain Mode - Click any field to learn about it. Press ESC to exit.';
        position: fixed;
        bottom: 1rem;
        left: 50%;
        transform: translateX(-50%);
        background: var(--theme-bg, #111);
        color: var(--theme-text, #fff);
        padding: 0.75rem 1.5rem;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        pointer-events: none;
      }
      
      /* RTL support */
      [dir="rtl"] body.ai-explain-mode::after {
        left: auto;
        right: 50%;
        transform: translateX(50%);
      }
    `

    return () => {
      document.body.classList.remove('ai-explain-mode')
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl)
      }
    }
  }, [isActive])

  // Don't render anything visible — this component works via event listeners and CSS
  return null
}

/**
 * Hook to manage explain mode state.
 */
export function useExplainMode() {
  const [isActive, setIsActive] = useState(false)

  const toggle = useCallback(() => {
    setIsActive((prev) => !prev)
  }, [])

  const activate = useCallback(() => {
    setIsActive(true)
  }, [])

  const deactivate = useCallback(() => {
    setIsActive(false)
  }, [])

  return { isActive, toggle, activate, deactivate }
}
