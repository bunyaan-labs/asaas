import 'only-server'
import { isDeepEqual } from './computeDiff'
import { supportsDrafts } from './drafts.service'
import type { ProposalRecord, ProposalItem, StalenessResult } from './types'
import type { Payload } from 'payload'

// ---------------------------------------------------------------------------
// checkStaleness — §10.9
// ---------------------------------------------------------------------------

/**
 * Checks whether the document targeted by `item` has diverged from the
 * snapshot captured when the proposal was created.
 *
 * Create operations are always fresh (no prior document to compare).
 */
export async function checkStaleness(args: {
  payload: Payload
  req: unknown
  proposal: ProposalRecord
  item: ProposalItem
}): Promise<StalenessResult> {
  const { payload, req, proposal, item } = args

  // Create operations — no existing document to go stale
  if (proposal.operation === 'create' || item.documentId === null) {
    return { isStale: false, conflicts: [] }
  }

  // Fetch the live (published) document without override so we see what the user sees
  let liveDoc: Record<string, unknown> | null = null
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
    liveDoc = (await payload.findByID({
      collection: proposal.targetCollection as any,
      id: item.documentId,
      draft: false,
      overrideAccess: false,
      req: req as any,
    })) as Record<string, unknown>
  } catch {
    // Document may have been deleted
    liveDoc = null
  }

  if (!liveDoc) {
    return {
      isStale: true,
      conflicts: [{ kind: 'changed', path: 'id', expected: item.documentId, actual: undefined }],
    }
  }

  const conflicts: StalenessResult['conflicts'] = []

  // Compare changed field paths against the before snapshot
  for (const change of item.changes ?? []) {
    const liveVal = getByPath(liveDoc, change.path)
    if (!isDeepEqual(liveVal, change.before)) {
      conflicts.push({
        kind: 'changed',
        path: change.path,
        expected: change.before,
        actual: liveVal,
      })
    }
  }

  // Compare expectedBefore fields
  if (item.expectedBefore) {
    for (const [path, expectedVal] of Object.entries(item.expectedBefore)) {
      const liveVal = getByPath(liveDoc, path)
      if (!isDeepEqual(liveVal, expectedVal)) {
        conflicts.push({
          kind: 'precondition',
          path,
          expected: expectedVal,
          actual: liveVal,
        })
      }
    }
  }

  // If live mode and the collection supports drafts, check for pending human drafts
  if (proposal.executionMode === 'live' && supportsDrafts(payload, proposal.targetCollection)) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
      const draftDoc = (await payload.findByID({
        collection: proposal.targetCollection as any,
        id: item.documentId,
        draft: true,
        overrideAccess: true,
      })) as Record<string, unknown> | null

      if (
        draftDoc &&
        (draftDoc['_status'] === 'draft' || draftDoc['_status'] === undefined) &&
        !isDeepEqual(liveDoc, draftDoc)
      ) {
        conflicts.push({ kind: 'pending-draft' })
      }
    } catch {
      // Best-effort; ignore errors fetching draft
    }
  }

  return {
    isStale: conflicts.length > 0,
    conflicts,
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.')
  let current: unknown = obj
  for (const part of parts) {
    if (current === null || current === undefined) return undefined
    if (Array.isArray(current)) {
      current = current[Number(part)]
    } else {
      current = (current as Record<string, unknown>)[part]
    }
  }
  return current
}
