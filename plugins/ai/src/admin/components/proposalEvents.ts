'use client'

import { useEffect } from 'react'

export const AI_PROPOSAL_UPDATED_EVENT = 'ai-proposal-updated'

/**
 * Broadcasts that a proposal document was modified (e.g. revised in chat, revised
 * via Request Changes, approved, rejected, or undone) so mounted proposal UI views
 * reload fresh data from the server.
 */
export function emitProposalUpdated(proposalId: string): void {
  if (typeof window === 'undefined' || !proposalId) return
  window.dispatchEvent(
    new CustomEvent<{ proposalId: string }>(AI_PROPOSAL_UPDATED_EVENT, {
      detail: { proposalId },
    }),
  )
}

/**
 * Subscribes a proposal UI component to live update events for `proposalId`.
 */
export function useProposalUpdatedListener(proposalId: string, onUpdate: () => void): void {
  useEffect(() => {
    if (typeof window === 'undefined' || !proposalId) return
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ proposalId?: string }>
      if (custom.detail?.proposalId === proposalId) {
        onUpdate()
      }
    }
    window.addEventListener(AI_PROPOSAL_UPDATED_EVENT, handler)
    return () => window.removeEventListener(AI_PROPOSAL_UPDATED_EVENT, handler)
  }, [proposalId, onUpdate])
}
