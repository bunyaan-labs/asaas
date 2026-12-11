import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  EmptyImagePlaceholder,
  EditableImage,
} from '../../../../../frontend-editor/src/client'

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/login',
  useSearchParams: () => new URLSearchParams(),
}))

// Mock next/image to verify it receives sanitized URL or throws on invalid URL
vi.mock('next/image', () => ({
  default: (props: any) => {
    // Replicate Next.js Image URL constructor check:
    if (typeof props.src === 'string' && !props.src.startsWith('/')) {
      new URL(props.src) // will throw if invalid URL, simulating Next.js behavior
    }
    return React.createElement('img', {
      src: props.src,
      alt: props.alt,
      className: props.className,
      style: props.style,
      onError: props.onError,
    })
  },
}))

// Mock FrontendEdit context (default: non-edit mode)
vi.mock('../../../../../frontend-editor/src/FrontendEdit.provider', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    ...actual,
    useFrontendEdit: () => ({
      canEdit: false,
      editModeActive: false,
      locale: 'en',
    }),
  }
})

describe('EmptyImagePlaceholder & EditableImage Resilience', () => {
  it('renders EmptyImagePlaceholder with accessible role="img" and default icon', () => {
    const html = renderToStaticMarkup(
      <EmptyImagePlaceholder className="w-full h-full object-cover" alt="Custom alt" />,
    )
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="Custom alt"')
    expect(html).toContain('svg')
  })

  it('renders localized Arabic empty image label when requested', () => {
    const html = renderToStaticMarkup(
      <EmptyImagePlaceholder isArabic={true} showLabel={true} />,
    )
    expect(html).toContain('aria-label="صورة فارغة"')
    expect(html).toContain('لا توجد صورة')
  })

  it('safely recovers when value is a MongoDB ObjectId (unpopulated relation)', () => {
    // Previously, this threw: "Failed to construct 'URL': Invalid URL" and crashed the page
    const unpopulatedId = '674c20d75f28a8d11c79a1f2'
    let html = ''
    expect(() => {
      html = renderToStaticMarkup(
        <EditableImage
          value={unpopulatedId}
          pageId="page_123"
          blockId="block_456"
          field="backgroundImage"
          className="object-cover w-full h-full"
          alt="Login background"
        />,
      )
    }).not.toThrow()

    // Must render the empty image placeholder instead of crashing
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="Login background"')
  })

  it('safely recovers when value is null or empty', () => {
    let html = ''
    expect(() => {
      html = renderToStaticMarkup(
        <EditableImage
          value={null}
          pageId="page_123"
          blockId="block_456"
          field="backgroundImage"
          className="object-cover w-full h-full"
          alt="Login background"
        />,
      )
    }).not.toThrow()

    expect(html).toContain('role="img"')
  })

  it('safely recovers when value contains an invalid URL string', () => {
    let html = ''
    expect(() => {
      html = renderToStaticMarkup(
        <EditableImage
          value="invalid url with spaces"
          pageId="page_123"
          blockId="block_456"
          field="backgroundImage"
          className="object-cover w-full h-full"
          alt="Login background"
        />,
      )
    }).not.toThrow()

    expect(html).toContain('role="img"')
  })

  it('renders Next.js Image normally when given a valid URL', () => {
    const html = renderToStaticMarkup(
      <EditableImage
        value={{ url: '/media/login-hero.jpg' }}
        pageId="page_123"
        blockId="block_456"
        field="backgroundImage"
        className="object-cover w-full h-full"
        alt="Login background"
      />,
    )

    expect(html).toContain('src="/media/login-hero.jpg"')
    expect(html).toContain('alt="Login background"')
  })
})
