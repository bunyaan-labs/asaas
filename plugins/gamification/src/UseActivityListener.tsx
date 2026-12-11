'use client'

import { useEffect, useRef } from 'react'

type ActivityHandler = (metadata?: Record<string, any>) => void | Promise<void>
type ActivityHandlerMap = Record<string, ActivityHandler>

export type { ActivityHandler, ActivityHandlerMap }

// ─────────────────────────────────────────────────────────────────────────────
// Module-level shared state
//
// `handlers` is intentionally a module-level map so the single DOM listener
// can delegate to whichever component instances are currently mounted.
//
// `listenerRefCount` tracks active useActivityListener instances so the DOM
// listener is attached exactly once and removed when every consumer unmounts,
// preventing memory / event-listener leaks in long-running SPAs (issue #11).
// ─────────────────────────────────────────────────────────────────────────────

const handlers: ActivityHandlerMap = {}
let listenerRefCount = 0

function handleDispatchEvent(event: Event) {
  const detail = (event as CustomEvent).detail
  if (!detail?.slug) return
  const handler = handlers[detail.slug]
  if (handler) handler(detail.metadata)
}

/** Attach the global listener on first subscriber; no-op for subsequent ones. */
function attachListener() {
  if (listenerRefCount === 0 && typeof window !== 'undefined') {
    window.addEventListener('gamification-dispatch', handleDispatchEvent)
  }
  listenerRefCount++
}

/** Detach the global listener when the last subscriber unmounts. */
function releaseListener() {
  listenerRefCount--
  if (listenerRefCount === 0 && typeof window !== 'undefined') {
    window.removeEventListener('gamification-dispatch', handleDispatchEvent)
  }
}

function subscribeActivityHandler(slug: string, handler: ActivityHandler): () => void {
  handlers[slug] = handler
  return () => {
    delete handlers[slug]
  }
}

/**
 * Registers callbacks that fire when gamification activities are dispatched.
 *
 * Place listeners where the activity belongs — post page, profile page, etc.
 * They do not need to live in the root layout.
 *
 * @example
 * useActivityListener({
 *   share_content: async (metadata) => {
 *     await handleShareContentActivityAction({ url: metadata?.url })
 *   },
 * })
 */
export function useActivityListener(newHandlers: ActivityHandlerMap) {
  const handlersRef = useRef(newHandlers)

  // Keep the ref current on every render so the stable event handler always
  // calls the latest function without needing to re-subscribe.
  useEffect(() => {
    handlersRef.current = newHandlers
  })

  const slugsKey = Object.keys(newHandlers).join('|')

  useEffect(() => {
    if (!slugsKey) return

    attachListener()

    // Register per-slug wrappers that read from the ref, so handler identity
    // changes don't cause re-subscriptions.
    const unsubscribers = Object.keys(newHandlers).map((slug) =>
      subscribeActivityHandler(slug, async (metadata) => {
        const handler = handlersRef.current[slug]
        if (handler) await handler(metadata)
      }),
    )

    return () => {
      unsubscribers.forEach((unsub) => unsub())
      releaseListener()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugsKey])
}
