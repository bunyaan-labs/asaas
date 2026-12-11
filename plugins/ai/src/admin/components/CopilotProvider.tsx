'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { usePathname } from 'next/navigation'
import { CopilotPanel } from './CopilotPanel'

// ---------------------------------------------------------------------------
// Page Context — information about the currently viewed page
// ---------------------------------------------------------------------------
export interface PageContext {
  /** Current URL pathname */
  pathname: string
  /** Collection slug if on a collection page */
  collection?: string
  /** Document ID if editing a specific document */
  documentId?: string
  /** Global slug if on a global page */
  global?: string
  /** Whether this is a create page */
  isCreate?: boolean
  /** Whether this is a list view */
  isList?: boolean
}

// ---------------------------------------------------------------------------
// Copilot Context — split into stable actions + dynamic state
// ---------------------------------------------------------------------------

/** Stable context: holds only setter functions that never change identity */
interface CopilotActionsContextValue {
  setIsOpen: Dispatch<SetStateAction<boolean>>
  setIsStreaming: Dispatch<SetStateAction<boolean>>
}

/** Dynamic context: holds values that change on navigation or streaming */
interface CopilotStateContextValue {
  isOpen: boolean
  /** Current page context for AI awareness */
  pageContext: PageContext
  /** Whether there's an active streaming response */
  isStreaming: boolean
}

/** Full merged type kept for backward-compat (useCopilot() convenience alias) */
interface CopilotContextValue extends CopilotActionsContextValue, CopilotStateContextValue {}

export const CopilotActionsContext = createContext<CopilotActionsContextValue>({
  setIsOpen: () => {},
  setIsStreaming: () => {},
})

export const CopilotStateContext = createContext<CopilotStateContextValue>({
  isOpen: false,
  pageContext: { pathname: '/' },
  isStreaming: false,
})

// Keep the original export for external consumers that import CopilotContext directly
export const CopilotContext = createContext<CopilotContextValue>({
  isOpen: false,
  setIsOpen: () => {},
  pageContext: { pathname: '/' },
  isStreaming: false,
  setIsStreaming: () => {},
})

/** Returns only the stable setter functions — never triggers re-renders from navigation */
export function useCopilotActions() {
  return useContext(CopilotActionsContext)
}

/** Returns only the dynamic values — re-renders when isOpen, pageContext, or isStreaming change */
export function useCopilotState() {
  return useContext(CopilotStateContext)
}

/** Convenience alias: merges both contexts. Kept for external consumers — do not remove. */
export function useCopilot() {
  return useContext(CopilotContext)
}

/**
 * Parses a Payload admin pathname to extract page context.
 */
function parsePayloadPath(pathname: string): PageContext {
  const ctx: PageContext = { pathname }

  // Match patterns like /admin/collections/posts/123 or /admin/collections/posts/create
  const collectionMatch = pathname.match(/\/admin\/collections\/([^/]+)(?:\/([^/]+))?/)
  if (collectionMatch) {
    ctx.collection = collectionMatch[1]
    if (collectionMatch[2] === 'create') {
      ctx.isCreate = true
    } else if (collectionMatch[2]) {
      ctx.documentId = collectionMatch[2]
    } else {
      ctx.isList = true
    }
    return ctx
  }

  // Match patterns like /admin/globals/settings
  const globalMatch = pathname.match(/\/admin\/globals\/([^/]+)/)
  if (globalMatch) {
    ctx.global = globalMatch[1]
    return ctx
  }

  return ctx
}

/**
 * Mounts once inside the Payload admin shell and owns the open/closed state.
 * - Persists panel open state across navigation
 * - Tracks current page context for AI awareness
 * - Maintains streaming state so responses continue even during navigation
 */
export function CopilotProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const pathname = usePathname()

  // Parse current page context
  const pageContext = useMemo(() => parsePayloadPath(pathname), [pathname])

  // Toggle handler for keyboard shortcut and launcher button
  const handleToggle = useCallback(() => {
    setIsOpen((v) => !v)
  }, [])

  // Listen for toggle events from CopilotLauncher and keyboard shortcuts
  useEffect(() => {
    window.addEventListener('ai-copilot-toggle', handleToggle)
    return () => window.removeEventListener('ai-copilot-toggle', handleToggle)
  }, [handleToggle])

  // Persist open state to sessionStorage so it survives soft navigation
  useEffect(() => {
    const stored = sessionStorage.getItem('ai-copilot-open')
    if (stored === 'true') {
      setIsOpen(true)
    }
  }, [])

  useEffect(() => {
    sessionStorage.setItem('ai-copilot-open', isOpen ? 'true' : 'false')
  }, [isOpen])

  const contextValue = useMemo(
    () => ({
      isOpen,
      setIsOpen,
      pageContext,
      isStreaming,
      setIsStreaming,
    }),
    [isOpen, pageContext, isStreaming],
  )

  // Stable actions value: setters are React state functions and never change identity
  const actionsValue = useMemo(() => ({ setIsOpen, setIsStreaming }), [setIsOpen, setIsStreaming])

  // Dynamic state value: changes on navigation or streaming state transitions
  const stateValue = useMemo(
    () => ({ isOpen, pageContext, isStreaming }),
    [isOpen, pageContext, isStreaming],
  )

  return (
    <CopilotActionsContext.Provider value={actionsValue}>
      <CopilotStateContext.Provider value={stateValue}>
        <CopilotContext.Provider value={contextValue}>
          {children}
          {isOpen && <CopilotPanel onClose={() => setIsOpen(false)} pageContext={pageContext} />}
        </CopilotContext.Provider>
      </CopilotStateContext.Provider>
    </CopilotActionsContext.Provider>
  )
}
