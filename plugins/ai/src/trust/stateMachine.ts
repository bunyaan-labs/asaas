import 'only-server'
import type { Payload } from 'payload'
import type { ProposalRecord, ProposalState } from './types'

// ---------------------------------------------------------------------------
// Allowed transitions per state
// ---------------------------------------------------------------------------
const TRANSITIONS: Record<ProposalState, readonly ProposalState[]> = {
  pending: ['rejected', 'expired', 'approved', 'scheduled', 'staged'],
  approved: ['applying', 'pending'],
  scheduled: ['cancelled', 'applying', 'pending'],
  staged: ['applying', 'rejected', 'pending'],
  applying: ['applied', 'applied_as_draft', 'stale', 'failed'],
  applied: ['reverted', 'pending'],
  applied_as_draft: ['published', 'draft_discarded', 'reverted', 'pending'],
  published: ['reverted', 'pending'],
  rejected: ['pending'],
  expired: ['pending'],
  cancelled: ['pending'],
  stale: ['pending'],
  failed: ['pending'],
  draft_discarded: ['pending'],
  reverted: ['pending'],
}

/**
 * Asserts that the `from → to` transition is legal.
 * Throws if not.
 */
export function assertTransition(from: ProposalState, to: ProposalState): void {
  if (!(TRANSITIONS[from] ?? []).includes(to)) {
    throw new Error(`Illegal transition: ${from} → ${to}`)
  }
}

export interface TransitionMeta {
  event?: string
  actor?: string
  detail?: unknown
}

/**
 * Attempts to advance a proposal to the given state.
 *
 * Returns `null` (concurrent-write guard) if the current state is not among
 * `allowedFromStates` — this prevents double-apply races.
 */
export async function transitionProposal(
  payload: Payload,
  id: string,
  allowedFromStates: ProposalState[],
  to: ProposalState,
  patch?: Record<string, unknown>,
  meta?: TransitionMeta,
): Promise<ProposalRecord | null> {
  // Fetch current state with overrideAccess to avoid permission issues
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug not in generated types
  const current = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id,
    overrideAccess: true,
  })

  const currentState = (current as unknown as ProposalRecord).state

  // Concurrent-write guard: bail out if state has already moved
  if (!allowedFromStates.includes(currentState)) {
    return null
  }

  assertTransition(currentState, to)

  // Build updated timeline
  const existing = (current as unknown as ProposalRecord).timeline ?? []
  const entry: { event: string; at: string; actor: string; detail?: unknown } = {
    event: meta?.event ?? to,
    at: new Date().toISOString(),
    actor: meta?.actor ?? 'system',
  }
  if (meta?.detail !== undefined) {
    entry.detail = meta.detail
  }
  const timeline = [...existing, entry]

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug not in generated types
  const updated = await payload.update({
    collection: 'ai-change-proposals' as any,
    id,
    overrideAccess: true,
    data: {
      state: to,
      ...(patch ?? {}),
      timeline,
    },
  })

  return updated as unknown as ProposalRecord
}
