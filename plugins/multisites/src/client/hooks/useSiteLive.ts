'use client'

import { useCallback, useEffect, useState } from 'react'
import { useMultisitesLive, type ManagedSiteSummaryItem } from './useMultisitesLive'

export interface UseSiteLiveOptions {
  siteIdOrDocId: string
  apiBase?: string
  redirectOnAuthError?: boolean
}

export function useSiteLive({
  siteIdOrDocId,
  apiBase = '/api',
  redirectOnAuthError = true,
}: UseSiteLiveOptions) {
  const normalizedBase = apiBase.replace(/\/+$/, '')
  const live = useMultisitesLive({ apiBase: normalizedBase, redirectOnAuthError })
  const [healthHistory, setHealthHistory] = useState<Array<Record<string, any>>>([])
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, any>>>([])

  const site: ManagedSiteSummaryItem | null =
    live.snapshot?.sites.find(
      (s) => String(s.id) === String(siteIdOrDocId) || s.siteId === String(siteIdOrDocId),
    ) ?? null

  const siteEvents = (live.snapshot?.recentEvents ?? []).filter((e) => {
    const s = e.site
    const targetId = typeof s === 'object' && s ? s.siteId || s.id : s
    return (
      String(targetId) === String(site?.id) ||
      String(targetId) === String(site?.siteId) ||
      String(e.siteId) === String(site?.siteId)
    )
  })

  const siteIncidents = (live.snapshot?.openIncidents ?? []).filter((inc) => {
    const s = inc.site
    const targetId = typeof s === 'object' && s ? s.siteId || s.id : s
    return (
      String(targetId) === String(site?.id) ||
      String(targetId) === String(site?.siteId) ||
      String(inc.siteId) === String(site?.siteId)
    )
  })

  const fetchSiteCollections = useCallback(async () => {
    if (!site?.id) return
    try {
      const [hRes, aRes] = await Promise.all([
        fetch(
          `${normalizedBase}/multisites-health-checks?where[site][equals]=${encodeURIComponent(
            String(site.id),
          )}&sort=-checkedAt&limit=25`,
          { credentials: 'same-origin' },
        ),
        fetch(
          `${normalizedBase}/multisites-audit-logs?where[site][equals]=${encodeURIComponent(
            String(site.id),
          )}&sort=-executedAt&limit=25`,
          { credentials: 'same-origin' },
        ),
      ])
      if (hRes.ok) {
        const hj = await hRes.json()
        setHealthHistory(Array.isArray(hj?.docs) ? hj.docs : [])
      }
      if (aRes.ok) {
        const aj = await aRes.json()
        setAuditLogs(Array.isArray(aj?.docs) ? aj.docs : [])
      }
    } catch {
      // ignore non-critical fetch error
    }
  }, [normalizedBase, site?.id])

  useEffect(() => {
    void fetchSiteCollections()
  }, [fetchSiteCollections])

  return {
    ...live,
    site,
    siteEvents,
    siteIncidents,
    healthHistory,
    auditLogs,
    refreshSite: async () => {
      await Promise.all([
        live.refreshNow({ poll: true, siteId: site?.id ?? siteIdOrDocId }),
        fetchSiteCollections(),
      ])
    },
  }
}
