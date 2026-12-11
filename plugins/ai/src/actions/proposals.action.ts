'use server'

import { z } from 'zod'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { AuthenticatedUser } from '../agent/types'
import type {
  ApproveResult,
  ApplyResult,
  ProposalView,
  ProposalRow,
  ProposalState,
} from '../trust/types'
import { approveProposal } from '../trust/approveProposal.service'
import { transitionProposal } from '../trust/stateMachine'
import { applyProposal } from '../trust/applyProposal.service'
import { publishDraft, discardDraft } from '../trust/drafts.service'
import { revertProposal } from '../trust/revert.service'
import { undoProposalToPending, type UndoProposalResult } from '../trust/undo.service'
import { reviseProposalWithAI, type ReviseProposalResult } from '../trust/reviseProposal.service'
import { getProposalView } from '../trust/getProposalView.service'
import { listProposalsForReview } from '../trust/reviewQueue.service'

// ---------------------------------------------------------------------------
// Shared auth helper
// ---------------------------------------------------------------------------

async function authenticate(): Promise<
  | { ok: true; payload: Awaited<ReturnType<typeof getPayload>>; user: AuthenticatedUser }
  | { ok: false; error: string }
> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { ok: false, error: 'Not authenticated' }
  const userRec = user as unknown as Record<string, unknown>
  const authUser: AuthenticatedUser = {
    id: String(user.id),
    email: (userRec.email as string) ?? '',
    name: userRec.name as string | undefined,
    role: userRec.role as string | undefined,
  }
  return { ok: true, payload, user: authUser }
}

// ---------------------------------------------------------------------------
// approveProposalAction
// ---------------------------------------------------------------------------

const approveSchema = z.object({
  proposalId: z.string(),
  mode: z.enum(['live', 'draft', 'staged']),
  scheduledFor: z.string().optional(),
  itemIds: z.array(z.string()).optional(),
  confirmationCode: z.string().optional(),
})

export async function approveProposalAction(
  input: z.infer<typeof approveSchema>,
): Promise<ApproveResult & { ok: boolean }> {
  const parsed = approveSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  return approveProposal({
    payload: auth.payload,
    approver: auth.user,
    channel: 'admin',
    proposalId: parsed.data.proposalId,
    mode: parsed.data.mode,
    scheduledFor: parsed.data.scheduledFor,
    itemIds: parsed.data.itemIds,
    confirmationCode: parsed.data.confirmationCode,
  })
}

// ---------------------------------------------------------------------------
// rejectProposalAction
// ---------------------------------------------------------------------------

const rejectSchema = z.object({ proposalId: z.string() })

export async function rejectProposalAction(
  input: z.infer<typeof rejectSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = rejectSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  const result = await transitionProposal(
    auth.payload,
    parsed.data.proposalId,
    ['pending'],
    'rejected',
  )

  if (!result) return { ok: false, error: 'Proposal is not pending or was modified concurrently' }
  return { ok: true }
}

// ---------------------------------------------------------------------------
// applyStagedProposalAction
// ---------------------------------------------------------------------------

const applyStagedSchema = z.object({ proposalId: z.string() })

export async function applyStagedProposalAction(
  input: z.infer<typeof applyStagedSchema>,
): Promise<ApplyResult & { ok: boolean }> {
  const parsed = applyStagedSchema.safeParse(input)
  if (!parsed.success) return { ok: false, status: 'failed', error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, status: 'failed', error: auth.error }

  const result = await applyProposal({
    payload: auth.payload,
    proposalId: parsed.data.proposalId,
    actingUser: auth.user,
  })

  return {
    ...result,
    ok: result.status === 'applied' || result.status === 'applied_as_draft',
  }
}

// ---------------------------------------------------------------------------
// publishAIDraftAction
// ---------------------------------------------------------------------------

const publishDraftSchema = z.object({ proposalId: z.string() })

export async function publishAIDraftAction(
  input: z.infer<typeof publishDraftSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = publishDraftSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  const raw = await auth.payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: parsed.data.proposalId,
    overrideAccess: true,
  })
  const proposal = raw as Record<string, unknown>

  const items = (proposal.items as Array<Record<string, unknown>> | undefined) ?? []
  for (const item of items) {
    const docId = item.documentId as string | null
    if (!docId) continue
    const collection = proposal.targetCollection as string
    await publishDraft({ payload: auth.payload, req: undefined, collection, id: docId })
  }

  await transitionProposal(auth.payload, parsed.data.proposalId, ['applied_as_draft'], 'published')

  return { ok: true }
}

// ---------------------------------------------------------------------------
// discardAIDraftAction
// ---------------------------------------------------------------------------

const discardDraftSchema = z.object({ proposalId: z.string() })

export async function discardAIDraftAction(
  input: z.infer<typeof discardDraftSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = discardDraftSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  const raw = await auth.payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: parsed.data.proposalId,
    overrideAccess: true,
  })
  const proposal = raw as Record<string, unknown>

  const items = (proposal.items as Array<Record<string, unknown>> | undefined) ?? []
  for (const item of items) {
    const docId = item.documentId as string | null
    if (!docId) continue
    const collection = proposal.targetCollection as string
    await discardDraft({ payload: auth.payload, req: undefined, collection, id: docId })
  }

  await transitionProposal(
    auth.payload,
    parsed.data.proposalId,
    ['applied_as_draft'],
    'draft_discarded',
  )

  return { ok: true }
}

// ---------------------------------------------------------------------------
// revertProposalAction
// ---------------------------------------------------------------------------

const revertSchema = z.object({ proposalId: z.string() })

export async function revertProposalAction(
  input: z.infer<typeof revertSchema>,
): Promise<ApplyResult & { ok: boolean }> {
  const parsed = revertSchema.safeParse(input)
  if (!parsed.success) return { ok: false, status: 'failed', error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, status: 'failed', error: auth.error }

  try {
    const result = await revertProposal(auth.payload, parsed.data.proposalId, auth.user)
    return { ...result, ok: result.status === 'applied' || result.status === 'applied_as_draft' }
  } catch (err) {
    return { ok: false, status: 'failed', error: err instanceof Error ? err.message : String(err) }
  }
}

// ---------------------------------------------------------------------------
// undoProposalAction — single Undo button returning proposal to pending
// ---------------------------------------------------------------------------

const undoSchema = z.object({ proposalId: z.string() })

export async function undoProposalAction(
  input: z.infer<typeof undoSchema>,
): Promise<UndoProposalResult> {
  const parsed = undoSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    return await undoProposalToPending(auth.payload, parsed.data.proposalId, auth.user)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ---------------------------------------------------------------------------
// requestProposalChangesAction — send revision notes to AI in-place
// ---------------------------------------------------------------------------

const requestChangesSchema = z.object({
  proposalId: z.string(),
  feedback: z.string().trim().min(1, 'Please enter what you would like changed').max(4000),
})

export async function requestProposalChangesAction(
  input: z.infer<typeof requestChangesSchema>,
): Promise<ReviseProposalResult> {
  const parsed = requestChangesSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? parsed.error.message }
  }

  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    return await reviseProposalWithAI({
      payload: auth.payload,
      proposalId: parsed.data.proposalId,
      actor: auth.user,
      feedback: parsed.data.feedback,
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ---------------------------------------------------------------------------
// rescheduleProposalAction
// ---------------------------------------------------------------------------

const rescheduleSchema = z.object({
  proposalId: z.string(),
  scheduledFor: z.string(),
})

export async function rescheduleProposalAction(
  input: z.infer<typeof rescheduleSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = rescheduleSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  await auth.payload.update({
    collection: 'ai-change-proposals' as any,
    id: parsed.data.proposalId,
    overrideAccess: true,
    data: { scheduledFor: parsed.data.scheduledFor } as Record<string, unknown>,
  })

  return { ok: true }
}

// ---------------------------------------------------------------------------
// cancelProposalAction
// ---------------------------------------------------------------------------

const cancelSchema = z.object({ proposalId: z.string() })

export async function cancelProposalAction(
  input: z.infer<typeof cancelSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = cancelSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  const result = await transitionProposal(
    auth.payload,
    parsed.data.proposalId,
    ['scheduled'],
    'cancelled',
  )

  if (!result) return { ok: false, error: 'Proposal is not scheduled or was modified concurrently' }
  return { ok: true }
}

// ---------------------------------------------------------------------------
// getProposalViewAction
// ---------------------------------------------------------------------------

const getProposalViewSchema = z.object({ proposalId: z.string() })

export async function getProposalViewAction(
  input: z.infer<typeof getProposalViewSchema>,
): Promise<{ ok: boolean; view?: ProposalView; error?: string }> {
  const parsed = getProposalViewSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  try {
    const view = await getProposalView(auth.payload, parsed.data.proposalId, auth.user.id)
    return { ok: true, view }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ---------------------------------------------------------------------------
// getReviewQueueAction
// ---------------------------------------------------------------------------

const getReviewQueueSchema = z.object({
  states: z.array(
    z.enum([
      'pending',
      'approved',
      'rejected',
      'expired',
      'cancelled',
      'scheduled',
      'staged',
      'applying',
      'applied',
      'applied_as_draft',
      'stale',
      'failed',
      'published',
      'draft_discarded',
      'reverted',
    ]),
  ),
})

export async function getReviewQueueAction(
  input: z.infer<typeof getReviewQueueSchema>,
): Promise<{ ok: boolean; rows?: ProposalRow[]; error?: string }> {
  const parsed = getReviewQueueSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.message }

  const auth = await authenticate()
  if (!auth.ok) return auth

  try {
    const rows = await listProposalsForReview(
      auth.payload,
      auth.user.id,
      parsed.data.states as ProposalState[],
    )
    return { ok: true, rows }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

// ---------------------------------------------------------------------------
// getPendingProposalCountAction
// ---------------------------------------------------------------------------

export async function getPendingProposalCountAction(): Promise<{
  ok: boolean
  count?: number
  error?: string
}> {
  const auth = await authenticate()
  if (!auth.ok) return { ok: false, error: auth.error }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
    const result = await auth.payload.count({
      collection: 'ai-change-proposals' as any,
      where: { state: { equals: 'pending' } },
      overrideAccess: true,
    })
    return { ok: true, count: result.totalDocs }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
