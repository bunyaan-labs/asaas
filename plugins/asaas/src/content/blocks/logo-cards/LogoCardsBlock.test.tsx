import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  resolveMediaUrl,
  resolveMediaDimensions,
  isSvgMedia,
} from '../../../../../frontend-editor/src/utils/media'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    width,
    height,
    quality,
    sizes,
    unoptimized,
    className,
    style,
  }: any) => (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      data-quality={quality !== undefined ? String(quality) : undefined}
      data-sizes={sizes}
      data-unoptimized={unoptimized ? 'true' : 'false'}
      className={className}
      style={style}
    />
  ),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (key: string) => key,
  }),
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ href, label, className }: any) => (
    <a href={href || '#'} className={className}>
      {label}
    </a>
  ),
}))

vi.mock('@/core', async () => {
  const { resolveButtonFieldProps } = await import('../../../core/utils/resolveButtonProps')
  return {
    resolveButtonFieldProps,
    resolveLink: (link: any) => ({
      href: link?.url || '',
      label: link?.label || '',
      newTab: Boolean(link?.newTab),
    }),
  }
})

import { LogoCardsBlock } from './LogoCardsBlock'

describe('<LogoCardsBlock /> image sizing & rendering clarity', () => {
  it('renders proportionally large logo stage and preserves native sharpness for <= 800px raster logos', () => {
    const html = renderToStaticMarkup(
      <LogoCardsBlock
        id="block_logos"
        blockType="logoCards"
        title="Engineered on Modern Open Technologies"
        cards={[
          {
            id: 'card_1',
            card: {
              title: 'Payload CMS v3',
              image: {
                // Intentionally leave fit null to verify contain fallback isn't overridden to cover
                fit: null,
                image: {
                  id: 'media_1',
                  url: '/api/page-media/file/asaas-tech-payload.png',
                  alt: 'Payload CMS v3',
                  mimeType: 'image/png',
                  width: 600,
                  height: 400,
                } as any,
              },
              link: {
                type: 'custom',
                url: 'https://payloadcms.com',
                label: 'Payload CMS',
              },
            },
          },
        ]}
      />,
    )

    // Responsive grid layout: 2 per row on mobile/small, 3 on md, 4 on large screens
    expect(html).toContain('grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4')

    // Compact, well-proportioned responsive logo stage with width cap for contain logos
    expect(html).toContain('h-14 sm:h-16 md:h-20')
    expect(html).toContain('max-w-[144px] sm:max-w-[176px] md:max-w-[200px]')
    expect(html).toContain('h-full w-full rounded-2xl')
    expect(html).not.toContain('h-24 sm:h-28 md:h-32')
    expect(html).not.toContain('md:h-44')
    expect(html).not.toContain('group-hover:scale-105')

    // Intrinsic image dimensions from media metadata instead of hardcoded 1920x1080
    expect(html).toContain('width="600"')
    expect(html).toContain('height="400"')

    // Null fit in group must respect card's 'contain' default rather than forcing 'cover'
    expect(html).toContain('object-fit:contain')
    expect(html).toContain('object-contain')

    // <= 800px raster logo keeps original lossless pixels without lossy recompression
    expect(html).toContain('data-unoptimized="true"')
  })

  it('passes quality=100 and responsive desktop/mobile sizes for high-resolution raster logos (> 800px)', () => {
    const html = renderToStaticMarkup(
      <LogoCardsBlock
        id="block_logos_hd"
        blockType="logoCards"
        cards={[
          {
            id: 'card_hd',
            card: {
              title: 'High-Res Partner',
              image: {
                fit: 'cover',
                image: {
                  id: 'media_hd',
                  url: '/api/page-media/file/partner-hd.png',
                  alt: 'Partner Logo HD',
                  mimeType: 'image/png',
                  width: 1600,
                  height: 1066,
                } as any,
              },
            },
          },
        ]}
      />,
    )

    expect(html).toContain('width="1600"')
    expect(html).toContain('height="1066"')
    expect(html).toContain('data-quality="100"')
    expect(html).toContain('data-sizes="(max-width: 639px) 50vw, 480px"')
    expect(html).toContain('data-unoptimized="false"')
    expect(html).toContain('object-fit:cover')
    expect(html).not.toContain('max-w-[144px] sm:max-w-[176px] md:max-w-[200px]')
  })

  it('automatically marks SVG vector logos as unoptimized to preserve crisp edges', () => {
    const html = renderToStaticMarkup(
      <LogoCardsBlock
        id="block_logos_svg"
        blockType="logoCards"
        cards={[
          {
            id: 'card_svg',
            card: {
              title: 'Vector Brand',
              image: {
                fit: 'contain',
                image: {
                  id: 'media_svg',
                  url: '/api/page-media/file/brand.svg',
                  alt: 'Vector Brand',
                  mimeType: 'image/svg+xml',
                  width: 1200,
                  height: 400,
                } as any,
              },
            },
          },
        ]}
      />,
    )

    expect(html).toContain('width="1200"')
    expect(html).toContain('height="400"')
    expect(html).toContain('data-unoptimized="true"')
  })
})

describe('frontend-editor media utilities clarity helpers', () => {
  it('prefers full url, then larger image sizes before falling back to thumbnailURL', () => {
    expect(
      resolveMediaUrl({
        url: null,
        thumbnailURL: '/thumb.jpg',
        sizes: {
          thumbnail: { url: '/sizes-thumb.jpg' },
          tablet: { url: '/tablet.jpg' },
        },
      }),
    ).toBe('/tablet.jpg')

    expect(
      resolveMediaUrl({
        url: null,
        thumbnailURL: '/thumb.jpg',
        sizes: {},
      }),
    ).toBe('/thumb.jpg')
  })

  it('extracts intrinsic dimensions with 1920x1080 fallback and detects SVG media', () => {
    expect(resolveMediaDimensions({ width: 600, height: 400 })).toEqual({
      width: 600,
      height: 400,
    })
    expect(resolveMediaDimensions({ url: '/x.png' })).toEqual({ width: 1920, height: 1080 })

    expect(isSvgMedia('/logos/mark.svg?v=2')).toBe(true)
    expect(isSvgMedia('/media/file', { mimeType: 'image/svg+xml' })).toBe(true)
    expect(isSvgMedia('/logos/mark.png', { mimeType: 'image/png' })).toBe(false)
  })
})
