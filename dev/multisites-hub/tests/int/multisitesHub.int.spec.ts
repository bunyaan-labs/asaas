// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import type { SanitizedConfig } from 'payload'
import {
  MULTISITES_DASHBOARD_VIEW_PATH,
  MULTISITES_EVENTS_VIEW_PATH,
  MULTISITES_NAV_LINK_PATH,
  MULTISITES_OVERVIEW_WIDGET_PATH,
  MULTISITES_OVERVIEW_WIDGET_SLUG,
  MULTISITES_SECURITY_VIEW_PATH,
  MULTISITES_SITE_DETAIL_VIEW_PATH,
} from '@bunyaan/payload-multisites/admin'

let resolvedConfig: SanitizedConfig

describe('@asaas/multisites-hub Payload Config & Hub Integration', () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      process.env.DATABASE_URL = 'mongodb://127.0.0.1:27017/multisites-hub-int-test'
    }
    if (!process.env.PAYLOAD_SECRET) {
      process.env.PAYLOAD_SECRET = 'multisites-hub-test-secret-minimum-32-chars'
    }
    if (!process.env.FIELD_ENCRYPTION_KEY) {
      process.env.FIELD_ENCRYPTION_KEY =
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    }

    const { default: configPromise } = await import('@/payload.config')
    resolvedConfig = await configPromise
  }, 180_000)

  it('mounts all Hub collections, global, Admin views, dashboard widget, and sidebar nav cleanly', () => {
    expect(resolvedConfig.cookiePrefix).toBe('payload-hub')

    const collectionSlugs = resolvedConfig.collections.map((c) => c.slug)
    expect(collectionSlugs).toContain('multisites-sites')
    expect(collectionSlugs).toContain('multisites-health-checks')
    expect(collectionSlugs).toContain('multisites-events')
    expect(collectionSlugs).toContain('multisites-security-incidents')
    expect(collectionSlugs).toContain('multisites-audit-logs')

    const globalSlugs = resolvedConfig.globals.map((g) => g.slug)
    expect(globalSlugs).toContain('multisites-hub-settings')

    // ManagedSites schema must not contain removed allowedActions field
    const sitesCol = resolvedConfig.collections.find((c) => c.slug === 'multisites-sites')!
    const siteFieldNames = sitesCol.fields.map((f: any) => f.name).filter(Boolean)
    expect(siteFieldNames).not.toContain('allowedActions')

    // Admin views, sidebar link, and movable dashboard widget mounted
    const views = (resolvedConfig.admin?.components?.views ?? {}) as Record<string, any>
    expect(views.multisitesDashboard?.Component).toBe(MULTISITES_DASHBOARD_VIEW_PATH)
    expect(views.multisitesSiteDetail?.Component).toBe(MULTISITES_SITE_DETAIL_VIEW_PATH)
    expect(views.multisitesEvents?.Component).toBe(MULTISITES_EVENTS_VIEW_PATH)
    expect(views.multisitesSecurity?.Component).toBe(MULTISITES_SECURITY_VIEW_PATH)
    expect(resolvedConfig.admin?.components?.beforeNavLinks).toContain(MULTISITES_NAV_LINK_PATH)

    const widgets = resolvedConfig.admin?.dashboard?.widgets ?? []
    const overviewWidget = widgets.find((w: any) => w.slug === MULTISITES_OVERVIEW_WIDGET_SLUG)
    expect(overviewWidget).toBeDefined()
    expect(overviewWidget?.Component).toBe(MULTISITES_OVERVIEW_WIDGET_PATH)
  })

  it('mounts all Hub endpoints (including event acknowledge) and omits removed Remote Actions / Bulk Actions endpoints', () => {
    const endpointPaths = (resolvedConfig.endpoints ?? []).map((e) => `${e.method}:${e.path}`)

    expect(endpointPaths).toContain('post:/multisites/hub/heartbeat')
    expect(endpointPaths).toContain('post:/multisites/hub/events')
    expect(endpointPaths).toContain('patch:/multisites/hub/events/:id')
    expect(endpointPaths).toContain('post:/multisites/hub/incidents')
    expect(endpointPaths).toContain('patch:/multisites/hub/incidents/:id')
    expect(endpointPaths).toContain('post:/multisites/hub/pair/exchange')
    expect(endpointPaths).toContain('post:/multisites/hub/sites/:id/pairing-token')
    expect(endpointPaths).toContain('get:/multisites/hub/sites/:id/preview')
    expect(endpointPaths).toContain('post:/multisites/hub/sites/:id/sso')
    expect(endpointPaths).toContain('post:/multisites/hub/viewer-ping')
    expect(endpointPaths).toContain('get:/multisites/hub/live-snapshot')

    // Removed Remote Actions / Bulk Actions endpoints must not exist
    expect(endpointPaths).not.toContain('post:/multisites/hub/sites/:id/actions')
    expect(endpointPaths).not.toContain('post:/multisites/hub/bulk-actions')
  })

  it('executes mounted ManagedSites encryption/masking hooks and Hub event acknowledgement endpoint cleanly', async () => {
    const sitesCol = resolvedConfig.collections.find((c) => c.slug === 'multisites-sites')!
    const beforeValidateHooks = sitesCol.hooks?.beforeValidate ?? []
    const beforeChangeHooks = sitesCol.hooks?.beforeChange ?? []
    const afterReadHooks = sitesCol.hooks?.afterRead ?? []

    let data: Record<string, any> = {
      name: 'Hub Integration Store',
      url: 'https://hub-int-store.example.com',
      environment: 'staging',
    }
    for (const hook of beforeValidateHooks) {
      data = await (hook as any)({ data, operation: 'create', req: { payload: {} } })
    }
    for (const hook of beforeChangeHooks) {
      data = await (hook as any)({ data, operation: 'create', req: { payload: {} } })
    }
    expect(data.siteId).toBe('hub-integration-store')
    expect(String(data.signingSecretEncrypted)).toMatch(/^v1:/)

    let readDoc = { ...data }
    for (const hook of afterReadHooks) {
      readDoc = await (hook as any)({ doc: readDoc, req: { context: {} } })
    }
    expect(String(readDoc.signingSecretEncrypted)).toContain('…')

    const ackEp = (resolvedConfig.endpoints ?? []).find(
      (e) => e.method === 'patch' && e.path === '/multisites/hub/events/:id',
    )!
    let updatedPayload: Record<string, unknown> | null = null
    const mockPayload: any = {
      config: resolvedConfig,
      findByID: async () => ({ id: 'ev-1', title: 'Order placed', acknowledged: false }),
      update: async ({ data: patch }: any) => {
        updatedPayload = patch
        return { id: 'ev-1', title: 'Order placed', ...patch }
      },
    }

    const forbiddenRes = await ackEp.handler({
      payload: mockPayload,
      user: { id: 'u-mem', email: 'member@hub.local', role: 'member' },
      routeParams: { id: 'ev-1' },
      text: async () => JSON.stringify({ acknowledged: true }),
      headers: new Headers({ 'content-type': 'application/json' }),
    } as any)
    expect(forbiddenRes.status).toBe(403)

    const okRes = await ackEp.handler({
      payload: mockPayload,
      user: { id: 'u-adm', email: 'admin@hub.local', role: 'admin' },
      routeParams: { id: 'ev-1' },
      text: async () => JSON.stringify({ acknowledged: true }),
      headers: new Headers({ 'content-type': 'application/json' }),
    } as any)
    expect(okRes.status).toBe(200)
    expect(updatedPayload).toEqual({ acknowledged: true, acknowledgedBy: 'u-adm' })
  })
})
