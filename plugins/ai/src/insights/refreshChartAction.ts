'use server'

import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { resolveDataAccess } from '../access/dataAccess'
import { aggregateDocuments } from './aggregateDocuments'
import { buildChartSpec } from './buildChartSpec'
import { ChartQuery, type ChartSpec } from './chartSpec'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RefreshChartResult = { ok: true; chart: ChartSpec } | { ok: false; error: string }

// ---------------------------------------------------------------------------
// Refresh action
// ---------------------------------------------------------------------------

/**
 * Re-runs a chart query as the current user.
 * Access checks are repeated on every refresh.
 */
export async function refreshChartAction(meta: unknown): Promise<RefreshChartResult> {
  try {
    // Parse and validate the stored query
    const parsed = ChartQuery.safeParse(
      typeof meta === 'object' && meta !== null && 'query' in meta
        ? (meta as { query: unknown }).query
        : meta,
    )
    if (!parsed.success) {
      return { ok: false, error: 'Invalid chart query' }
    }
    const query = parsed.data

    // Get payload instance
    const payload = await getPayload({ config: configPromise })

    // Get timezone from stored meta or headers
    let timezone = 'UTC'
    if (typeof meta === 'object' && meta !== null && 'timezone' in meta) {
      timezone = (meta as { timezone: string }).timezone
    } else {
      try {
        const h = await headers()
        timezone = h.get('x-timezone') ?? 'UTC'
      } catch {
        // Headers not available
      }
    }

    // Build policy map with current user's access
    const policyMap = await resolveDataAccess(payload)

    // Run aggregation
    const result = await aggregateDocuments(
      {
        payload,
        policyMap,
        timezone,
        locale: 'en', // Could be derived from headers
        // Note: req is not available in server actions, so user filtering
        // happens through the existing session
      },
      {
        collection: query.collection,
        where: query.where,
        groupBy: query.groupBy,
        metric: query.metric,
        splitBy: query.splitBy,
        range: query.range,
      },
    )

    // Build chart spec
    const chart = buildChartSpec(query, result, {
      timezone,
      locale: 'en',
      source: 'query',
    })

    return { ok: true, chart }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return { ok: false, error: message }
  }
}
