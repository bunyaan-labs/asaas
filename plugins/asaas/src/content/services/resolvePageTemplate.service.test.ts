import { describe, it, expect, vi, beforeEach } from 'vitest'
import { resolvePageTemplate } from './resolvePageTemplate.service'

// Mock payload instance
function createMockPayload(options: {
  templates?: any[]
  documents?: Record<string, any[]>
  templateError?: Error
  documentError?: Record<string, Error>
}) {
  const { templates = [], documents = {}, templateError, documentError = {} } = options

  return {
    find: vi.fn(async ({ collection, where }: any) => {
      // Handle page-templates collection
      if (collection === 'page-templates') {
        if (templateError) throw templateError
        return { docs: templates }
      }

      // Handle source collection queries
      const fieldName = Object.keys(where)[0]
      const fieldValue = where[fieldName]?.equals

      if (documentError[fieldName]) {
        throw documentError[fieldName]
      }

      const collectionDocs = documents[collection] || []
      const matchedDoc = collectionDocs.find((doc) => {
        if (fieldName === 'id') return String(doc.id) === String(fieldValue)
        return doc[fieldName] === fieldValue
      })

      return { docs: matchedDoc ? [matchedDoc] : [] }
    }),
  } as any
}

describe('resolvePageTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('input validation', () => {
    it('returns null when collectionSlug is empty', async () => {
      const payload = createMockPayload({})
      const result = await resolvePageTemplate({
        payload,
        collectionSlug: '',
        slugValue: 'test-slug',
      })
      expect(result).toBeNull()
      expect(payload.find).not.toHaveBeenCalled()
    })

    it('returns null when slugValue is empty', async () => {
      const payload = createMockPayload({})
      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: '',
      })
      expect(result).toBeNull()
      expect(payload.find).not.toHaveBeenCalled()
    })

    it('normalizes collectionSlug to lowercase', async () => {
      const payload = createMockPayload({ templates: [] })
      await resolvePageTemplate({
        payload,
        collectionSlug: 'PRODUCTS',
        slugValue: 'test',
      })
      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'page-templates',
          where: { collectionSlug: { equals: 'products' } },
        }),
      )
    })

    it('decodes URL-encoded slugValue', async () => {
      const defaultTemplate = { id: 't1', onSlug: 'slug', isDefault: true }
      const product = { id: 'p1', slug: 'test product' }

      const payload = createMockPayload({
        templates: [defaultTemplate],
        documents: { products: [product] },
      })

      await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'test%20product',
      })

      // Should query with decoded value
      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'products',
          where: { slug: { equals: 'test product' } },
        }),
      )
    })
  })

  describe('default template resolution', () => {
    it('returns default template when document has no assigned template', async () => {
      const defaultTemplate = { id: 't1', onSlug: 'slug', isDefault: true, layout: [] }
      const product = { id: 'p1', slug: 'my-product', name: 'My Product' }

      const payload = createMockPayload({
        templates: [defaultTemplate],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toEqual({ template: defaultTemplate, document: product })
    })

    it('returns default template when document explicitly uses it', async () => {
      const defaultTemplate = { id: 't1', onSlug: 'slug', isDefault: true }
      const product = { id: 'p1', slug: 'my-product', pageTemplate: 't1' }

      const payload = createMockPayload({
        templates: [defaultTemplate],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toEqual({ template: defaultTemplate, document: product })
    })

    it('skips default template when document uses a custom template', async () => {
      const defaultTemplate = { id: 't1', onSlug: 'slug', isDefault: true }
      const customTemplate = { id: 't2', onSlug: 'slug', isDefault: false }
      const product = { id: 'p1', slug: 'my-product', pageTemplate: 't2' }

      const payload = createMockPayload({
        templates: [defaultTemplate, customTemplate],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toEqual({ template: customTemplate, document: product })
    })
  })

  describe('custom template resolution', () => {
    it('returns custom template when document explicitly uses it', async () => {
      const defaultTemplate = { id: 't1', onSlug: 'slug', isDefault: true }
      const customTemplate = { id: 't2', onSlug: 'slug', isDefault: false }
      const product = { id: 'p1', slug: 'my-product', pageTemplate: 't2' }

      const payload = createMockPayload({
        templates: [defaultTemplate, customTemplate],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toEqual({ template: customTemplate, document: product })
    })

    it('does not match custom template when document has no assignment', async () => {
      const customTemplate = { id: 't2', onSlug: 'slug', isDefault: false }
      const product = { id: 'p1', slug: 'my-product' } // No pageTemplate

      const payload = createMockPayload({
        templates: [customTemplate], // Only custom template, no default
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toBeNull()
    })

    it('handles pageTemplate as object with id', async () => {
      const customTemplate = { id: 't2', onSlug: 'slug', isDefault: false }
      const product = { id: 'p1', slug: 'my-product', pageTemplate: { id: 't2', title: 'Custom' } }

      const payload = createMockPayload({
        templates: [customTemplate],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toEqual({ template: customTemplate, document: product })
    })
  })

  describe('onSlug field variations', () => {
    it('uses id field when onSlug is empty', async () => {
      const template = { id: 't1', onSlug: '', isDefault: true }
      const product = { id: 'abc123', slug: 'my-product' }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'abc123',
      })

      expect(result).toEqual({ template, document: product })
    })

    it('uses id field when onSlug is undefined', async () => {
      const template = { id: 't1', isDefault: true } // no onSlug
      const product = { id: 'abc123' }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [product] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'abc123',
      })

      expect(result).toEqual({ template, document: product })
    })

    it('supports custom onSlug field like title', async () => {
      const template = { id: 't1', onSlug: 'title', isDefault: true }
      const post = { id: 'p1', slug: 'some-slug', title: 'My Post Title' }

      const payload = createMockPayload({
        templates: [template],
        documents: { posts: [post] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'posts',
        slugValue: 'My Post Title',
      })

      expect(result).toEqual({ template, document: post })
    })

    it('supports name field for services', async () => {
      const template = { id: 't1', onSlug: 'name', isDefault: true }
      const service = { id: 's1', name: 'Consultation' }

      const payload = createMockPayload({
        templates: [template],
        documents: { services: [service] },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'services',
        slugValue: 'Consultation',
      })

      expect(result).toEqual({ template, document: service })
    })
  })

  describe('batch query optimization', () => {
    it('makes only one document query per unique onSlug field', async () => {
      // Multiple templates with same onSlug field should result in single query
      const template1 = { id: 't1', onSlug: 'slug', isDefault: true }
      const template2 = { id: 't2', onSlug: 'slug', isDefault: false }
      const template3 = { id: 't3', onSlug: 'slug', isDefault: false }
      const product = { id: 'p1', slug: 'my-product' }

      const payload = createMockPayload({
        templates: [template1, template2, template3],
        documents: { products: [product] },
      })

      await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      // Should have 2 queries: 1 for templates, 1 for documents (not 4)
      expect(payload.find).toHaveBeenCalledTimes(2)
    })

    it('makes separate queries for different onSlug fields', async () => {
      const templateBySlug = { id: 't1', onSlug: 'slug', isDefault: true }
      const templateById = { id: 't2', onSlug: 'id', isDefault: false }
      const product = { id: 'my-product', slug: 'my-product' }

      const payload = createMockPayload({
        templates: [templateBySlug, templateById],
        documents: { products: [product] },
      })

      await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      // Should have 3 queries: 1 for templates, 2 for documents (slug and id fields)
      expect(payload.find).toHaveBeenCalledTimes(3)
    })
  })

  describe('error handling', () => {
    it('returns null when template query fails', async () => {
      const payload = createMockPayload({
        templateError: new Error('Database connection failed'),
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toBeNull()
    })

    it('continues when document query for one field fails', async () => {
      const templateBySlug = { id: 't1', onSlug: 'slug', isDefault: true }
      const templateById = { id: 't2', onSlug: 'id', isDefault: false }
      const product = { id: 'product-id', slug: 'my-product', pageTemplate: 't2' }

      const payload = createMockPayload({
        templates: [templateBySlug, templateById],
        documents: { products: [product] },
        documentError: { slug: new Error('Query failed') },
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'product-id',
      })

      // Should still find via id field
      expect(result).toEqual({ template: templateById, document: product })
    })

    it('returns null when no templates exist for collection', async () => {
      const payload = createMockPayload({ templates: [] })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
      })

      expect(result).toBeNull()
    })

    it('returns null when no document matches any template field', async () => {
      const template = { id: 't1', onSlug: 'slug', isDefault: true }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [] }, // No products
      })

      const result = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'non-existent',
      })

      expect(result).toBeNull()
    })
  })

  describe('locale and draft support', () => {
    it('passes locale to template and document queries', async () => {
      const template = { id: 't1', onSlug: 'slug', isDefault: true }
      const product = { id: 'p1', slug: 'my-product' }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [product] },
      })

      await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
        locale: 'ar',
      })

      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'page-templates',
          locale: 'ar',
        }),
      )
      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'products',
          locale: 'ar',
        }),
      )
    })

    it('passes draft flag to queries', async () => {
      const template = { id: 't1', onSlug: 'slug', isDefault: true }
      const product = { id: 'p1', slug: 'my-product' }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [product] },
      })

      await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'my-product',
        draft: true,
      })

      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'page-templates',
          draft: true,
        }),
      )
      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'products',
          draft: true,
          overrideAccess: true,
        }),
      )
    })

    it('returns null (triggers 404) for live requests when product sellThisProduct is false', async () => {
      const template = { id: 't1', onSlug: 'slug', isDefault: true }
      const disabledProduct = { id: 'p_off', slug: 'paused-product', sellThisProduct: false }

      const payload = createMockPayload({
        templates: [template],
        documents: { products: [disabledProduct] },
      })

      const liveResult = await resolvePageTemplate({
        payload,
        collectionSlug: 'products',
        slugValue: 'paused-product',
        draft: false,
      })
      expect(liveResult).toBeNull()

      // Legacy / nullish sellThisProduct continues resolving normally
      const legacyPayload = createMockPayload({
        templates: [template],
        documents: { products: [{ id: 'p_legacy', slug: 'legacy-product' }] },
      })
      const legacyResult = await resolvePageTemplate({
        payload: legacyPayload,
        collectionSlug: 'products',
        slugValue: 'legacy-product',
        draft: false,
      })
      expect(legacyResult?.document?.id).toBe('p_legacy')
    })

    it('returns null (triggers 404) for never-published draft documents in any collection used by page-templates', async () => {
      const template = { id: 't_course', onSlug: 'slug', isDefault: true, _status: 'published' }
      const draftCourse = { id: 'c_draft', slug: 'incomplete-course', _status: 'draft' }
      const publishedCourse = { id: 'c_pub', slug: 'ready-course', _status: 'published' }

      // Even if a collection has permissive read access (returns draft doc from query),
      // live requests (draft: false) must NOT render the unpublished draft template page.
      const permissivePayload = createMockPayload({
        templates: [template],
        documents: { courses: [draftCourse, publishedCourse] },
      })

      expect(
        await resolvePageTemplate({
          payload: permissivePayload,
          collectionSlug: 'courses',
          slugValue: 'incomplete-course',
          draft: false,
        }),
      ).toBeNull()

      const pubRes = await resolvePageTemplate({
        payload: permissivePayload,
        collectionSlug: 'courses',
        slugValue: 'ready-course',
        draft: false,
      })
      expect(pubRes?.document?.id).toBe('c_pub')

      // Live Preview (draft: true) still allows inspecting the draft
      const previewRes = await resolvePageTemplate({
        payload: permissivePayload,
        collectionSlug: 'courses',
        slugValue: 'incomplete-course',
        draft: true,
      })
      expect(previewRes?.document?.id).toBe('c_draft')
    })

    it('filters draft-enabled collections in the where query so a draft never shadows a published doc', async () => {
      const defaultTemplate = {
        id: 't_pub',
        onSlug: 'slug',
        isDefault: true,
        _status: 'published',
      }
      const draftTemplate = {
        id: 't_draft',
        onSlug: 'slug',
        isDefault: true,
        _status: 'draft',
      }
      const draftDoc = { id: 'c1_draft', slug: 'shared-slug', _status: 'draft' }
      const publishedDoc = { id: 'c1_pub', slug: 'shared-slug', _status: 'published' }

      const docsByCol: Record<string, any[]> = {
        'page-templates': [draftTemplate, defaultTemplate],
        courses: [draftDoc, publishedDoc],
      }

      const payload = {
        collections: {
          'page-templates': { config: { slug: 'page-templates', versions: { drafts: true } } },
          courses: { config: { slug: 'courses', versions: { drafts: true } } },
        },
        find: vi.fn(async ({ collection, where, draft }: any) => {
          const allDocs = docsByCol[collection] || []
          const filtered = allDocs.filter((d) => {
            if (!draft && where?.and) {
              // Simulate Payload filtering _status published or non-existent alongside slug
              if (d._status === 'draft') return false
            }
            if (collection === 'courses') {
              const slugEquals =
                where?.slug?.equals ?? where?.and?.find((c: any) => c?.slug)?.slug?.equals
              return slugEquals ? d.slug === slugEquals : true
            }
            return true
          })
          return { docs: filtered }
        }),
      } as any

      const res = await resolvePageTemplate({
        payload,
        collectionSlug: 'courses',
        slugValue: 'shared-slug',
        draft: false,
      })

      expect(res?.template?.id).toBe('t_pub')
      expect(res?.document?.id).toBe('c1_pub')
    })

    it('still resolves unversioned collections (without _status) such as users on live requests with safe select', async () => {
      const userTemplate = { id: 't_user', onSlug: 'id', isDefault: true, _status: 'published' }
      const userDoc = { id: 'usr_1', displayName: 'Alice' }

      const payload = createMockPayload({
        templates: [userTemplate],
        documents: { users: [userDoc] },
      })

      const res = await resolvePageTemplate({
        payload,
        collectionSlug: 'users',
        slugValue: 'usr_1',
        draft: false,
      })

      expect(res?.document?.id).toBe('usr_1')
      expect(payload.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'users',
          overrideAccess: true,
          select: {
            id: true,
            username: true,
            name: true,
            pageTemplate: true,
          },
        }),
      )
    })
  })
})
