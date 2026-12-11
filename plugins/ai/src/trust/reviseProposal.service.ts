import 'only-server'
import { generateText } from 'ai'
import { z } from 'zod'
import type { Payload } from 'payload'
import type {
  AuthenticatedUser,
  ProposalItem,
  ProposalOperation,
  ProposalRecord,
  ProposalResult,
  ProposalView,
} from './types'
import { getAIPluginOptions } from '../plugin/options'
import { assertProposable, resolveDataAccess } from '../access/dataAccess'
import { buildSchemaSummary } from '../access/schemaSummary'
import { resolveModel } from '../providers/resolveModel.service'
import { computeItemDiff, fieldLookupFor, isDeepEqual } from './computeDiff'
import { renderProposalSummary } from './renderSummary'
import { resolveCollectionLabel } from './resolveCollectionLabel'
import { scoreProposalRisk } from './riskScoring'
import { withProposalLock } from './lock'
import { ToolUserError } from '../errors'

// ---------------------------------------------------------------------------
// Types & Schemas
// ---------------------------------------------------------------------------

export interface ReviseProposalArgs {
  payload: Payload
  proposalId: string
  actor: AuthenticatedUser
  feedback: string
  originChannel?: 'admin' | 'whatsapp' | 'telegram'
}

export interface ReviseProposalDirectArgs {
  payload: Payload
  proposalId?: string
  shortId?: string
  conversationId?: string
  actor: AuthenticatedUser
  title?: string
  goal?: string
  rationale?: string
  revisionSummary?: string
  note?: string
  items?: Array<{
    documentId?: string | null
    patch: Record<string, unknown>
  }>
  mergeExistingPatch?: boolean
  originChannel?: 'admin' | 'whatsapp' | 'telegram'
}

export interface ReviseProposalResult {
  ok: boolean
  id?: string
  shortId?: string
  title?: string
  summaryText?: string
  risk?: ProposalResult['risk']
  allowedModes?: ProposalResult['allowedModes']
  revisionSummary?: string
  error?: string
}

const revisionResponseSchema = z.object({
  title: z.string().trim().min(1).optional(),
  goal: z.string().trim().optional(),
  rationale: z.string().trim().min(1).optional(),
  revisionSummary: z.string().trim().min(1),
  items: z
    .array(
      z.object({
        documentId: z.string().nullable().optional(),
        patch: z.record(z.string(), z.unknown()),
      }),
    )
    .min(1),
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Extracts a JSON object from an LLM response string, supporting raw JSON,
 * ```json ... ``` fenced blocks, or surrounding explanatory prose.
 */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim()

  // 1. Direct JSON parse
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return JSON.parse(trimmed)
  }

  // 2. Markdown fenced block
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)```/i)
  if (fenceMatch && fenceMatch[1]) {
    const inner = fenceMatch[1].trim()
    if (inner.startsWith('{')) {
      return JSON.parse(inner)
    }
  }

  // 3. First balanced `{ ... }` span
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1))
  }

  throw new Error('AI response did not contain a valid JSON object')
}

function stripExcludedFields(
  patch: Record<string, unknown>,
  excludeFields: string[],
): Record<string, unknown> {
  if (excludeFields.length === 0) return patch
  const excludedTop = new Set(excludeFields.map((f) => f.split('.')[0]!))
  const excludedExact = new Set(excludeFields)
  const clean: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(patch)) {
    if (excludedExact.has(k) || excludedTop.has(k)) continue
    clean[k] = v
  }
  return clean
}

function deriveDocTitle(
  doc: Record<string, unknown> | null | undefined,
  useAsTitle: string | undefined,
  fallbackId?: string | null,
): string | null {
  if (!doc) return fallbackId ?? null
  const candidate =
    (useAsTitle ? doc[useAsTitle] : undefined) ??
    doc['title'] ??
    doc['name'] ??
    doc['slug'] ??
    doc['email']
  if (typeof candidate === 'string' && candidate.trim()) {
    return candidate.trim()
  }
  return fallbackId ?? null
}

function mergePatches(
  basePatch: Record<string, unknown> | null | undefined,
  nextPatch: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = basePatch ? { ...basePatch } : {}
  for (const [key, value] of Object.entries(nextPatch)) {
    if (value !== undefined) {
      merged[key] = value
    }
  }
  return merged
}

function normalizeShortId(value: string): string {
  return value.trim().replace(/^(?:p-|#)/i, '').toUpperCase()
}

export async function resolvePendingProposalId(args: {
  payload: Payload
  proposalId?: string
  shortId?: string
  conversationId?: string
  actorId?: string | number
}): Promise<string | null> {
  const { payload, proposalId, shortId, conversationId, actorId } = args

  const cleanProposalId = proposalId?.trim()
  if (cleanProposalId) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const found = await payload.findByID({
        collection: 'ai-change-proposals' as any,
        id: cleanProposalId,
        overrideAccess: true,
      })
      if (found) {
        return String((found as unknown as { id: string | number }).id)
      }
    } catch {
      // Invalid ID format (e.g. caller passed shortId as proposalId) — try shortId lookup below
    }

    if (typeof payload.find === 'function') {
      const normalized = normalizeShortId(cleanProposalId)
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
        const res = await payload.find({
          collection: 'ai-change-proposals' as any,
          where: {
            or: [{ shortId: { equals: cleanProposalId } }, { shortId: { equals: normalized } }],
          },
          sort: '-createdAt',
          limit: 1,
          overrideAccess: true,
        })
        const first = res.docs?.[0] as unknown as { id?: string | number } | undefined
        if (first?.id !== undefined && first?.id !== null) {
          return String(first.id)
        }
      } catch {
        // Ignore query error and fall through
      }
    }
    return cleanProposalId
  }

  if (typeof payload.find !== 'function') {
    return null
  }

  const cleanShortId = shortId?.trim()
  if (cleanShortId) {
    const normalized = normalizeShortId(cleanShortId)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const res = await payload.find({
        collection: 'ai-change-proposals' as any,
        where: {
          or: [{ shortId: { equals: cleanShortId } }, { shortId: { equals: normalized } }],
        },
        sort: '-createdAt',
        limit: 1,
        overrideAccess: true,
      })
      const first = res.docs?.[0] as unknown as { id?: string | number } | undefined
      if (first?.id !== undefined && first?.id !== null) {
        return String(first.id)
      }
    } catch {
      return null
    }
    return null
  }

  if (conversationId) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const res = await payload.find({
        collection: 'ai-change-proposals' as any,
        where: {
          and: [
            { conversation: { equals: conversationId } },
            { state: { equals: 'pending' } },
          ],
        },
        sort: '-createdAt',
        limit: 1,
        overrideAccess: true,
      })
      const first = res.docs?.[0] as unknown as { id?: string | number } | undefined
      if (first?.id !== undefined && first?.id !== null) {
        return String(first.id)
      }
    } catch {
      // Fall back to actor lookup below
    }
  }

  if (actorId !== undefined && actorId !== null) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
      const res = await payload.find({
        collection: 'ai-change-proposals' as any,
        where: {
          and: [{ requestedBy: { equals: actorId } }, { state: { equals: 'pending' } }],
        },
        sort: '-createdAt',
        limit: 1,
        overrideAccess: true,
      })
      const first = res.docs?.[0] as unknown as { id?: string | number } | undefined
      if (first?.id !== undefined && first?.id !== null) {
        return String(first.id)
      }
    } catch {
      return null
    }
  }

  return null
}

function assertEditableProposal(
  proposal: ProposalRecord | null,
  actor: AuthenticatedUser,
  opts: ReturnType<typeof getAIPluginOptions>,
): string | null {
  if (!proposal) return 'Proposal not found'

  if (proposal.state !== 'pending') {
    return 'Only pending proposals can be revised. Click Undo first to return this proposal to pending.'
  }

  if (!opts.canUseAI(actor)) {
    return 'User is not permitted to use AI'
  }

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

  if (!(isAdmin || canApprove || isRequester)) {
    return 'You do not have permission to revise this proposal'
  }

  if (
    proposal.operation === 'delete' ||
    proposal.operation === 'publish' ||
    proposal.operation === 'unpublish'
  ) {
    return `Proposals of type '${proposal.operation}' have no editable field content to revise. Discuss next steps in Copilot chat instead.`
  }

  return null
}

async function buildUpdatedProposalItems(args: {
  payload: Payload
  proposal: ProposalRecord
  incomingItems: Array<{ documentId?: string | null; patch: Record<string, unknown> }>
  excludeFields: string[]
  mergeExistingPatch: boolean
}): Promise<ProposalItem[]> {
  const { payload, proposal, incomingItems, excludeFields, mergeExistingPatch } = args
  const fields = fieldLookupFor(payload, proposal.targetCollection)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic collection map
  const colConfig = (payload.collections as Record<string, any> | undefined)?.[
    proposal.targetCollection
  ]?.config
  const useAsTitle =
    typeof colConfig?.admin?.useAsTitle === 'string' ? colConfig.admin.useAsTitle : undefined

  const existingItems = proposal.items ?? []
  const updatedItems: ProposalItem[] = []

  for (let idx = 0; idx < incomingItems.length; idx++) {
    const nextItem = incomingItems[idx]!
    const matchedExisting =
      (nextItem.documentId
        ? existingItems.find((e) => e.documentId === nextItem.documentId)
        : undefined) ?? existingItems[idx]

    const docId = nextItem.documentId ?? matchedExisting?.documentId ?? null
    const sanitizedIncoming = stripExcludedFields(nextItem.patch, excludeFields)
    const mergedPatch = mergeExistingPatch
      ? mergePatches(
          matchedExisting?.patch
            ? stripExcludedFields(matchedExisting.patch, excludeFields)
            : null,
          sanitizedIncoming,
        )
      : sanitizedIncoming

    let before: Record<string, unknown> | null = null
    let documentTitle = matchedExisting?.documentTitle ?? null
    let baseVersionUpdatedAt = matchedExisting?.baseVersionUpdatedAt ?? null

    if (proposal.operation === 'update' && docId) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
        const liveDoc = (await payload.findByID({
          collection: proposal.targetCollection as any,
          id: docId,
          overrideAccess: true,
          depth: 0,
        })) as Record<string, unknown> | null
        if (liveDoc) {
          before = liveDoc
          documentTitle = deriveDocTitle(liveDoc, useAsTitle, docId)
          baseVersionUpdatedAt = (liveDoc['updatedAt'] as string | undefined) ?? null
        }
      } catch {
        // Keep existing title/snapshot if read fails
      }
    } else if (proposal.operation === 'create') {
      documentTitle = deriveDocTitle(mergedPatch, useAsTitle, documentTitle ?? 'New document')
    }

    const changes = computeItemDiff({
      before,
      patch: mergedPatch,
      fields,
      locale: 'en',
    })

    updatedItems.push({
      documentId: docId,
      documentTitle,
      patch: mergedPatch,
      changes,
      expectedBefore: matchedExisting?.expectedBefore ?? null,
      baseVersionUpdatedAt,
      selected: matchedExisting?.selected ?? true,
      result: null,
    })
  }

  return updatedItems
}

function didProposalItemsChange(existingItems: ProposalItem[], updatedItems: ProposalItem[]): boolean {
  if (existingItems.length !== updatedItems.length) return true
  for (let i = 0; i < updatedItems.length; i++) {
    const prev = existingItems[i]
    const next = updatedItems[i]!
    if (!prev) return true
    if (prev.documentId !== next.documentId) return true
    if (!isDeepEqual(prev.patch ?? null, next.patch ?? null)) return true
    if (!isDeepEqual(prev.changes ?? [], next.changes ?? [])) return true
  }
  return false
}

async function persistRevisedProposal(args: {
  payload: Payload
  proposal: ProposalRecord
  actor: AuthenticatedUser
  nextTitle: string
  nextGoal: string | null
  nextRationale: string | null
  updatedItems: ProposalItem[]
  revisionSummary: string
  note: string
  effectivePolicy: ReturnType<typeof assertProposable>
  opts: ReturnType<typeof getAIPluginOptions>
  originChannel: 'admin' | 'whatsapp' | 'telegram'
}): Promise<ReviseProposalResult> {
  const {
    payload,
    proposal,
    actor,
    nextTitle,
    nextGoal,
    nextRationale,
    updatedItems,
    revisionSummary,
    note,
    effectivePolicy,
    opts,
    originChannel,
  } = args

  const risk = scoreProposalRisk({
    operation: proposal.operation,
    items: updatedItems.map((i) => ({ changes: i.changes })),
    policy: effectivePolicy,
    trust: opts.trust,
    originChannel,
  })

  if (risk.level === 'critical') {
    throw new ToolUserError(
      `Revised proposal risk is critical: ${risk.reasons.join('; ')}. Revision aborted.`,
    )
  }

  const refreshedExpiry = new Date(
    Date.now() + opts.trust.proposalTtlMinutes * 60_000,
  ).toISOString()

  const timeline = [
    ...(proposal.timeline ?? []),
    {
      event: 'changes_requested',
      at: new Date().toISOString(),
      actor: `user:${actor.id}`,
      detail: {
        note,
        revisionSummary,
      },
    },
  ]

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom collection slug
  await payload.update({
    collection: 'ai-change-proposals' as any,
    id: proposal.id,
    overrideAccess: true,
    data: {
      title: nextTitle,
      goal: nextGoal,
      rationale: nextRationale,
      items: updatedItems,
      risk: { level: risk.level, reasons: risk.reasons },
      allowedModes: risk.allowedModes,
      expiresAt: refreshedExpiry,
      timeline,
    },
  })

  const collectionLabel = resolveCollectionLabel(
    payload,
    proposal.targetCollection,
    updatedItems.length === 1 ? 'singular' : 'plural',
  )

  const updatedView: ProposalView = {
    ...proposal,
    title: nextTitle,
    goal: nextGoal,
    rationale: nextRationale,
    items: updatedItems,
    risk: {
      level: risk.level,
      reasons: risk.reasons,
      requiresCode: risk.requiresCode,
    },
    allowedModes: risk.allowedModes,
    expiresAt: refreshedExpiry,
    collectionLabel,
    isBulk: updatedItems.length > opts.trust.bulkThreshold,
    preconditionWarnings: [],
    userDefaultMode: 'live',
    scheduleDisplay: proposal.scheduledFor ?? null,
  }

  const summaryText = renderProposalSummary(updatedView, {
    locale: 'en',
    timezone: 'UTC',
  })

  return {
    ok: true,
    id: proposal.id,
    shortId: proposal.shortId,
    title: nextTitle,
    summaryText,
    risk: { level: risk.level, reasons: risk.reasons },
    allowedModes: risk.allowedModes,
    revisionSummary,
  }
}

// ---------------------------------------------------------------------------
// applyDirectProposalRevision — in-place update from Copilot Chat tool calls
// ---------------------------------------------------------------------------

export async function applyDirectProposalRevision(
  args: ReviseProposalDirectArgs,
): Promise<ReviseProposalResult> {
  const { payload, actor } = args
  const opts = getAIPluginOptions(payload)

  const targetId = await resolvePendingProposalId({
    payload,
    proposalId: args.proposalId,
    shortId: args.shortId,
    conversationId: args.conversationId,
    actorId: actor.id,
  })

  if (!targetId) {
    return {
      ok: false,
      error: 'No pending change proposal was found to revise.',
    }
  }

  return withProposalLock(payload, targetId, async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
    const raw = await payload.findByID({
      collection: 'ai-change-proposals' as any,
      id: targetId,
      overrideAccess: true,
    })
    const proposal = raw as unknown as ProposalRecord | null

    const errMsg = assertEditableProposal(proposal, actor, opts)
    if (errMsg || !proposal) {
      return { ok: false, error: errMsg ?? 'Proposal not found' }
    }

    const policyMap = await resolveDataAccess(payload)
    const effectivePolicy = assertProposable(
      policyMap,
      proposal.targetCollection,
      proposal.operation as ProposalOperation,
    )

    const incomingItems = args.items
    if (incomingItems && incomingItems.length > effectivePolicy.maxItemsPerProposal) {
      throw new ToolUserError(
        `Too many items (${incomingItems.length}) exceeds the limit of ${effectivePolicy.maxItemsPerProposal}`,
      )
    }

    const existingItems = proposal.items ?? []
    const updatedItems =
      incomingItems && incomingItems.length > 0
        ? await buildUpdatedProposalItems({
            payload,
            proposal,
            incomingItems,
            excludeFields: effectivePolicy.excludeFields,
            mergeExistingPatch: args.mergeExistingPatch !== false,
          })
        : existingItems

    const nextTitle = args.title?.trim() || proposal.title
    const nextGoal = args.goal !== undefined ? args.goal.trim() || null : (proposal.goal ?? null)
    const nextRationale = args.rationale?.trim() || proposal.rationale

    const itemsChanged = didProposalItemsChange(existingItems, updatedItems)
    const metaChanged =
      nextTitle !== proposal.title ||
      nextGoal !== (proposal.goal ?? null) ||
      nextRationale !== proposal.rationale

    if (!itemsChanged && !metaChanged) {
      return {
        ok: false,
        error:
          'No values changed compared to the current pending proposal. Pass the actual updated field values in items[].patch.',
      }
    }

    const cleanSummary =
      args.revisionSummary?.trim() ||
      (itemsChanged ? 'Updated proposed field values.' : 'Updated proposal metadata.')

    return persistRevisedProposal({
      payload,
      proposal,
      actor,
      nextTitle,
      nextGoal,
      nextRationale,
      updatedItems,
      revisionSummary: cleanSummary,
      note: args.note?.trim() || cleanSummary,
      effectivePolicy,
      opts,
      originChannel: args.originChannel ?? 'admin',
    })
  })
}

// ---------------------------------------------------------------------------
// reviseProposalWithAI — in-place revision of a pending proposal
// ---------------------------------------------------------------------------

export async function reviseProposalWithAI(
  args: ReviseProposalArgs,
): Promise<ReviseProposalResult> {
  const { payload, proposalId, actor, feedback } = args
  const cleanFeedback = feedback.trim()
  if (!cleanFeedback) {
    return { ok: false, error: 'Please enter notes describing what you would like changed.' }
  }

  const opts = getAIPluginOptions(payload)

  const resolvedId =
    (await resolvePendingProposalId({
      payload,
      proposalId,
      actorId: actor.id,
    })) ?? proposalId

  return withProposalLock(payload, resolvedId, async () => {
    // 1. Fetch proposal
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
    const raw = await payload.findByID({
      collection: 'ai-change-proposals' as any,
      id: resolvedId,
      overrideAccess: true,
    })
    const proposal = raw as unknown as ProposalRecord | null

    const errMsg = assertEditableProposal(proposal, actor, opts)
    if (errMsg || !proposal) {
      return { ok: false, error: errMsg ?? 'Proposal not found' }
    }

    // 3. Data-access & collection schema context
    const policyMap = await resolveDataAccess(payload)
    const effectivePolicy = assertProposable(policyMap, proposal.targetCollection, proposal.operation)

    let schemaSummary = `Collection: ${proposal.targetCollection}`
    if (Array.isArray(payload.config?.collections)) {
      try {
        schemaSummary = await buildSchemaSummary(payload, proposal.targetCollection)
      } catch {
        // Fallback to collection slug
      }
    }

    const priorNotes = (proposal.timeline ?? [])
      .filter((entry) => entry.event === 'changes_requested' && entry.detail && typeof entry.detail === 'object')
      .map((entry, idx) => {
        const d = entry.detail as { note?: unknown; revisionSummary?: unknown }
        return `Revision ${idx + 1} note: "${String(d.note ?? '')}" → AI updated: "${String(d.revisionSummary ?? '')}"`
      })

    const currentItemsSummary = (proposal.items ?? []).map((item) => ({
      documentId: item.documentId,
      documentTitle: item.documentTitle,
      patch: item.patch ?? {},
    }))

    // 4. Ask the chat model for the revised JSON payload
    const model = await resolveModel(payload, 'chat')
    const systemPrompt = [
      'You are an expert CMS content and data editor revising a pending change proposal based on an administrator’s review notes.',
      'Rules:',
      '- Apply ALL requested edits accurately while keeping unchanged parts intact unless revision notes ask to alter them.',
      '- You MUST modify the actual field values inside items[].patch so they reflect the requested changes; NEVER echo the exact same values unchanged.',
      `- Keep only valid field names for collection "${proposal.targetCollection}" as shown in the schema.`,
      `- Excluded/forbidden fields that must NEVER appear: ${effectivePolicy.excludeFields.join(', ') || 'none'}.`,
      '- For Lexical richText fields (objects containing `root.children`), return valid Lexical JSON (`{ "root": { "type": "root", "children": [...], "direction": "ltr", "format": "", "indent": 0, "version": 1 } }`) with full paragraphs/headings/lists — never truncate with "..." or summaries.',
      '- Return ONLY a single valid JSON object (no surrounding markdown prose) with this exact shape:',
      '  {"title": "...", "goal": "...", "rationale": "...", "revisionSummary": "1-2 sentences describing what changed", "items": [{"documentId": "<id-or-null>", "patch": { ... }}]}',
    ].join('\n')

    const baseUserPrompt = [
      `Target Collection: ${proposal.targetCollection}`,
      `Operation: ${proposal.operation}`,
      '',
      'Schema:',
      schemaSummary,
      '',
      `Current Title: ${proposal.title}`,
      `Current Goal: ${proposal.goal ?? ''}`,
      `Current Rationale: ${proposal.rationale ?? ''}`,
      '',
      'Current Proposed Items:',
      JSON.stringify(currentItemsSummary, null, 2),
      ...(priorNotes.length > 0 ? ['', 'Previous Review Notes:', ...priorNotes] : []),
      '',
      'New Reviewer Feedback (apply these changes):',
      cleanFeedback,
    ].join('\n')

    const existingItems = proposal.items ?? []
    let parsed!: z.infer<typeof revisionResponseSchema>
    let updatedItems: ProposalItem[] = []
    let nextTitle = proposal.title
    let nextGoal: string | null = proposal.goal ?? null
    let nextRationale = proposal.rationale
    let itemsChanged = false
    let metaChanged = false

    for (let attempt = 0; attempt < 2; attempt++) {
      const prompt =
        attempt === 0
          ? baseUserPrompt
          : [
              baseUserPrompt,
              '',
              'IMPORTANT CORRECTION: Your previous JSON response produced identical field values to the current proposal.',
              'Modify the actual field values in items[].patch according to the reviewer feedback so the diff reflects the requested changes.',
            ].join('\n')

      const { text: rawResponse } = await generateText({
        model,
        system: systemPrompt,
        prompt,
      })

      try {
        const jsonObj = extractJsonObject(rawResponse)
        parsed = revisionResponseSchema.parse(jsonObj)
      } catch (err) {
        throw new ToolUserError(
          `AI returned an invalid revision format: ${err instanceof Error ? err.message : String(err)}`,
        )
      }

      if (parsed.items.length > effectivePolicy.maxItemsPerProposal) {
        throw new ToolUserError(
          `Too many items (${parsed.items.length}) exceeds the limit of ${effectivePolicy.maxItemsPerProposal}`,
        )
      }

      updatedItems = await buildUpdatedProposalItems({
        payload,
        proposal,
        incomingItems: parsed.items,
        excludeFields: effectivePolicy.excludeFields,
        mergeExistingPatch: true,
      })

      nextTitle = parsed.title ?? proposal.title
      nextGoal = parsed.goal !== undefined ? parsed.goal : (proposal.goal ?? null)
      nextRationale = parsed.rationale ?? proposal.rationale

      itemsChanged = didProposalItemsChange(existingItems, updatedItems)
      metaChanged =
        nextTitle !== proposal.title ||
        nextGoal !== (proposal.goal ?? null) ||
        nextRationale !== proposal.rationale

      if (itemsChanged || metaChanged) {
        break
      }
    }

    if (!itemsChanged && !metaChanged) {
      return {
        ok: false,
        error:
          'AI could not produce a distinct change from the current proposal values. Try describing the exact field and new value you want changed.',
      }
    }

    return persistRevisedProposal({
      payload,
      proposal,
      actor,
      nextTitle,
      nextGoal,
      nextRationale,
      updatedItems,
      revisionSummary: parsed.revisionSummary,
      note: cleanFeedback,
      effectivePolicy,
      opts,
      originChannel: args.originChannel ?? 'admin',
    })
  })
}
