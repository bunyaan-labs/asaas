import { describe, expect, it } from 'vitest'
import {
  resolveBetterAuthCookiePrefix,
  resolvePayloadCookiePrefix,
  sanitizeCookiePrefix,
} from '../cookiePrefix'

describe('sanitizeCookiePrefix', () => {
  it('strips invalid characters and returns undefined for empty or whitespace inputs', () => {
    expect(sanitizeCookiePrefix('  better-auth_hub-1  ')).toBe('better-auth_hub-1')
    expect(sanitizeCookiePrefix('ba; domain=evil.com')).toBe('badomainevilcom')
    expect(sanitizeCookiePrefix('')).toBeUndefined()
    expect(sanitizeCookiePrefix('   ')).toBeUndefined()
    expect(sanitizeCookiePrefix('!@#$%')).toBeUndefined()
    expect(sanitizeCookiePrefix(null)).toBeUndefined()
    expect(sanitizeCookiePrefix(undefined)).toBeUndefined()
  })
})

describe('resolveBetterAuthCookiePrefix & resolvePayloadCookiePrefix', () => {
  it('gives explicitPrefix highest precedence over envPrefix, role, and port', () => {
    expect(
      resolveBetterAuthCookiePrefix({
        explicitPrefix: 'custom-ba',
        envPrefix: 'env-ba',
        multisitesRole: 'hub',
        serverUrl: 'http://localhost:3040',
      }),
    ).toBe('custom-ba')

    expect(
      resolvePayloadCookiePrefix({
        explicitPrefix: 'custom-payload',
        envPrefix: 'env-payload',
        multisitesRole: 'hub',
        serverUrl: 'http://localhost:3040',
      }),
    ).toBe('custom-payload')
  })

  it('gives envPrefix precedence over multisitesRole and loopback port', () => {
    expect(
      resolveBetterAuthCookiePrefix({
        envPrefix: 'ba-staging',
        multisitesRole: 'hub',
        serverUrl: 'http://localhost:3040',
      }),
    ).toBe('ba-staging')

    expect(
      resolvePayloadCookiePrefix({
        envPrefix: 'payload-staging',
        multisitesRole: 'agent',
        serverUrl: 'http://localhost:3050',
      }),
    ).toBe('payload-staging')
  })

  it('isolates hub role with dedicated -hub prefixes regardless of URL', () => {
    for (const serverUrl of ['http://localhost:3030', 'http://localhost:3040', 'https://hub.bunyaan.io']) {
      expect(
        resolveBetterAuthCookiePrefix({
          multisitesRole: 'hub',
          serverUrl,
        }),
      ).toBe('better-auth-hub')

      expect(
        resolvePayloadCookiePrefix({
          multisitesRole: 'hub',
          serverUrl,
        }),
      ).toBe('payload-hub')
    }
  })

  it('returns undefined on default spoke localhost:3030 and production domains to preserve defaults', () => {
    for (const serverUrl of [
      'http://localhost:3030',
      'http://127.0.0.1:3030',
      'https://shop.example.com',
      'https://shop.example.com:8443',
      'http://localhost:80',
      'https://localhost:443',
    ]) {
      expect(
        resolveBetterAuthCookiePrefix({
          multisitesRole: 'agent',
          serverUrl,
        }),
      ).toBeUndefined()

      expect(
        resolvePayloadCookiePrefix({
          multisitesRole: 'agent',
          serverUrl,
        }),
      ).toBeUndefined()
    }
  })

  it('scopes non-default loopback ports automatically for multi-spoke local testing', () => {
    expect(
      resolveBetterAuthCookiePrefix({
        multisitesRole: 'agent',
        serverUrl: 'http://localhost:3031',
      }),
    ).toBe('better-auth-3031')
    expect(
      resolvePayloadCookiePrefix({
        multisitesRole: 'agent',
        serverUrl: 'http://localhost:3031',
      }),
    ).toBe('payload-3031')

    expect(
      resolveBetterAuthCookiePrefix({
        serverUrl: 'http://127.0.0.1:3050',
      }),
    ).toBe('better-auth-3050')
    expect(
      resolvePayloadCookiePrefix({
        serverUrl: 'http://127.0.0.1:3050',
      }),
    ).toBe('payload-3050')

    expect(
      resolveBetterAuthCookiePrefix({
        serverUrl: 'http://[::1]:3060',
      }),
    ).toBe('better-auth-3060')
  })
})
