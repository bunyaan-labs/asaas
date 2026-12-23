import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import {
  ADMIN_LOGIN_PASS_COOKIE_NAME,
  ADMIN_LOGIN_PASS_TTL_SECONDS,
  createAdminLoginPassCookieValue,
  getAdminLoginProtectionSecret,
  hasValidAdminLoginPassCookie,
  isAdminLoginOrSignupPath,
  isAdminLoginProtectionEnabled,
  isValidAdminLoginPass,
  readCookieValue,
  verifyAdminLoginPassCookieValue,
} from '../auth/adminLoginProtection'
import { __resetProxyStatusCacheForTests, asaasProxy } from '../proxy'

const redirectMock = vi.fn((url: string) => {
  const err = new Error(`NEXT_REDIRECT:${url}`)
  ;(err as any).digest = `NEXT_REDIRECT;replace;${url};307;`
  throw err
})

const resolveRequestUserMock = vi.fn()
const canAccessAdminMock = vi.fn()

vi.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}))

vi.mock('../auth/endpoints/resolveRequestUser', () => ({
  resolveRequestUser: (...args: any[]) => resolveRequestUserMock(...args),
}))

vi.mock('../auth/roleChecks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../auth/roleChecks')>()
  return {
    ...actual,
    getRoleChecks: () => ({
      ...actual.getRoleChecks(),
      canAccessAdmin: (user: any) => canAccessAdminMock(user),
    }),
  }
})

vi.mock('@/essentials/admin/logo/AdminLogo', () => ({
  AdminLogo: () => null,
}))

vi.mock('@/theme/admin/AdminThemeVariables', () => ({
  AdminThemeVariables: () => null,
}))

vi.mock('../accounts/admin/login/LoginForm', () => ({
  LoginForm: () => null,
}))

vi.mock('../accounts/admin/login/RegisterForm', () => ({
  RegisterForm: () => null,
}))

function createProxyRequest(
  urlOrPath: string,
  options: { method?: string; cookie?: string; forwardedProto?: string } = {},
): NextRequest {
  const headers = new Headers()
  if (options.cookie) {
    headers.set('cookie', options.cookie)
  }
  if (options.forwardedProto) {
    headers.set('x-forwarded-proto', options.forwardedProto)
  }
  const url = urlOrPath.startsWith('http') ? urlOrPath : `http://localhost:3030${urlOrPath}`
  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
  })
}

function createStatusResponse(overrides: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      maintenance: false,
      userRole: 'guest',
      signedIn: false,
      canAccessAdminPanel: false,
      mustResetPassword: false,
      needsTwoFactorSetup: false,
      ...overrides,
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json' },
    },
  )
}

function extractSetCookieValue(response: Response, name: string): string | null {
  const raw = response.headers.get('set-cookie')
  if (!raw) return null
  const match = raw.match(new RegExp(`${name}=([^;]+)`))
  return match ? match[1] : null
}

describe('adminLoginProtection helpers', () => {
  it('treats unset, empty, whitespace, and explicit disable values as disabled', () => {
    for (const env of [
      {},
      { ADMIN_LOGIN_PROTECTION: '' },
      { ADMIN_LOGIN_PROTECTION: '   ' },
      { ADMIN_LOGIN_PROTECTION: 'false' },
      { ADMIN_LOGIN_PROTECTION: 'FALSE' },
      { ADMIN_LOGIN_PROTECTION: '0' },
      { ADMIN_LOGIN_PROTECTION: 'off' },
      { ADMIN_LOGIN_PROTECTION: 'no' },
    ]) {
      expect(isAdminLoginProtectionEnabled(env)).toBe(false)
      expect(getAdminLoginProtectionSecret(env)).toBeNull()
    }
  })

  it('treats any other non-empty value as the trimmed secret passkey', () => {
    expect(isAdminLoginProtectionEnabled({ ADMIN_LOGIN_PROTECTION: 'my-secret' })).toBe(true)
    expect(getAdminLoginProtectionSecret({ ADMIN_LOGIN_PROTECTION: '  my-secret  ' })).toBe(
      'my-secret',
    )
    expect(isValidAdminLoginPass('my-secret', { ADMIN_LOGIN_PROTECTION: '  my-secret  ' })).toBe(
      true,
    )
    expect(isValidAdminLoginPass(' my-secret ', { ADMIN_LOGIN_PROTECTION: 'my-secret' })).toBe(
      false,
    )
    expect(isValidAdminLoginPass('wrong', { ADMIN_LOGIN_PROTECTION: 'my-secret' })).toBe(false)
    expect(isValidAdminLoginPass(['my-secret'], { ADMIN_LOGIN_PROTECTION: 'my-secret' })).toBe(
      false,
    )
    expect(isValidAdminLoginPass('', { ADMIN_LOGIN_PROTECTION: 'my-secret' })).toBe(false)
    expect(isValidAdminLoginPass('true', {})).toBe(false)
  })

  it('creates and verifies short-lived HMAC cookies bound to the secret', async () => {
    const env = { ADMIN_LOGIN_PROTECTION: 'top-secret-key' }
    const now = 1_700_000_000
    const token = await createAdminLoginPassCookieValue(env, now)
    expect(token).toBeTruthy()
    expect(token).not.toContain('top-secret-key')

    expect(await verifyAdminLoginPassCookieValue(token, env, now + 10)).toBe(true)
    expect(
      await hasValidAdminLoginPassCookie(
        `foo=bar; ${ADMIN_LOGIN_PASS_COOKIE_NAME}=${token}`,
        env,
        now + 10,
      ),
    ).toBe(true)
    // Expired
    expect(
      await verifyAdminLoginPassCookieValue(token, env, now + ADMIN_LOGIN_PASS_TTL_SECONDS + 1),
    ).toBe(false)
    // Excessively distant future timestamp
    expect(await verifyAdminLoginPassCookieValue(token, env, now - 120)).toBe(false)
    // Secret rotated
    expect(
      await verifyAdminLoginPassCookieValue(token, { ADMIN_LOGIN_PROTECTION: 'rotated' }, now + 10),
    ).toBe(false)
    // Tampered
    expect(await verifyAdminLoginPassCookieValue(`${token.slice(0, -1)}x`, env, now + 10)).toBe(
      false,
    )
    expect(await verifyAdminLoginPassCookieValue('bad.format.extra', env, now + 10)).toBe(false)
    expect(readCookieValue('a=1; b=two=three', 'b')).toBe('two=three')
  })

  it('matches /admin/login and /admin/create-first-user including trailing slashes and subpaths', () => {
    expect(isAdminLoginOrSignupPath('/admin/login')).toBe(true)
    expect(isAdminLoginOrSignupPath('/admin/login/')).toBe(true)
    expect(isAdminLoginOrSignupPath('/admin/login/verify')).toBe(true)
    expect(isAdminLoginOrSignupPath('/admin/create-first-user')).toBe(true)
    expect(isAdminLoginOrSignupPath('/admin/create-first-user/')).toBe(true)

    expect(isAdminLoginOrSignupPath('/admin')).toBe(false)
    expect(isAdminLoginOrSignupPath('/admin/')).toBe(false)
    expect(isAdminLoginOrSignupPath('/admin/account')).toBe(false)
    expect(isAdminLoginOrSignupPath('/admin/login-help')).toBe(false)
    expect(isAdminLoginOrSignupPath('/login')).toBe(false)
  })
})

describe('asaasProxy ADMIN_LOGIN_PROTECTION', () => {
  const originalFetch = globalThis.fetch
  const originalEnv = process.env.ADMIN_LOGIN_PROTECTION
  const SECRET = 'super-secret-pass'

  beforeEach(() => {
    __resetProxyStatusCacheForTests()
    delete process.env.ADMIN_LOGIN_PROTECTION
    delete process.env.ASAAS_PROXY_STATUS_CACHE_TTL_MS
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    if (originalEnv === undefined) {
      delete process.env.ADMIN_LOGIN_PROTECTION
    } else {
      process.env.ADMIN_LOGIN_PROTECTION = originalEnv
    }
    vi.restoreAllMocks()
  })

  it('allows normal access when ADMIN_LOGIN_PROTECTION is unset or false', async () => {
    const fetchMock = vi.fn(async () => createStatusResponse())
    globalThis.fetch = fetchMock as unknown as typeof fetch

    expect((await asaasProxy(createProxyRequest('/admin'))).status).toBe(200)
    expect((await asaasProxy(createProxyRequest('/admin/login'))).status).toBe(200)
    expect((await asaasProxy(createProxyRequest('/admin/create-first-user'))).status).toBe(200)

    process.env.ADMIN_LOGIN_PROTECTION = 'false'
    expect((await asaasProxy(createProxyRequest('/admin/login'))).status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('redirects guests with no cookie to / on /admin, /admin/login, and /admin/create-first-user', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi.fn(async () => createStatusResponse())
    globalThis.fetch = fetchMock as unknown as typeof fetch

    for (const path of ['/admin', '/admin/login', '/admin/login/', '/admin/create-first-user']) {
      const res = await asaasProxy(createProxyRequest(path))
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toBe('http://localhost:3030/')
      expect(res.headers.get('cache-control')).toBe('no-store')
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('accepts matching ?pass= on /admin, /admin/login, and /admin/create-first-user, sets HttpOnly cookie, and strips pass', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi.fn(async () => createStatusResponse())
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const unlockRes = await asaasProxy(
      createProxyRequest(`/admin?pass=${SECRET}&redirect=%2Fadmin%2Fpages`, {
        forwardedProto: 'https',
      }),
    )
    expect(unlockRes.status).toBe(307)
    expect(unlockRes.headers.get('location')).toBe(
      'http://localhost:3030/admin?redirect=%2Fadmin%2Fpages',
    )
    expect(unlockRes.headers.get('cache-control')).toBe('no-store')

    const setCookie = unlockRes.headers.get('set-cookie') || ''
    expect(setCookie).toContain(`${ADMIN_LOGIN_PASS_COOKIE_NAME}=`)
    expect(setCookie.toLowerCase()).toContain('httponly')
    expect(setCookie.toLowerCase()).toContain('samesite=lax')
    expect(setCookie.toLowerCase()).toContain('secure')
    expect(setCookie).toContain('Path=/admin')
    expect(setCookie).toContain(`Max-Age=${ADMIN_LOGIN_PASS_TTL_SECONDS}`)
    expect(setCookie).not.toContain(SECRET)

    const token = extractSetCookieValue(unlockRes, ADMIN_LOGIN_PASS_COOKIE_NAME)!
    expect(token).toBeTruthy()
    const passCookie = `${ADMIN_LOGIN_PASS_COOKIE_NAME}=${token}`

    // Follow-up requests to /admin/login and /admin/create-first-user succeed with the cookie
    expect((await asaasProxy(createProxyRequest('/admin/login', { cookie: passCookie }))).status).toBe(
      200,
    )
    expect(
      (await asaasProxy(createProxyRequest('/admin/create-first-user', { cookie: passCookie })))
        .status,
    ).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()

    // Direct ?pass= on login and create-first-user also mints cookie & strips ?pass= (no Secure over http)
    for (const target of ['/admin/login', '/admin/create-first-user']) {
      const res = await asaasProxy(createProxyRequest(`${target}?pass=${SECRET}`))
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toBe(`http://localhost:3030${target}`)
      expect((res.headers.get('set-cookie') || '').toLowerCase()).not.toContain('; secure')
    }
  })

  it('rejects wrong, duplicate, or tampered pass values and allows members with valid ?pass= to reach login', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi.fn(async () =>
      createStatusResponse({ signedIn: true, userRole: 'member', canAccessAdminPanel: false }),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    for (const path of [
      '/admin?pass=wrong',
      `/admin/login?pass=${SECRET}&pass=wrong`,
      '/admin/create-first-user?pass=',
    ]) {
      const res = await asaasProxy(createProxyRequest(path))
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toBe('http://localhost:3030/')
      expect(res.headers.get('set-cookie')).toBeNull()
    }

    const tampered = await asaasProxy(
      createProxyRequest('/admin/login', {
        cookie: `${ADMIN_LOGIN_PASS_COOKIE_NAME}=9999999999.${'a'.repeat(64)}`,
      }),
    )
    expect(tampered.status).toBe(307)
    expect(tampered.headers.get('location')).toBe('http://localhost:3030/')

    // Signed-in member can still unlock login page using valid ?pass= to switch accounts
    const memberUnlock = await asaasProxy(
      createProxyRequest(`/admin/login?pass=${SECRET}`, {
        cookie: 'better-auth.session_token=member-tok',
      }),
    )
    expect(memberUnlock.status).toBe(307)
    expect(memberUnlock.headers.get('location')).toBe('http://localhost:3030/admin/login')
    expect(extractSetCookieValue(memberUnlock, ADMIN_LOGIN_PASS_COOKIE_NAME)).toBeTruthy()
  })

  it('redirects signed-in members and stale cookies to / without ?pass=', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: true,
          userRole: 'member',
          canAccessAdminPanel: false,
        }),
      )
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: false,
          userRole: 'guest',
          canAccessAdminPanel: false,
        }),
      )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const memberRes = await asaasProxy(
      createProxyRequest('/admin/login', { cookie: 'better-auth.session_token=member-tok' }),
    )
    expect(memberRes.status).toBe(307)
    expect(memberRes.headers.get('location')).toBe('http://localhost:3030/')
    expect(memberRes.headers.get('cache-control')).toBe('no-store')

    const staleRes = await asaasProxy(
      createProxyRequest('/admin/create-first-user', { cookie: 'better-auth.session_token=stale' }),
    )
    expect(staleRes.status).toBe(307)
    expect(staleRes.headers.get('location')).toBe('http://localhost:3030/')
  })

  it('allows signed-in users who can access the admin panel (admin/editor) without ?pass=', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: true,
          userRole: 'admin',
          isAdmin: true,
          canAccessAdminPanel: true,
        }),
      )
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: true,
          userRole: 'editor',
          isAdmin: false,
          canAccessAdminPanel: true,
        }),
      )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const adminRes = await asaasProxy(
      createProxyRequest('/admin/login', { cookie: 'better-auth.session_token=admin-tok' }),
    )
    const editorRes = await asaasProxy(
      createProxyRequest('/admin/create-first-user', {
        cookie: 'better-auth.session_token=editor-tok',
      }),
    )
    expect(adminRes.status).toBe(200)
    expect(editorRes.status).toBe(200)
    expect(adminRes.headers.get('location')).toBeNull()
    expect(editorRes.headers.get('location')).toBeNull()
  })

  it('fails closed and bypasses cache when status lookup errors or role changes', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: true,
          userRole: 'admin',
          canAccessAdminPanel: true,
        }),
      )
      .mockResolvedValueOnce(
        createStatusResponse({
          signedIn: true,
          userRole: 'member',
          canAccessAdminPanel: false,
        }),
      )
      .mockRejectedValueOnce(new Error('Network down'))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const cookie = 'better-auth.session_token=same-tok'
    expect((await asaasProxy(createProxyRequest('/admin/login', { cookie }))).status).toBe(200)
    expect((await asaasProxy(createProxyRequest('/admin/login', { cookie }))).status).toBe(307)
    expect((await asaasProxy(createProxyRequest('/admin/login', { cookie }))).status).toBe(307)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

describe('LoginView defense-in-depth ADMIN_LOGIN_PROTECTION', () => {
  const originalEnv = process.env.ADMIN_LOGIN_PROTECTION
  const SECRET = 'view-secret-pass'

  beforeEach(() => {
    delete process.env.ADMIN_LOGIN_PROTECTION
    redirectMock.mockClear()
    resolveRequestUserMock.mockReset()
    canAccessAdminMock.mockReset()
  })

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.ADMIN_LOGIN_PROTECTION
    } else {
      process.env.ADMIN_LOGIN_PROTECTION = originalEnv
    }
  })

  it('redirects unauthenticated, wrong-pass, and non-admin users to / when enabled', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const { LoginView } = await import('../accounts/admin/login/LoginView')
    const mockPayload = {
      config: { routes: { admin: '/admin' } },
      find: vi.fn(async () => ({ docs: [] })),
    } as any

    await expect(LoginView({ payload: mockPayload })).rejects.toThrow('NEXT_REDIRECT:/')
    await expect(
      LoginView({ payload: mockPayload, searchParams: { pass: 'wrong' } }),
    ).rejects.toThrow('NEXT_REDIRECT:/')
    await expect(
      LoginView({ payload: mockPayload, searchParams: { pass: [SECRET, 'extra'] } }),
    ).rejects.toThrow('NEXT_REDIRECT:/')

    canAccessAdminMock.mockReturnValue(false)
    await expect(
      LoginView({
        payload: mockPayload,
        initPageResult: { req: { user: { id: '1', role: 'member' } } as any },
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/')
    expect(mockPayload.find).not.toHaveBeenCalled()
  })

  it('allows unauthenticated access with matching searchParams.pass (object or Promise) or valid pass cookie', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    const { LoginView } = await import('../accounts/admin/login/LoginView')
    const mockPayload = {
      config: { routes: { admin: '/admin' } },
      find: vi.fn(async () => ({ docs: [] })),
    } as any

    expect(
      await LoginView({ payload: mockPayload, searchParams: { pass: SECRET } }),
    ).toBeTruthy()
    expect(
      await LoginView({ payload: mockPayload, searchParams: Promise.resolve({ pass: SECRET }) }),
    ).toBeTruthy()

    const cookieVal = await createAdminLoginPassCookieValue()
    expect(
      await LoginView({
        payload: mockPayload,
        initPageResult: {
          req: {
            headers: new Headers({ cookie: `${ADMIN_LOGIN_PASS_COOKIE_NAME}=${cookieVal}` }),
          } as any,
        },
      }),
    ).toBeTruthy()

    expect(redirectMock).not.toHaveBeenCalled()
    expect(mockPayload.find).toHaveBeenCalledTimes(3)
  })

  it('redirects to / if resolveRequestUser throws when enabled', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    resolveRequestUserMock.mockRejectedValueOnce(new Error('DB down'))
    const { LoginView } = await import('../accounts/admin/login/LoginView')
    const mockPayload = {
      config: { routes: { admin: '/admin' } },
      find: vi.fn(async () => ({ docs: [] })),
    } as any

    await expect(
      LoginView({
        payload: mockPayload,
        initPageResult: { req: { headers: new Headers() } as any },
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/')
  })

  it('allows admin-capable Better Auth users via resolveRequestUser', async () => {
    process.env.ADMIN_LOGIN_PROTECTION = SECRET
    resolveRequestUserMock.mockResolvedValueOnce({ id: '2', role: 'editor' })
    canAccessAdminMock.mockReturnValue(true)
    const { LoginView } = await import('../accounts/admin/login/LoginView')
    const mockPayload = {
      config: { routes: { admin: '/admin' } },
      find: vi.fn(async () => ({ docs: [{ id: '2' }] })),
    } as any

    const el = await LoginView({
      payload: mockPayload,
      initPageResult: { req: { headers: new Headers() } as any },
    })
    expect(el).toBeTruthy()
    expect(redirectMock).not.toHaveBeenCalled()
    expect(mockPayload.find).toHaveBeenCalledTimes(1)
  })
})
