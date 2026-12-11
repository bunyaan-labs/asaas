// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import type { SanitizedConfig } from 'payload'
import { collectFullSiteSummary, runPostureAudit } from '@bunyaan/payload-multisites/server'

let resolvedConfig: SanitizedConfig

describe('@asaas/asaas-demo Multisites Spoke Agent Integration', () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      process.env.DATABASE_URL = 'mongodb://127.0.0.1:27017/asaas-demo-int-test'
    }
    if (!process.env.PAYLOAD_SECRET) {
      process.env.PAYLOAD_SECRET = 'asaas-demo-test-secret-minimum-32-chars'
    }
    if (!process.env.FIELD_ENCRYPTION_KEY) {
      process.env.FIELD_ENCRYPTION_KEY =
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    }

    const { default: configPromise } = await import('@/payload.config')
    resolvedConfig = await configPromise
  }, 180_000)

  it('mounts Multisites Agent global & endpoints, attaches incident hooks, and omits removed remote action endpoints', () => {
    const globalSlugs = resolvedConfig.globals.map((g) => g.slug)
    expect(globalSlugs).toContain('multisites-agent-settings')

    // AgentSettings must not expose removed allowedActionsPreview field
    const agentGlobal = resolvedConfig.globals.find((g) => g.slug === 'multisites-agent-settings')!
    const agentFieldNames = agentGlobal.fields.map((f: any) => f.name).filter(Boolean)
    expect(agentFieldNames).not.toContain('allowedActionsPreview')

    const endpointPaths = (resolvedConfig.endpoints ?? []).map((e) => `${e.method}:${e.path}`)
    expect(endpointPaths).toContain('get:/multisites/health')
    expect(endpointPaths).toContain('get:/multisites/summary')
    expect(endpointPaths).toContain('post:/multisites/audit')
    expect(endpointPaths).toContain('get:/multisites/agent-status')
    expect(endpointPaths).toContain('post:/multisites/heartbeat-now')
    expect(endpointPaths).toContain('post:/multisites/pair')
    expect(endpointPaths).toContain('get:/multisites/sso/callback')
    expect(endpointPaths).toContain('post:/multisites/sso/callback')

    // Removed Remote Actions endpoint must not be mounted
    expect(endpointPaths).not.toContain('post:/multisites/actions/:action')

    // Verify real collections (`orders`, `refunds`, `users`, `deletion-logs`) exist and have hooks wired
    for (const slug of ['orders', 'refunds', 'users', 'deletion-logs']) {
      const col = resolvedConfig.collections.find((c) => c.slug === slug)
      expect(col).toBeDefined()
      expect((col?.hooks?.afterChange ?? []).length).toBeGreaterThanOrEqual(1)
    }
  })

  it('rejects GET on /multisites/sso/callback with 405 and runs collectors + posture scanner cleanly against resolved schema', async () => {
    const getSso = (resolvedConfig.endpoints ?? []).find(
      (e) => e.method === 'get' && e.path === '/multisites/sso/callback',
    )
    expect(getSso).toBeDefined()
    const res = await getSso!.handler({ payload: { config: resolvedConfig } } as any)
    expect(res.status).toBe(405)

    const mockPayload: any = {
      config: resolvedConfig,
      find: async () => ({ docs: [], totalDocs: 0 }),
      count: async () => ({ totalDocs: 0 }),
      findGlobal: async () => ({}),
    }

    const summary = await collectFullSiteSummary(mockPayload, 'asaas-demo')
    expect(summary).toBeDefined()
    expect(summary.siteId).toBe('asaas-demo')
    const metrics = summary.metrics as Record<string, any>
    expect(typeof metrics.ecommerce?.orders24h).toBe('number')
    expect(typeof metrics.content?.pagesPublished).toBe('number')

    const audit = await runPostureAudit(mockPayload, 'asaas-demo')
    expect(audit.score).toBeGreaterThanOrEqual(0)
    expect(audit.score).toBeLessThanOrEqual(100)
    expect(Array.isArray(audit.findings)).toBe(true)
  })
})
