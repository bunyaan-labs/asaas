import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { __resetProxyStatusCacheForTests, asaasProxy } from '../proxy'

function createProxyRequest(
  path: string,
  options: { method?: string; cookie?: string } = {},
): NextRequest {
  const headers = new Headers()
  if (options.cookie) {
    headers.set('cookie', options.cookie)
  }
  return new NextRequest(`http://localhost:3030${path}`, {
    method: options.method ?? 'GET',
    headers,
  })
}

function createStatusFetchMock(overrides: Record<string, unknown> = {}) {
  return vi.fn(async () => {
    return new Response(
      JSON.stringify({
        maintenance: false,
        userRole: 'member',
        signedIn: true,
        mustResetPassword: false,
        needsTwoFactorSetup: false,
        ...overrides,
      }),
      {
        status: 200,
        headers: { 'content-type': 'application/json' },
      },
    )
  })
}

describe('asaasProxy /api/maintenance-status caching & bypass rules', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    __resetProxyStatusCacheForTests()
    delete process.env.ASAAS_PROXY_STATUS_CACHE_TTL_MS
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('deduplicates concurrent status checks and hits TTL cache for subsequent same-session requests', async () => {
    let resolveDeferred!: () => void
    const gate = new Promise<void>((resolve) => {
      resolveDeferred = resolve
    })

    const fetchMock = vi.fn(async () => {
      await gate
      return new Response(
        JSON.stringify({
          maintenance: false,
          userRole: 'member',
          signedIn: true,
          mustResetPassword: false,
          needsTwoFactorSetup: false,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const cookie = 'better-auth.session_token=session-alpha'
    const p1 = asaasProxy(createProxyRequest('/', { method: 'POST', cookie }))
    const p2 = asaasProxy(createProxyRequest('/services', { method: 'GET', cookie }))

    resolveDeferred()
    const [r1, r2] = await Promise.all([p1, p2])

    expect(r1.status).toBe(200)
    expect(r2.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Subsequent Server Action within TTL reuses cached status
    const r3 = await asaasProxy(createProxyRequest('/', { method: 'POST', cookie }))
    expect(r3.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('isolates cache keys per session and bypasses cache on auth-transition paths', async () => {
    const fetchMock = createStatusFetchMock()
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await asaasProxy(
      createProxyRequest('/', { cookie: 'better-auth.session_token=session-one' }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Different session cookie triggers its own fetch
    await asaasProxy(
      createProxyRequest('/', { cookie: 'better-auth.session_token=session-two' }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // Same session hits cache again
    await asaasProxy(
      createProxyRequest('/products', { cookie: 'better-auth.session_token=session-two' }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // Auth-transition route clears/bypasses cache for that session
    await asaasProxy(
      createProxyRequest('/two-factor/setup', {
        cookie: 'better-auth.session_token=session-two',
      }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(3)

    await asaasProxy(
      createProxyRequest('/password-reset', {
        cookie: 'better-auth.session_token=session-two',
      }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('skips /api/maintenance-status on /api/ws/auth and public readonly social/media GET requests', async () => {
    const fetchMock = createStatusFetchMock()
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const cookie = 'better-auth.session_token=session-alpha'

    const wsRes = await asaasProxy(
      createProxyRequest('/api/ws/auth', { method: 'POST', cookie }),
    )
    const socialRes = await asaasProxy(
      createProxyRequest('/api/social/status?collection=services&id=123', {
        method: 'GET',
        cookie,
      }),
    )
    const mediaRes = await asaasProxy(
      createProxyRequest('/api/page-media/file/logo.png', { method: 'GET', cookie }),
    )

    expect(wsRes.status).toBe(200)
    expect(socialRes.status).toBe(200)
    expect(mediaRes.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
