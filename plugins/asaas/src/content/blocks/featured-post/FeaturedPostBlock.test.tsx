import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi, beforeEach } from 'vitest'

const mockFindByID = vi.fn()
const mockFind = vi.fn()

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('payload', () => ({
  getPayload: vi.fn(async () => ({
    findByID: mockFindByID,
    find: mockFind,
  })),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className, style }: any) => (
    <img src={src} alt={alt} className={className} style={style} />
  ),
}))

vi.mock('@/core', () => ({
  getRequestLocale: vi.fn(async () => 'en'),
  cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' '),
  formatDateTime: (iso: string) => iso,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (k: string) => k,
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { postsSlug: 'posts' },
  }),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  EditableText: ({ value, placeholder }: any) => <span>{value || placeholder}</span>,
  useFrontendEdit: () => ({
    canEdit: false,
    editModeActive: false,
    locale: 'en',
  }),
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ href, label }: any) => <a href={href}>{label}</a>,
  MediaRenderer: ({ src, fit, alt, className, editable }: any) => {
    const resolved =
      src && typeof src === 'object' && 'image' in src ? src.image : src
    const url = typeof resolved === 'string' ? resolved : resolved?.url || ''
    return (
      <img
        src={url}
        alt={alt || ''}
        data-fit={fit}
        data-editable-field={editable?.field || ''}
        data-editable-collection={editable?.collection || ''}
        className={className}
      />
    )
  },
}))

import { FeaturedPost } from './config'
import { FeaturedPostBlock } from './FeaturedPostBlock'
import { FeaturedPostBlockClient } from './FeaturedPostBlockClient'

const samplePost = {
  id: 'post_1',
  slug: 'getting-started-with-asaas',
  title: 'Getting Started with Asaas',
  excerpt: 'Learn how to launch faster.',
  heroImage: null,
  publishedAt: '2026-01-01T00:00:00.000Z',
  readingTime: '3 min read',
  categories: [{ id: 'cat_1', title: 'Guides' }],
  authors: [{ name: 'Asaas Team' }],
}

describe('FeaturedPost block admin config & frontend rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('defines an Admin Panel image upload field (page-media) and fit option on FeaturedPost config', () => {
    const imageGroupField = FeaturedPost.fields.find(
      (f: any) => f && 'name' in f && f.name === 'image',
    ) as any

    expect(imageGroupField).toBeDefined()
    expect(imageGroupField.type).toBe('group')

    const uploadField = imageGroupField.fields.find((f: any) => f.name === 'image')
    const fitField = imageGroupField.fields.find((f: any) => f.name === 'fit')

    expect(uploadField).toBeDefined()
    expect(uploadField.type).toBe('upload')
    expect(uploadField.relationTo).toBe('page-media')

    expect(fitField).toBeDefined()
    expect(fitField.type).toBe('select')
    expect(fitField.options.map((o: any) => o.value)).toEqual(['cover', 'contain', 'fill'])
  })

  it('displays the uploaded block image when post has no heroImage and respects fit selection', () => {
    const html = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_1"
        pageId="page_1"
        sectionTitle="Featured Article"
        image={{
          fit: 'contain',
          image: {
            id: 'media_block_1',
            url: '/api/page-media/file/custom-featured.png',
            alt: 'Custom Featured Visual',
          },
        }}
        post={samplePost}
      />,
    )

    expect(html).toContain('src="/api/page-media/file/custom-featured.png"')
    expect(html).toContain('alt="Custom Featured Visual"')
    expect(html).toContain('data-fit="contain"')
    expect(html).toContain('object-contain')
    expect(html).toContain('data-editable-field="image.image"')
    expect(html).toContain('data-editable-collection="page-media"')
  })

  it('prioritizes block image over post.heroImage when both are set', () => {
    const html = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_2"
        pageId="page_1"
        image={{
          fit: 'cover',
          image: {
            id: 'media_override',
            url: '/api/page-media/file/block-override.jpg',
            alt: 'Override Image',
          },
        }}
        post={{
          ...samplePost,
          heroImage: {
            id: 'media_post',
            url: '/api/post-media/file/post-hero.jpg',
            alt: 'Post Hero Image',
          },
        }}
      />,
    )

    expect(html).toContain('src="/api/page-media/file/block-override.jpg"')
    expect(html).not.toContain('post-hero.jpg')
  })

  it('falls back to post.heroImage when block image is empty, and shows placeholder when neither exists', () => {
    const withPostImageHtml = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_3"
        pageId="page_1"
        image={{ image: null, fit: 'cover' }}
        post={{
          ...samplePost,
          heroImage: {
            id: 'media_post',
            url: '/api/post-media/file/post-hero.jpg',
            alt: 'Post Hero Image',
          },
        }}
      />,
    )
    expect(withPostImageHtml).toContain('src="/api/post-media/file/post-hero.jpg"')

    const withoutAnyImageHtml = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_4"
        pageId="page_1"
        image={null}
        post={samplePost}
      />,
    )
    expect(withoutAnyImageHtml).not.toContain('<img ')
  })

  it('resolves an unpopulated block image ID on the server and passes it to client component', async () => {
    mockFindByID.mockImplementation(async ({ collection, id }: any) => {
      if (collection === 'page-media' && id === 'media_999') {
        return {
          id: 'media_999',
          url: '/api/page-media/file/resolved-from-id.webp',
          alt: 'Resolved Block Image',
        }
      }
      return null
    })

    const element = await FeaturedPostBlock({
      id: 'fp_block_srv',
      pageId: 'page_1',
      image: { image: 'media_999', fit: 'fill' },
      post: {
        ...samplePost,
        populatedAuthors: [{ name: 'Asaas Team' }],
      },
      locale: 'en',
    })

    const html = renderToStaticMarkup(element as React.ReactElement)

    expect(mockFindByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'page-media',
        id: 'media_999',
      }),
    )
    expect(html).toContain('src="/api/page-media/file/resolved-from-id.webp"')
    expect(html).toContain('data-fit="fill"')
  })

  it('constrains the media column in an explicit aspect-ratio inset frame so Cover, Contain & Fill take visible effect', () => {
    const html = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_fit_frame"
        pageId="page_1"
        image={{
          fit: 'contain',
          image: {
            id: 'media_fit_1',
            url: '/api/page-media/file/square-graphic.png',
            alt: 'Square Graphic',
          },
        }}
        post={{
          ...samplePost,
          excerpt: 'Line one\n  Line two with spaces',
        }}
      />,
    )

    expect(html).not.toContain('lg:aspect-auto')
    expect(html).toContain('lg:aspect-[16/10]')
    expect(html).toContain('absolute inset-0 h-full w-full')
    expect(html).toContain('object-contain')
    expect(html).toContain('data-fit="contain"')
    expect(html).toContain('whitespace-pre-wrap')
  })

  it('applies block-level image.fit even when displaying fallback post.heroImage', () => {
    const html = renderToStaticMarkup(
      <FeaturedPostBlockClient
        id="fp_block_fallback_fit"
        pageId="page_1"
        image={{ image: null, fit: 'contain' }}
        post={{
          ...samplePost,
          heroImage: {
            image: {
              id: 'media_post_fit',
              url: '/api/post-media/file/post-hero-fit.jpg',
              alt: 'Post Hero With Fit',
            },
            fit: 'cover',
          },
        }}
      />,
    )

    expect(html).toContain('src="/api/post-media/file/post-hero-fit.jpg"')
    expect(html).toContain('data-fit="contain"')
    expect(html).toContain('object-contain')
  })
})
