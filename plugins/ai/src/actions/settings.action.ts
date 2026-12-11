'use server'

import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { resolveDataAccess } from '../access/dataAccess'

export interface DataAccessPolicySummary {
  slug: string
  access: string
  description: string
  excludeFields: string[]
  supportsDrafts: boolean
}

export async function getDataAccessSummaryAction(): Promise<{
  ok: boolean
  policies?: DataAccessPolicySummary[]
  error?: string
}> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { ok: false, error: 'Not authenticated' }

  try {
    const policyMap = await resolveDataAccess(payload)
    const policies: DataAccessPolicySummary[] = [...policyMap.values()].map((p) => ({
      slug: p.slug,
      access: p.access,
      description: p.description,
      excludeFields: p.excludeFields,
      supportsDrafts: p.supportsDrafts,
    }))
    return { ok: true, policies }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
