import { describe, expect, it, vi } from 'vitest'
import {
  isPublishingPageTemplateWrite,
  PageTemplates,
  resolvePageTemplateDocId,
} from './index'
import { resolvePageTemplate } from '../../services/resolvePageTemplate.service'

const runBeforeChangeHooks = async (args: {
  data: Record<string, any>
  originalDoc?: Record<string, any>
  operation: 'create' | 'update'
  req: any
  context?: Record<string, any>
}) => {
  let nextData = args.data
  for (const hook of PageTemplates.hooks?.beforeChange ?? []) {
    const res = await (hook as any)({
      collection: PageTemplates,
      context: args.context ?? {},
      data: nextData,
      operation: args.operation,
      originalDoc: args.originalDoc,
      req: args.req,
    })
    if (res !== undefined) {
      nextData = res
    }
  }
  return nextData
}

describe('PageTemplates draft lifecycle and default-template exclusivity', () => {
  it('resolves template ID from originalDoc.id before data.id or req.routeParams.id', () => {
    expect(
      resolvePageTemplateDocId({
        data: { title: 'Draft Update' },
        originalDoc: { id: 'tpl_123' },
        req: { routeParams: { id: 'tpl_route' } },
      }),
    ).toBe('tpl_123')

    expect(
      resolvePageTemplateDocId({
        data: { title: 'Draft Update' },
        req: { routeParams: { id: 'tpl_route' } },
      }),
    ).toBe('tpl_route')

    expect(
      resolvePageTemplateDocId({
        data: { id: 'tpl_data' },
        req: { id: 'tpl_req' },
      }),
    ).toBe('tpl_data')
  })

  it('detects publishing writes vs draft/autosave writes accurately (including string query flags)', () => {
    expect(
      isPublishingPageTemplateWrite({
        data: { _status: 'published' },
        req: { query: { draft: 'false' } },
      }),
    ).toBe(true)

    expect(
      isPublishingPageTemplateWrite({
        data: { _status: 'published' },
        req: { query: { draft: 'true', autosave: 'true' } },
      }),
    ).toBe(false)

    expect(
      isPublishingPageTemplateWrite({
        data: { _status: 'published' },
        req: { autosave: true },
      }),
    ).toBe(false)

    expect(
      isPublishingPageTemplateWrite({
        data: { _status: 'draft' },
        req: { query: { draft: 'true' } },
      }),
    ).toBe(false)
  })

  it('keeps a published default template published and isDefault: true when admin autosaves or saves an unpublished draft', async () => {
    const liveTemplate = {
      id: 'tpl_posts_default',
      title: 'Default Posts Template',
      collectionSlug: 'posts',
      onSlug: 'slug',
      isDefault: true,
      _status: 'published',
    }
    const postDoc = {
      id: 'post_1',
      slug: 'hello-world',
      _status: 'published',
    }

    const dbUpdateOne = vi.fn(async ({ id, data }: any) => {
      if (id === liveTemplate.id) {
        Object.assign(liveTemplate, data)
      }
      return liveTemplate
    })

    const payloadUpdate = vi.fn(async ({ id, data }: any) => {
      if (id === liveTemplate.id) {
        Object.assign(liveTemplate, data)
      }
      return liveTemplate
    })

    const payloadFind = vi.fn(async ({ collection, where, draft }: any) => {
      if (collection === 'page-templates') {
        if (!draft && JSON.stringify(where || {}).includes('published')) {
          return {
            docs: liveTemplate._status === 'published' ? [liveTemplate] : [],
          }
        }
        return {
          docs: liveTemplate.isDefault ? [liveTemplate] : [],
        }
      }
      if (collection === 'posts') {
        return { docs: [postDoc] }
      }
      return { docs: [] }
    })

    const req = {
      query: { draft: 'true', autosave: 'true' },
      routeParams: { id: liveTemplate.id },
      context: {},
      payload: {
        collections: {
          'page-templates': { config: PageTemplates },
          posts: { config: { slug: 'posts', versions: { drafts: true } } },
        },
        find: payloadFind,
        update: payloadUpdate,
        db: {
          updateOne: dbUpdateOne,
        },
      },
    }

    // Admin edits published template in admin UI -> autosave saves draft without data.id / req.id
    await runBeforeChangeHooks({
      operation: 'update',
      originalDoc: { ...liveTemplate },
      data: {
        title: 'Edited Draft Title',
        collectionSlug: 'posts',
        onSlug: 'slug',
        isDefault: true,
        _status: 'draft',
      },
      req,
    })

    // Must never mutate live template to isDefault: false or _status: 'draft'
    expect(payloadUpdate).not.toHaveBeenCalled()
    expect(dbUpdateOne).not.toHaveBeenCalled()
    expect(liveTemplate.isDefault).toBe(true)
    expect(liveTemplate._status).toBe('published')

    // Live public route must still resolve without 404
    const resolved = await resolvePageTemplate({
      payload: req.payload as any,
      collectionSlug: 'posts',
      slugValue: 'hello-world',
      draft: false,
    })
    expect(resolved?.template?.id).toBe(liveTemplate.id)
    expect(resolved?.document?.id).toBe(postDoc.id)
  })

  it('allows updating onSlug on the sole template for a collection without self-mismatch', async () => {
    const soleTemplate = {
      id: 'tpl_sole',
      collectionSlug: 'posts',
      onSlug: 'id',
      isDefault: true,
      _status: 'published',
    }

    const payloadFind = vi.fn(async () => ({ docs: [soleTemplate] }))
    const req = {
      query: {},
      routeParams: { id: soleTemplate.id },
      context: {},
      payload: {
        find: payloadFind,
        update: vi.fn(),
        db: { updateOne: vi.fn() },
      },
    }

    const res = await runBeforeChangeHooks({
      operation: 'update',
      originalDoc: { ...soleTemplate },
      data: {
        collectionSlug: 'posts',
        onSlug: 'slug',
        isDefault: true,
        _status: 'published',
      },
      req,
    })

    expect(res.onSlug).toBe('slug')

    // Still rejects mismatch when a different template exists for the same collection
    const reqWithOther = {
      ...req,
      payload: {
        ...req.payload,
        find: vi.fn(async () => ({
          docs: [
            soleTemplate,
            { id: 'tpl_other', collectionSlug: 'posts', onSlug: 'id' },
          ],
        })),
      },
    }

    await expect(
      runBeforeChangeHooks({
        operation: 'update',
        originalDoc: { ...soleTemplate },
        data: {
          collectionSlug: 'posts',
          onSlug: 'slug',
          isDefault: false,
          _status: 'published',
        },
        req: reqWithOther,
      }),
    ).rejects.toThrow(/Slug field mismatch/)
  })

  it('does not demote existing published default template when saving a draft of a second default template', async () => {
    const liveDefault = {
      id: 'tpl_1',
      collectionSlug: 'products',
      onSlug: 'slug',
      isDefault: true,
      _status: 'published',
    }

    const payloadUpdate = vi.fn()
    const dbUpdateOne = vi.fn()
    const req = {
      query: { draft: 'true' },
      context: {},
      payload: {
        find: vi.fn(async () => ({ docs: [liveDefault] })),
        update: payloadUpdate,
        db: { updateOne: dbUpdateOne },
      },
    }

    await runBeforeChangeHooks({
      operation: 'create',
      data: {
        collectionSlug: 'products',
        onSlug: 'slug',
        isDefault: true,
        _status: 'draft',
      },
      req,
    })

    expect(payloadUpdate).not.toHaveBeenCalled()
    expect(dbUpdateOne).not.toHaveBeenCalled()
    expect(liveDefault._status).toBe('published')
    expect(liveDefault.isDefault).toBe(true)
  })

  it('demotes previous published default template via targeted db.updateOne when publishing a new default, preserving _status even when previous template has an unpublished draft version', async () => {
    const liveDefault = {
      id: 'tpl_old_default',
      collectionSlug: 'products',
      onSlug: 'slug',
      isDefault: true,
      _status: 'published',
      title: { en: 'Live Product Template', ar: 'قالب المنتجات' },
    }
    const wipDraftVersion = {
      id: 'ver_wip_1',
      latest: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      version: {
        _status: 'draft',
        isDefault: true,
        title: { en: 'WIP Unpublished Title', ar: 'مسودة' },
      },
    }

    const dbUpdateOne = vi.fn(async ({ id, data }: any) => {
      if (id === liveDefault.id) {
        Object.assign(liveDefault, data)
      }
      return liveDefault
    })
    const dbUpdateVersion = vi.fn()
    const payloadUpdate = vi.fn()

    const req = {
      query: {},
      context: {},
      payload: {
        find: vi.fn(async ({ where }: any) => {
          const w = JSON.stringify(where || {})
          if (w.includes('isDefault')) {
            return { docs: [liveDefault] }
          }
          return { docs: [liveDefault] }
        }),
        update: payloadUpdate,
        db: {
          updateOne: dbUpdateOne,
          findVersions: vi.fn(async () => ({ docs: [wipDraftVersion] })),
          updateVersion: dbUpdateVersion,
        },
      },
    }

    await runBeforeChangeHooks({
      operation: 'update',
      originalDoc: { id: 'tpl_new_default', collectionSlug: 'products', onSlug: 'slug' },
      data: {
        collectionSlug: 'products',
        onSlug: 'slug',
        isDefault: true,
        _status: 'published',
      },
      req,
    })

    expect(dbUpdateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'page-templates',
        id: 'tpl_old_default',
        data: { isDefault: false },
      }),
    )
    // Never calls payload.update (which would pull WIP draft _status: 'draft' or publish WIP changes)
    expect(payloadUpdate).not.toHaveBeenCalled()
    // Never overwrites the WIP draft version
    expect(dbUpdateVersion).not.toHaveBeenCalled()
    expect(liveDefault.isDefault).toBe(false)
    expect(liveDefault._status).toBe('published')
    expect(liveDefault.title.en).toBe('Live Product Template')
  })

  it('passes explicit _status: "published" when db.updateOne is unavailable in fallback mode', async () => {
    const otherDefault = {
      id: 'tpl_other_default',
      collectionSlug: 'services',
      onSlug: 'slug',
      isDefault: true,
      _status: 'published',
    }

    const payloadUpdate = vi.fn(async ({ id, data }: any) => {
      if (id === otherDefault.id) Object.assign(otherDefault, data)
      return otherDefault
    })

    const req = {
      query: {},
      context: {},
      payload: {
        find: vi.fn(async () => ({ docs: [otherDefault] })),
        update: payloadUpdate,
      },
    }

    await runBeforeChangeHooks({
      operation: 'create',
      data: {
        collectionSlug: 'services',
        onSlug: 'slug',
        isDefault: true,
        _status: 'published',
      },
      req,
    })

    expect(payloadUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'page-templates',
        id: 'tpl_other_default',
        draft: false,
        data: { isDefault: false, _status: 'published' },
        context: expect.objectContaining({ skipPageTemplateDefaultSync: true }),
      }),
    )
  })
})
