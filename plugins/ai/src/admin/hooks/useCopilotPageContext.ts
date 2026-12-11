'use client'

import { useEffect, useRef } from 'react'

/**
 * Global store for custom page context extensions.
 * Used by useCopilotPageContext to register custom view context.
 */
const pageContextExtensions: Map<string, Record<string, unknown>> = new Map()
const listeners: Set<() => void> = new Set()

function notifyListeners() {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getExtensions(): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of pageContextExtensions) {
    result[key] = value
  }
  return result
}

/**
 * Hook to publish custom page context from any admin view.
 *
 * This allows custom views (like the Bulk Products Editor, Categories Hierarchy View,
 * AI Review Queue, analytics dashboards) to contribute their own context to the
 * PageContextV2.extensions field.
 *
 * The hook is a no-op when the AI plugin is not mounted, so there's no hard dependency
 * on @bunyaan/payload-ai. Views can safely call this hook without checking if AI is enabled.
 *
 * @example
 * ```tsx
 * // In a custom admin view
 * 'use client'
 * import { useCopilotPageContext } from '@bunyaan/payload-ai/client'
 *
 * function BulkProductEditor() {
 *   const { selectedProductIds, unsavedCells, activeColumn } = useEditorState()
 *
 *   useCopilotPageContext('bulk-editor', {
 *     selectedProductIds,
 *     unsavedCells: unsavedCells.length,
 *     activeColumn,
 *   })
 *
 *   return <div>...</div>
 * }
 * ```
 *
 * @param viewKey - Unique key for this custom view (e.g., 'bulk-editor', 'categories-hierarchy')
 * @param context - Object containing view-specific context data
 */
export function useCopilotPageContext(
  viewKey: string,
  context: Record<string, unknown>,
): void {
  const prevContextRef = useRef<string | null>(null)

  useEffect(() => {
    // Serialize context to detect changes
    const serialized = JSON.stringify(context)

    // Skip if context hasn't changed
    if (prevContextRef.current === serialized) {
      return
    }

    prevContextRef.current = serialized

    // Register the context
    pageContextExtensions.set(viewKey, context)
    notifyListeners()

    // Cleanup on unmount or when context changes
    return () => {
      pageContextExtensions.delete(viewKey)
      notifyListeners()
    }
  }, [viewKey, context])
}

/**
 * Hook to subscribe to all custom page context extensions.
 * Used internally by PageContextCollector to include extensions in the snapshot.
 */
export function usePageContextExtensions(): Record<string, unknown> {
  const extensionsRef = useRef<Record<string, unknown>>(getExtensions())

  useEffect(() => {
    const unsubscribe = subscribe(() => {
      extensionsRef.current = getExtensions()
    })
    return unsubscribe
  }, [])

  return extensionsRef.current
}

/**
 * Get current page context extensions (non-reactive).
 * Useful for one-off reads outside of React components.
 */
export function getPageContextExtensions(): Record<string, unknown> {
  return getExtensions()
}

/**
 * Clear all page context extensions.
 * Useful for testing or resetting state.
 */
export function clearPageContextExtensions(): void {
  pageContextExtensions.clear()
  notifyListeners()
}
