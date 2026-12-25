import { describe, expect, it, vi } from 'vitest'
import { makeSignature } from 'better-auth/crypto'
import { createAsaasSsoSessionResponse } from '../asaasSsoSession'

describe('createAsaasSsoSessionResponse', () => {
  it('creates a sessions record with required `user` relationship (string ID) and sets a URL-encoded signed Better Auth cookie', async () => {
    const prevBetterAuthSecret = process.env.BETTER_AUTH_SECRET
    const testSecret = 'test_better_auth_secret_32_characters_min'
    process.env.BETTER_AUTH_SECRET = testSecret

    const createMock = vi.fn(async (args: any) => ({ id: 'sess-1', ...args.data }))
    const payload = {
      create: createMock,
      betterAuth: {
        options: {
          secret: testSecret,
        },
      },
    } as any

    const req = {
      url: 'http://localhost:3030/api/multisites/sso/callback',
      headers: new Headers({
        host: 'localhost:3030',
        'x-forwarded-for': '203.0.113.5, 10.0.0.1',
        'user-agent': 'TestAgent/1.0',
      }),
    } as any

    try {
      const res = await createAsaasSsoSessionResponse({
        payload,
        req,
        user: { id: '6b05921099d5056253c64f5f', email: 'superadmin@agency.com' },
        targetPath: '/admin',
      })

      expect(res.status).toBe(302)
      expect(res.headers.get('location')).toBe('http://localhost:3030/admin')

      expect(createMock).toHaveBeenCalledTimes(1)
      const createArg = createMock.mock.calls[0]?.[0]
      expect(createArg.collection).toBe('sessions')
      expect(createArg.overrideAccess).toBe(true)
      expect(createArg.data.user).toBe('6b05921099d5056253c64f5f')
      expect(createArg.data.userId).toBeUndefined()
      expect(typeof createArg.data.token).toBe('string')
      expect(createArg.data.token.length).toBeGreaterThan(20)
      expect(typeof createArg.data.expiresAt).toBe('string')
      expect(Number.isFinite(Date.parse(createArg.data.expiresAt))).toBe(true)
      expect(createArg.data.ipAddress).toBe('203.0.113.5')
      expect(createArg.data.userAgent).toBe('TestAgent/1.0')

      const setCookies =
        typeof (res.headers as any).getSetCookie === 'function'
          ? ((res.headers as any).getSetCookie() as string[])
          : [res.headers.get('set-cookie') || '']
      expect(setCookies).toHaveLength(3)

      const cookieLine = setCookies[0]
      expect(cookieLine).toContain('better-auth.session_token=')
      expect(cookieLine).toContain('HttpOnly')
      expect(cookieLine).toContain('SameSite=Lax')
      expect(cookieLine).not.toContain('; Secure')
      expect(setCookies[1]).toContain('better-auth.multisites_sso=')
      expect(setCookies[2]).toContain('better-auth.two_factor=;')

      const rawValue = cookieLine.split(';')[0]!.split('=').slice(1).join('=')
      const decoded = decodeURIComponent(rawValue)
      const dotIdx = decoded.indexOf('.')
      expect(dotIdx).toBeGreaterThan(0)
      const tokenPart = decoded.slice(0, dotIdx)
      const sigPart = decoded.slice(dotIdx + 1)
      expect(tokenPart).toBe(createArg.data.token)
      expect(sigPart).toBe(await makeSignature(tokenPart, testSecret))
    } finally {
      if (prevBetterAuthSecret === undefined) {
        delete process.env.BETTER_AUTH_SECRET
      } else {
        process.env.BETTER_AUTH_SECRET = prevBetterAuthSecret
      }
    }
  })

  it('preserves numeric user IDs, custom cookiePrefix, and sets Secure + __Secure- cookies on HTTPS', async () => {
    const customSecret = 'custom_better_auth_secret_32_characters'
    const createMock = vi.fn(async (args: any) => ({ id: 99, ...args.data }))
    const payload = {
      create: createMock,
      betterAuth: {
        options: {
          secret: customSecret,
          advanced: {
            cookiePrefix: 'asaas',
          },
        },
      },
    } as any

    const req = {
      url: 'https://spoke.example.com/api/multisites/sso/callback',
      headers: new Headers({
        host: 'spoke.example.com',
        'x-forwarded-proto': 'https',
      }),
    } as any

    const res = await createAsaasSsoSessionResponse({
      payload,
      req,
      user: { id: 42, email: 'superadmin@agency.com' },
      targetPath: '/admin/collections/orders',
    })

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://spoke.example.com/admin/collections/orders')

    const createArg = createMock.mock.calls[0]?.[0]
    expect(createArg.data.user).toBe(42)
    expect(typeof createArg.data.user).toBe('number')
    expect(createArg.data.userId).toBeUndefined()

    const setCookies =
      typeof (res.headers as any).getSetCookie === 'function'
        ? ((res.headers as any).getSetCookie() as string[])
        : [res.headers.get('set-cookie') || '']
    expect(setCookies).toHaveLength(6)
    expect(setCookies[0]).toContain('asaas.session_token=')
    expect(setCookies[0]).toContain('; Secure')
    expect(setCookies[1]).toContain('__Secure-asaas.session_token=')
    expect(setCookies[1]).toContain('; Secure')
    expect(setCookies[2]).toContain('asaas.multisites_sso=')
    expect(setCookies[3]).toContain('__Secure-asaas.multisites_sso=')
    expect(setCookies[4]).toContain('asaas.two_factor=;')
    expect(setCookies[5]).toContain('__Secure-asaas.two_factor=;')

    const rawValue = setCookies[0]!.split(';')[0]!.split('=').slice(1).join('=')
    const decoded = decodeURIComponent(rawValue)
    const dotIdx = decoded.indexOf('.')
    const tokenPart = decoded.slice(0, dotIdx)
    const sigPart = decoded.slice(dotIdx + 1)
    expect(sigPart).toBe(await makeSignature(tokenPart, customSecret))
  })
})
