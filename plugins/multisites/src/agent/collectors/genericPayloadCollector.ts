import type { Payload } from 'payload'
import { isAgentAdmin } from '../../utils/config'

export async function collectGenericPayloadMetrics(
  payload: Payload,
): Promise<Record<string, unknown>> {
  const cols = (payload.config?.collections ?? []) as Array<{ slug: string }>
  const metrics: Record<string, unknown> = {
    totalCollections: cols.length,
    totalGlobals: (payload.config?.globals ?? []).length,
  }

  const collectionCounts: Record<string, number> = {}
  const keySlugs = ['users', 'pages', 'posts', 'media', 'products', 'orders', 'services', 'reservations']

  for (const col of cols) {
    if (!keySlugs.includes(col.slug)) continue
    try {
      const res = await payload.count({
        collection: col.slug as any,
        overrideAccess: true,
      })
      collectionCounts[col.slug] = res?.totalDocs ?? 0
    } catch {
      // Skip collections that fail count
    }
  }

  metrics.collectionCounts = collectionCounts
  if (typeof collectionCounts.users === 'number') {
    metrics.usersTotal = collectionCounts.users
  }

  // Count admins accurately across role / roles schemas
  if (cols.some((c) => c.slug === 'users')) {
    try {
      const usersRes = await payload.find({
        collection: 'users' as any,
        limit: 500,
        depth: 0,
        overrideAccess: true,
      })
      const adminCount = (usersRes?.docs ?? []).filter((u) => isAgentAdmin(payload, u)).length
      metrics.adminUsersCount = adminCount
    } catch {
      // ignore
    }
  }

  return metrics
}
