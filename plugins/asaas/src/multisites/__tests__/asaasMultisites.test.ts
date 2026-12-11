import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getRegisteredSecurityChecks } from '@bunyaan/payload-multisites'
import { configureRoleChecks } from '../../auth/roleChecks'
import {
  createRateLimiter,
  registerRateLimitRejectionObserver,
} from '../../core/middleware/rateLimiter'
import {
  csrfProtectedHandler,
  registerCsrfRejectionObserver,
} from '../../core/middleware/csrf'
import { collectAsaasEcosystemMetrics } from '../asaasCollectors'
import { buildAsaasMultisitesDefaults } from '../buildAsaasMultisitesDefaults'
import { createAsaasSsoSessionResponse } from '../asaasSsoSession'
import { attachAsaasMultisitesHooks } from '../asaasIncidentHooks'
import {
  notifyMultisitesCsrfRejection,
  notifyMultisitesFailedLogin,
  notifyMultisitesRateLimitRejection,
  notifyMultisitesWebhookSignatureFailure,
  setActiveMultisitesAgentPayload,
} from '../securityDetectorsBridge'

describe('@bunyaan/asaas Multisites Ecosystem Adapter', () => {
  const origAuthSecret = process.env.BETTER_AUTH_SECRET
  const origNodeEnv = process.env.NODE_ENV
  const origS3BucketName = process.env.S3_BUCKET_NAME

  beforeEach(() => {
    configureRoleChecks({
      isAdmin: (u: any) => u?.role === 'admin',
      isEditor: (u: any) => u?.role === 'editor',
      isMember: (u: any) => u?.role === 'member',
    })
    setActiveMultisitesAgentPayload(null)
  })

  afterEach(() => {
    configureRoleChecks()
    setActiveMultisitesAgentPayload(null)
    process.env.BETTER_AUTH_SECRET = origAuthSecret
    ;(process.env as any).NODE_ENV = origNodeEnv
    if (origS3BucketName === undefined) delete process.env.S3_BUCKET_NAME
    else process.env.S3_BUCKET_NAME = origS3BucketName
    vi.restoreAllMocks()
  })

  it('builds Asaas defaults and registers collectors and security checks (without remote actions)', () => {
    const defaults = buildAsaasMultisitesDefaults('agent')
    expect(defaults.role).toBe('agent')
    expect(defaults.useDbConfig).toBe(true)
    expect(typeof defaults.isAdminUser).toBe('function')
    expect(typeof defaults.canManageMultisites).toBe('function')
    expect(typeof defaults.agent?.sso?.createSessionResponse).toBe('function')

    const checks = getRegisteredSecurityChecks().map((c) => c.code)
    expect(checks).toContain('SEC_OPEN_REG_NO_VERIFY')
    expect(checks).toContain('SEC_CAPTCHA_DISABLED')
    expect(checks).toContain('SEC_DEFAULT_SEED_ADMIN_ACTIVE')
    expect(checks).toContain('SEC_NO_CLOUD_STORAGE')
  })

  it('collects Asaas ecosystem metrics accurately (Money Contract minor-unit conversion, refunds, reservations.startTime, -1 unlimited stock)', async () => {
    const capturedQueries: Array<{ collection: string; where: any }> = []
    const mockPayload: any = {
      config: {
        collections: [
          { slug: 'orders' },
          { slug: 'products' },
          { slug: 'refunds' },
          { slug: 'contacts' },
          { slug: 'reservations' },
          { slug: 'pages' },
          { slug: 'alerts' },
          { slug: 'realtime-logs' },
        ],
      },
      find: async ({ collection }: any) => {
        if (collection === 'orders') {
          return {
            totalDocs: 3,
            docs: [
              // Integer smallest units per Asaas Money Contract:
              { amount: 10050, currency: 'USD' }, // $100.50
              { amount: 1500, currency: 'KWD' }, // 1.5 KWD (3 decimals)
              { amount: 500, currency: 'JPY' }, // 500 JPY (0 decimals)
            ],
          }
        }
        return { docs: [], totalDocs: 0 }
      },
      count: async ({ collection, where }: any) => {
        capturedQueries.push({ collection, where })
        if (collection === 'products' && where?.inventory?.equals === 0) {
          return { totalDocs: 3 }
        }
        if (collection === 'refunds') return { totalDocs: 4 }
        if (collection === 'orders' && where?.status?.equals === 'processing') return { totalDocs: 2 }
        if (collection === 'contacts') return { totalDocs: 7 }
        if (collection === 'alerts') return { totalDocs: 2 }
        if (collection === 'realtime-logs' && where?.and?.[0]?.event?.contains === 'failed') {
          return { totalDocs: 5 }
        }
        return { totalDocs: 0 }
      },
      findGlobal: async () => ({ enableLiveVisitors: false }),
    }

    const metrics = await collectAsaasEcosystemMetrics(mockPayload)
    expect((metrics.ecommerce as any).orders24h).toBe(3)
    expect((metrics.ecommerce as any).pendingOrders).toBe(2)
    expect((metrics.ecommerce as any).openRefunds).toBe(4)
    expect((metrics.ecommerce as any).revenue24h).toEqual({ USD: 100.5, KWD: 1.5, JPY: 500 })
    expect((metrics.ecommerce as any).outOfStockProducts).toBe(3)
    expect((metrics.content as any).unreadContacts).toBe(7)
    expect((metrics.analytics as any).unseenAlerts).toBe(2)
    expect((metrics.analytics as any).failedRealtimeDeliveries24h).toBe(5)

    // Verify reservations queried `startTime` (not non-existent `date`)
    const resQuery = capturedQueries.find(
      (q) => q.collection === 'reservations' && q.where?.and?.[0]?.startTime,
    )
    expect(resQuery).toBeDefined()
  })

  it('mints Better Auth session row and signed HttpOnly cookies on Asaas SSO handoff', async () => {
    process.env.BETTER_AUTH_SECRET = 'test_better_auth_secret_32_characters_long'
    const createdSessions: any[] = []

    const mockPayload: any = {
      secret: 'test_payload_secret_32_characters_long',
      create: async ({ collection, data }: any) => {
        if (collection === 'sessions') createdSessions.push(data)
        return { id: 'sess-1', ...data }
      },
    }

    const mockReq: any = new Request('https://shop.example.com/api/multisites/sso/callback', {
      method: 'POST',
    })

    const res = await createAsaasSsoSessionResponse({
      payload: mockPayload,
      req: mockReq,
      user: { id: 'user-42', email: 'admin@agency.com', role: 'admin' },
      targetPath: '/admin/collections/orders',
    })

    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://shop.example.com/admin/collections/orders')
    expect(res.headers.get('Set-Cookie')).toContain('better-auth.session_token=')
    expect(createdSessions).toHaveLength(1)
    expect(createdSessions[0].user).toBe('user-42')
  })

  it('executes Asaas security posture checks including S3_BUCKET_NAME recognition', async () => {
    buildAsaasMultisitesDefaults('agent')
    const openRegCheck = getRegisteredSecurityChecks().find(
      (c) => c.code === 'SEC_OPEN_REG_NO_VERIFY',
    )!
    const storageCheck = getRegisteredSecurityChecks().find(
      (c) => c.code === 'SEC_NO_CLOUD_STORAGE',
    )!

    const mockPayload: any = {
      config: { globals: [{ slug: 'auth-settings' }] },
      findGlobal: async () => ({
        enableRegistration: true,
        requireEmailVerification: false,
        requireUserApproval: false,
      }),
    }

    const finding = await openRegCheck.run({
      payload: mockPayload,
      siteId: 'shop-1',
      versions: { payloadPackages: {}, payloadLockstepMismatches: [], bunyaanPackages: {} },
    })
    expect(finding?.code).toBe('SEC_OPEN_REG_NO_VERIFY')
    expect(finding?.severity).toBe('high')

    ;(process.env as any).NODE_ENV = 'production'
    process.env.S3_BUCKET_NAME = 'asaas-prod-media'
    const storageOk = await storageCheck.run({
      payload: mockPayload,
      siteId: 'shop-1',
      versions: { payloadPackages: {}, payloadLockstepMismatches: [], bunyaanPackages: {} },
    })
    expect(storageOk).toBeNull()
  })

  it('attaches non-blocking hooks to orders, refunds, social-reviews, users, and deletion-logs', () => {
    const cfg: any = {
      collections: [
        { slug: 'orders', hooks: {} },
        { slug: 'refunds', hooks: {} },
        { slug: 'social-reviews', hooks: {} },
        { slug: 'users', hooks: {} },
        { slug: 'deletion-logs', hooks: {} },
      ],
    }
    const wired = attachAsaasMultisitesHooks(cfg)
    const cols = (wired.collections ?? []) as Array<any>
    expect(cols.find((c) => c.slug === 'orders')?.hooks?.afterChange?.length).toBe(1)
    expect(cols.find((c) => c.slug === 'refunds')?.hooks?.afterChange?.length).toBe(1)
    expect(cols.find((c) => c.slug === 'social-reviews')?.hooks?.afterChange?.length).toBe(1)
    expect(cols.find((c) => c.slug === 'users')?.hooks?.afterChange?.length).toBe(1)
    expect(cols.find((c) => c.slug === 'deletion-logs')?.hooks?.afterChange?.length).toBe(1)
  })

  it('wires all 4 security detector bridges non-blockingly and safely no-ops when Multisites is disabled', async () => {
    // 1. No active agent payload -> all helpers silently no-op
    expect(
      notifyMultisitesFailedLogin(null, { email: 'a@b.com', ip: '198.51.100.1' }),
    ).toBe(false)
    expect(
      notifyMultisitesWebhookSignatureFailure(null, { source: 'stripe', ip: '198.51.100.1' }),
    ).toBe(false)
    expect(
      notifyMultisitesRateLimitRejection({ ip: '198.51.100.1', route: '/api/test' }),
    ).toBe(false)
    expect(
      notifyMultisitesCsrfRejection({ ip: '198.51.100.1', origin: 'https://evil.example' }),
    ).toBe(false)

    // 2. Observer hooks in rateLimiter & csrf emit cleanly on rejection
    const rlEvents: Array<{ ip?: string; route?: string }> = []
    const unsubRl = registerRateLimitRejectionObserver((ev) => rlEvents.push(ev))
    const limiter = createRateLimiter('ms-test', { limit: 1, windowMs: 60_000 })
    expect((await limiter.consume('203.0.113.5')).allowed).toBe(true)
    await expect(limiter.consume('203.0.113.5')).rejects.toThrow(/Rate limit exceeded/i)
    expect(rlEvents).toHaveLength(1)
    expect(rlEvents[0]?.ip).toBe('203.0.113.5')
    unsubRl()

    const csrfEvents: Array<{ ip?: string; origin?: string; reason: string }> = []
    const unsubCsrf = registerCsrfRejectionObserver((ev) => csrfEvents.push(ev))
    const handler = csrfProtectedHandler(async () => new Response('ok'))
    const csrfRes = await handler(
      new Request('https://shop.example.com/api/orders', {
        method: 'POST',
        headers: {
          'x-forwarded-for': '203.0.113.9',
          origin: 'https://evil.example',
        },
      }),
    )
    expect(csrfRes.status).toBe(403)
    expect(csrfEvents).toHaveLength(1)
    expect(csrfEvents[0]?.ip).toBe('203.0.113.9')
    expect(csrfEvents[0]?.origin).toBe('https://evil.example')
    unsubCsrf()
  })
})
