import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import {
  buildJspreadsheetCurrencyMask,
  getColKeyToFieldMap,
  getComparePriceFieldForCurrency,
  getCurrencyInputPlaceholder,
  getCurrencyInputStep,
  getPriceFieldForCurrency,
} from '../admin/bulk-editor/types'
import {
  applySmallestUnitCurrencyUpdates,
  executeBulkUpdateProducts,
  extractMajorUnitCurrencyFields,
  fetchProductsForBulkEditor,
  fetchProductCategories,
  invalidateProductCategoriesCache,
} from './bulkProduct.service'

const { mockGetCategoriesByRootSlug } = vi.hoisted(() => ({
  mockGetCategoriesByRootSlug: vi.fn(async () => [
    { id: 'cat-1', title: 'Clothing', slug: 'clothing' },
    { id: 'cat-2', title: 'Shoes', slug: 'shoes', parent: 'cat-1' },
  ]),
}))

vi.mock('@bunyaan/payload-categorization', () => ({
  getCategoriesByRootSlug: mockGetCategoriesByRootSlug,
}))

describe('Phase 4 Multi-Currency Bulk Editor Service & Column Mapping', () => {
  describe('extractMajorUnitCurrencyFields & fetchProductsForBulkEditor', () => {
    it('converts smallest units to major units across 0, 2, and 3 decimal currencies (2999 GBP -> 29.99)', () => {
      const extracted = extractMajorUnitCurrencyFields({
        priceInGBP: 2999,
        compareAtPriceInGBP: 3999,
        priceInGBPEnabled: true,
        priceInJPY: 1200,
        compareAtPriceInJPY: 1500,
        priceInJPYEnabled: true,
        priceInKWD: 12345,
        compareAtPriceInKWD: 15000,
        priceInKWDEnabled: true,
        priceInEUR: 2500,
        priceInEUREnabled: false, // explicitly disabled -> treated as null in editor
      })

      expect(extracted.prices.GBP).toBe(29.99)
      expect(extracted.compareAtPrices.GBP).toBe(39.99)
      expect(extracted.flatFields.priceInGBP).toBe(29.99)
      expect(extracted.priceEnabled.GBP).toBe(true)

      expect(extracted.prices.JPY).toBe(1200)
      expect(extracted.compareAtPrices.JPY).toBe(1500)
      expect(extracted.flatFields.priceInJPY).toBe(1200)

      expect(extracted.prices.KWD).toBe(12.345)
      expect(extracted.compareAtPrices.KWD).toBe(15)
      expect(extracted.flatFields.priceInKWD).toBe(12.345)

      expect(extracted.prices.EUR).toBeNull()
      expect(extracted.priceEnabled.EUR).toBe(false)
    })

    it('resolves store defaultCurrency & enabledCurrencies and batch-converts products and variants', async () => {
      const payload = {
        findGlobal: vi.fn(async () => ({
          defaultCurrency: 'GBP',
          supportedCurrencies: ['GBP', 'USD', 'SAR', 'JPY', 'KWD'],
        })),
        find: vi.fn(async ({ collection }: { collection: string }) => {
          if (collection === 'products') {
            return {
              docs: [
                {
                  id: 'prod-1',
                  title: 'Wool Coat',
                  slug: 'wool-coat',
                  priceInGBP: 2999,
                  compareAtPriceInGBP: 3999,
                  priceInGBPEnabled: true,
                  priceInSAR: 14950,
                  priceInSAREnabled: true,
                  priceInJPY: 5800,
                  priceInJPYEnabled: true,
                  priceInKWD: 11750,
                  priceInKWDEnabled: true,
                  inventory: 12,
                  _status: 'published',
                  enableVariants: true,
                  updatedAt: '2026-10-28T10:00:00.000Z',
                },
              ],
              totalDocs: 1,
              totalPages: 1,
              page: 1,
              limit: 25,
              hasNextPage: false,
              hasPrevPage: false,
            }
          }

          if (collection === 'variants') {
            return {
              docs: [
                {
                  id: 'var-1',
                  product: 'prod-1',
                  title: 'Large',
                  options: [{ label: 'Large' }],
                  priceInGBP: 3499,
                  priceInGBPEnabled: true,
                  priceInKWD: 13250,
                  priceInKWDEnabled: true,
                  inventory: 5,
                  _status: 'published',
                  updatedAt: '2026-10-28T10:00:00.000Z',
                },
              ],
            }
          }

          return { docs: [] }
        }),
      } as unknown as Payload

      const res = await fetchProductsForBulkEditor(payload)

      expect(res.defaultCurrency).toBe('GBP')
      expect(res.enabledCurrencies).toEqual(['GBP', 'USD', 'SAR', 'JPY', 'KWD'])
      expect(res.docs).toHaveLength(1)

      const prod = res.docs[0]!
      expect(prod.priceInGBP).toBe(29.99)
      expect(prod.compareAtPriceInGBP).toBe(39.99)
      expect(prod.priceInSAR).toBe(149.5)
      expect(prod.priceInJPY).toBe(5800)
      expect(prod.priceInKWD).toBe(11.75)

      expect(prod.variants).toHaveLength(1)
      expect(prod.variants![0]!.priceInGBP).toBe(34.99)
      expect(prod.variants![0]!.priceInKWD).toBe(13.25)
    })

    it('filters strictly by exact productId when provided', async () => {
      const findSpy = vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'products') {
          return {
            docs: [
              {
                id: 'prod-target',
                title: 'Target Hoodie',
                slug: 'target-hoodie',
                inventory: 10,
                _status: 'published',
                enableVariants: true,
                updatedAt: '2026-10-28T10:00:00.000Z',
              },
            ],
            totalDocs: 1,
            totalPages: 1,
            page: 1,
            limit: 20,
            hasNextPage: false,
            hasPrevPage: false,
          }
        }
        return { docs: [] }
      })

      const payload = {
        findGlobal: vi.fn(async () => ({ defaultCurrency: 'USD', supportedCurrencies: ['USD'] })),
        find: findSpy,
      } as unknown as Payload

      const res = await fetchProductsForBulkEditor(payload, { productId: 'prod-target' })
      expect(res.docs).toHaveLength(1)
      expect(res.docs[0]?.id).toBe('prod-target')
      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'products',
          where: { id: { equals: 'prod-target' } },
        }),
      )
    })
  })

  describe('applySmallestUnitCurrencyUpdates & executeBulkUpdateProducts', () => {
    it('converts major units to integer smallest units across multiple currencies and manages Enabled flags', async () => {
      const updateCalls: Array<{ collection: string; id: string; data: Record<string, unknown> }> = []
      const payload = {
        update: vi.fn(async ({ collection, id, data }: any) => {
          updateCalls.push({ collection, id, data })
          return { id, ...data }
        }),
      } as unknown as Payload

      const result = await executeBulkUpdateProducts(payload, [
        {
          id: 'prod-1',
          isVariant: false,
          data: {
            priceInGBP: 29.99,
            compareAtPriceInGBP: 39.99,
            priceInSAR: 149.5,
            priceInJPY: 5800,
            priceInKWD: 12.345,
            priceInEUR: null, // clearing price disables EUR override
          },
        },
        {
          id: 'var-1',
          isVariant: true,
          data: {
            priceInGBP: 34.99,
            priceInKWD: 13.5,
          },
        },
      ])

      expect(result.updated).toBe(2)
      expect(result.failed).toBe(0)
      expect(updateCalls).toHaveLength(2)

      expect(updateCalls[0]).toEqual({
        collection: 'products',
        id: 'prod-1',
        data: {
          priceInGBP: 2999,
          priceInGBPEnabled: true,
          compareAtPriceInGBP: 3999,
          priceInSAR: 14950,
          priceInSAREnabled: true,
          priceInJPY: 5800,
          priceInJPYEnabled: true,
          priceInKWD: 12345,
          priceInKWDEnabled: true,
          priceInEUR: null,
          priceInEUREnabled: false,
        },
      })

      expect(updateCalls[1]).toEqual({
        collection: 'variants',
        id: 'var-1',
        data: {
          priceInGBP: 3499,
          priceInGBPEnabled: true,
          priceInKWD: 13500,
          priceInKWDEnabled: true,
        },
      })
    })

    it('supports prices / compareAtPrices map objects as well as flat priceIn<CUR> keys', () => {
      const target: Record<string, unknown> = {}
      applySmallestUnitCurrencyUpdates(
        {
          prices: { gbp: 19.95, jpy: 950 },
          compareAtPrices: { gbp: 24.95 },
        },
        target,
      )

      expect(target).toEqual({
        priceInGBP: 1995,
        priceInGBPEnabled: true,
        compareAtPriceInGBP: 2495,
        priceInJPY: 950,
        priceInJPYEnabled: true,
      })
    })

    it('handles explicit 0 as free price enabling the currency triad', () => {
      const target: Record<string, unknown> = {}
      applySmallestUnitCurrencyUpdates(
        {
          priceInUSD: 0,
        },
        target,
      )

      expect(target).toEqual({
        priceInUSD: 0,
        priceInUSDEnabled: true,
      })
    })

    it('rejects negative pricing values with descriptive validation errors', () => {
      const target1: Record<string, unknown> = {}
      expect(() =>
        applySmallestUnitCurrencyUpdates(
          {
            priceInUSD: -10,
          },
          target1,
        ),
      ).toThrowError('Selling Price in USD cannot be less than 0.')

      const target2: Record<string, unknown> = {}
      expect(() =>
        applySmallestUnitCurrencyUpdates(
          {
            compareAtPriceInEUR: -0.5,
          },
          target2,
        ),
      ).toThrowError('Compare-at Price in EUR cannot be less than 0.')
    })
  })

  describe('Bulk Editor Column & Mask Helpers', () => {
    it('maps dynamic price and comparePrice column keys to every currency triad field', () => {
      expect(getPriceFieldForCurrency('gbp')).toBe('priceInGBP')
      expect(getComparePriceFieldForCurrency('sar')).toBe('compareAtPriceInSAR')

      const map = getColKeyToFieldMap('KWD')
      expect(map.price).toBe('priceInKWD')
      expect(map.comparePrice).toBe('compareAtPriceInKWD')
    })

    it('computes decimals-accurate input step, placeholder, and safe Jspreadsheet masks', () => {
      expect(getCurrencyInputStep('JPY')).toBe('1')
      expect(getCurrencyInputPlaceholder('JPY')).toBe('0')
      expect(buildJspreadsheetCurrencyMask('JPY')).toBe('¥ #,##0')

      expect(getCurrencyInputStep('GBP')).toBe('0.01')
      expect(getCurrencyInputPlaceholder('GBP')).toBe('0.00')
      expect(buildJspreadsheetCurrencyMask('GBP')).toBe('£ #,##0.00')

      expect(getCurrencyInputStep('KWD')).toBe('0.001')
      expect(getCurrencyInputPlaceholder('KWD')).toBe('0.000')
      // Arabic dotted symbols (د.ك, ر.س) contain '.' which is a jsuites mask metacharacter,
      // so the numeric mask safely uses the ISO code while headers display the native symbol.
      expect(buildJspreadsheetCurrencyMask('KWD')).toBe('KWD #,##0.000')
      expect(buildJspreadsheetCurrencyMask('SAR')).toBe('SAR #,##0.00')
    })
  })

  describe('Performance Optimizations (S3, S4)', () => {
    it('caches product categories in memory for 5 minutes and respects cache invalidation', async () => {
      invalidateProductCategoriesCache()
      mockGetCategoriesByRootSlug.mockClear()

      const payload = {
        logger: { error: vi.fn() },
      } as unknown as Payload

      // First call fetches from getCategoriesByRootSlug
      const cats1 = await fetchProductCategories(payload)
      expect(mockGetCategoriesByRootSlug).toHaveBeenCalledTimes(1)
      expect(cats1).toHaveLength(2)

      // Second call returns cached data immediately without re-querying
      const cats2 = await fetchProductCategories(payload)
      expect(mockGetCategoriesByRootSlug).toHaveBeenCalledTimes(1)
      expect(cats2).toEqual(cats1)

      // Invalidation clears cache
      invalidateProductCategoriesCache()
      const cats3 = await fetchProductCategories(payload)
      expect(mockGetCategoriesByRootSlug).toHaveBeenCalledTimes(2)
      expect(cats3).toEqual(cats1)
    })

    it('processes updates in bounded parallel batches and isolates individual row failures', async () => {
      const updatedIds: string[] = []
      const payload = {
        update: vi.fn(async ({ id }: any) => {
          if (id === 'prod-fail') {
            throw new Error('Database write conflict')
          }
          updatedIds.push(id)
          return { id }
        }),
      } as unknown as Payload

      const updates = [
        { id: 'prod-1', isVariant: false, data: { title: 'P1' } },
        { id: 'prod-fail', isVariant: false, data: { title: 'Fail' } },
        { id: 'prod-2', isVariant: false, data: { title: 'P2' } },
        { id: 'var-1', isVariant: true, data: { title: 'V1' } },
        { id: 'var-2', isVariant: true, data: { title: 'V2' } },
        { id: 'prod-3', isVariant: false, data: { title: 'P3' } },
      ]

      const result = await executeBulkUpdateProducts(payload, updates, { batchSize: 3 })

      expect(result.total).toBe(6)
      expect(result.updated).toBe(5)
      expect(result.failed).toBe(1)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]?.id).toBe('prod-fail')
      expect(result.errors[0]?.error).toBe('Database write conflict')
      expect(updatedIds).toEqual(['prod-1', 'prod-2', 'var-1', 'var-2', 'prod-3'])
    })
  })

  describe('Product Thumbnail/Gallery vs Variation Image Schema', () => {
    it('fetches parent thumbnail & gallery separately from variation image without inheriting parent thumbnail', async () => {
      const findSpy = vi.fn(async ({ collection }: { collection: string }) => {
        if (collection === 'products') {
          return {
            docs: [
              {
                id: 'prod-1',
                title: 'Canvas Tote',
                slug: 'canvas-tote',
                enableVariants: true,
                inventory: 10,
                _status: 'published',
                thumbnail: { id: 'media-thumb-1', url: '/media/tote-thumb.jpg', alt: 'Tote' },
                gallery: [
                  { id: 'media-gal-1', url: '/media/tote-g1.jpg', alt: 'Front' },
                  { id: 'media-gal-2', url: '/media/tote-g2.jpg', alt: 'Side' },
                ],
                updatedAt: '2026-12-08T10:00:00.000Z',
              },
            ],
            totalDocs: 1,
            totalPages: 1,
            page: 1,
            limit: 25,
            hasNextPage: false,
            hasPrevPage: false,
          }
        }
        if (collection === 'variants') {
          return {
            docs: [
              {
                id: 'var-with-img',
                product: 'prod-1',
                title: 'Red',
                options: [{ label: 'Red' }],
                image: { id: 'media-var-1', url: '/media/tote-red.jpg', alt: 'Red Tote' },
                inventory: 5,
                updatedAt: '2026-12-08T10:00:00.000Z',
              },
              {
                id: 'var-empty-img',
                product: 'prod-1',
                title: 'Blue',
                options: [{ label: 'Blue' }],
                image: null,
                inventory: 5,
                updatedAt: '2026-12-08T10:00:00.000Z',
              },
            ],
          }
        }
        return { docs: [] }
      })

      const payload = {
        findGlobal: vi.fn(async () => ({ defaultCurrency: 'USD', supportedCurrencies: ['USD'] })),
        find: findSpy,
      } as unknown as Payload

      const res = await fetchProductsForBulkEditor(payload)
      const parent = res.docs[0]!
      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'products',
          select: expect.objectContaining({ thumbnail: true, gallery: true }),
        }),
      )
      expect(parent.thumbnail?.id).toBe('media-thumb-1')
      expect(parent.gallery.map((g) => g.id)).toEqual(['media-gal-1', 'media-gal-2'])

      const varWithImg = parent.variants!.find((v) => v.id === 'var-with-img')!
      const varEmptyImg = parent.variants!.find((v) => v.id === 'var-empty-img')!
      expect(varWithImg.image?.id).toBe('media-var-1')
      expect(varEmptyImg.image).toBeNull()
    })

    it('writes variation updates strictly to `image` and parent updates strictly to `thumbnail` and `gallery`', async () => {
      const updateCalls: Array<{ collection: string; id: string; data: Record<string, any> }> = []
      const payload = {
        update: vi.fn(async ({ collection, id, data }: any) => {
          updateCalls.push({ collection, id, data })
          return { id, ...data }
        }),
      } as unknown as Payload

      const res = await executeBulkUpdateProducts(payload, [
        {
          id: 'prod-1',
          isVariant: false,
          data: {
            thumbnail: 'media-parent-thumb',
            gallery: ['media-gal-1', 'media-gal-2', 'media-gal-1'],
          },
        },
        {
          id: 'var-1',
          isVariant: true,
          data: {
            image: 'media-parent-thumb',
          },
        },
        {
          id: 'var-2-legacy',
          isVariant: true,
          data: {
            // Even if a caller passes legacy `thumbnail`, variations must persist to `image`
            thumbnail: 'media-var-2',
          },
        },
        {
          id: 'var-3-cleared',
          isVariant: true,
          data: {
            image: null,
          },
        },
        {
          id: 'var-4-custom-invalid',
          isVariant: true,
          data: {
            image: 'custom',
          },
        },
      ])

      expect(res.updated).toBe(5)
      expect(res.failed).toBe(0)

      expect(updateCalls[0]).toEqual({
        collection: 'products',
        id: 'prod-1',
        data: {
          thumbnail: 'media-parent-thumb',
          gallery: ['media-gal-1', 'media-gal-2'],
        },
      })
      expect(updateCalls[0]!.data).not.toHaveProperty('image')

      expect(updateCalls[1]).toEqual({
        collection: 'variants',
        id: 'var-1',
        data: { image: 'media-parent-thumb' },
      })
      expect(updateCalls[1]!.data).not.toHaveProperty('thumbnail')
      expect(updateCalls[1]!.data).not.toHaveProperty('gallery')

      expect(updateCalls[2]).toEqual({
        collection: 'variants',
        id: 'var-2-legacy',
        data: { image: 'media-var-2' },
      })
      expect(updateCalls[2]!.data).not.toHaveProperty('thumbnail')

      expect(updateCalls[3]).toEqual({
        collection: 'variants',
        id: 'var-3-cleared',
        data: { image: null },
      })

      expect(updateCalls[4]).toEqual({
        collection: 'variants',
        id: 'var-4-custom-invalid',
        data: { image: null },
      })
    })
  })
})

