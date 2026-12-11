import type { Payload } from 'payload'
import { sha256Hex } from '../../security/hmac'
import type { SecurityFinding } from '../../types'
import { MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel } from '../realtime/channels'
import { dispatchMultisitesAlert } from '../realtime/alertDispatcher'
import { liveBroadcaster } from '../realtime/liveBroadcaster'

export function computeIncidentFingerprint(
  siteId: string,
  code: string,
  keyDimension?: string,
): string {
  return sha256Hex(`${siteId}:${code}:${keyDimension ?? ''}`).slice(0, 32)
}

export interface UpsertIncidentResult {
  action: 'created' | 'incremented' | 'reopened'
  incident: Record<string, unknown>
  openIncidentsCount: number
}

export async function refreshSiteOpenIncidentCount(
  payload: Payload,
  siteDocId: string | number,
): Promise<number> {
  try {
    const res = await payload.find({
      collection: 'multisites-security-incidents' as any,
      where: {
        and: [
          { site: { equals: siteDocId } },
          { status: { in: ['open', 'investigating'] } },
        ],
      },
      limit: 500,
      depth: 0,
      overrideAccess: true,
    })
    const openIncidentsCount = res?.totalDocs ?? res?.docs?.length ?? 0
    const openPostureIssues = (res?.docs ?? []).filter((d: any) => d.kind === 'posture').length

    await (payload.update as any)({
      collection: 'multisites-sites',
      id: siteDocId,
      data: {
        openIncidents: openIncidentsCount,
        openPostureIssues,
      },
      overrideAccess: true,
    })

    return openIncidentsCount
  } catch {
    return 0
  }
}

export async function upsertSecurityIncident(
  payload: Payload,
  args: {
    siteDoc: Record<string, unknown>
    finding: SecurityFinding
    suppressAlert?: boolean
  },
): Promise<UpsertIncidentResult> {
  const { siteDoc, finding } = args
  const siteId = String(siteDoc.siteId)
  const siteName = String(siteDoc.name ?? siteId)
  const siteDocId = siteDoc.id as string | number
  const nowIso = finding.occurredAt ?? new Date().toISOString()
  const fingerprint = computeIncidentFingerprint(siteId, finding.code, finding.keyDimension)

  const existingRes = await payload.find({
    collection: 'multisites-security-incidents' as any,
    where: {
      and: [
        { site: { equals: siteDocId } },
        { fingerprint: { equals: fingerprint } },
        { status: { in: ['open', 'investigating', 'muted'] } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  })

  const existing = existingRes?.docs?.[0] as Record<string, unknown> | undefined

  if (existing) {
    const isMutedAndActive =
      existing.status === 'muted' &&
      typeof existing.mutedUntil === 'string' &&
      new Date(existing.mutedUntil).getTime() > Date.now()

    const didReopenFromExpiredMute = existing.status === 'muted' && !isMutedAndActive
    const nextStatus = didReopenFromExpiredMute ? 'open' : (existing.status as string)
    const nextCount = (Number(existing.occurrenceCount) || 1) + 1

    const updated = (await (payload.update as any)({
      collection: 'multisites-security-incidents',
      id: existing.id,
      data: {
        status: nextStatus,
        severity: finding.severity,
        title: finding.title,
        description: finding.description,
        recommendation: finding.recommendation,
        evidence: finding.evidence,
        occurrenceCount: nextCount,
        lastSeenAt: nowIso,
        ...(didReopenFromExpiredMute ? { mutedUntil: null } : {}),
      },
      overrideAccess: true,
    })) as Record<string, unknown>

    const openIncidentsCount = await refreshSiteOpenIncidentCount(payload, siteDocId)

    if (!isMutedAndActive) {
      await liveBroadcaster.broadcastEvent(payload, {
        event: didReopenFromExpiredMute
          ? 'multisites.incident.opened'
          : 'multisites.incident.escalated',
        channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
        data: {
          incidentId: updated.id,
          siteId,
          siteName,
          code: finding.code,
          kind: finding.kind,
          severity: finding.severity,
          status: nextStatus,
          occurrenceCount: nextCount,
          openIncidents: openIncidentsCount,
          title: finding.title,
          lastSeenAt: nowIso,
        },
      })
    }

    if (
      didReopenFromExpiredMute &&
      !args.suppressAlert &&
      (finding.severity === 'critical' ||
        finding.severity === 'high' ||
        finding.kind === 'incident')
    ) {
      await dispatchMultisitesAlert(payload, {
        kind: 'security_incident',
        siteId,
        siteName,
        siteDocId,
        siteUrl: String(siteDoc.url ?? ''),
        severity: finding.severity,
        deepLinkUrl: `/admin/multisites/security?incident=${String(updated.id)}`,
        alertChannelOverrides: Array.isArray(siteDoc.alertChannelOverrides)
          ? (siteDoc.alertChannelOverrides as string[])
          : undefined,
        vars: {
          title: finding.title,
          description: finding.description,
          recommendation: finding.recommendation ?? '',
          count: nextCount,
        },
      })
    }

    return {
      action: didReopenFromExpiredMute ? 'reopened' : 'incremented',
      incident: updated,
      openIncidentsCount,
    }
  }

  const created = (await (payload.create as any)({
    collection: 'multisites-security-incidents',
    data: {
      site: siteDocId,
      kind: finding.kind,
      code: finding.code,
      fingerprint,
      severity: finding.severity,
      status: 'open',
      title: finding.title,
      description: finding.description,
      recommendation: finding.recommendation,
      evidence: finding.evidence,
      occurrenceCount: 1,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
    },
    overrideAccess: true,
  })) as Record<string, unknown>

  const openIncidentsCount = await refreshSiteOpenIncidentCount(payload, siteDocId)

  await liveBroadcaster.broadcastEvent(payload, {
    event: 'multisites.incident.opened',
    channels: [MULTISITES_FLEET_CHANNEL, getMultisitesSiteChannel(siteId)],
    data: {
      incidentId: created.id,
      siteId,
      siteName,
      code: finding.code,
      kind: finding.kind,
      severity: finding.severity,
      status: 'open',
      occurrenceCount: 1,
      openIncidents: openIncidentsCount,
      title: finding.title,
      firstSeenAt: nowIso,
    },
  })

  if (
    !args.suppressAlert &&
    (finding.severity === 'critical' ||
      finding.severity === 'high' ||
      finding.kind === 'incident')
  ) {
    await dispatchMultisitesAlert(payload, {
      kind: 'security_incident',
      siteId,
      siteName,
      siteDocId,
      siteUrl: String(siteDoc.url ?? ''),
      severity: finding.severity,
      deepLinkUrl: `/admin/multisites/security?incident=${String(created.id)}`,
      alertChannelOverrides: Array.isArray(siteDoc.alertChannelOverrides)
        ? (siteDoc.alertChannelOverrides as string[])
        : undefined,
      vars: {
        title: finding.title,
        description: finding.description,
        recommendation: finding.recommendation ?? '',
        count: 1,
      },
    })
  }

  return {
    action: 'created',
    incident: created,
    openIncidentsCount,
  }
}
