import 'only-server'
import type { Payload, Where } from 'payload'
import type { ProposalOperation, ProposalRow, ProposalState } from './types'
import { resolveCollectionLabel } from './resolveCollectionLabel'

// ---------------------------------------------------------------------------
// listProposalsForReview — returns a paginated list of proposals for the UI
// ---------------------------------------------------------------------------

export async function listProposalsForReview(
  payload: Payload,
  userId: string,
  states: ProposalState[],
): Promise<ProposalRow[]> {
  // Build where clause
  const baseConditions: Where[] = [{ state: { in: states } }]

  // Use the configured isAdmin callback to determine admin status, so the
  // review queue filter works with any user model (not just role === 'admin').
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload.config.custom is generic
  const opts = (payload.config.custom as any)?.aiPluginOptions
  const user = await payload
    .findByID({
      collection: (opts?.usersCollection ?? 'users') as 'users',
      id: userId,
      overrideAccess: true,
      depth: 0,
    })
    .catch(() => null)

  const isAdmin: boolean = user ? (opts?.isAdmin?.(user) ?? false) : false

  if (!isAdmin) {
    baseConditions.push({ requestedBy: { equals: userId } } as Where)
  }

  // Query proposals with depth: 0 and field selection to prevent pulling massive JSON diffs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
  const result = await payload.find({
    collection: 'ai-change-proposals' as any,
    overrideAccess: true,
    where: { and: baseConditions },
    sort: '-updatedAt',
    limit: 50,
    depth: 0,
    select: {
      id: true,
      shortId: true,
      title: true,
      state: true,
      operation: true,
      targetCollection: true,
      goal: true,
      rationale: true,
      items: {
        documentId: true,
        documentTitle: true,
      },
      risk: true,
      requestedBy: true,
      scheduledFor: true,
      updatedAt: true,
    },
  })

  // Batch-resolve user display names/emails in a single fast indexed query
  const usersCollection = (opts?.usersCollection ?? 'users') as 'users'
  const userIds = Array.from(
    new Set(
      result.docs
        .map((d: any) =>
          typeof d.requestedBy === 'object' && d.requestedBy !== null
            ? String(d.requestedBy.id ?? d.requestedBy._id ?? '')
            : String(d.requestedBy ?? ''),
        )
        .filter((id) => Boolean(id && id.length > 0)),
    ),
  )

  const userMap = new Map<string, string>()
  if (userIds.length > 0) {
    try {
      const usersResult = await payload.find({
        collection: usersCollection,
        where: { id: { in: userIds } },
        overrideAccess: true,
        depth: 0,
        limit: userIds.length,
        select: { id: true, email: true },
      })
      for (const u of usersResult.docs as any[]) {
        if (u.id && u.email) {
          userMap.set(String(u.id), String(u.email))
        }
      }
    } catch {
      // Non-fatal: if user lookup fails, raw IDs will be used
    }
  }

  return (result.docs as unknown[]).map((raw) => {
    const doc = raw as Record<string, unknown>
    const targetCollection = String(doc['targetCollection'] ?? '')
    const items = (doc['items'] as Array<Record<string, unknown>> | undefined) ?? []
    const collectionLabel = resolveCollectionLabel(
      payload,
      targetCollection,
      items.length === 1 ? 'singular' : 'plural',
    )

    const requestedBy = doc['requestedBy']
    const rawUserId =
      typeof requestedBy === 'object' && requestedBy !== null
        ? String((requestedBy as any).id ?? (requestedBy as any)._id ?? '')
        : String(requestedBy ?? '')
    const requestedByLabel = userMap.get(rawUserId) || rawUserId || '—'

    const firstItem = items[0]
    const firstDocumentId =
      typeof firstItem?.['documentId'] === 'string' ? firstItem['documentId'] : null
    const affectedTitles = items
      .slice(0, 5)
      .map((it) => {
        const title = it?.['documentTitle']
        if (typeof title === 'string' && title.trim()) return title.trim()
        const id = it?.['documentId']
        return typeof id === 'string' && id.trim() ? `#${id.slice(0, 8)}` : null
      })
      .filter((t): t is string => Boolean(t))

    const risk = doc['risk'] as Record<string, unknown> | undefined
    const reasons = Array.isArray(risk?.['reasons'])
      ? (risk['reasons'] as unknown[]).map(String)
      : []

    return {
      id: String(doc['id'] ?? ''),
      shortId: String(doc['shortId'] ?? ''),
      title: String(doc['title'] ?? ''),
      state: doc['state'] as ProposalState,
      operation: (doc['operation'] as ProposalOperation) ?? 'update',
      collection: targetCollection,
      collectionLabel,
      goal: typeof doc['goal'] === 'string' && doc['goal'].trim() ? doc['goal'].trim() : null,
      rationale:
        typeof doc['rationale'] === 'string' && doc['rationale'].trim()
          ? doc['rationale'].trim()
          : null,
      itemCount: items.length,
      affectedTitles,
      risk: {
        level: (risk?.['level'] as ProposalRow['risk']['level']) ?? 'low',
        reasons,
      },
      requestedByLabel,
      firstDocumentId,
      scheduledFor: typeof doc['scheduledFor'] === 'string' ? doc['scheduledFor'] : null,
      updatedAt: String(doc['updatedAt'] ?? ''),
    }
  })
}
