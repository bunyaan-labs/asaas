import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockFrontendEditState = {
  canEdit: false,
  editModeActive: false,
  locale: 'en',
}

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className, style, unoptimized }: any) => (
    <img
      src={src || ''}
      alt={alt || ''}
      className={className}
      style={style}
      data-unoptimized={unoptimized ? 'true' : 'false'}
    />
  ),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => mockFrontendEditState,
  EditableText: ({ value, placeholder, field, as }: any) => {
    const Tag = as || 'span'
    return <Tag data-editable-text-field={field}>{value || placeholder || ''}</Tag>
  },
  EditableImage: ({ value, field, fitField, collection, alt, className }: any) => {
    const resolvedSrc =
      typeof value === 'string'
        ? value
        : value?.image?.url || value?.url || ''
    return (
      <div
        data-editable-image-field={field}
        data-editable-fit-field={fitField || ''}
        data-collection={collection || ''}
        data-alt={alt || ''}
        className={className}
      >
        {resolvedSrc ? <img src={resolvedSrc} alt={alt || ''} /> : null}
      </div>
    )
  },
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (key: string) => key,
  }),
}))

vi.mock('@/theme/providers/Theme.provider', () => ({
  useTheme: () => ({
    isDark: false,
    themeMode: 'light',
    buttons: {
      primary: { backgroundColor: '#111111', color: '#ffffff' },
      secondary: { backgroundColor: '#eeeeee', color: '#111111' },
    },
    palette: { accent: '#0066cc' },
  }),
}))

vi.mock('@/ui', async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>()
  return {
    ...actual,
    AsaasButton: ({
      href,
      label,
      className,
      variant,
      size,
      backgroundColor,
      textColor,
      borderColor,
      icon,
      iconPosition,
    }: any) => (
      <a
        href={href || '#'}
        className={className}
        data-variant={variant || ''}
        data-size={size || ''}
        data-bg={backgroundColor || ''}
        data-color={textColor || ''}
        data-border={borderColor || ''}
        data-icon-name={icon?.name || ''}
        data-icon-type={icon?.type || ''}
        data-icon-pos={iconPosition || ''}
      >
        {label}
      </a>
    ),
  }
})

import { HeroSplitBlock } from './HeroSplitBlock'
import { HeroSplit as HeroSplitConfig } from './config'

describe('<HeroSplitBlock /> trust avatars & admin configurability', () => {
  beforeEach(() => {
    mockFrontendEditState.canEdit = false
    mockFrontendEditState.editModeActive = false
  })

  it('renders crisp built-in portrait avatars and centered counter badge when no custom avatars are configured', () => {
    const html = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_hero_split"
        pageId=""
        title="The Free Open-Source Plugin"
        showTrustProof={true}
      />,
    )

    // No broken fallback image or conflicting inline-block + flex classes
    expect(html).not.toContain('/default/no_image.jpg')
    expect(html).not.toContain('inline-block h-9 w-9')

    // Centered counter badge via inline-flex
    expect(html).toContain('inline-flex h-9 min-w-9 shrink-0 items-center justify-center')
    expect(html).toContain('+10k')

    // All 3 default illustrated SVG portrait data URIs render via unoptimized <Image />
    expect(html).toContain('Customer portrait 1')
    expect(html).toContain('Customer portrait 2')
    expect(html).toContain('Customer portrait 3')
    expect(html).toContain('data:image/svg+xml;charset=utf-8,')
    expect(html).toContain('data-unoptimized="true"')
  })

  it('renders custom admin-uploaded avatar photos and custom counter badge cleanly', () => {
    const html = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_hero_custom"
        pageId="page_1"
        title="Hero Title"
        showTrustProof={true}
        trustCountBadge="+25k"
        trustAvatars={[
          {
            id: 'av_1',
            alt: 'Sarah Connor',
            image: {
              fit: 'cover',
              image: {
                id: 'media_av_1',
                url: '/api/page-media/file/sarah.jpg',
                alt: 'Sarah Connor',
              },
            },
          },
          {
            id: 'av_2',
            alt: 'Ali Hassan',
            image: {
              fit: 'cover',
              image: null, // partially filled row falls back safely to default portrait
            },
          },
        ]}
      />,
    )

    expect(html).toContain('/api/page-media/file/sarah.jpg')
    expect(html).toContain('alt="Sarah Connor"')
    expect(html).toContain('alt="Ali Hassan"')
    expect(html).toContain('+25k')
    expect(html).not.toContain('/default/no_image.jpg')
  })

  it('exposes Frontend Editor EditableImage and EditableText targets for trust avatars and counter badge', () => {
    mockFrontendEditState.canEdit = true
    mockFrontendEditState.editModeActive = true

    const html = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_hero_edit"
        pageId="page_edit"
        title="Hero Title"
        showTrustProof={true}
      />,
    )

    expect(html).toContain('data-editable-image-field="trustAvatars.0.image"')
    expect(html).toContain('data-editable-fit-field="trustAvatars.0.image.fit"')
    expect(html).toContain('data-editable-image-field="trustAvatars.1.image"')
    expect(html).toContain('data-editable-image-field="trustAvatars.2.image"')
    expect(html).toContain('data-collection="page-media"')
    expect(html).toContain('data-editable-text-field="trustCountBadge"')
  })

  it('defines trustAvatars and trustCountBadge fields in HeroSplit Payload block config', () => {
    const findField = (fields: any[], name: string): any => {
      for (const f of fields) {
        if (f?.name === name) return f
        if (Array.isArray(f?.fields)) {
          const found = findField(f.fields, name)
          if (found) return found
        }
      }
      return undefined
    }

    const trustAvatarsField = findField(HeroSplitConfig.fields as any[], 'trustAvatars')
    expect(trustAvatarsField).toBeDefined()
    expect(trustAvatarsField.type).toBe('array')
    expect(trustAvatarsField.maxRows).toBe(6)

    const avatarImageGroup = findField(trustAvatarsField.fields, 'image')
    expect(avatarImageGroup?.type).toBe('group')
    expect(findField(avatarImageGroup.fields, 'image')?.relationTo).toBe('page-media')

    const trustCountField = findField(HeroSplitConfig.fields as any[], 'trustCountBadge')
    expect(trustCountField?.type).toBe('text')
    expect(trustCountField?.defaultValue).toBe('+10k')
    expect(trustCountField?.localized).toBe(true)
  })

  it('forwards buttonField variant, size, custom colors, and icon to AsaasButton', () => {
    const html = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_hero_btns"
        pageId=""
        title="Styled Hero"
        primaryButton={
          {
            link: { type: 'custom', url: '/start', label: 'Start Now' },
            variant: 'secondary',
            size: 'sm',
            bgColour: '#123456',
            textColour: '#abcdef',
            icon: { name: 'ArrowRight' },
            iconPosition: 'right',
          } as any
        }
        secondaryButton={
          {
            link: { type: 'custom', url: '/docs', label: 'Docs' },
            variant: 'link',
            size: 'lg',
            icon: { name: null },
          } as any
        }
      />,
    )

    expect(html).toContain('data-variant="secondary"')
    expect(html).toContain('data-size="sm"')
    expect(html).toContain('data-bg="#123456"')
    expect(html).toContain('data-color="#abcdef"')
    expect(html).toContain('data-icon-name="ArrowRight"')
    expect(html).toContain('data-icon-type="name"')
    expect(html).toContain('data-icon-pos="right"')

    expect(html).toContain('data-variant="link"')
    expect(html).toContain('data-size="lg"')
  })
})
