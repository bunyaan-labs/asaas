import { describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'
import { inlineMoveBlockEndpoint } from '../endpoints/inlineMoveBlock'

function createMockRequest({
  user = { id: 'admin-1', roles: ['admin'] },
  body,
  cookie = '',
  pageDoc,
}: {
  user?: { id: string; roles: string[] } | null
  body?: unknown
  cookie?: string
  pageDoc?: Record<string, unknown> | null
}) {
  const findByID = vi.fn(async () => pageDoc)
  const update = vi.fn(async (args: Record<string, unknown>) => args.data)

  const req = {
    user,
    headers: new Headers(cookie ? { cookie } : {}),
    context: {},
    json: body !== undefined ? async () => body : undefined,
    payload: {
      findByID,
      update,
      logger: { error: vi.fn() },
      config: {
        localization: { defaultLocale: 'en', locales: ['en', 'ar'] },
        collections: [
          {
            slug: 'pages',
            versions: { drafts: true },
            fields: [
              { name: 'slug', type: 'text', localized: false },
              { name: 'layout', type: 'blocks', blocks: [] },
            ],
          },
        ],
        custom: {
          frontendEditor: {
            collections: { pages: 'pages', media: 'media' },
            fields: { layout: 'layout' },
            roleChecks: {
              isAdmin: (u: { roles?: string[] } | null) => Boolean(u?.roles?.includes('admin')),
              isEditor: (u: { roles?: string[] } | null) => Boolean(u?.roles?.includes('editor')),
            },
            csrfProtection: false,
            sanitizeMode: 'stripHtml',
          },
        },
      },
    },
  } as unknown as PayloadRequest

  return { req, findByID, update }
}

describe('inlineMoveBlock endpoint — authentication & authorization', () => {
  it('returns 401 when no user is authenticated', async () => {
    const { req } = createMockRequest({
      user: null,
      body: { pageId: 'page-1', blockId: 'blk-1', direction: 'up' },
      pageDoc: { id: 'page-1', layout: [{ id: 'blk-1' }] },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data.error).toBe('Unauthorized')
  })

  it('returns 403 when user role is not in allowed roles', async () => {
    const { req } = createMockRequest({
      user: { id: 'visitor-1', roles: ['subscriber'] },
      body: { pageId: 'page-1', blockId: 'blk-1', direction: 'up' },
      pageDoc: { id: 'page-1', layout: [{ id: 'blk-1' }, { id: 'blk-2' }] },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toBe('Forbidden')
  })
})

describe('inlineMoveBlock endpoint — body validation', () => {
  it('returns 400 for missing pageId', async () => {
    const { req } = createMockRequest({
      body: { blockId: 'blk-1', direction: 'up' },
      pageDoc: null,
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe('pageId must be a non-empty string')
  })

  it('returns 400 for missing blockId', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', direction: 'up' },
      pageDoc: null,
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe('blockId must be a non-empty string')
  })

  it('returns 400 for invalid direction', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-1', direction: 'left' },
      pageDoc: null,
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("direction must be 'up' or 'down'")
  })

  it('returns 400 for missing direction', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-1' },
      pageDoc: null,
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("direction must be 'up' or 'down'")
  })
})

describe('inlineMoveBlock endpoint — invalid move validation', () => {
  it('returns 400 when moving the first block up', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-first', direction: 'up' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        layout: [
          { id: 'blk-first', blockType: 'hero' },
          { id: 'blk-second', blockType: 'cta' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe('Cannot move the first block up')
  })

  it('returns 400 when moving the last block down', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-last', direction: 'down' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        layout: [
          { id: 'blk-first', blockType: 'hero' },
          { id: 'blk-last', blockType: 'cta' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe('Cannot move the last block down')
  })
})

describe('inlineMoveBlock endpoint — successful moves', () => {
  it('swaps blocks correctly when moving up', async () => {
    const { req, update } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-second', direction: 'up', locale: 'en' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        publishedAt: '2026-01-01T00:00:00.000Z',
        layout: [
          { id: 'blk-first', blockType: 'hero', title: 'Hero' },
          { id: 'blk-second', blockType: 'cta', title: 'CTA' },
          { id: 'blk-third', blockType: 'faq', title: 'FAQ' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.newIndex).toBe(0)
    expect(data.message).toBe('Block moved up successfully')

    expect(update).toHaveBeenCalledTimes(1)
    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    const updatedLayout = (updateArgs.data as { layout: unknown[] }).layout

    // After moving blk-second up: [blk-second, blk-first, blk-third]
    expect(updatedLayout).toEqual([
      { id: 'blk-second', blockType: 'cta', title: 'CTA' },
      { id: 'blk-first', blockType: 'hero', title: 'Hero' },
      { id: 'blk-third', blockType: 'faq', title: 'FAQ' },
    ])
  })

  it('swaps blocks correctly when moving down', async () => {
    const { req, update } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-first', direction: 'down', locale: 'en' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        publishedAt: '2026-01-01T00:00:00.000Z',
        layout: [
          { id: 'blk-first', blockType: 'hero', title: 'Hero' },
          { id: 'blk-second', blockType: 'cta', title: 'CTA' },
          { id: 'blk-third', blockType: 'faq', title: 'FAQ' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.success).toBe(true)
    expect(data.newIndex).toBe(1)
    expect(data.message).toBe('Block moved down successfully')

    expect(update).toHaveBeenCalledTimes(1)
    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    const updatedLayout = (updateArgs.data as { layout: unknown[] }).layout

    // After moving blk-first down: [blk-second, blk-first, blk-third]
    expect(updatedLayout).toEqual([
      { id: 'blk-second', blockType: 'cta', title: 'CTA' },
      { id: 'blk-first', blockType: 'hero', title: 'Hero' },
      { id: 'blk-third', blockType: 'faq', title: 'FAQ' },
    ])
  })

  it('preserves _status, slug, and publishedAt on published pages', async () => {
    const { req, update } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-second', direction: 'up', locale: 'en' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        publishedAt: '2026-05-20T10:00:00.000Z',
        layout: [
          { id: 'blk-first', blockType: 'hero' },
          { id: 'blk-second', blockType: 'cta' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(200)

    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    expect(updateArgs.draft).toBe(false)
    expect((updateArgs.data as Record<string, unknown>)._status).toBe('published')
    expect((updateArgs.data as Record<string, unknown>).slug).toBe('home')
    expect((updateArgs.data as Record<string, unknown>).publishedAt).toBe('2026-05-20T10:00:00.000Z')
  })

  it('keeps draft: true when editing a draft page', async () => {
    const { req, update } = createMockRequest({
      body: { pageId: 'page-draft', blockId: 'blk-second', direction: 'up', locale: 'ar' },
      pageDoc: {
        id: 'page-draft',
        slug: 'draft-page',
        _status: 'draft',
        layout: [
          { id: 'blk-first', blockType: 'hero' },
          { id: 'blk-second', blockType: 'cta' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(200)

    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    expect(updateArgs.draft).toBe(true)
    expect(updateArgs.locale).toBe('ar')
    expect((updateArgs.data as Record<string, unknown>)._status).toBe('draft')
  })
})

describe('inlineMoveBlock endpoint — edge cases', () => {
  it('returns 404 when page not found', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'nonexistent', blockId: 'blk-1', direction: 'up' },
      pageDoc: null,
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.error).toBe('Page not found')
  })

  it('returns 404 when block not found in layout', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'nonexistent-block', direction: 'up' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        layout: [
          { id: 'blk-first', blockType: 'hero' },
          { id: 'blk-second', blockType: 'cta' },
        ],
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.error).toContain('not found in page layout')
  })

  it('returns 404 when page has no layout field', async () => {
    const { req } = createMockRequest({
      body: { pageId: 'page-1', blockId: 'blk-1', direction: 'up' },
      pageDoc: {
        id: 'page-1',
        slug: 'home',
        _status: 'published',
        // No layout field
      },
    })

    const res = await inlineMoveBlockEndpoint.handler(req)
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.error).toContain("has no 'layout' field")
  })
})
