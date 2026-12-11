import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { generatePreviewPath } from './generatePreviewPath'
import { getRequestOrigin, getServerSideURL } from './getURL'

describe('generatePreviewPath', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    process.env.PREVIEW_SECRET = 'test-preview-secret-123'
    delete process.env.NEXT_PUBLIC_SERVER_URL
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it('returns null if slug is undefined or null', async () => {
    expect(await generatePreviewPath({ collection: 'pages', slug: undefined })).toBeNull()
    expect(await generatePreviewPath({ collection: 'pages', slug: null })).toBeNull()
  })

  it('generates path "/" for pages collection when slug is "home" or empty string', async () => {
    const homeUrl = await generatePreviewPath({ collection: 'pages', slug: 'home' })
    expect(homeUrl).toContain('collection=pages')
    expect(homeUrl).toContain('slug=home')
    expect(homeUrl).toContain('path=%2F')
    expect(homeUrl).toContain('previewSecret=test-preview-secret-123')

    const emptyUrl = await generatePreviewPath({ collection: 'pages', slug: '' })
    expect(emptyUrl).toContain('path=%2F')
  })

  it('generates correct path for custom page slugs', async () => {
    const url = await generatePreviewPath({ collection: 'pages', slug: 'about-us' })
    expect(url).toContain('collection=pages')
    expect(url).toContain('slug=about-us')
    expect(url).toContain('path=%2Fabout-us')
  })

  it('generates correct path for posts collection', async () => {
    const url = await generatePreviewPath({ collection: 'posts', slug: 'my-first-post' })
    expect(url).toContain('collection=posts')
    expect(url).toContain('slug=my-first-post')
    expect(url).toContain('path=%2Fposts%2Fmy-first-post')
  })

  it('generates correct path for services collection', async () => {
    const url = await generatePreviewPath({ collection: 'services', slug: 'consultation-session' })
    expect(url).toContain('collection=services')
    expect(url).toContain('slug=consultation-session')
    expect(url).toContain('path=%2Fservices%2Fconsultation-session')
  })

  it('generates dynamic paths from website settings global', async () => {
    const mockReq = {
      payload: {
        findGlobal: async ({ slug }: { slug: string }) => {
          if (slug === 'settings') {
            return {
              productsSlug: 'shop',
              servicesSlug: 'appointments',
              postsSlug: 'articles',
            }
          }
          return null
        },
      },
    }

    const serviceUrl = await generatePreviewPath({
      collection: 'services',
      slug: 'haircut',
      req: mockReq as any,
    })
    expect(serviceUrl).toContain('collection=services')
    expect(serviceUrl).toContain('path=%2Fappointments%2Fhaircut')

    const productUrl = await generatePreviewPath({
      collection: 'products',
      slug: 't-shirt',
      req: mockReq as any,
    })
    expect(productUrl).toContain('collection=products')
    expect(productUrl).toContain('path=%2Fshop%2Ft-shirt')

    const postUrl = await generatePreviewPath({
      collection: 'posts',
      slug: 'latest-news',
      req: mockReq as any,
    })
    expect(postUrl).toContain('collection=posts')
    expect(postUrl).toContain('path=%2Farticles%2Flatest-news')
  })

  it('encodes special characters and non-Latin slugs', async () => {
    const url = await generatePreviewPath({ collection: 'pages', slug: 'خدماتنا المميزة' })
    expect(url).toBeDefined()
    expect(url).toContain('collection=pages')
    expect(url).toContain('previewSecret=test-preview-secret-123')
  })

  it('handles localized slug objects gracefully', async () => {
    const url = await generatePreviewPath({
      collection: 'pages',
      slug: { en: 'contact', ar: 'اتصل-بنا' } as any,
    })
    expect(url).toContain('slug=contact')
    expect(url).toContain('path=%2Fcontact')
  })

  it('uses dynamic host from req.headers (Headers instance) instead of hardcoded localhost', async () => {
    const mockHeaders = new Headers({
      'x-forwarded-host': 'my-custom-domain.com',
      'x-forwarded-proto': 'https',
    })
    const mockReq = { headers: mockHeaders }

    const url = await generatePreviewPath({
      collection: 'pages',
      slug: 'services',
      req: mockReq as any,
    })

    expect(url).toContain('https://my-custom-domain.com/api/preview?')
    expect(url).not.toContain('localhost')
  })

  it('uses dynamic host from req with plain object headers and host header', async () => {
    const mockReq = {
      headers: {
        host: 'client-production.app',
      },
    }

    const url = await generatePreviewPath({
      collection: 'pages',
      slug: 'pricing',
      req: mockReq as any,
    })

    expect(url).toContain('https://client-production.app/api/preview?')
  })

  it('preserves localhost protocol for local development requests', async () => {
    const mockReq = {
      headers: {
        host: 'localhost:3030',
      },
    }

    const url = await generatePreviewPath({
      collection: 'pages',
      slug: 'team',
      req: mockReq as any,
    })

    expect(url).toContain('http://localhost:3030/api/preview?')
  })
})

describe('getRequestOrigin & getServerSideURL', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it('extracts origin accurately from forwarded headers', () => {
    const headers = new Headers({
      'x-forwarded-host': 'production-site.org',
      'x-forwarded-proto': 'https',
    })
    expect(getRequestOrigin({ headers })).toBe('https://production-site.org')
  })

  it('infers http for localhost headers', () => {
    const headers = new Headers({
      host: 'localhost:8080',
    })
    expect(getRequestOrigin({ headers })).toBe('http://localhost:8080')
  })

  it('getServerSideURL with req prioritizes incoming request headers', () => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
    const headers = new Headers({
      'x-forwarded-host': 'deployed-site.com',
      'x-forwarded-proto': 'https',
    })
    expect(getServerSideURL({ headers })).toBe('https://deployed-site.com')
  })

  it('getServerSideURL without req uses NEXT_PUBLIC_SERVER_URL in dev', () => {
    ;(process.env as any).NODE_ENV = 'development'
    process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
    expect(getServerSideURL()).toBe('http://localhost:3030')
  })

  it('getServerSideURL avoids localhost in production if VERCEL_PROJECT_PRODUCTION_URL is set', () => {
    ;(process.env as any).NODE_ENV = 'production'
    process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3030'
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'my-vercel-prod.vercel.app'
    expect(getServerSideURL()).toBe('https://my-vercel-prod.vercel.app')
  })
})
