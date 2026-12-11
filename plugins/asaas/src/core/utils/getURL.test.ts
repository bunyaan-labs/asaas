import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { getRequestOrigin, getServerSideURL, resolveActiveServerUrl } from './getURL'

describe('getURL utilities', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SERVER_URL
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    delete process.env.VERCEL_URL
    ;(process.env as any).NODE_ENV = 'development'
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  describe('getRequestOrigin', () => {
    it('returns empty string if req is undefined or null', () => {
      expect(getRequestOrigin(undefined)).toBe('')
      expect(getRequestOrigin(null)).toBe('')
    })

    it('extracts origin from Headers instance', () => {
      const headers = new Headers({
        'x-forwarded-host': 'example.com',
        'x-forwarded-proto': 'https',
      })
      expect(getRequestOrigin({ headers })).toBe('https://example.com')
      expect(getRequestOrigin(headers)).toBe('https://example.com')
    })

    it('handles multiple forwarded proxy hosts by picking the first', () => {
      const headers = new Headers({
        'x-forwarded-host': 'origin.domain.com, proxy1.net, proxy2.net',
        'x-forwarded-proto': 'https',
      })
      expect(getRequestOrigin({ headers })).toBe('https://origin.domain.com')
    })

    it('defaults to https for non-localhost host headers', () => {
      const req = {
        headers: {
          host: 'production-app.io',
        },
      }
      expect(getRequestOrigin(req)).toBe('https://production-app.io')
    })

    it('preserves http for localhost', () => {
      const req = {
        headers: {
          host: 'localhost:3000',
        },
      }
      expect(getRequestOrigin(req)).toBe('http://localhost:3000')
    })
  })

  describe('getServerSideURL', () => {
    it('resolves request origin if req is provided', () => {
      const req = {
        headers: {
          host: 'api.mysite.com',
        },
      }
      expect(getServerSideURL(req)).toBe('https://api.mysite.com')
    })

    it('uses NEXT_PUBLIC_SERVER_URL in development', () => {
      process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
      expect(getServerSideURL()).toBe('http://localhost:3030')
    })

    it('ignores localhost in production when Vercel environment is available', () => {
      ;(process.env as any).NODE_ENV = 'production'
      process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
      process.env.VERCEL_PROJECT_PRODUCTION_URL = 'myproject.vercel.app'

      expect(getServerSideURL()).toBe('https://myproject.vercel.app')
    })

    it('keeps NEXT_PUBLIC_SERVER_URL in production when no Vercel host is set', () => {
      ;(process.env as any).NODE_ENV = 'production'
      process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030/'

      expect(getServerSideURL()).toBe('http://localhost:3030')
    })

    it('uses custom NEXT_PUBLIC_SERVER_URL in production', () => {
      ;(process.env as any).NODE_ENV = 'production'
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://asaas.bunyaan.io/'

      expect(getServerSideURL()).toBe('https://asaas.bunyaan.io')
    })
  })

  describe('resolveActiveServerUrl', () => {
    it('prioritizes explicit req origin over fallback', async () => {
      const req = {
        headers: {
          'x-forwarded-host': 'live-store.org',
          'x-forwarded-proto': 'https',
        },
      }
      const url = await resolveActiveServerUrl(req)
      expect(url).toBe('https://live-store.org')
    })

    it('falls back safely when no req or headers are present', async () => {
      process.env.NEXT_PUBLIC_SERVER_URL = 'https://mysite.com/'
      const url = await resolveActiveServerUrl()
      expect(url).toBe('https://mysite.com')
    })
  })
})

