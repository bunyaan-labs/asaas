import 'only-server'
import type { Payload } from 'payload'
import type {
  AuthenticatedUser,
  ApplyResult,
  ExecutionMode,
  ItemResult,
  ProposalRecord,
  ProposalItem,
} from './types'
import { withProposalLock } from './lock'
import { transitionProposal } from './stateMachine'
import { checkStaleness } from './staleness'
import { publishDraft, supportsDrafts } from './drafts.service'
import { StaleProposalError } from '../errors'
import { createLocalReq } from 'payload'

// ---------------------------------------------------------------------------
// ApplyArgs
// ---------------------------------------------------------------------------

export interface ApplyArgs {
  payload: Payload
  proposalId: string
  actingUser: AuthenticatedUser
}

// ---------------------------------------------------------------------------
// applyProposal — §10.8
// ---------------------------------------------------------------------------

export async function applyProposal(args: ApplyArgs): Promise<ApplyResult> {
  const { payload, proposalId, actingUser } = args

  return withProposalLock(payload, proposalId, async () => {
    // Claim the proposal atomically (concurrent-write guard)
    const p = await transitionProposal(
      payload,
      proposalId,
      ['approved', 'scheduled', 'staged'],
      'applying',
    )

    if (!p) {
      return { status: 'skipped', reason: 'not-claimable' }
    }

    // Build a local request with the acting user for downstream hooks
    const req = await createLocalReq(
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- AuthenticatedUser is not TypedUser
        user: actingUser as any,
        context: { aiProposalId: p.id },
      },
      payload,
    )

    let hasTx = false

    try {
      // Attempt to start a DB transaction (may not exist in all Payload versions)
      try {
        const { initTransaction } = await import('payload')
        hasTx = Boolean(await initTransaction(req))
      } catch {
        // Transactions not available — continue without
      }

      const mode: ExecutionMode =
        p.executionMode === 'staged' ? 'live' : ((p.executionMode ?? 'live') as ExecutionMode)

      const results: ItemResult[] = []

      // Process only selected items
      for (const item of (p.items ?? []).filter((i) => i.selected !== false)) {
        const stale = await checkStaleness({
          payload,
          req,
          proposal: p,
          item: item as ProposalItem,
        })

        if (stale.isStale) {
          throw new StaleProposalError(
            item as ProposalItem,
            // StaleProposalError expects FieldChange[], but we pass Conflict[] — cast
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            stale.conflicts as any,
          )
        }

        const itemResult = await applyItem({
          payload,
          req,
          proposal: p,
          item: item as ProposalItem,
          mode,
        })
        item.result = itemResult
        if (!itemResult.success) {
          throw new Error(itemResult.error ?? 'Failed to apply proposal item')
        }
        results.push(itemResult)
      }

      // Commit the transaction
      try {
        const { commitTransaction } = await import('payload')
        if (hasTx) await commitTransaction(req)
      } catch {
        // Commit not available — no-op
      }

      const to = mode === 'draft' ? 'applied_as_draft' : 'applied'
      await transitionProposal(payload, p.id, ['applying'], to, {
        appliedAt: new Date().toISOString(),
        items: p.items,
      })

      return { status: to, results }
    } catch (err) {
      // Roll back on error
      try {
        const { killTransaction } = await import('payload')
        if (hasTx) await killTransaction(req)
      } catch {
        // Kill not available — no-op
      }

      const to = err instanceof StaleProposalError ? 'stale' : 'failed'
      await transitionProposal(payload, p.id, ['applying'], to, {
        error: err instanceof Error ? err.message : String(err),
      })

      return {
        status: to,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  })
}

// ---------------------------------------------------------------------------
// applyItem — execute a single proposal item
// ---------------------------------------------------------------------------

async function applyItem(args: {
  payload: Payload
  req: unknown
  proposal: ProposalRecord
  item: ProposalItem
  mode: ExecutionMode
}): Promise<ItemResult> {
  const { payload, req, proposal, item, mode } = args
  const collection = proposal.targetCollection

  try {
    if (proposal.operation === 'delete') {
      if (!item.documentId) throw new Error('documentId required for delete')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await payload.delete({
        collection: collection as any,
        id: item.documentId,
        overrideAccess: true,
        req: req as any,
      })
      return { documentId: item.documentId, operation: 'delete', success: true }
    }

    if (proposal.operation === 'create') {
      const data = item.patch ?? {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const created = await payload.create({
        collection: collection as any,
        data: mode === 'draft' ? { ...data, _status: 'draft' } : data,
        overrideAccess: true,
        req: req as any,
      })
      return {
        documentId: (created as Record<string, unknown>).id as string,
        operation: 'create',
        success: true,
      }
    }

    if (proposal.operation === 'publish') {
      if (!item.documentId) throw new Error('documentId required for publish')
      if (supportsDrafts(payload, collection)) {
        await publishDraft({ payload, req, collection, id: item.documentId })
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await payload.update({
          collection: collection as any,
          id: item.documentId,
          data: { _status: 'published' },
          overrideAccess: true,
          req: req as any,
        })
      }
      return { documentId: item.documentId, operation: 'publish', success: true }
    }

    if (proposal.operation === 'unpublish') {
      if (!item.documentId) throw new Error('documentId required for unpublish')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await payload.update({
        collection: collection as any,
        id: item.documentId,
        data: { _status: 'draft' },
        overrideAccess: true,
        req: req as any,
      })
      return { documentId: item.documentId, operation: 'unpublish', success: true }
    }

    // update (default)
    if (!item.documentId) throw new Error('documentId required for update')
    const patch = item.patch ?? {}
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await payload.update({
      collection: collection as any,
      id: item.documentId,
      data: mode === 'draft' ? { ...patch, _status: 'draft' } : patch,
      overrideAccess: true,
      req: req as any,
    })
    return { documentId: item.documentId, operation: 'update', success: true }
  } catch (err) {
    return {
      documentId: item.documentId,
      operation: proposal.operation,
      success: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
