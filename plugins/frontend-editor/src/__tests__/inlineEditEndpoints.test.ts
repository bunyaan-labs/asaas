import { describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'
import { inlineEditEndpoint } from '../endpoints/inlineEdit'
import {
  inlineEditImageEndpoint,
  inlineEditImageListEndpoint,
} from '../endpoints/inlineEditImage'
import { resolveInlineEditTargetLocale } from '../utils/inlineEditPage'

function createMockRequest({
  user = { id: 'admin-1', roles: ['admin'] },
  body,
  formData,
  cookie = '',
  pageDoc,
}: {
  user?: { id: string; roles: string[] } | null
  body?: unknown
  formData?: FormData
  cookie?: string
  pageDoc?: Record<string, unknown> | null
}) {
  const findByID = vi.fn(async (_args?: { collection?: string; id?: string }) => pageDoc)
  const update = vi.fn(async (args: Record<string, unknown>) => args.data)
  const create = vi.fn(async () => ({
    id: 'media-1',
    url: '/api/page-media/file/uploaded.png',
    alt: 'Uploaded image',
    filename: 'uploaded.png',
  }))

  const req = {
    user,
    headers: new Headers(cookie ? { cookie } : {}),
    context: {},
    json: body !== undefined ? async () => body : undefined,
    formData: formData !== undefined ? async () => formData : undefined,
    payload: {
      findByID,
      update,
      create,
      logger: { error: vi.fn() },
      collections: {
        'page-media': {},
        media: {},
      },
      config: {
        localization: { defaultLocale: 'en', locales: ['en', 'ar'] },
        collections: [
          {
            slug: 'pages',
            versions: { drafts: true },
            fields: [
              { name: 'slug', type: 'text', localized: false },
              {
                name: 'layout',
                type: 'blocks',
                blocks: [
                  {
                    slug: 'heroSplit',
                    fields: [
                      { name: 'title', type: 'text', localized: true },
                      {
                        name: 'mockupImage',
                        type: 'group',
                        fields: [
                          { name: 'image', type: 'upload', relationTo: 'page-media' },
                          { name: 'fit', type: 'select' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        custom: {
          frontendEditor: {
            collections: { pages: 'pages', media: 'page-media' },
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

  return { req, findByID, update, create }
}

describe('inlineEdit & inlineEditImage endpoints — publication & slug preservation', () => {
  it('resolves locale from explicit arg, cookies, or Payload defaultLocale', () => {
    const { req: reqArCookie } = createMockRequest({ cookie: 'NEXT_LOCALE=ar-SA' })
    expect(resolveInlineEditTargetLocale(reqArCookie, 'en')).toBe('en')
    expect(resolveInlineEditTargetLocale(reqArCookie, undefined)).toBe('ar')

    const { req: reqDefault } = createMockRequest({})
    expect(resolveInlineEditTargetLocale(reqDefault, '')).toBe('en')
  })

  it('explicitly preserves _status: "published", slug, publishedAt, and inline-edit context on text save', async () => {
    const { req, update } = createMockRequest({
      body: {
        pageId: 'page-home',
        blockId: 'blk-1',
        field: 'title',
        value: 'Updated Headline',
        locale: 'en',
      },
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        publishedAt: '2026-11-20T10:00:00.000Z',
        layout: [
          {
            id: 'blk-1',
            blockType: 'heroSplit',
            title: 'Old Headline',
          },
        ],
      },
    })

    const res = await inlineEditEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(update).toHaveBeenCalledTimes(1)

    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    expect(updateArgs.draft).toBe(false)
    expect(updateArgs.context).toEqual(
      expect.objectContaining({
        inlineEdit: true,
        skipGenerateSlug: true,
      }),
    )
    expect(updateArgs.data).toEqual({
      layout: [{ id: 'blk-1', blockType: 'heroSplit', title: 'Updated Headline' }],
      _status: 'published',
      slug: 'home',
      publishedAt: '2026-11-20T10:00:00.000Z',
    })
  })

  it('keeps draft: true and _status: "draft" when editing an unpublished draft page', async () => {
    const { req, update } = createMockRequest({
      body: {
        pageId: 'page-draft',
        blockId: 'blk-1',
        field: 'title',
        value: 'Draft Edit',
        locale: 'ar',
      },
      pageDoc: {
        id: 'page-draft',
        slug: 'draft-page',
        _status: 'draft',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', title: 'Old Draft' }],
      },
    })

    const res = await inlineEditEndpoint.handler(req)
    expect(res.status).toBe(200)

    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    expect(updateArgs.draft).toBe(true)
    expect(updateArgs.locale).toBe('ar')
    expect(updateArgs.data).toEqual({
      layout: [{ id: 'blk-1', blockType: 'heroSplit', title: 'Draft Edit' }],
      _status: 'draft',
    })
  })

  it('explicitly preserves _status: "published" and slug on inline image upload', async () => {
    const form = new FormData()
    form.append('file', new File(['img-bytes'], 'hero.png', { type: 'image/png' }))
    form.append('pageId', 'page-home')
    form.append('blockId', 'blk-1')
    form.append('field', 'mockupImage')
    form.append('fitField', 'mockupImage.fit')
    form.append('fitValue', 'contain')
    form.append('locale', 'en')

    const { req, update } = createMockRequest({
      formData: form,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        publishedAt: '2026-11-20T10:00:00.000Z',
        layout: [
          {
            id: 'blk-1',
            blockType: 'heroSplit',
            mockupImage: { image: null, fit: 'cover' },
          },
        ],
      },
    })

    const res = await inlineEditImageEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(update).toHaveBeenCalledTimes(1)

    const updateArgs = update.mock.calls[0]![0] as Record<string, unknown>
    expect(updateArgs.draft).toBe(false)
    expect(updateArgs.context).toEqual(
      expect.objectContaining({
        inlineEdit: true,
        skipGenerateSlug: true,
      }),
    )
    expect(updateArgs.data).toEqual({
      layout: [
        {
          id: 'blk-1',
          blockType: 'heroSplit',
          mockupImage: { image: 'media-1', fit: 'contain' },
        },
      ],
      _status: 'published',
      slug: 'home',
      publishedAt: '2026-11-20T10:00:00.000Z',
    })
  })
})

describe('inlineEdit & inlineEditImage security validations', () => {
  it('rejects oversized image files before buffering (413)', async () => {
    const form = new FormData()
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    })
    form.append('file', oversized)
    form.append('pageId', 'page-home')
    form.append('blockId', 'blk-1')
    form.append('field', 'mockupImage')

    const { req, create } = createMockRequest({
      formData: form,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })

    const res = await inlineEditImageEndpoint.handler(req)
    expect(res.status).toBe(413)
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects SVG and non-image MIME types (400)', async () => {
    for (const mime of ['image/svg+xml', 'text/html', 'application/javascript']) {
      const form = new FormData()
      form.append('file', new File(['<svg onload=alert(1)/>'], 'evil.svg', { type: mime }))
      form.append('pageId', 'page-home')
      form.append('blockId', 'blk-1')
      form.append('field', 'mockupImage')

      const { req, create } = createMockRequest({
        formData: form,
        pageDoc: {
          id: 'page-home',
          slug: 'home',
          _status: 'published',
          layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
        },
      })

      const res = await inlineEditImageEndpoint.handler(req)
      expect(res.status).toBe(400)
      expect(create).not.toHaveBeenCalled()
    }
  })

  it('rejects non-upload collection overrides (400)', async () => {
    const form = new FormData()
    form.append('file', new File(['img-bytes'], 'hero.png', { type: 'image/png' }))
    form.append('pageId', 'page-home')
    form.append('blockId', 'blk-1')
    form.append('field', 'mockupImage')
    form.append('collection', 'pages')

    const { req, create } = createMockRequest({
      formData: form,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })
    ;(req.payload as any).collections.pages = { config: { slug: 'pages' } }

    const res = await inlineEditImageEndpoint.handler(req)
    expect(res.status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('blocks variantField / fitField bypass of allowedFields and invalid fitValue', async () => {
    const formBypass = new FormData()
    formBypass.append('file', new File(['img-bytes'], 'hero.png', { type: 'image/png' }))
    formBypass.append('pageId', 'page-home')
    formBypass.append('blockId', 'blk-1')
    formBypass.append('field', 'mockupImage')
    formBypass.append('variantField', 'title')
    formBypass.append('variantValue', 'Hacked')

    const { req: reqBypass } = createMockRequest({
      formData: formBypass,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })
    ;(reqBypass.payload.config.custom as any).frontendEditor.allowedFields = ['mockupImage.image']

    const resBypass = await inlineEditImageEndpoint.handler(reqBypass)
    expect(resBypass.status).toBe(403)

    const formBadFit = new FormData()
    formBadFit.append('file', new File(['img-bytes'], 'hero.png', { type: 'image/png' }))
    formBadFit.append('pageId', 'page-home')
    formBadFit.append('blockId', 'blk-1')
    formBadFit.append('field', 'mockupImage')
    formBadFit.append('fitField', 'mockupImage.fit')
    formBadFit.append('fitValue', 'invalid-fit')

    const { req: reqBadFit } = createMockRequest({
      formData: formBadFit,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })

    const resBadFit = await inlineEditImageEndpoint.handler(reqBadFit)
    expect(resBadFit.status).toBe(400)
  })

  it('enforces csrfProtection using Cookie header without req.cookies object and sanitizes alt', async () => {
    const { req, update } = createMockRequest({
      body: {
        pageId: 'page-home',
        blockId: 'blk-1',
        field: 'title',
        value: 'New Title',
        locale: 'en',
      },
      cookie: '__Host-csrf-token=tok-123',
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', title: 'Old Title' }],
      },
    })
    ;(req.payload.config.custom as any).frontendEditor.csrfProtection = true

    // Missing header -> 403 (must not crash on undefined req.cookies)
    const missingRes = await inlineEditEndpoint.handler(req)
    expect(missingRes.status).toBe(403)
    expect(update).not.toHaveBeenCalled()

    // Matching header -> 200
    req.headers.set('x-csrf-token', 'tok-123')
    const okRes = await inlineEditEndpoint.handler(req)
    expect(okRes.status).toBe(200)
    expect(okRes.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(okRes.headers.get('Cache-Control')).toBe('no-store')

    // Alt text sanitization
    const form = new FormData()
    form.append('file', new File(['img-bytes'], 'hero.png', { type: 'image/png' }))
    form.append('pageId', 'page-home')
    form.append('blockId', 'blk-1')
    form.append('field', 'mockupImage')
    form.append('alt', '<script>xss()</script>Clean Alt')
    const { req: imgReq, create } = createMockRequest({
      formData: form,
      cookie: '__Host-csrf-token=tok-123',
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })
    const imgRes = await inlineEditImageEndpoint.handler(imgReq)
    expect(imgRes.status).toBe(200)
    expect((create.mock.calls[0] as any)[0].data.alt).toBe('Clean Alt')
  })
})

describe('inlineEditImage library browsing & existing mediaId selection', () => {
  it('lists images from the collection referenced by the block schema (GET)', async () => {
    const find = vi.fn(async () => ({
      docs: [
        {
          id: 'pm-1',
          url: '/api/product-media/file/shoe.png',
          sizes: { thumbnail: { url: '/api/product-media/file/shoe-thumb.png' } },
          alt: 'Running Shoe',
          filename: 'shoe.png',
          mimeType: 'image/png',
          width: 800,
          height: 600,
        },
      ],
      totalDocs: 1,
      page: 1,
      totalPages: 1,
      hasNextPage: false,
    }))

    const { req } = createMockRequest({
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }],
      },
    })
    ;(req as any).url =
      'http://localhost:3030/api/inline-edit-image?pageId=page-home&blockId=blk-1&field=mockupImage&q=shoe'
    ;(req.payload as any).find = find
    ;(req.payload as any).collections['product-media'] = {}
    ;(req.payload.config.collections[0] as any).fields[1].blocks[0].fields[1].fields[0].relationTo =
      'product-media'

    const res = await inlineEditImageListEndpoint.handler(req)
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, any>
    expect(body.success).toBe(true)
    expect(body.collection).toBe('product-media')
    expect(body.docs).toHaveLength(1)
    expect(body.docs[0]).toMatchObject({
      id: 'pm-1',
      url: '/api/product-media/file/shoe.png',
      thumbnailURL: '/api/product-media/file/shoe-thumb.png',
      alt: 'Running Shoe',
    })
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'product-media',
        where: {
          and: [
            { mimeType: { contains: 'image/' } },
            { or: [{ filename: { contains: 'shoe' } }, { alt: { contains: 'shoe' } }] },
          ],
        },
      }),
    )
  })

  it('rejects unauthenticated and non-editor callers on GET', async () => {
    const { req: unauth } = createMockRequest({ user: null })
    ;(unauth as any).url = 'http://localhost:3030/api/inline-edit-image'
    expect((await inlineEditImageListEndpoint.handler(unauth)).status).toBe(401)

    const { req: member } = createMockRequest({ user: { id: 'm-1', roles: ['member'] } })
    ;(member as any).url = 'http://localhost:3030/api/inline-edit-image'
    expect((await inlineEditImageListEndpoint.handler(member)).status).toBe(403)
  })

  it('attaches an existing mediaId without creating a duplicate upload (POST)', async () => {
    const form = new FormData()
    form.append('mediaId', 'existing-42')
    form.append('pageId', 'page-home')
    form.append('blockId', 'blk-1')
    form.append('field', 'mockupImage')
    form.append('fitField', 'mockupImage.fit')
    form.append('fitValue', 'contain')

    const { req, create, update, findByID } = createMockRequest({
      formData: form,
      pageDoc: {
        id: 'page-home',
        slug: 'home',
        _status: 'published',
        layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: { image: null, fit: 'cover' } }],
      },
    })
    findByID.mockImplementation(async (args?: { collection?: string; id?: string }) => {
      if (args?.collection === 'pages') {
        return {
          id: 'page-home',
          slug: 'home',
          _status: 'published',
          layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: { image: null, fit: 'cover' } }],
        }
      }
      return {
        id: 'existing-42',
        url: '/api/page-media/file/existing.png',
        alt: 'Existing Image',
        filename: 'existing.png',
        mimeType: 'image/png',
      }
    })

    const res = await inlineEditImageEndpoint.handler(req)
    expect(res.status).toBe(200)
    expect(create).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
    const body = (await res.json()) as Record<string, any>
    expect(body.collection).toBe('page-media')
    expect(body.media.id).toBe('existing-42')
    expect((update.mock.calls[0]![0] as any).data.layout[0].mockupImage).toEqual({
      image: 'existing-42',
      fit: 'contain',
    })
  })

  it('rejects non-image existing mediaId (400) and missing mediaId (404)', async () => {
    const formPdf = new FormData()
    formPdf.append('mediaId', 'pdf-1')
    formPdf.append('pageId', 'page-home')
    formPdf.append('blockId', 'blk-1')
    formPdf.append('field', 'mockupImage')

    const { req: pdfReq, findByID: findPdf } = createMockRequest({ formData: formPdf })
    findPdf.mockImplementation(async (args?: { collection?: string }) => {
      if (args?.collection === 'pages') {
        return { id: 'page-home', layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }] }
      }
      return { id: 'pdf-1', mimeType: 'application/pdf', filename: 'doc.pdf' }
    })
    expect((await inlineEditImageEndpoint.handler(pdfReq)).status).toBe(400)

    const formMissing = new FormData()
    formMissing.append('mediaId', 'missing-99')
    formMissing.append('pageId', 'page-home')
    formMissing.append('blockId', 'blk-1')
    formMissing.append('field', 'mockupImage')

    const { req: missReq, findByID: findMiss } = createMockRequest({ formData: formMissing })
    findMiss.mockImplementation(async (args?: { collection?: string }) => {
      if (args?.collection === 'pages') {
        return { id: 'page-home', layout: [{ id: 'blk-1', blockType: 'heroSplit', mockupImage: {} }] }
      }
      return null
    })
    expect((await inlineEditImageEndpoint.handler(missReq)).status).toBe(404)
  })
})
