import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
  generateSitemap,
  getPagesSitemap,
  resolveSitemapSiteUrl,
} from './sitemap.service'

describe('sitemap.service URL resolution & generation', () => {
  const originalEnv = { ...process.env }
  let tempDir: string
  let cwdSpy: ReturnType<typeof vi.spyOn> | undefined

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SERVER_URL
    delete process.env.PAYLOAD_PUBLIC_SERVER_URL
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL
    delete process.env.VERCEL_URL
    ;(process.env as any).NODE_ENV = 'production'
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asaas-sitemap-test-'))
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(tempDir)
  })

  afterEach(() => {
    cwdSpy?.mockRestore()
    fs.rmSync(tempDir, { recursive: true, force: true })
    process.env = { ...originalEnv }
  })

  it('prefers NEXT_PUBLIC_SERVER_URL over localhost or req headers', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://demo.asaas.dev/'
    const req = { headers: { host: 'localhost:3000' } }

    expect(resolveSitemapSiteUrl(undefined, req)).toBe('https://demo.asaas.dev')
  })

  it('reads NEXT_PUBLIC_SERVER_URL from .env when missing in process.env', () => {
    fs.writeFileSync(
      path.join(tempDir, '.env'),
      'DATABASE_URL=mongodb://localhost/test\nNEXT_PUBLIC_SERVER_URL=https://site-from-dotenv.io/\n',
      'utf8',
    )

    expect(resolveSitemapSiteUrl()).toBe('https://site-from-dotenv.io')
  })

  it('uses NEXT_PUBLIC_SERVER_URL in getPagesSitemap & generateSitemap instead of localhost:3000', async () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://asaas.bunyaan.io'

    const mockPayload: any = {
      config: { custom: {} },
      find: vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'pages') {
          return {
            docs: [
              { slug: 'home', updatedAt: '2026-11-18T15:50:52.722Z' },
              { slug: 'features', updatedAt: '2026-11-18T15:50:52.722Z' },
              { slug: 'admin-features', updatedAt: '2026-11-18T15:50:52.722Z' },
            ],
          }
        }
        return { docs: [] }
      }),
    }

    const pagesItems = await getPagesSitemap({ payload: mockPayload, bypassCache: true })
    expect(pagesItems.some((item) => item.loc === 'https://asaas.bunyaan.io/features')).toBe(true)
    expect(pagesItems.some((item) => item.loc.includes('localhost:3000'))).toBe(false)

    await generateSitemap(mockPayload)
    const xml = fs.readFileSync(path.join(tempDir, 'public', 'sitemap.xml'), 'utf8')
    expect(xml).toContain('<loc>https://asaas.bunyaan.io/features</loc>')
    expect(xml).toContain('<loc>https://asaas.bunyaan.io/admin-features</loc>')
    expect(xml).not.toContain('http://localhost:3000')
  })
})
