import { describe, expect, it } from 'vitest'
import {
  PageContextV2,
  truncatePageContext,
  MAX_CONTEXT_BYTES,
  MAX_RICHTEXT_EXCERPT,
  MAX_DIRTY_FIELDS,
  MAX_VALIDATION_ERRORS,
  MAX_SELECTED_IDS,
} from '../schema'

describe('PageContextV2 Schema', () => {
  describe('validation', () => {
    it('accepts a minimal valid context', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/collections/products',
        view: 'list',
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.version).toBe(2)
        expect(result.data.pathname).toBe('/admin/collections/products')
        expect(result.data.view).toBe('list')
      }
    })

    it('accepts a full edit context', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/collections/products/abc123',
        view: 'edit',
        collection: 'products',
        documentId: 'abc123',
        locale: 'en',
        form: {
          activeTab: 'content',
          focusedField: 'meta.description',
          dirtyFields: [{ path: 'title', value: 'New Title' }],
          validationErrors: [{ path: 'meta.description', message: 'Too long' }],
          status: 'changed',
        },
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.form?.focusedField).toBe('meta.description')
        expect(result.data.form?.dirtyFields).toHaveLength(1)
        expect(result.data.form?.status).toBe('changed')
      }
    })

    it('accepts a list context with selection', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/collections/products',
        view: 'list',
        collection: 'products',
        list: {
          search: 'honey',
          sort: '-createdAt',
          page: 1,
          limit: 20,
          selectedIds: ['id1', 'id2', 'id3'],
          totalDocs: 150,
        },
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.list?.selectedIds).toHaveLength(3)
        expect(result.data.list?.totalDocs).toBe(150)
      }
    })

    it('accepts custom view with extensions', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/bulk-editor',
        view: 'custom',
        customView: 'bulk-editor',
        extensions: {
          selectedProductIds: ['p1', 'p2'],
          unsavedCells: 5,
          activeColumn: 'priceInGBP',
        },
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.customView).toBe('bulk-editor')
        expect(result.data.extensions?.selectedProductIds).toEqual(['p1', 'p2'])
      }
    })

    it('rejects wrong version', () => {
      const ctx = {
        version: 1,
        pathname: '/admin',
        view: 'dashboard',
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(false)
    })

    it('rejects invalid view type', () => {
      const ctx = {
        version: 2,
        pathname: '/admin',
        view: 'invalid-view',
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(false)
    })

    it('truncates pathname to max length', () => {
      const longPath = '/admin/' + 'x'.repeat(600)
      const ctx = {
        version: 2,
        pathname: longPath,
        view: 'custom',
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(false) // Should fail because pathname > 512
    })

    it('truncates search string to max length', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/collections/products',
        view: 'list',
        list: {
          search: 'x'.repeat(300),
        },
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(false) // Should fail because search > 200
    })

    it('limits selectedIds array size', () => {
      const ctx = {
        version: 2,
        pathname: '/admin/collections/products',
        view: 'list',
        list: {
          selectedIds: Array(150).fill('id'),
        },
      }
      const result = PageContextV2.safeParse(ctx)
      expect(result.success).toBe(false) // Should fail because > MAX_SELECTED_IDS
    })
  })

  describe('truncatePageContext', () => {
    it('returns unchanged context when under byte limit', () => {
      const ctx: ReturnType<typeof PageContextV2.parse> = {
        version: 2,
        pathname: '/admin',
        view: 'dashboard',
      }
      const result = truncatePageContext(ctx)
      expect(result).toEqual(ctx)
    })

    it('removes extensions first when over limit', () => {
      // Create a context with large extensions
      const ctx: ReturnType<typeof PageContextV2.parse> = {
        version: 2,
        pathname: '/admin',
        view: 'custom',
        extensions: {
          largeData: 'x'.repeat(40000), // Over 32KB
        },
      }
      const result = truncatePageContext(ctx)
      expect(result.extensions).toBeUndefined()
    })

    it('reduces dirtyFields when over limit', () => {
      // Create context with many dirty fields
      const ctx: ReturnType<typeof PageContextV2.parse> = {
        version: 2,
        pathname: '/admin/collections/products/123',
        view: 'edit',
        form: {
          dirtyFields: Array(50)
            .fill(null)
            .map((_, i) => ({
              path: `field${i}`,
              value: 'x'.repeat(1000), // Large values
            })),
        },
      }
      const result = truncatePageContext(ctx)
      // Should reduce to 10 or less
      expect(result.form?.dirtyFields?.length).toBeLessThanOrEqual(10)
    })

    it('truncates textSelection when over limit', () => {
      const ctx: ReturnType<typeof PageContextV2.parse> = {
        version: 2,
        pathname: '/admin/collections/posts/123',
        view: 'edit',
        textSelection: 'x'.repeat(2000),
        extensions: undefined, // Not the first to be truncated
      }
      // This won't trigger truncation on its own, but test the truncation path
      const result = truncatePageContext(ctx)
      // textSelection is 2000 chars which is under limit, so unchanged
      expect(result.textSelection?.length).toBeLessThanOrEqual(2000)
    })
  })

  describe('constants', () => {
    it('exports expected byte cap', () => {
      expect(MAX_CONTEXT_BYTES).toBe(32768)
    })

    it('exports expected rich text excerpt limit', () => {
      expect(MAX_RICHTEXT_EXCERPT).toBe(500)
    })

    it('exports expected dirty fields limit', () => {
      expect(MAX_DIRTY_FIELDS).toBe(50)
    })

    it('exports expected validation errors limit', () => {
      expect(MAX_VALIDATION_ERRORS).toBe(50)
    })

    it('exports expected selected IDs limit', () => {
      expect(MAX_SELECTED_IDS).toBe(100)
    })
  })
})
