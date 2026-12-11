import { describe, it, expect } from 'vitest'
import { resolveMediaUrl, resolveUrl, sanitizeMediaUrl } from './resolveUrl'
import {
  resolveMediaUrl as feResolveMediaUrl,
  isValidImageUrl,
  sanitizeImageUrl,
  EMPTY_IMAGE_SVG_DATA_URI,
} from '../../../../frontend-editor/src/utils/media'

describe('resolveUrl & sanitizeMediaUrl (core utilities)', () => {
  it('returns null for empty, undefined or null values', () => {
    expect(sanitizeMediaUrl(null)).toBeNull()
    expect(sanitizeMediaUrl(undefined)).toBeNull()
    expect(sanitizeMediaUrl('')).toBeNull()
    expect(sanitizeMediaUrl('   ')).toBeNull()
    expect(sanitizeMediaUrl('undefined')).toBeNull()
    expect(sanitizeMediaUrl('null')).toBeNull()
    expect(sanitizeMediaUrl('[object Object]')).toBeNull()
  })

  it('rejects MongoDB ObjectIds and unpopulated relation IDs', () => {
    const objectId = '674c20d75f28a8d11c79a1f2'
    expect(sanitizeMediaUrl(objectId)).toBeNull()
    expect(resolveMediaUrl(objectId)).toBeNull()
    expect(resolveUrl(objectId)).toBeNull()
  })

  it('rejects malformed strings that would crash new URL() in Next.js Image', () => {
    expect(sanitizeMediaUrl('not-a-valid-url-without-slashes')).toBeNull()
    expect(sanitizeMediaUrl('http:// invalid url with spaces')).toBeNull()
  })

  it('accepts root-relative paths', () => {
    expect(sanitizeMediaUrl('/media/photo.jpg')).toBe('/media/photo.jpg')
    expect(sanitizeMediaUrl('/_next/static/media/banner.png')).toBe('/_next/static/media/banner.png')
  })

  it('normalizes relative upload/media paths by prefixing leading slash', () => {
    expect(sanitizeMediaUrl('media/photo.jpg')).toBe('/media/photo.jpg')
    expect(sanitizeMediaUrl('uploads/avatar.png')).toBe('/uploads/avatar.png')
    expect(sanitizeMediaUrl('static/images/logo.svg')).toBe('/static/images/logo.svg')
    expect(sanitizeMediaUrl('api/media/file/doc.png')).toBe('/api/media/file/doc.png')
  })

  it('accepts valid absolute URLs and protocol-relative URLs', () => {
    expect(sanitizeMediaUrl('https://example.com/images/hero.webp')).toBe(
      'https://example.com/images/hero.webp',
    )
    expect(sanitizeMediaUrl('http://cdn.store.com/item.png')).toBe(
      'http://cdn.store.com/item.png',
    )
    expect(sanitizeMediaUrl('//cdn.example.com/asset.jpg')).toBe(
      'https://cdn.example.com/asset.jpg',
    )
  })

  it('preserves data URIs and blob URLs', () => {
    const dataUri = 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E'
    const blobUrl = 'blob:http://localhost:3000/1234-5678'
    expect(sanitizeMediaUrl(dataUri)).toBe(dataUri)
    expect(sanitizeMediaUrl(blobUrl)).toBe(blobUrl)
  })

  it('resolves populated media document objects safely', () => {
    expect(
      resolveMediaUrl({
        id: '123',
        url: '/media/sample.jpg',
        alt: 'Sample',
      }),
    ).toBe('/media/sample.jpg')

    expect(
      resolveMediaUrl({
        id: '123',
        thumbnailURL: '/media/thumb.jpg',
      }),
    ).toBe('/media/thumb.jpg')

    // Document with invalid URL falls back to null
    expect(
      resolveMediaUrl({
        id: '123',
        url: '674c20d75f28a8d11c79a1f2',
      }),
    ).toBeNull()
  })
})

describe('frontend-editor media utilities', () => {
  it('validates URLs accurately with isValidImageUrl', () => {
    expect(isValidImageUrl('/media/banner.jpg')).toBe(true)
    expect(isValidImageUrl('https://cdn.site.com/image.png')).toBe(true)
    expect(isValidImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true)
    expect(isValidImageUrl('blob:http://localhost:3000/uuid')).toBe(true)

    // Invalid URLs
    expect(isValidImageUrl('674c20d75f28a8d11c79a1f2')).toBe(false)
    expect(isValidImageUrl('')).toBe(false)
    expect(isValidImageUrl(null)).toBe(false)
    expect(isValidImageUrl(undefined)).toBe(false)
    expect(isValidImageUrl('invalid-url-with spaces')).toBe(false)
  })

  it('sanitizes frontend editor media URLs with feResolveMediaUrl', () => {
    const unpopulatedId = '674c20d75f28a8d11c79a1f2'
    expect(feResolveMediaUrl(unpopulatedId)).toBeNull()
    expect(feResolveMediaUrl('/media/banner.jpg')).toBe('/media/banner.jpg')
    expect(feResolveMediaUrl({ url: unpopulatedId })).toBeNull()
    expect(feResolveMediaUrl({ url: '/media/valid.png' })).toBe('/media/valid.png')
    expect(feResolveMediaUrl({ sizes: { card: { url: '/media/card.png' } } })).toBe(
      '/media/card.png',
    )
  })

  it('provides a valid EMPTY_IMAGE_SVG_DATA_URI', () => {
    expect(EMPTY_IMAGE_SVG_DATA_URI).toContain('data:image/svg+xml')
    expect(isValidImageUrl(EMPTY_IMAGE_SVG_DATA_URI)).toBe(true)
    expect(sanitizeImageUrl(EMPTY_IMAGE_SVG_DATA_URI)).toBe(EMPTY_IMAGE_SVG_DATA_URI)
  })
})

