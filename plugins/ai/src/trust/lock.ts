import 'only-server'
// Phase-1: in-memory lock. Phase 3 will replace with Redis NX with DB fallback (ioredis optional dep).
import type { Payload } from 'payload'

export const LOCKS = new Map<string, boolean>()

/**
 * Acquires an in-memory lock for the given proposal ID, runs `fn`, then
 * releases the lock in a `finally` block.
 *
 * The `payload` parameter is reserved for future Redis key namespacing.
 */
export async function withProposalLock<T>(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- reserved for Phase-3 Redis namespace
  payload: Payload,
  proposalId: string,
  fn: () => Promise<T>,
): Promise<T> {
  if (LOCKS.get(proposalId)) {
    throw new Error('Proposal is already being applied')
  }
  LOCKS.set(proposalId, true)
  try {
    return await fn()
  } finally {
    LOCKS.delete(proposalId)
  }
}
