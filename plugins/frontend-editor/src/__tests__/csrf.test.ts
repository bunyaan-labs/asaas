import { describe, expect, it } from 'vitest'
import type { PayloadRequest } from 'payload'
import { checkCsrf } from '../utils/csrf'

function makeReq({
  headerToken,
  cookieHeader,
  cookies,
}: {
  headerToken?: string
  cookieHeader?: string
  cookies?: unknown
}): PayloadRequest {
  const headers = new Headers()
  if (headerToken !== undefined) headers.set('x-csrf-token', headerToken)
  if (cookieHeader !== undefined) headers.set('cookie', cookieHeader)

  return {
    headers,
    ...(cookies !== undefined ? { cookies } : {}),
  } as unknown as PayloadRequest
}

describe('checkCsrf', () => {
  it('does not crash when req.cookies is undefined and validates using Cookie header', () => {
    const req = makeReq({
      headerToken: 'secret-token-123',
      cookieHeader: 'session=abc; __Host-csrf-token=secret-token-123',
    })
    expect(checkCsrf(req)).toBe(true)
  })

  it('returns false when req.cookies is undefined and Cookie header lacks CSRF token', () => {
    const req = makeReq({
      headerToken: 'secret-token-123',
      cookieHeader: 'session=abc',
    })
    expect(checkCsrf(req)).toBe(false)
  })

  it('supports Map-like req.cookies.get() returning a string', () => {
    const req = makeReq({
      headerToken: 'map-token',
      cookies: new Map([['__Host-csrf-token', 'map-token']]),
    })
    expect(checkCsrf(req)).toBe(true)
  })

  it('supports Next.js ReadonlyRequestCookies .get() returning { name, value }', () => {
    const req = makeReq({
      headerToken: 'ro-token',
      cookies: {
        get: (name: string) =>
          name === '__Host-csrf-token' ? { name, value: 'ro-token' } : undefined,
      },
    })
    expect(checkCsrf(req)).toBe(true)
  })

  it('supports plain-object req.cookies record', () => {
    const req = makeReq({
      headerToken: 'obj-token',
      cookies: { '__Host-csrf-token': 'obj-token' },
    })
    expect(checkCsrf(req)).toBe(true)
  })

  it('rejects missing headers, empty tokens, mismatched values, and mismatched lengths', () => {
    expect(checkCsrf(makeReq({ cookieHeader: '__Host-csrf-token=abc' }))).toBe(false)
    expect(
      checkCsrf(makeReq({ headerToken: '', cookieHeader: '__Host-csrf-token=' })),
    ).toBe(false)
    expect(
      checkCsrf(makeReq({ headerToken: 'abc', cookieHeader: '__Host-csrf-token=xyz' })),
    ).toBe(false)
    expect(
      checkCsrf(makeReq({ headerToken: 'short', cookieHeader: '__Host-csrf-token=much-longer-token' })),
    ).toBe(false)
  })
})
