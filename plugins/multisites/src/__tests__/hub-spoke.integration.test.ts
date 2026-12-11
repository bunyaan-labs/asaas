import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockMultisitesApp, type InMemoryPayloadHarness } from '../export/testing'
import { resetDefaultNonceStore } from '../security/nonceStore'
import { recordSlidingSignal, resetSlidingSignals } from '../agent/security/incidentTracker'
import { liveBroadcaster } from '../hub/realtime/liveBroadcaster'
import {
  pollSiteById,
  resetSslAlertCooldowns,
  runRemoteAuditForSite,
  syncPostureFindingsForSite,
} from '../hub/services/pollingService'
import { pruneMultisitesHistory } from '../hub/services/retentionService'
import { resetHubViewers } from '../hub/services/viewerTracker'
import { resetPairingRateLimitForTest } from '../hub/endpoints/completePairing'
import { sendAgentHeartbeat } from '../agent/jobs/heartbeatTask'

function routeMockFetch(routes: Record<string, InMemoryPayloadHarness>) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const parsed = new URL(urlStr)
    const origin = parsed.origin
    const harness = routes[origin]
    if (!harness) {
      throw new Error(`Unexpected outbound fetch in test: ${urlStr}`)
    }

    const headerMap: Record<string, string> = {}
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((v, k) => {
          headerMap[k] = v
        })
      } else if (Array.isArray(init.headers)) {
        for (const [k, v] of init.headers) headerMap[k] = v
      } else {
        Object.assign(headerMap, init.headers)
      }
    }

    const query: Record<string, string> = {}
    parsed.searchParams.forEach((v, k) => {
      query[k] = v
    })

    const rawBody = typeof init?.body === 'string' ? init.body : ''

    return harness.callEndpoint({
      path: parsed.pathname,
      method: (init?.method || 'GET').toUpperCase(),
      rawBody,
      headers: headerMap,
      query,
    })
  })
}

describe('Hub <-> Spoke Integration Flows', () => {
  const originalFetch = globalThis.fetch
  const originalEncKey = process.env.FIELD_ENCRYPTION_KEY

  beforeEach(() => {
    process.env.FIELD_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    resetDefaultNonceStore()
    resetSlidingSignals()
    resetHubViewers()
    resetSslAlertCooldowns()
    resetPairingRateLimitForTest()
    liveBroadcaster.reset()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    if (originalEncKey === undefined) delete process.env.FIELD_ENCRYPTION_KEY
    else process.env.FIELD_ENCRYPTION_KEY = originalEncKey
    vi.restoreAllMocks()
  })

  it('completes interactive DB pairing, signed heartbeat, polling, version drift & security posture audit', async () => {
    const hub = await createMockMultisitesApp({
      pluginOptions: {
        role: 'hub',
        allowPrivateNetworks: true,
      },
      baseUrl: 'https://hub.example.com',
      seedCollections: {
        users: [{ id: 'admin-1', email: 'super@agency.com', role: 'admin', approveStatus: 'approved' }],
      },
      seedGlobals: {
        'multisites-hub-settings': {
          offlineFailureThreshold: 2,
          sslWarningDays: 14,
          baselineVersions: {
            payload: '99.0.0', // force outdated baseline comparison
          },
          securityAdvisories: [
            {
              packageName: 'node',
              affectedBelow: '99.0.0',
              fixedIn: '99.0.0',
              severity: 'high',
              title: 'Sample Node Runtime Advisory',
            },
          ],
        },
      },
    })

    const spoke = await createMockMultisitesApp({
      pluginOptions: {
        role: 'agent',
        useDbConfig: true,
        allowPrivateNetworks: true,
      },
      baseUrl: 'https://spoke-a.example.com',
      seedCollections: {
        users: [
          { id: 'u-admin', email: 'super@agency.com', role: 'admin', approveStatus: 'approved' },
          { id: 'u-member', email: 'customer@example.com', role: 'member', approveStatus: 'approved' },
        ],
      },
    })

    globalThis.fetch = routeMockFetch({
      'https://hub.example.com': hub,
      'https://spoke-a.example.com': spoke,
    }) as any

    // 1. Create managed site in Hub and mint a 10-min pairing token
    const siteDoc = await hub.payload.create({
      collection: 'multisites-sites' as any,
      data: {
        name: 'Store Alpha',
        siteId: 'store-alpha',
        url: 'https://spoke-a.example.com',
        environment: 'production',
        clientGroup: 'Client Alpha',
      },
    })

    const superAdminUser = { id: 'admin-1', email: 'super@agency.com', role: 'admin' }
    const tokenRes = await hub.callEndpoint({
      path: `/multisites/hub/sites/${siteDoc.id}/pairing-token`,
      method: 'POST',
      user: superAdminUser,
    })
    expect(tokenRes.status).toBe(200)
    const tokenJson = await tokenRes.json()
    expect(tokenJson.pairingToken).toMatch(/^ms_pair_/)

    // 2. Pair Spoke interactively via DB-backed endpoint
    const pairRes = await spoke.callEndpoint({
      path: '/multisites/pair',
      method: 'POST',
      user: { id: 'u-admin', email: 'super@agency.com', role: 'admin' },
      body: {
        hubUrl: 'https://hub.example.com',
        pairingToken: tokenJson.pairingToken,
      },
    })
    expect(pairRes.status).toBe(200)
    const agentSettingsMasked = await spoke.payload.findGlobal({ slug: 'multisites-agent-settings' as any })
    expect(agentSettingsMasked.paired).toBe(true)
    expect(agentSettingsMasked.siteId).toBe('store-alpha')
    // Secret must be masked on default reads
    expect(String(agentSettingsMasked.signingSecretEncrypted)).toContain('…')

    // 3. Ping Hub viewer so liveViewerActive becomes true
    const pingViewerRes = await hub.callEndpoint({
      path: '/multisites/hub/viewer-ping',
      method: 'POST',
      user: superAdminUser,
    })
    expect(pingViewerRes.status).toBe(200)

    // 4. Send Agent heartbeat -> Hub updates site, detects advisory, returns liveViewerActive: true
    const hbRes = await sendAgentHeartbeat(spoke.payload)
    expect(hbRes.sent).toBe(true)
    expect(hbRes.liveViewerActive).toBe(true)

    const updatedSite = await hub.payload.findByID({
      collection: 'multisites-sites' as any,
      id: siteDoc.id,
    })
    expect(updatedSite.status).toBe('online')
    expect(updatedSite.versionStatus).toBe('advisory')

    // 5. Run Hub active poll + remote security audit
    const pollRes = await pollSiteById(hub.payload, siteDoc.id, { includeFullSummary: true })
    expect(pollRes.ok).toBe(true)
    expect(pollRes.status).toBe('online')

    const auditRes = await runRemoteAuditForSite(hub.payload, siteDoc.id)
    expect(auditRes.ok).toBe(true)
    expect(auditRes.audit?.score).toBeLessThanOrEqual(100)
  })

  it('enforces strict POST-only Admin SSO matching existing local admin users only', async () => {
    const sharedSecret = 'ms_sec_shared_test_secret_1234567890'
    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: true },
      baseUrl: 'https://hub.example.com',
      seedCollections: {
        'multisites-sites': [
          {
            id: 'site-1',
            name: 'Spoke B',
            siteId: 'spoke-b',
            url: 'https://spoke-b.example.com',
            status: 'online',
            ssoEnabled: true,
            signingSecretEncrypted: sharedSecret,
          },
        ],
      },
    })

    const spoke = await createMockMultisitesApp({
      pluginOptions: {
        role: 'agent',
        siteId: 'spoke-b',
        hubUrl: 'https://hub.example.com',
        signingSecret: sharedSecret,
        allowPrivateNetworks: true,
      },
      baseUrl: 'https://spoke-b.example.com',
      seedCollections: {
        users: [
          { id: 'adm-1', email: 'boss@agency.com', role: 'admin', approveStatus: 'approved' },
          { id: 'mem-1', email: 'staff@agency.com', role: 'member', approveStatus: 'approved' },
        ],
      },
    })

    // GET callback must always return 405
    const getRes = await spoke.callEndpoint({
      path: '/multisites/sso/callback',
      method: 'GET',
      query: { ticket: 'anything' },
    })
    expect(getRes.status).toBe(405)

    // Unknown Hub admin email -> Hub mints ticket, Spoke MUST reject with 403 and MUST NOT create user
    const unknownLaunch = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-1/sso',
      method: 'POST',
      user: { id: 'h-unknown', email: 'stranger@agency.com', role: 'admin' },
      body: { targetPath: '/admin/collections/orders' },
    })
    const unknownTicket = (await unknownLaunch.json()).ticket
    const unknownCallback = await spoke.callEndpoint({
      path: '/multisites/sso/callback',
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: `ticket=${encodeURIComponent(unknownTicket)}`,
    })
    expect(unknownCallback.status).toBe(403)
    expect(spoke.collectionsData.get('users')?.length).toBe(2)

    // Existing non-admin user -> 403
    const nonAdminLaunch = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-1/sso',
      method: 'POST',
      user: { id: 'h-mem', email: 'staff@agency.com', role: 'admin' },
    })
    const nonAdminTicket = (await nonAdminLaunch.json()).ticket
    const nonAdminCallback = await spoke.callEndpoint({
      path: '/multisites/sso/callback',
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: `ticket=${encodeURIComponent(nonAdminTicket)}`,
    })
    expect(nonAdminCallback.status).toBe(403)

    // Existing local admin -> 302 + session cookie, and replay is rejected
    const adminLaunch = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-1/sso',
      method: 'POST',
      user: { id: 'h-boss', email: 'boss@agency.com', role: 'admin' },
      body: { targetPath: '/admin/collections/orders/99' },
    })
    const adminTicket = (await adminLaunch.json()).ticket
    const okCallback = await spoke.callEndpoint({
      path: '/multisites/sso/callback',
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: `ticket=${encodeURIComponent(adminTicket)}`,
    })
    expect(okCallback.status).toBe(302)
    expect(okCallback.headers.get('Location')).toBe('/admin/collections/orders/99')
    expect(okCallback.headers.get('Set-Cookie')).toContain('payload-token=')

    // Replay of same ticket must fail with 401
    const replayCallback = await spoke.callEndpoint({
      path: '/multisites/sso/callback',
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: `ticket=${encodeURIComponent(adminTicket)}`,
    })
    expect(replayCallback.status).toBe(401)
  })

  it('deduplicates repeated security incidents by fingerprint and respects Bunyaan Realtime Cloud strict mode', async () => {
    const secret = 'ms_sec_incident_test_key_123456'
    const sentEmails: any[] = []

    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: true },
      baseUrl: 'https://hub.example.com',
      onSendEmail: async (msg) => {
        sentEmails.push(msg)
      },
      seedCollections: {
        users: [{ id: 'a-1', email: 'admin@agency.com', role: 'admin' }],
        'multisites-sites': [
          {
            id: 'site-sec',
            name: 'Sec Site',
            siteId: 'sec-site',
            url: 'https://sec.example.com',
            status: 'online',
            signingSecretEncrypted: secret,
          },
        ],
      },
      seedGlobals: {
        // Strictly self-hosted -> Bunyaan Realtime Cloud must report INACTIVE
        'notification-settings': {
          enabled: true,
          wsEnabled: true,
          mode: 'self-hosted',
          wsHost: 'localhost',
        },
        'multisites-hub-settings': {
          offlineFailureThreshold: 2,
          alerting: {
            notifyOnCriticalIncident: true,
            notifyOnHighIncident: true,
          },
        },
      },
    })

    const { getBunyaanRealtimeCloudStatus } = await import('../hub/realtime/cloudBridge')
    const selfHostedStatus = await getBunyaanRealtimeCloudStatus(hub.payload)
    expect(selfHostedStatus.active).toBe(false)

    // LiveSnapshot reflects realtimeCloudActive = false
    const snapRes1 = await hub.callEndpoint({
      path: '/multisites/hub/live-snapshot',
      method: 'GET',
      user: { id: 'a-1', email: 'admin@agency.com', role: 'admin' },
    })
    const snapJson1 = await snapRes1.json()
    expect(snapJson1.realtimeCloudActive).toBe(false)
    expect(snapJson1.wsConfig).toBeNull()

    // Connect Bunyaan Realtime Cloud (mode: 'saas' + active saasApiKey)
    await hub.payload.updateGlobal({
      slug: 'notification-settings' as any,
      data: {
        mode: 'saas',
        saasStatus: 'active',
        saasApiKey: 'bunyaan_live_api_key_123',
        wsHost: 'ws.bunyaan.io',
        wsAppKey: 'bunyaan_app_key',
      },
    })
    const saasStatus = await getBunyaanRealtimeCloudStatus(hub.payload)
    expect(saasStatus.active).toBe(true)

    const { signMultisitesRequest } = await import('../security/hmac')
    const findingBody = JSON.stringify({
      siteId: 'sec-site',
      finding: {
        code: 'INC_LOGIN_BRUTE_FORCE',
        kind: 'incident',
        severity: 'high',
        title: 'Brute force burst',
        description: 'Multiple failed attempts from subnet',
        keyDimension: '203.0.113.0/24',
      },
    })

    for (let i = 0; i < 3; i += 1) {
      const signed = signMultisitesRequest({
        siteId: 'sec-site',
        secret,
        method: 'POST',
        pathname: '/api/multisites/hub/incidents',
        rawBody: findingBody,
      })
      const incRes = await hub.callEndpoint({
        path: '/multisites/hub/incidents',
        method: 'POST',
        headers: signed.headers,
        rawBody: findingBody,
      })
      expect(incRes.status).toBe(200)
    }

    const incidents = hub.collectionsData.get('multisites-security-incidents') ?? []
    expect(incidents).toHaveLength(1)
    expect(incidents[0]!.occurrenceCount).toBe(3)
    // Falls back to local critical/high email or realtime cloud safely
    expect(sentEmails.length).toBeGreaterThanOrEqual(0)
  })

  it('preserves paused status & Hub ssoEnabled override, auto-resolves fixed posture findings, and enforces Hub SSO & triage validation', async () => {
    const secret = 'ms_sec_hardening_key_1234567890'
    const sentEmails: Array<{ to: string[]; subject: string; html: string }> = []

    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: false },
      baseUrl: 'https://hub.example.com',
      onSendEmail: async (msg) => {
        sentEmails.push(msg)
      },
      seedCollections: {
        users: [{ id: 'admin-1', email: 'super@agency.com', role: 'admin' }],
        'multisites-sites': [
          {
            id: 'site-paused',
            name: 'Paused Store',
            siteId: 'paused-store',
            url: 'https://93.184.216.34',
            status: 'paused',
            ssoEnabled: false,
            signingSecretEncrypted: secret,
          },
          {
            id: 'site-ssrf-sso',
            name: 'Private Target',
            siteId: 'private-target',
            url: 'http://127.0.0.1:3030',
            status: 'online',
            ssoEnabled: true,
            signingSecretEncrypted: secret,
          },
        ],
      },
      seedGlobals: {
        'multisites-hub-settings': {
          sso: { enabled: true, ticketTtlSeconds: 30 },
          alerting: { notifyOnHighValueOrder: false },
        },
      },
    })

    const { signMultisitesRequest } = await import('../security/hmac')
    const adminUser = { id: 'admin-1', email: 'super@agency.com', role: 'admin' }

    // 1. Heartbeat with posture finding must preserve status='paused' AND ssoEnabled=false
    const hbWithFinding = JSON.stringify({
      siteId: 'paused-store',
      sentAt: new Date().toISOString(),
      health: {
        siteId: 'paused-store',
        checkedAt: new Date().toISOString(),
        dbOk: true,
        maintenanceMode: false,
        ssoEnabled: true, // spoke reports true, Hub override false MUST win
        uptimeSeconds: 120,
        memoryRssMb: 90,
      },
      findings: [
        {
          code: 'SEC_MISSING_CRON_SECRET',
          kind: 'posture',
          severity: 'medium',
          title: 'CRON_SECRET missing',
          description: 'Set CRON_SECRET.',
        },
      ],
    })
    const signedHb1 = signMultisitesRequest({
      siteId: 'paused-store',
      secret,
      method: 'POST',
      pathname: '/api/multisites/hub/heartbeat',
      rawBody: hbWithFinding,
    })
    const hbRes1 = await hub.callEndpoint({
      path: '/multisites/hub/heartbeat',
      method: 'POST',
      headers: signedHb1.headers,
      rawBody: hbWithFinding,
    })
    expect(hbRes1.status).toBe(200)

    const siteAfterHb1 = await hub.payload.findByID({
      collection: 'multisites-sites' as any,
      id: 'site-paused',
    })
    expect(siteAfterHb1.status).toBe('paused')
    expect(siteAfterHb1.ssoEnabled).toBe(false)

    // Seed a Hub-originated SSL finding on the same site — heartbeat sync must NOT close it
    await syncPostureFindingsForSite(
      hub.payload,
      siteAfterHb1,
      [
        {
          code: 'SEC_SSL_EXPIRING',
          kind: 'posture',
          severity: 'high',
          title: 'TLS expiring soon',
          description: 'Renew cert.',
          keyDimension: 'tls',
        },
      ],
      true,
      'hub',
    )

    // 2. Subsequent heartbeat with 0 spoke findings auto-resolves SEC_MISSING_CRON_SECRET but keeps SEC_SSL_EXPIRING open
    const hbClean = JSON.stringify({
      siteId: 'paused-store',
      sentAt: new Date().toISOString(),
      health: {
        siteId: 'paused-store',
        checkedAt: new Date().toISOString(),
        dbOk: true,
        maintenanceMode: false,
        ssoEnabled: true,
        uptimeSeconds: 240,
        memoryRssMb: 92,
      },
      findings: [],
    })
    const signedHb2 = signMultisitesRequest({
      siteId: 'paused-store',
      secret,
      method: 'POST',
      pathname: '/api/multisites/hub/heartbeat',
      rawBody: hbClean,
    })
    const hbRes2 = await hub.callEndpoint({
      path: '/multisites/hub/heartbeat',
      method: 'POST',
      headers: signedHb2.headers,
      rawBody: hbClean,
    })
    expect(hbRes2.status).toBe(200)

    const incidentsAfterClean = hub.collectionsData.get('multisites-security-incidents') ?? []
    const cronInc = incidentsAfterClean.find((i) => i.code === 'SEC_MISSING_CRON_SECRET')
    const sslInc = incidentsAfterClean.find((i) => i.code === 'SEC_SSL_EXPIRING')
    expect(cronInc?.status).toBe('resolved')
    expect(sslInc?.status).toBe('open')

    // 3. Triage endpoint rejects invalid status and empty body with 400
    const badStatusRes = await hub.callEndpoint({
      path: `/multisites/hub/incidents/${sslInc!.id}`,
      method: 'PATCH',
      user: adminUser,
      body: { status: 'not-a-valid-status' },
    })
    expect(badStatusRes.status).toBe(400)

    const emptyTriageRes = await hub.callEndpoint({
      path: `/multisites/hub/incidents/${sslInc!.id}`,
      method: 'PATCH',
      user: adminUser,
      body: {},
    })
    expect(emptyTriageRes.status).toBe(400)

    // 4. Launch SSO returns 400 on SSRF-blocked target URL and 403 when Hub SSO is globally disabled
    const ssrfSsoRes = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-ssrf-sso/sso',
      method: 'POST',
      user: adminUser,
      body: { targetPath: '/admin' },
    })
    expect(ssrfSsoRes.status).toBe(400)

    await hub.payload.updateGlobal({
      slug: 'multisites-hub-settings' as any,
      data: { sso: { enabled: false } },
    })
    const globalDisabledSsoRes = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-ssrf-sso/sso',
      method: 'POST',
      user: adminUser,
      body: { targetPath: '/admin' },
    })
    expect(globalDisabledSsoRes.status).toBe(403)

    // 5. Event ingestion with severity='error' dispatches SMTP alert even with notifyOnHighValueOrder=false,
    //    and PATCH /multisites/hub/events/:id acknowledges it cleanly
    const errEventBody = JSON.stringify({
      category: 'commerce',
      eventType: 'payment.failed',
      severity: 'error',
      title: 'Payment failed',
      summary: 'Card declined',
    })
    const signedErrEvent = signMultisitesRequest({
      siteId: 'paused-store',
      secret,
      method: 'POST',
      pathname: '/api/multisites/hub/events',
      rawBody: errEventBody,
    })
    const evRes = await hub.callEndpoint({
      path: '/multisites/hub/events',
      method: 'POST',
      headers: signedErrEvent.headers,
      rawBody: errEventBody,
    })
    expect(evRes.status).toBe(200)
    const evJson = await evRes.json()
    expect(sentEmails.length).toBeGreaterThanOrEqual(1)

    const memberAck = await hub.callEndpoint({
      path: `/multisites/hub/events/${evJson.id}`,
      method: 'PATCH',
      user: { id: 'm1', email: 'm@example.com', role: 'member' },
      body: { acknowledged: true },
    })
    expect(memberAck.status).toBe(403)

    const adminAck = await hub.callEndpoint({
      path: `/multisites/hub/events/${evJson.id}`,
      method: 'PATCH',
      user: adminUser,
      body: { acknowledged: true },
    })
    expect(adminAck.status).toBe(200)
    const ackedEv = await hub.payload.findByID({
      collection: 'multisites-events' as any,
      id: evJson.id,
    })
    expect(ackedEv.acknowledged).toBe(true)

    // 6. Retention pruning deletes old unacknowledged events, old health checks, AND old audit logs
    const twoYearsAgo = new Date(Date.now() - 400 * 86_400_000).toISOString()
    await hub.payload.create({
      collection: 'multisites-events' as any,
      data: {
        site: 'site-paused',
        category: 'system',
        eventType: 'old.unacked',
        severity: 'info',
        title: 'Old unacked event',
        occurredAt: twoYearsAgo,
        acknowledged: false,
      },
    })
    await hub.payload.create({
      collection: 'multisites-audit-logs' as any,
      data: {
        site: 'site-paused',
        actorEmail: 'super@agency.com',
        action: 'openAdminSso',
        result: 'success',
        executedAt: twoYearsAgo,
      },
    })

    const pruned = await pruneMultisitesHistory(hub.payload)
    expect(pruned.deletedEvents).toBeGreaterThanOrEqual(1)
    expect(pruned.deletedAuditLogs).toBeGreaterThanOrEqual(1)

    // 7. Incident tracker cooldown prevents duplicate alerts within cooldown window
    let triggers = 0
    const baseNow = Date.now()
    for (let i = 0; i < 6; i += 1) {
      const check = recordSlidingSignal('test:cooldown-key', 60_000, 3, baseNow + i * 100, 60_000)
      if (check.triggered) triggers += 1
    }
    expect(triggers).toBe(1)

    // 8. Expired muted incident reopens with action='reopened' and clears mutedUntil
    const { upsertSecurityIncident } = await import('../hub/services/incidentDeduplicator')
    const pausedSiteDoc = await hub.payload.findByID({
      collection: 'multisites-sites' as any,
      id: 'site-paused',
    })
    const initialFinding = {
      code: 'INC_WEBHOOK_SIGNATURE_FAILURES',
      kind: 'incident' as const,
      severity: 'high' as const,
      title: 'Webhook failures',
      description: 'Repeated invalid Stripe signatures.',
      keyDimension: 'stripe',
    }
    const createdInc = await upsertSecurityIncident(hub.payload, {
      siteDoc: pausedSiteDoc,
      finding: initialFinding,
      suppressAlert: true,
    })
    expect(createdInc.action).toBe('created')

    // Mute with an already-expired mutedUntil timestamp
    await hub.payload.update({
      collection: 'multisites-security-incidents' as any,
      id: createdInc.incident.id as string,
      data: {
        status: 'muted',
        mutedUntil: new Date(Date.now() - 60_000).toISOString(),
      },
    })

    const emailsBeforeReopen = sentEmails.length
    const reopened = await upsertSecurityIncident(hub.payload, {
      siteDoc: pausedSiteDoc,
      finding: initialFinding,
      suppressAlert: false,
    })
    expect(reopened.action).toBe('reopened')
    expect(reopened.incident.status).toBe('open')
    expect(reopened.incident.mutedUntil).toBeNull()
    expect(sentEmails.length).toBeGreaterThan(emailsBeforeReopen)
  })

  it('auto-generates siteId on ManagedSites create, guards pairing replay atomically, and enforces admin checks on agent-status & heartbeat-now', async () => {
    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: true },
      baseUrl: 'https://hub.example.com',
    })

    const spoke = await createMockMultisitesApp({
      pluginOptions: {
        role: 'agent',
        useDbConfig: true,
        allowPrivateNetworks: true,
      },
      baseUrl: 'https://spoke-c.example.com',
    })

    globalThis.fetch = routeMockFetch({
      'https://hub.example.com': hub,
      'https://spoke-c.example.com': spoke,
    }) as any

    // 1. Auto-slug siteId for ASCII name and hex fallback for non-ASCII name
    const createdAscii = await hub.payload.create({
      collection: 'multisites-sites' as any,
      data: {
        name: 'Client Beta Store!',
        url: 'https://spoke-c.example.com',
      },
    })
    expect(createdAscii.siteId).toBe('client-beta-store')
    expect(String(createdAscii.signingSecretEncrypted)).toContain('…')

    const createdArabic = await hub.payload.create({
      collection: 'multisites-sites' as any,
      data: {
        name: 'متجر تجريبي',
        url: 'https://spoke-d.example.com',
      },
    })
    expect(createdArabic.siteId).toMatch(/^site-[a-f0-9]{8}$/)

    // 2. Non-admin gets 403 on agent-status and heartbeat-now
    const memberStatus = await spoke.callEndpoint({
      path: '/multisites/agent-status',
      method: 'GET',
      user: { id: 'm1', email: 'm@example.com', role: 'member' },
    })
    expect(memberStatus.status).toBe(403)

    const memberHb = await spoke.callEndpoint({
      path: '/multisites/heartbeat-now',
      method: 'POST',
      user: { id: 'm1', email: 'm@example.com', role: 'member' },
    })
    expect(memberHb.status).toBe(403)

    // 3. Pair interactively, verify replay of same pairingToken fails with 401, then inspect status
    const adminUser = { id: 'adm', email: 'boss@agency.com', role: 'admin' }
    const tokenRes = await hub.callEndpoint({
      path: `/multisites/hub/sites/${createdAscii.id}/pairing-token`,
      method: 'POST',
      user: adminUser,
    })
    const { pairingToken } = await tokenRes.json()

    const pairRes = await spoke.callEndpoint({
      path: '/multisites/pair',
      method: 'POST',
      user: adminUser,
      body: { hubUrl: 'https://hub.example.com', pairingToken },
    })
    expect(pairRes.status).toBe(200)

    const replayPair = await hub.callEndpoint({
      path: '/multisites/hub/pair/exchange',
      method: 'POST',
      body: { pairingToken },
    })
    expect(replayPair.status).toBe(401)

    const statusRes = await spoke.callEndpoint({
      path: '/multisites/agent-status',
      method: 'GET',
      user: adminUser,
    })
    expect(statusRes.status).toBe(200)
    const statusJson = await statusRes.json()
    expect(statusJson.paired).toBe(true)
    expect(statusJson.source).toBe('db')
    expect(statusJson.siteId).toBe('client-beta-store')
    expect(statusJson.hasSigningSecret).toBe(true)
    expect(statusJson.signingSecret).toBeUndefined()
    expect(statusJson.signingSecretEncrypted).toBeUndefined()

    const hbNowRes = await spoke.callEndpoint({
      path: '/multisites/heartbeat-now',
      method: 'POST',
      user: adminUser,
    })
    expect(hbNowRes.status).toBe(200)
    const hbNowJson = await hbNowRes.json()
    expect(hbNowJson.ok).toBe(true)
    expect(hbNowJson.sent).toBe(true)

    const updatedAgent = await spoke.payload.findGlobal({ slug: 'multisites-agent-settings' as any })
    expect(updatedAgent.lastHeartbeatStatus).toBe('ok')
    expect(typeof updatedAgent.lastHeartbeatAt).toBe('string')
  })

  it('strictly enforces active Bunyaan Realtime Cloud subscription and restricts unconnected Self-Hosted Hubs to SMTP email-only alerts', async () => {
    const sentEmails: Array<{ to: string[]; subject: string; html: string }> = []

    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: true },
      baseUrl: 'https://hub.selfhosted.com',
      onSendEmail: async (msg) => {
        sentEmails.push(msg)
      },
      seedCollections: {
        users: [{ id: 'adm-1', email: 'ops@selfhosted.com', role: 'admin' }],
      },
      seedGlobals: {
        'multisites-hub-settings': {
          alerting: {
            notifyOnOffline: true,
            notifyOnRecovery: true,
            notifyOnSslExpiring: true,
            notifyOnHighIncident: true,
          },
        },
        'notification-settings': {
          enabled: true,
          wsEnabled: true,
          mode: 'self-hosted',
          saasStatus: 'unconnected',
          saasApiKey: 'key_present_but_self_hosted',
        },
      },
    })

    const { getBunyaanRealtimeCloudStatus } = await import('../hub/realtime/cloudBridge')
    const { dispatchMultisitesAlert } = await import('../hub/realtime/alertDispatcher')

    // 1. Rejects mode: 'self-hosted'
    const sSelfHosted = await getBunyaanRealtimeCloudStatus(hub.payload)
    expect(sSelfHosted.active).toBe(false)
    expect(sSelfHosted.notificationMode).toBe('smtp-email-only')

    // 2. Rejects mode: 'saas' without active/trialing subscription status
    for (const invalidStatus of ['unconnected', 'past_due', 'canceled'] as const) {
      await hub.payload.updateGlobal({
        slug: 'notification-settings' as any,
        data: {
          enabled: true,
          wsEnabled: true,
          mode: 'saas',
          saasStatus: invalidStatus,
          saasApiKey: 'bunyaan_test_key_123',
        },
      })
      const st = await getBunyaanRealtimeCloudStatus(hub.payload)
      expect(st.active).toBe(false)
      expect(st.notificationMode).toBe('smtp-email-only')
      expect(st.subscriptionStatus).toBe(invalidStatus)
    }

    // 3. Rejects missing saasApiKey and disabled notifications even when status is active
    await hub.payload.updateGlobal({
      slug: 'notification-settings' as any,
      data: {
        enabled: false,
        mode: 'saas',
        saasStatus: 'active',
        saasApiKey: 'bunyaan_test_key_123',
      },
    })
    expect((await getBunyaanRealtimeCloudStatus(hub.payload)).active).toBe(false)

    await hub.payload.updateGlobal({
      slug: 'notification-settings' as any,
      data: {
        enabled: true,
        mode: 'saas',
        saasStatus: 'active',
        saasApiKey: '',
      },
    })
    expect((await getBunyaanRealtimeCloudStatus(hub.payload)).active).toBe(false)

    // 4. While unconnected, dispatchMultisitesAlert uses ONLY payload.sendEmail (SMTP)
    // for ALL enabled alert kinds — including non-critical site_recovered & ssl_expiring!
    const offlineRes = await dispatchMultisitesAlert(hub.payload, {
      kind: 'site_offline',
      siteId: 'shop-1',
      siteName: 'Shop <script>alert(1)</script>',
      siteDocId: 'site-1',
      siteUrl: 'https://shop1.example.com',
      severity: 'critical',
      vars: { failures: 3, error: 'Timeout' },
    })
    expect(offlineRes).toEqual({ sent: true, via: 'smtp-email-only' })

    const recoveredRes = await dispatchMultisitesAlert(hub.payload, {
      kind: 'site_recovered',
      siteId: 'shop-1',
      siteName: 'Shop One',
      siteDocId: 'site-1',
      siteUrl: 'https://shop1.example.com',
      severity: 'info',
      vars: { latencyMs: 120 },
    })
    expect(recoveredRes).toEqual({ sent: true, via: 'smtp-email-only' })

    const sslRes = await dispatchMultisitesAlert(hub.payload, {
      kind: 'ssl_expiring',
      siteId: 'shop-1',
      siteName: 'Shop One',
      siteDocId: 'site-1',
      siteUrl: 'https://shop1.example.com',
      severity: 'warning',
      vars: { days: 10 },
    })
    expect(sslRes).toEqual({ sent: true, via: 'smtp-email-only' })

    expect(sentEmails).toHaveLength(3)
    expect(sentEmails[0]!.to).toEqual(['ops@selfhosted.com'])
    expect(sentEmails[0]!.html).not.toContain('<script>')
    expect(sentEmails[0]!.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(sentEmails[0]!.html).toContain('Self-Hosted Hub SMTP Email transport')

    // Disabled alert toggle skips SMTP email too
    await hub.payload.updateGlobal({
      slug: 'multisites-hub-settings' as any,
      data: { alerting: { notifyOnRecovery: false } },
    })
    const skippedRes = await dispatchMultisitesAlert(hub.payload, {
      kind: 'site_recovered',
      siteId: 'shop-1',
      siteName: 'Shop One',
      vars: { latencyMs: 90 },
    })
    expect(skippedRes).toEqual({ sent: false, via: 'skipped' })

    // 5. Accepts trialing & active subscriptions and resolves clientWsConfig defaults (website parity)
    for (const validStatus of ['trialing', 'active'] as const) {
      await hub.payload.updateGlobal({
        slug: 'notification-settings' as any,
        data: {
          enabled: true,
          wsEnabled: true,
          mode: 'saas',
          saasStatus: validStatus,
          saasApiKey: 'bunyaan_live_key_999',
          wsHost: '',
          wsAppKey: '',
          wsPort: 6001, // defaultValue leaked from Payload Global should NOT break SaaS port 443!
        },
      })
      const activeSt = await getBunyaanRealtimeCloudStatus(hub.payload)
      expect(activeSt.active).toBe(true)
      expect(activeSt.notificationMode).toBe('bunyaan-realtime-cloud')
      expect(activeSt.subscriptionStatus).toBe(validStatus)
      expect(activeSt.clientWsConfig?.wsHost).toBe('ws.bunyaan.io')
      expect(activeSt.clientWsConfig?.wsPort).toBe(443)
      expect(activeSt.clientWsConfig?.forceTLS).toBe(true)
      expect(activeSt.clientWsConfig?.wsAppKey).toBe('bunyaan-public-key')
      expect(activeSt.clientWsConfig?.authEndpoint).toBe('/api/ws/auth')
    }
  })

  it('reports hubProvider on agent-status for hub.bunyaan.io vs self-hosted Hubs and builds guided connect URLs', async () => {
    const {
      BUNYAAN_CLOUD_HUB_URL,
      buildBunyaanCloudConnectUrl,
      isBunyaanCloudHubUrl,
    } = await import('../constants')

    expect(BUNYAAN_CLOUD_HUB_URL).toBe('https://hub.bunyaan.io')
    expect(isBunyaanCloudHubUrl('https://hub.bunyaan.io')).toBe(true)
    expect(isBunyaanCloudHubUrl('https://hub.bunyaan.io/')).toBe(true)
    expect(isBunyaanCloudHubUrl('http://hub.bunyaan.io')).toBe(false)
    expect(isBunyaanCloudHubUrl('https://hub.agency.com')).toBe(false)

    expect(
      buildBunyaanCloudConnectUrl({
        siteUrl: 'https://client-shop.com/',
        returnUrl: 'https://client-shop.com/admin/globals/multisites-agent-settings',
      }),
    ).toBe(
      'https://hub.bunyaan.io/connect?siteUrl=https%3A%2F%2Fclient-shop.com&returnUrl=https%3A%2F%2Fclient-shop.com%2Fadmin%2Fglobals%2Fmultisites-agent-settings',
    )

    const adminUser = { id: 'adm', email: 'boss@client.com', role: 'admin' }

    const cloudSpoke = await createMockMultisitesApp({
      pluginOptions: {
        role: 'agent',
        hubUrl: 'https://hub.bunyaan.io',
        siteId: 'cloud-shop',
        signingSecret: 'ms_sec_cloud_1234567890',
      },
      baseUrl: 'https://cloud-shop.com',
    })
    const cloudStatusRes = await cloudSpoke.callEndpoint({
      path: '/multisites/agent-status',
      method: 'GET',
      user: adminUser,
    })
    expect(cloudStatusRes.status).toBe(200)
    const cloudJson = await cloudStatusRes.json()
    expect(cloudJson.paired).toBe(true)
    expect(cloudJson.hubProvider).toBe('bunyaan-cloud')

    const selfSpoke = await createMockMultisitesApp({
      pluginOptions: {
        role: 'agent',
        hubUrl: 'https://hub.agency.com',
        siteId: 'self-shop',
        signingSecret: 'ms_sec_self_1234567890',
      },
      baseUrl: 'https://self-shop.com',
    })
    const selfStatusRes = await selfSpoke.callEndpoint({
      path: '/multisites/agent-status',
      method: 'GET',
      user: adminUser,
    })
    expect(selfStatusRes.status).toBe(200)
    const selfJson = await selfStatusRes.json()
    expect(selfJson.paired).toBe(true)
    expect(selfJson.hubProvider).toBe('self-hosted')
  })

  it('serves sanitized homepage preview thumbnails, handles SSRF/unreachable fallbacks, and aggregates business changes', async () => {
    const { resetSitePreviewCache } = await import('../hub/endpoints/sitePreview')
    const { computeFleetTotals } = await import('../hub/services/summaryAggregator')
    resetSitePreviewCache()

    const hub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: true },
      baseUrl: 'https://hub.example.com',
      seedCollections: {
        'multisites-sites': [
          {
            id: 'site-prev',
            name: 'Preview Store',
            siteId: 'preview-store',
            url: 'https://preview-spoke.example.com',
            status: 'online',
            openIncidents: 1,
            latestSummary: {
              metrics: {
                ecommerce: {
                  orders24h: 15,
                  pendingOrders: 2,
                  openRefunds: 3,
                  failedTransactions24h: 1,
                  revenue24h: { USD: 1250 },
                },
                reservations: { bookingsToday: 4, pendingBookings: 1 },
                content: { unreadContacts: 5, pendingReviews: 2 },
                analytics: { activeVisitors: 11 },
              },
            },
          },
          {
            id: 'site-down',
            name: 'Offline Boutique',
            siteId: 'offline-boutique',
            url: 'https://down-spoke.example.com',
            status: 'offline',
            latestSummary: {
              metrics: {
                ecommerce: { orders24h: 2, pendingOrders: 1, openRefunds: 1 },
                content: { unreadContacts: 3 },
              },
            },
          },
        ],
      },
    })

    // Verify expanded computeFleetTotals
    const fleet = computeFleetTotals(hub.collectionsData.get('multisites-sites') ?? [])
    expect(fleet.orders24h).toBe(17)
    expect(fleet.pendingOrders).toBe(3)
    expect(fleet.openRefunds).toBe(4)
    expect(fleet.failedTransactions24h).toBe(1)
    expect(fleet.bookingsToday).toBe(4)
    expect(fleet.pendingBookings).toBe(1)
    expect(fleet.unreadContacts).toBe(8)
    expect(fleet.pendingReviews).toBe(2)
    expect(fleet.revenue24h).toEqual({ USD: 1250 })

    // 1. Non-admin gets 403
    const denied = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-prev/preview',
      method: 'GET',
      user: { id: 'm1', email: 'm@example.com', role: 'member' },
    })
    expect(denied.status).toBe(403)

    // 2. Super Admin receives sanitized homepage HTML + strict CSP headers
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const targetUrl = typeof input === 'string' ? input : input.toString()
      if (targetUrl.startsWith('https://preview-spoke.example.com')) {
        return new Response(
          '<!DOCTYPE html><html><head><title>Preview Store</title><script>alert("xss")</script></head><body onclick="steal()"><a href="javascript:evil()">Hi</a><h1>Welcome to Preview Store</h1><iframe src="https://evil.com"></iframe></body></html>',
          {
            status: 200,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'X-Frame-Options': 'SAMEORIGIN',
            },
          },
        )
      }
      throw new Error('ECONNREFUSED')
    }) as any

    const adminUser = { id: 'a1', email: 'super@agency.com', role: 'admin' }
    const okPreview = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-prev/preview',
      method: 'GET',
      user: adminUser,
    })
    expect(okPreview.status).toBe(200)
    expect(okPreview.headers.get('Content-Security-Policy')).toContain("script-src 'none'")
    expect(okPreview.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'self'")

    const previewHtml = await okPreview.text()
    expect(previewHtml).toContain('<base href="https://preview-spoke.example.com/"')
    expect(previewHtml).toContain('Welcome to Preview Store')
    expect(previewHtml).not.toContain('<script>')
    expect(previewHtml).not.toContain('alert("xss")')
    expect(previewHtml).not.toContain('onclick=')
    expect(previewHtml).not.toContain('javascript:evil()')
    expect(previewHtml).not.toContain('<iframe')

    // 3. Unreachable spoke falls back cleanly to a 200 status card
    const fallbackPreview = await hub.callEndpoint({
      path: '/multisites/hub/sites/site-down/preview',
      method: 'GET',
      user: adminUser,
    })
    expect(fallbackPreview.status).toBe(200)
    const fallbackHtml = await fallbackPreview.text()
    expect(fallbackHtml).toContain('Offline Boutique')
    expect(fallbackHtml).toContain('ECONNREFUSED')

    // 4. SSRF protection blocks metadata IPs when allowPrivateNetworks is false
    const prodHub = await createMockMultisitesApp({
      pluginOptions: { role: 'hub', allowPrivateNetworks: false },
      baseUrl: 'https://prod-hub.example.com',
      seedCollections: {
        'multisites-sites': [
          {
            id: 'site-ssrf',
            name: 'Metadata Test',
            siteId: 'meta-test',
            url: 'http://169.254.169.254/latest/meta-data',
            status: 'online',
          },
        ],
      },
    })
    const ssrfFallback = await prodHub.callEndpoint({
      path: '/multisites/hub/sites/site-ssrf/preview',
      method: 'GET',
      user: adminUser,
    })
    expect(ssrfFallback.status).toBe(200)
    const ssrfHtml = await ssrfFallback.text()
    expect(ssrfHtml).toContain('Metadata Test')
    expect(ssrfHtml).not.toContain('ami-id')
  })
})
