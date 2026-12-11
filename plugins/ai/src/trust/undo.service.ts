import 'only-server'
import { createLocalReq, type Payload } from 'payload'
import type { AuthenticatedUser, ProposalItem, ProposalRecord, ProposalState } from './types'
import { getAIPluginOptions } from '../plugin/options'
import { transitionProposal } from './stateMachine'
import { withProposalLock } from './lock'
import { discardDraft } from './drafts.service'
import { computeItemDiff, fieldLookupFor } from './computeDiff'
import { ToolUserError } from '../errors'

// ---------------------------------------------------------------------------
// States that can be undone back to 'pending'
// ---------------------------------------------------------------------------

export const UNDOABLE_PROPOSAL_STATES: readonly ProposalState[] = [
  'applied',
  'published',
  'applied_as_draft',
  'scheduled',
  'staged',
  'rejected',
  'cancelled',
  'expired',
  'stale',
  'failed',
  'draft_discarded',
  'reverted',
  'approved',
] as const

export interface UndoProposalResult {
  ok: boolean
  state?: ProposalState
  previousState?: ProposalState
  error?: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Sets a dot-delimited path (e.g. `meta.title` or `priceInUSD`) on a plain
 * target object so nested field changes are restored cleanly.
 */
function setNestedPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const segments = path.split('.').filter(Boolean)
  if (segments.length === 0) return

  let cursor = target
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i]!
    const next = cursor[seg]
    if (typeof next !== 'object' || next === null || Array.isArray(next)) {
      cursor[seg] = {}
    }
    cursor = cursor[seg] as Record<string, unknown>
  }
  cursor[segments[segments.length - 1]!] = value
}

function resolveAppliedDocumentId(item: ProposalItem): string | null {
  if (item.documentId) return item.documentId
  if (item.result && typeof item.result === 'object' && 'documentId' in item.result) {
    const id = (item.result as { documentId?: unknown }).documentId
    if (typeof id === 'string' && id.length > 0) return id
  }
  return null
}

async function cancelJobBestEffort(payload: Payload, jobId?: string | null): Promise<void> {
  if (!jobId) return
  try {
    if (typeof payload.jobs?.cancelByID === 'function') {
      await payload.jobs.cancelByID({ id: jobId })
    }
  } catch {
    // Non-fatal: the job may already have run or been removed
  }
}

/**
 * Refreshes `baseVersionUpdatedAt`, `changes`, and clears `result` on proposal
 * items so a proposal brought back to `pending` reflects the live DB snapshot
 * and will not immediately fail staleness checks on re-approval.
 */
async function refreshItemsForPending(
  payload: Payload,
  proposal: ProposalRecord,
): Promise<ProposalItem[]> {
  const fields = fieldLookupFor(payload, proposal.targetCollection)
  const refreshed: ProposalItem[] = []

  for (const item of proposal.items ?? []) {
    let baseVersionUpdatedAt = item.baseVersionUpdatedAt
    let changes = item.changes ?? []

    if (
      item.documentId &&
      (proposal.operation === 'update' ||
        proposal.operation === 'publish' ||
        proposal.operation === 'unpublish')
    ) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
        const liveDoc = (await payload.findByID({
          collection: proposal.targetCollection as any,
          id: item.documentId,
          overrideAccess: true,
          depth: 0,
        })) as Record<string, unknown> | null

        if (liveDoc) {
          baseVersionUpdatedAt = (liveDoc['updatedAt'] as string | undefined) ?? null
          if (proposal.operation === 'update' && item.patch) {
            changes = computeItemDiff({
              before: liveDoc,
              patch: item.patch,
              fields,
              locale: 'en',
            })
          }
        }
      } catch {
        // Keep existing snapshot if live read fails
      }
    }

    refreshed.push({
      ...item,
      baseVersionUpdatedAt,
      changes,
      result: null,
    })
  }

  return refreshed
}

// ---------------------------------------------------------------------------
// undoProposalToPending — unified single-button Undo → Pending
// ---------------------------------------------------------------------------

/**
 * Undoes any non-pending proposal decision/application and returns the
 * proposal back to `'pending'` (proposed) state with refreshed expiry and
 * live-synced item snapshots:
 *
 * - `applied` / `published`: reverts DB mutations within the undo window, then returns to `pending`
 * - `applied_as_draft`: discards the AI draft(s), then returns to `pending`
 * - `scheduled`: cancels queued apply/reminder jobs, then returns to `pending`
 * - `staged` / `rejected` / `cancelled` / `expired` / `stale` / `failed` / `draft_discarded` / `reverted`:
 *   refreshes expiry & diffs, then returns to `pending`
 */
export async function undoProposalToPending(
  payload: Payload,
  proposalId: string,
  actor: AuthenticatedUser,
): Promise<UndoProposalResult> {
  const opts = getAIPluginOptions(payload)

  return withProposalLock(payload, proposalId, async () => {
    // 1. Fetch proposal
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
    const raw = await payload.findByID({
      collection: 'ai-change-proposals' as any,
      id: proposalId,
      overrideAccess: true,
    })
    const proposal = raw as unknown as
      | (ProposalRecord & {
          appliedAt?: string | null
          jobId?: string | null
          reminderJobId?: string | null
        })
      | null

    if (!proposal) {
      return { ok: false, error: 'Proposal not found' }
    }

    const previousState = proposal.state

    if (previousState === 'pending') {
      return { ok: true, state: 'pending', previousState }
    }

    if (previousState === 'applying') {
      return { ok: false, error: 'Cannot undo a proposal while it is currently applying' }
    }

    if (!UNDOABLE_PROPOSAL_STATES.includes(previousState)) {
      return { ok: false, error: `Cannot undo a proposal in state '${previousState}'` }
    }

    // 2. Permission check: admins/approvers for any state; requester also allowed for non-applied states
    const requestedById =
      typeof proposal.requestedBy === 'object' && proposal.requestedBy !== null
        ? String(proposal.requestedBy.id)
        : String(proposal.requestedBy ?? '')
    const isAdmin = opts.isAdmin(actor)
    const canApprove = opts.canApprove(actor, {
      requestedBy: requestedById,
      targetCollection: proposal.targetCollection,
    })
    const isRequester = requestedById === String(actor.id)

    const mutatedData =
      previousState === 'applied' ||
      previousState === 'published' ||
      previousState === 'applied_as_draft'

    if (mutatedData ? !(isAdmin || canApprove) : !(isAdmin || canApprove || isRequester)) {
      return { ok: false, error: 'You do not have permission to undo this proposal' }
    }

    // 3. Undo side-effects according to the previous state
    if (previousState === 'applied' || previousState === 'published') {
      const undoWindowDays = opts.trust.undoWindowDays
      const appliedAt = proposal.appliedAt
      if (appliedAt) {
        const deadline = new Date(
          new Date(appliedAt).getTime() + undoWindowDays * 24 * 60 * 60 * 1000,
        )
        if (deadline < new Date()) {
          throw new ToolUserError(
            `The undo window (${undoWindowDays} day${undoWindowDays === 1 ? '' : 's'}) for this proposal has closed.`,
          )
        }
      }

      if (proposal.operation === 'delete') {
        throw new ToolUserError(
          'Deleted documents cannot be automatically restored by Undo. Recreate the document manually if needed.',
        )
      }

      const req = await createLocalReq(
        {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          user: actor as any,
          context: { aiProposalId: proposal.id, aiUndo: true },
        },
        payload,
      )

      const selectedItems = (proposal.items ?? []).filter((item) => item.selected !== false)

      for (const item of selectedItems) {
        const docId = resolveAppliedDocumentId(item)

        if (proposal.operation === 'create') {
          if (!docId) {
            throw new ToolUserError(
              'Cannot undo this creation because the created document ID was not recorded.',
            )
          }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.delete({
            collection: proposal.targetCollection as any,
            id: docId,
            overrideAccess: true,
            req: req as any,
          })
          continue
        }

        if (proposal.operation === 'publish') {
          if (!docId) continue
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.update({
            collection: proposal.targetCollection as any,
            id: docId,
            data: { _status: 'draft' },
            overrideAccess: true,
            req: req as any,
          })
          continue
        }

        if (proposal.operation === 'unpublish') {
          if (!docId) continue
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.update({
            collection: proposal.targetCollection as any,
            id: docId,
            data: { _status: 'published' },
            overrideAccess: true,
            req: req as any,
          })
          continue
        }

        // Default: update — restore each recorded `before` field value
        if (!docId) continue
        const reversePatch: Record<string, unknown> = {}
        for (const change of item.changes ?? []) {
          setNestedPath(reversePatch, change.path, change.before)
        }
        if (Object.keys(reversePatch).length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.update({
            collection: proposal.targetCollection as any,
            id: docId,
            data: reversePatch,
            overrideAccess: true,
            req: req as any,
          })
        }
      }
    } else if (previousState === 'applied_as_draft') {
      const req = await createLocalReq(
        {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          user: actor as any,
          context: { aiProposalId: proposal.id, aiUndo: true },
        },
        payload,
      )

      const selectedItems = (proposal.items ?? []).filter((item) => item.selected !== false)
      for (const item of selectedItems) {
        const docId = resolveAppliedDocumentId(item)
        if (!docId) continue
        if (proposal.operation === 'create') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.delete({
            collection: proposal.targetCollection as any,
            id: docId,
            overrideAccess: true,
            req: req as any,
          })
        } else {
          await discardDraft({
            payload,
            req,
            collection: proposal.targetCollection,
            id: docId,
          })
        }
      }
    } else if (previousState === 'scheduled') {
      await cancelJobBestEffort(payload, proposal.jobId)
      await cancelJobBestEffort(payload, proposal.reminderJobId)
    }

    // 4. Refresh live item snapshots & expiry so re-approval starts clean
    const refreshedItems = await refreshItemsForPending(payload, proposal)
    const refreshedExpiry = new Date(
      Date.now() + opts.trust.proposalTtlMinutes * 60_000,
    ).toISOString()

    // 5. Transition back to 'pending'
    const updated = await transitionProposal(
      payload,
      proposalId,
      [previousState],
      'pending',
      {
        items: refreshedItems,
        approvedBy: null,
        approvedAt: null,
        approvalChannel: null,
        appliedAt: null,
        executionMode: null,
        scheduledFor: null,
        jobId: null,
        reminderJobId: null,
        error: null,
        expiresAt: refreshedExpiry,
      },
      {
        event: 'undone_to_pending',
        actor: `user:${actor.id}`,
        detail: { from: previousState },
      },
    )

    if (!updated) {
      return { ok: false, error: 'Proposal state changed concurrently — please retry' }
    }

    return {
      ok: true,
      state: 'pending',
      previousState,
    }
  })
}
