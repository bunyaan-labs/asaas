import { describe, it, expect } from 'vitest'
import {
  getMediaKey,
  extractMediaList,
  buildProductCarouselImages,
  resolveRenderableMedia,
  getRenderableMediaIdentity,
} from './productGallery'

describe('productGallery utils', () => {
  describe('getMediaKey', () => {
    it('returns null for empty values', () => {
      expect(getMediaKey(null)).toBeNull()
      expect(getMediaKey(undefined)).toBeNull()
      expect(getMediaKey('')).toBeNull()
    })

    it('returns string or number as key', () => {
      expect(getMediaKey('https://example.com/img.jpg')).toBe('https://example.com/img.jpg')
      expect(getMediaKey(123)).toBe('123')
    })

    it('extracts key from media object', () => {
      expect(getMediaKey({ id: 'media-1', url: '/test.jpg' })).toBe('media-1')
      expect(getMediaKey({ url: '/test.jpg' })).toBe('/test.jpg')
      expect(getMediaKey({ thumbnailURL: '/thumb.jpg' })).toBe('/thumb.jpg')
      expect(getMediaKey({ filename: 'photo.png' })).toBe('photo.png')
    })
  })

  describe('extractMediaList', () => {
    it('extracts from single item or string', () => {
      expect(extractMediaList('/path/image.jpg')).toEqual([{ url: '/path/image.jpg' }])
      expect(extractMediaList({ id: 1, url: '/test.jpg' })).toEqual([{ id: 1, url: '/test.jpg' }])
    })

    it('extracts from array or paginated docs', () => {
      const arr = [{ id: 1 }, { id: 2 }]
      expect(extractMediaList(arr)).toHaveLength(2)

      const paginated = { docs: [{ id: 3 }, { id: 4 }] }
      expect(extractMediaList(paginated)).toHaveLength(2)
    })
  })

  describe('buildProductCarouselImages', () => {
    it('builds images for product with only thumbnail', () => {
      const product = {
        id: 'prod-1',
        title: 'T-Shirt',
        thumbnail: { id: 'media-main', url: '/main.jpg' },
      }

      const { allImages, variantImageMap, imageVariantMap } = buildProductCarouselImages(product)

      expect(allImages).toHaveLength(1)
      expect(allImages[0].id).toBe('media-main')
      expect(variantImageMap).toEqual({})
      expect(imageVariantMap).toEqual({})
    })

    it('combines product thumbnail, gallery, and variant images', () => {
      const product = {
        id: 'prod-1',
        title: 'T-Shirt',
        thumbnail: { id: 'img-main', url: '/main.jpg' },
        gallery: [
          { id: 'img-gallery-1', url: '/g1.jpg' },
          { id: 'img-gallery-2', url: '/g2.jpg' },
        ],
      }

      const variants = [
        {
          id: 'var-red',
          title: 'Red',
          image: { id: 'img-red', url: '/red.jpg' },
        },
        {
          id: 'var-blue',
          title: 'Blue',
          image: { id: 'img-blue', url: '/blue.jpg' },
        },
      ]

      const { allImages, variantImageMap, imageVariantMap } = buildProductCarouselImages(
        product,
        variants,
      )

      expect(allImages).toHaveLength(5)
      expect(allImages[0].id).toBe('img-main')
      expect(allImages[1].id).toBe('img-gallery-1')
      expect(allImages[2].id).toBe('img-gallery-2')
      expect(allImages[3].id).toBe('img-red')
      expect(allImages[4].id).toBe('img-blue')

      // Variant ID to image index
      expect(variantImageMap['var-red']).toBe(3)
      expect(variantImageMap['var-blue']).toBe(4)

      // Image index to variant ID
      expect(imageVariantMap[3]).toBe('var-red')
      expect(imageVariantMap[4]).toBe('var-blue')
    })

    it('deduplicates when variant image matches product thumbnail', () => {
      const product = {
        id: 'prod-1',
        title: 'T-Shirt',
        thumbnail: { id: 'img-shared', url: '/shared.jpg' },
      }

      const variants = [
        {
          id: 'var-default',
          title: 'Default Color',
          image: { id: 'img-shared', url: '/shared.jpg' },
        },
        {
          id: 'var-green',
          title: 'Green',
          image: { id: 'img-green', url: '/green.jpg' },
        },
      ]

      const { allImages, variantImageMap, imageVariantMap } = buildProductCarouselImages(
        product,
        variants,
      )

      // Only 2 distinct images
      expect(allImages).toHaveLength(2)
      expect(allImages[0].id).toBe('img-shared')
      expect(allImages[1].id).toBe('img-green')

      // Default variant correctly maps to existing index 0
      expect(variantImageMap['var-default']).toBe(0)
      expect(variantImageMap['var-green']).toBe(1)

      expect(imageVariantMap[0]).toBe('var-default')
      expect(imageVariantMap[1]).toBe('var-green')
    })

    it('uses only variation image (ignoring any legacy variation thumbnail or gallery fields)', () => {
      const product = {
        id: 'prod-1',
        thumbnail: { id: 'img-main', url: '/main.jpg' },
        gallery: [{ id: 'img-prod-gal', url: '/prod-gal.jpg' }],
      }

      const variants = [
        {
          id: 'var-black',
          title: 'Black',
          image: { id: 'img-black', url: '/black.jpg' },
          thumbnail: { id: 'img-legacy-thumb', url: '/legacy-thumb.jpg' },
          gallery: [
            { id: 'img-black-back', url: '/b-back.jpg' },
            { id: 'img-black-side', url: '/b-side.jpg' },
          ],
        },
      ]

      const { allImages, variantImageMap, imageVariantMap } = buildProductCarouselImages(
        product,
        variants,
      )

      expect(allImages).toHaveLength(3)
      expect(allImages[0].id).toBe('img-main')
      expect(allImages[1].id).toBe('img-prod-gal')
      expect(allImages[2].id).toBe('img-black')

      // Only variant.image is mapped; legacy variant thumbnail/gallery are omitted
      expect(variantImageMap['var-black']).toBe(2)
      expect(imageVariantMap[2]).toBe('var-black')
      expect(imageVariantMap[3]).toBeUndefined()
    })

    it('extracts variants directly from product.variants if not passed as second param', () => {
      const product = {
        id: 'prod-1',
        thumbnail: { id: 'img-main' },
        variants: [
          {
            id: 'v1',
            title: 'Variant 1',
            image: { id: 'img-v1' },
          },
        ],
      }

      const { allImages, variantImageMap } = buildProductCarouselImages(product)

      expect(allImages).toHaveLength(2)
      expect(variantImageMap['v1']).toBe(1)
    })

    it('deduplicates variant image matching product.gallery by _id, URL, relative path, or bare ID and points variantImageMap to existing slide', () => {
      const product = {
        id: 'prod-1',
        thumbnail: { id: 'img-main', url: 'https://cdn.example.com/media/main.jpg' },
        gallery: [
          { id: 'img-red', url: 'https://cdn.example.com/media/red.jpg' },
          { id: 'img-green', url: 'https://cdn.example.com/media/green.jpg' },
        ],
      }

      const variants = [
        // 1. Matches gallery item 0 (slide index 1) via `_id`
        { id: 'v-by-oid', image: { _id: 'img-red' } },
        // 2. Matches gallery item 1 (slide index 2) via relative pathname when ID differs/absent
        { id: 'v-by-path', image: { url: '/media/green.jpg' } },
        // 3. Matches main thumbnail (slide index 0) via unpopulated bare ID string
        { id: 'v-by-bare-id', image: 'img-main' },
        // 4. Unpopulated bare ID NOT in product gallery -> ignored cleanly (never rendered as broken URL)
        { id: 'v-unpopulated-missing', image: '67abc123def4560000111222' },
        // 5. Truly distinct variation image not in product gallery -> appended once at index 3
        { id: 'v-blue-1', image: { id: 'img-blue', url: '/media/blue.jpg' } },
        // 6. Another variation using that same newly-added blue image -> shares slide index 3 without duplicate
        { id: 'v-blue-2', image: { id: 'img-blue', url: 'https://cdn.example.com/media/blue.jpg' } },
      ]

      const { allImages, variantImageMap } = buildProductCarouselImages(product, variants)

      expect(allImages).toHaveLength(4)
      expect(allImages.map((img) => img.url)).toEqual([
        'https://cdn.example.com/media/main.jpg',
        'https://cdn.example.com/media/red.jpg',
        'https://cdn.example.com/media/green.jpg',
        '/media/blue.jpg',
      ])

      expect(variantImageMap['v-by-oid']).toBe(1)
      expect(variantImageMap['v-by-path']).toBe(2)
      expect(variantImageMap['v-by-bare-id']).toBe(0)
      expect(variantImageMap['v-unpopulated-missing']).toBeUndefined()
      expect(variantImageMap['v-blue-1']).toBe(3)
      expect(variantImageMap['v-blue-2']).toBe(3)
    })
  })

  describe('resolveRenderableMedia & getRenderableMediaIdentity', () => {
    it('skips bare IDs, numeric IDs, and /default/no_image.jpg in favor of populated fallback sources', () => {
      const fallbackThumb = { id: 'm-thumb', url: '/api/product-media/file/thumb.jpg' }

      expect(
        resolveRenderableMedia('67abc123def4560000111222', 42, '/default/no_image.jpg', fallbackThumb),
      ).toEqual(fallbackThumb)

      expect(resolveRenderableMedia('67abc123def4560000111222')).toBeNull()
      expect(resolveRenderableMedia('/default/no_image.jpg')).toBeNull()
      expect(resolveRenderableMedia({ id: 'only-id' })).toBeNull()
    })

    it('accepts populated thumbnailURL/sizes/filename media objects and computes stable identity', () => {
      const thumbDoc = {
        id: 'm-sized',
        thumbnailURL: '/api/product-media/file/watch-thumb.jpg',
      }
      expect(resolveRenderableMedia(thumbDoc)).toEqual(thumbDoc)
      expect(getRenderableMediaIdentity(thumbDoc)).toBe(
        'm-sized|/api/product-media/file/watch-thumb.jpg',
      )
    })
  })
})

