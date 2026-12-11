'use client'

import { useCallback, useEffect, useRef } from 'react'

export interface FieldHighlightRequest {
  /** Dot-separated field path (e.g., 'meta.description') */
  path: string
  /** Optional pulse duration in ms (default: 2000) */
  duration?: number
}

export interface FieldHighlighterProps {
  /** Current highlight request (null = no highlight) */
  request: FieldHighlightRequest | null
  /** Callback when highlight completes or is dismissed */
  onComplete: () => void
}

/**
 * FieldHighlighter - Highlights and scrolls to a specific field.
 *
 * Implements the `core_highlightField({ path })` behavior:
 * - Switches to the correct tab if the field is in a tab
 * - Scrolls the field into view
 * - Pulses an outline animation (RTL-aware)
 * - Only works on the current page
 *
 * The component listens for highlight requests and performs the animation,
 * then calls onComplete when done.
 */
export function FieldHighlighter({ request, onComplete }: FieldHighlighterProps) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const highlightField = useCallback(
    (path: string, duration: number) => {
      // Convert dot path to field ID format (e.g., 'meta.description' → 'field-meta-description')
      const fieldId = `field-${path.replace(/\./g, '-')}`
      const fieldEl = document.getElementById(fieldId)

      if (!fieldEl) {
        console.debug(`[ai:FieldHighlighter] Field not found: ${fieldId}`)
        onComplete()
        return
      }

      // Check if field is in a tab and switch to it
      const tabPanel = fieldEl.closest('[role="tabpanel"]')
      if (tabPanel && tabPanel.id) {
        // Find the tab that controls this panel
        const tabId = tabPanel.getAttribute('aria-labelledby')
        if (tabId) {
          const tabEl = document.getElementById(tabId)
          if (tabEl && !tabEl.getAttribute('aria-selected')) {
            tabEl.click()
            // Wait for tab switch animation
            setTimeout(() => highlightField(path, duration), 100)
            return
          }
        }
      }

      // Scroll into view
      fieldEl.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      })

      // Add highlight class
      fieldEl.classList.add('ai-field-highlight')

      // Inject animation styles if not present
      const styleId = 'ai-field-highlight-styles'
      let styleEl = document.getElementById(styleId) as HTMLStyleElement | null

      if (!styleEl) {
        styleEl = document.createElement('style')
        styleEl.id = styleId
        document.head.appendChild(styleEl)
      }

      styleEl.textContent = `
        @keyframes ai-field-pulse {
          0% {
            outline-color: var(--theme-success-500, #22c55e);
            outline-width: 3px;
          }
          50% {
            outline-color: var(--theme-success-400, #4ade80);
            outline-width: 4px;
          }
          100% {
            outline-color: var(--theme-success-500, #22c55e);
            outline-width: 3px;
          }
        }
        
        .ai-field-highlight {
          outline: 3px solid var(--theme-success-500, #22c55e) !important;
          outline-offset: 4px;
          animation: ai-field-pulse 0.6s ease-in-out infinite;
          position: relative;
          z-index: 100;
        }
        
        /* RTL support - same animation works for both directions */
        [dir="rtl"] .ai-field-highlight {
          outline-offset: 4px;
        }
      `

      // Clear highlight after duration
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      timeoutRef.current = setTimeout(() => {
        fieldEl.classList.remove('ai-field-highlight')
        onComplete()
      }, duration)
    },
    [onComplete],
  )

  // Handle highlight request
  useEffect(() => {
    if (request) {
      highlightField(request.path, request.duration ?? 2000)
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [request, highlightField])

  // Don't render anything visible
  return null
}

/**
 * Hook to manage field highlight state.
 */
export function useFieldHighlight() {
  const requestRef = useRef<FieldHighlightRequest | null>(null)
  const callbackRef = useRef<(() => void) | null>(null)

  const highlight = useCallback((path: string, duration?: number): Promise<void> => {
    return new Promise((resolve) => {
      requestRef.current = { path, duration }
      callbackRef.current = () => {
        requestRef.current = null
        callbackRef.current = null
        resolve()
      }
      // Force re-render by dispatching custom event
      window.dispatchEvent(new CustomEvent('ai-field-highlight', { detail: { path, duration } }))
    })
  }, [])

  const clear = useCallback(() => {
    requestRef.current = null
    if (callbackRef.current) {
      callbackRef.current()
    }
  }, [])

  return { highlight, clear }
}

/**
 * Programmatically highlights a field without using the component.
 * Useful for one-off highlights from tools.
 */
export function highlightFieldImmediate(path: string, duration = 2000): Promise<void> {
  return new Promise((resolve) => {
    // Convert dot path to field ID format
    const fieldId = `field-${path.replace(/\./g, '-')}`
    const fieldEl = document.getElementById(fieldId)

    if (!fieldEl) {
      console.debug(`[ai:highlightFieldImmediate] Field not found: ${fieldId}`)
      resolve()
      return
    }

    // Scroll into view
    fieldEl.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest',
    })

    // Add highlight class
    fieldEl.classList.add('ai-field-highlight')

    // Inject animation styles if not present
    const styleId = 'ai-field-highlight-styles'
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null

    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = styleId
      document.head.appendChild(styleEl)
    }

    styleEl.textContent = `
      @keyframes ai-field-pulse {
        0% {
          outline-color: var(--theme-success-500, #22c55e);
          outline-width: 3px;
        }
        50% {
          outline-color: var(--theme-success-400, #4ade80);
          outline-width: 4px;
        }
        100% {
          outline-color: var(--theme-success-500, #22c55e);
          outline-width: 3px;
        }
      }
      
      .ai-field-highlight {
        outline: 3px solid var(--theme-success-500, #22c55e) !important;
        outline-offset: 4px;
        animation: ai-field-pulse 0.6s ease-in-out infinite;
        position: relative;
        z-index: 100;
      }
    `

    // Clear highlight after duration
    setTimeout(() => {
      fieldEl.classList.remove('ai-field-highlight')
      resolve()
    }, duration)
  })
}
