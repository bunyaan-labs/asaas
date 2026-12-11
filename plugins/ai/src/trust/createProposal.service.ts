import 'only-server'
import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import type { ProposalContext, ProposalRecord, ProposalOperation } from './types'
import { computeItemDiff, fieldLookupFor } from './computeDiff'
import { scoreProposalRisk } from './riskScoring'
import { renderProposalSummary } from './renderSummary'
import { resolveCollectionLabel } from './resolveCollectionLabel'
import { assertProposable, resolveDataAccess } from '../access/dataAccess'
import { getAIPluginOptions } from '../plugin/options'
import { ToolUserError } from '../errors'

/**
 * Generate a cryptographically secure short ID (4 uppercase alphanumeric chars).
 * Uses crypto.randomBytes instead of Math.random for unpredictability.
 */
function generateShortId(): string {
  const bytes = randomBytes(3) // 24 bits = enough entropy for 4 base36 chars
  return bytes.toString('hex').slice(0, 4).toUpperCase()
}

// ---------------------------------------------------------------------------
// ProposalInput
// ---------------------------------------------------------------------------

export interface ProposalInput {
  operation: ProposalOperation
  collection: string
  items: Array<{
    id?: string
    patch?: Record<string, unknown>
    expectedBefore?: Record<string, unknown>
  }>
  goal?: string
  rationale: string
  scheduledFor?: string
}

function deriveDocTitle(
  doc: Record<string, unknown> | null | undefined,
  useAsTitle: string | undefined,
  fallbackId?: string,
): string | null {
  if (!doc) return fallbackId ?? null
  const candidate =
    (useAsTitle ? doc[useAsTitle] : undefined) ??
    doc['title'] ??
    doc['name'] ??
    doc['slug'] ??
    doc['email']
  if (typeof candidate === 'string' && candidate.trim().length > 0) {
    return candidate.trim()
  }
  return fallbackId ?? null
}

function buildProposalTitle(
  operation: ProposalOperation,
  collectionLabel: string,
  items: Array<{ documentTitle: string | null }>,
): string {
  const verb = operation.charAt(0).toUpperCase() + operation.slice(1)
  if (items.length === 1 && items[0]?.documentTitle) {
    return `${verb} "${items[0].documentTitle}"`
  }
  return `${verb} ${items.length} ${collectionLabel}`
}

// ---------------------------------------------------------------------------
// createProposal — §10.6.1
// ---------------------------------------------------------------------------

export async function createProposal(
  payload: Payload,
  ctx: ProposalContext,
  input: ProposalInput,
): Promise<ProposalRecord & { summaryText: string }> {
  const opts = getAIPluginOptions(payload)

  // 1. Resolve data access and assert the operation is allowed
  const policy = await resolveDataAccess(payload)
  const effectivePolicy = assertProposable(policy, input.collection, input.operation)

  // 2. Build field lookup for computing diffs + resolve collection metadata
  const fields = fieldLookupFor(payload, input.collection)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload.collections keyed by CollectionSlug
  const colConfig = (payload.collections as Record<string, any> | undefined)?.[input.collection]
    ?.config
  const useAsTitle =
    typeof colConfig?.admin?.useAsTitle === 'string' ? colConfig.admin.useAsTitle : undefined

  // 3. Per-item: fetch before snapshot for existing docs, compute diffs
  const processedItems: Array<{
    documentId: string | null
    documentTitle: string | null
    patch: Record<string, unknown> | null
    changes: ReturnType<typeof computeItemDiff>
    expectedBefore: Record<string, unknown> | null
    baseVersionUpdatedAt: string | null
    selected: boolean
    result: unknown
  }> = []

  for (const raw of input.items) {
    let before: Record<string, unknown> | null = null
    let documentTitle: string | null = null
    let baseVersionUpdatedAt: string | null = null

    // Fetch existing document for update/delete/publish/unpublish
    if (
      (input.operation === 'update' ||
        input.operation === 'delete' ||
        input.operation === 'publish' ||
        input.operation === 'unpublish') &&
      raw.id
    ) {
      const found = await ctx.read.findByID({ collection: input.collection, id: raw.id })
      before = found.doc
      documentTitle = deriveDocTitle(before, useAsTitle, raw.id)
      baseVersionUpdatedAt = (before?.['updatedAt'] as string | undefined) ?? null
    } else if (input.operation === 'create') {
      documentTitle = deriveDocTitle(raw.patch, useAsTitle, 'New document')
    }

    // Compute diff (skip for delete/publish/unpublish which have no patch)
    let changes: ReturnType<typeof computeItemDiff> = []
    if (raw.patch && (input.operation === 'update' || input.operation === 'create')) {
      changes = computeItemDiff({
        before,
        patch: raw.patch,
        fields,
        locale: ctx.locale,
      })
    }

    // Skip no-op patches for updates
    if (input.operation === 'update' && changes.length === 0 && !raw.patch) {
      continue
    }

    processedItems.push({
      documentId: raw.id ?? null,
      documentTitle,
      patch: raw.patch ?? null,
      changes,
      expectedBefore: raw.expectedBefore ?? null,
      baseVersionUpdatedAt,
      selected: true,
      result: null,
    })
  }

  // 4. Enforce maxItemsPerProposal
  if (processedItems.length > effectivePolicy.maxItemsPerProposal) {
    throw new ToolUserError(
      `Too many items: ${processedItems.length} exceeds the limit of ${effectivePolicy.maxItemsPerProposal} for '${input.collection}'`,
    )
  }

  if (processedItems.length === 0) {
    throw new ToolUserError('No changes detected — proposal would be a no-op')
  }

  // 5. Score risk
  const risk = scoreProposalRisk({
    operation: input.operation,
    items: processedItems.map((i) => ({ changes: i.changes })),
    policy: effectivePolicy,
    trust: opts.trust,
    originChannel: ctx.channel,
  })

  // Reject critical proposals outright
  if (risk.level === 'critical') {
    throw new ToolUserError(
      `Proposal risk is critical: ${risk.reasons.join('; ')}. This operation cannot be proposed.`,
    )
  }

  // 6. Generate short ID (Phase 1 — no collision check)
  const shortId = generateShortId()

  const collectionLabel = resolveCollectionLabel(
    payload,
    input.collection,
    processedItems.length === 1 ? 'singular' : 'plural',
  )
  const title = buildProposalTitle(input.operation, collectionLabel, processedItems)

  const expiresAt = new Date(Date.now() + opts.trust.proposalTtlMinutes * 60_000).toISOString()

  // 7. Create the proposal document
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug not in generated types
  const created = await payload.create({
    collection: 'ai-change-proposals' as any,
    overrideAccess: true,
    data: {
      shortId,
      title,
      state: 'pending',
      operation: input.operation,
      targetCollection: input.collection,
      items: processedItems,
      goal: input.goal ?? null,
      rationale: input.rationale,
      risk: { level: risk.level, reasons: risk.reasons },
      allowedModes: risk.allowedModes,
      executionMode: null,
      scheduledFor: input.scheduledFor ?? null,
      requestedBy: ctx.user.id,
      conversation: ctx.conversationId,
      originChannel: ctx.channel,
      expiresAt,
      timeline: [
        {
          event: 'proposed',
          at: new Date().toISOString(),
          actor: `user:${ctx.user.id}`,
        },
      ],
    },
  })

  const proposal = created as unknown as ProposalRecord

  // 8. Render summary text
  const summaryText = renderProposalSummary(
    {
      ...proposal,
      risk: {
        level: proposal.risk.level,
        reasons: proposal.risk.reasons,
        requiresCode: risk.requiresCode,
      },
      collectionLabel: input.collection,
      isBulk: processedItems.length > opts.trust.bulkThreshold,
      preconditionWarnings: [],
      userDefaultMode: 'live',
      scheduleDisplay: input.scheduledFor ?? null,
    },
    {
      locale: ctx.locale,
      timezone: ctx.timezone,
    },
  )

  return { ...proposal, summaryText }
}
