import 'only-server'
import type { Payload } from 'payload'
import type { ProposalRecord, ProposalView } from './types'
import { formatInZone } from './renderSummary'
import { resolveCollectionLabel } from './resolveCollectionLabel'

// ---------------------------------------------------------------------------
// getProposalView — hydrates a ProposalRecord into a ProposalView for the UI
// ---------------------------------------------------------------------------

export async function getProposalView(
  payload: Payload,
  proposalId: string,
  viewerUserId?: string | number,
): Promise<ProposalView> {
  // Fetch the proposal document
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const raw = await payload.findByID({
    collection: 'ai-change-proposals' as any,
    id: proposalId,
    overrideAccess: true,
    depth: 1,
  })

  const proposal = raw as unknown as ProposalRecord & Record<string, unknown>

  // Hydrate: human-readable collection label from collection config
  const collectionLabel = resolveCollectionLabel(
    payload,
    proposal.targetCollection,
    (proposal.items?.length ?? 0) === 1 ? 'singular' : 'plural',
  )

  // Resolve requestedByLabel cleanly whether populated or raw ID
  let requestedByLabel = '—'
  if (typeof proposal.requestedBy === 'object' && proposal.requestedBy !== null) {
    requestedByLabel =
      proposal.requestedBy.email ?? proposal.requestedBy.name ?? String(proposal.requestedBy.id)
  } else if (typeof proposal.requestedBy === 'string' && proposal.requestedBy) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- config.custom is generic
    const opts = (payload.config?.custom as any)?.aiPluginOptions
    const usersCollection = (opts?.usersCollection ?? 'users') as 'users'
    try {
      const userDoc = (await payload.findByID({
        collection: usersCollection,
        id: proposal.requestedBy,
        overrideAccess: true,
        depth: 0,
      })) as unknown as { email?: string; name?: string } | null
      requestedByLabel = userDoc?.email ?? userDoc?.name ?? proposal.requestedBy
    } catch {
      requestedByLabel = proposal.requestedBy
    }
  }

  // Bulk threshold: >10 items
  const isBulk = (proposal.items?.length ?? 0) > 10

  // Precondition warnings
  const preconditionWarnings: string[] = []
  for (const item of proposal.items ?? []) {
    if (!item.expectedBefore) continue
    for (const [path, expectedVal] of Object.entries(item.expectedBefore)) {
      const change = item.changes?.find((c) => c.path === path)
      if (change && String(change.before) !== String(expectedVal)) {
        preconditionWarnings.push(
          `Field '${path}' expected ${String(expectedVal)}, got ${String(change.before)}`,
        )
      }
    }
  }

  // Warn if proposal has expired while still pending
  if (proposal.state === 'pending' && proposal.expiresAt && new Date(proposal.expiresAt) < new Date()) {
    preconditionWarnings.push('This proposal has passed its expiry time. Click Undo or Reject to reset.')
  }

  // User default mode
  const userDefaultMode = 'live' as const

  // Schedule display (honoring plugin/user date display preference if configured)
  let scheduleDisplay: string | null = null
  if (proposal.scheduledFor) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- config.custom is generic
    const dateCfg = (payload.config?.custom as any)?.aiPluginOptions?.dateDisplay as
      | {
          defaultLocale?: string
          defaultFormat?: string
          preferenceKey?: string
          resolveUserDateDisplay?: (args: {
            payload: Payload
            userId?: string | number
          }) => Promise<{ dateLocale?: string; dateFormat?: string } | null>
        }
      | undefined

    let resolvedPref: { dateLocale?: string; dateFormat?: string } | null = null
    if (dateCfg?.resolveUserDateDisplay) {
      try {
        resolvedPref = await dateCfg.resolveUserDateDisplay({
          payload,
          userId: viewerUserId,
        })
      } catch {
        resolvedPref = null
      }
    } else if (viewerUserId && typeof payload.find === 'function') {
      const prefKey = dateCfg?.preferenceKey ?? 'admin-date-display'
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- internal payload collection
        const prefRes = await payload.find({
          collection: 'payload-preferences' as any,
          where: {
            and: [{ key: { equals: prefKey } }, { 'user.value': { equals: viewerUserId } }],
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        const val = (prefRes?.docs?.[0] as { value?: unknown } | undefined)?.value
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          resolvedPref = val as { dateLocale?: string; dateFormat?: string }
        }
      } catch {
        // Ignore and fall back to plugin defaults
      }
    }

    const activeLocale = resolvedPref?.dateLocale ?? dateCfg?.defaultLocale ?? 'en'
    const activeFormat = resolvedPref?.dateFormat ?? dateCfg?.defaultFormat
    scheduleDisplay = formatInZone(proposal.scheduledFor, 'UTC', activeLocale, activeFormat)
  }

  // Override risk to include requiresCode flag
  const risk = {
    level: proposal.risk?.level ?? 'low',
    reasons: Array.isArray(proposal.risk?.reasons) ? proposal.risk.reasons : [],
    requiresCode: Boolean((proposal.risk as Record<string, unknown> | undefined)?.requiresCode),
  }

  return {
    ...proposal,
    goal: (proposal['goal'] as string | null | undefined) ?? null,
    appliedAt: (proposal['appliedAt'] as string | null | undefined) ?? null,
    error: (proposal['error'] as string | null | undefined) ?? null,
    risk,
    collectionLabel,
    requestedByLabel,
    isBulk,
    preconditionWarnings,
    userDefaultMode,
    scheduleDisplay,
  }
}
