import React from 'react'
import type { GroupField } from 'payload'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className, style }: any) => (
    <img src={src || ''} alt={alt || ''} className={className} style={style} />
  ),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, editModeActive: false }),
  EditableText: ({ value, placeholder, as }: any) => {
    const Tag = as || 'span'
    return <Tag>{value || placeholder || ''}</Tag>
  },
  EditableImage: ({ alt }: any) => <img alt={alt || ''} />,
  EditableBackground: ({ children, className }: any) => (
    <section className={className}>{children}</section>
  ),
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

import { buttonField } from './button.field'
import { resolveButtonFieldProps } from '../utils/resolveButtonProps'
import { AsaasButton } from '../../ui/components/AsaasButton'
import {
  AsaasIcon,
  getAsaasIconComponent,
  getDynamicLucideIconKey,
  hasAsaasIcon,
} from '../../ui/components/AsaasIcon'
import { HeroSplitBlock } from '../../content/blocks/hero-split/HeroSplitBlock'
import { CTABannerBlock } from '../../content/blocks/page/cta-banner/CTABannerBlock'

function collectFields(fields: any[]): any[] {
  const result: any[] = []
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue
    result.push(field)
    if (Array.isArray(field.fields)) {
      result.push(...collectFields(field.fields))
    }
    if (Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (Array.isArray(tab?.fields)) {
          result.push(...collectFields(tab.fields))
        }
      }
    }
  }
  return result
}

describe('buttonField configuration & labels', () => {
  it('defines non-empty localized labels for variant, size, colors, and icon subfields', () => {
    const group = buttonField({
      overrides: { name: 'primaryButton', label: { en: 'Primary', ar: 'رئيسي' } },
    }) as GroupField
    const allFields = collectFields(group.fields as any[])

    const variantField = allFields.find((f) => f.name === 'variant')
    expect(variantField).toBeDefined()
    expect(variantField.type).toBe('select')
    expect(variantField.label?.en).toBeTruthy()
    expect(variantField.label?.ar).toBeTruthy()
    expect(variantField.options).toHaveLength(4)
    expect(variantField.options.map((o: any) => o.value)).toEqual([
      'primary',
      'secondary',
      'outline',
      'link',
    ])
    for (const opt of variantField.options) {
      expect(opt.label?.en).toBeTruthy()
      expect(opt.label?.ar).toBeTruthy()
    }

    const sizeField = allFields.find((f) => f.name === 'size')
    expect(sizeField).toBeDefined()
    expect(sizeField.type).toBe('select')
    expect(sizeField.label?.en).toBeTruthy()
    expect(sizeField.label?.ar).toBeTruthy()
    expect(sizeField.options).toHaveLength(4)
    expect(sizeField.options.map((o: any) => o.value)).toEqual(['default', 'sm', 'lg', 'icon'])
    for (const opt of sizeField.options) {
      expect(opt.label?.en).toBeTruthy()
      expect(opt.label?.ar).toBeTruthy()
    }

    const collapsible = allFields.find((f) => f.type === 'collapsible')
    expect(collapsible?.label?.en).toBeTruthy()
    expect(collapsible?.label?.ar).toBeTruthy()

    for (const fieldName of ['bgColour', 'textColour', 'iconPosition']) {
      const sub = allFields.find((f) => f.name === fieldName)
      expect(sub).toBeDefined()
      expect(sub.label?.en).toBeTruthy()
      expect(sub.label?.ar).toBeTruthy()
    }

    const iconPositionField = allFields.find((f) => f.name === 'iconPosition')
    expect(iconPositionField.admin?.width).toBe('40%')
    expect(iconPositionField.admin?.style?.marginInlineStart).toBe('auto')
    expect(iconPositionField.options.map((o: any) => o.value)).toEqual(['left', 'right'])
    for (const opt of iconPositionField.options) {
      expect(opt.label?.en).toBeTruthy()
      expect(opt.label?.ar).toBeTruthy()
    }

    const iconGroupField = allFields.find((f) => f.name === 'icon' && f.type === 'group')
    expect(iconGroupField).toBeDefined()
    expect(iconGroupField.admin?.width).toBe('50%')
    const iconNameField = iconGroupField.fields?.find((f: any) => f.name === 'name')
    expect(iconNameField).toBeDefined()
    expect(iconNameField.admin?.description?.en).toContain('Lucide')
    expect(iconNameField.admin?.description?.ar).toContain('Lucide')
    expect(iconNameField.admin?.description?.en).toContain('ArrowRight')
    expect(iconNameField.admin?.placeholder?.en).toBeTruthy()
    expect(iconNameField.admin?.components?.Field).toBe(
      '@bunyaan/asaas/admin/IconNameField#IconNameField',
    )
  })
})

describe('resolveButtonFieldProps', () => {
  it('applies caller defaults and strips empty color or empty icon objects', () => {
    const resolved = resolveButtonFieldProps(
      {
        variant: '',
        size: null,
        bgColour: '   ',
        textColour: '',
        icon: { name: null },
      },
      { variant: 'outline', size: 'large', iconPosition: 'left' },
    )

    expect(resolved).toEqual({
      variant: 'outline',
      size: 'large',
      iconPosition: 'left',
    })
  })

  it('prefers customColors over legacy bgColour/textColour and infers type: "name" for icons', () => {
    const resolved = resolveButtonFieldProps(
      {
        variant: 'secondary',
        size: 'sm',
        bgColour: '#111111',
        textColour: '#222222',
        customColors: {
          background: '#ff0000',
          foreground: '#ffffff',
          border: '#00ff00',
        },
        icon: { name: 'ArrowRight' },
        iconPosition: 'right',
      },
      { variant: 'primary', size: 'large' },
    )

    expect(resolved).toEqual({
      variant: 'secondary',
      size: 'sm',
      backgroundColor: '#ff0000',
      textColor: '#ffffff',
      borderColor: '#00ff00',
      icon: { name: 'ArrowRight', type: 'name' },
      iconPosition: 'right',
    })
  })

  it('drops none icons and empty media icons', () => {
    expect(resolveButtonFieldProps({ icon: { type: 'none', name: 'ArrowRight' } }).icon).toBeUndefined()
    expect(resolveButtonFieldProps({ icon: { type: 'media', media: null } }).icon).toBeUndefined()
    expect(
      resolveButtonFieldProps({ icon: { type: 'media', media: { url: '/icon.svg' } } }).icon,
    ).toEqual({ type: 'media', media: { url: '/icon.svg' } })
  })
})

describe('<AsaasButton /> variants, sizes, and icons', () => {
  it('supports all buttonField variants and sizes and applies matching size classes', () => {
    const expectedSizeClasses: Record<string, string> = {
      small: 'h-6',
      sm: 'h-6',
      medium: 'md:h-9',
      default: 'md:h-9',
      large: 'lg:h-11',
      lg: 'lg:h-11',
      icon: 'size-9 p-0',
    }

    for (const variant of ['primary', 'secondary', 'outline', 'link'] as const) {
      for (const size of ['sm', 'default', 'lg', 'icon', 'small', 'medium', 'large'] as const) {
        const html = renderToStaticMarkup(
          <AsaasButton
            href="/test"
            label={size === 'icon' ? undefined : 'Click Me'}
            variant={variant}
            size={size}
            icon={{ name: 'ArrowRight' }}
          />,
        )

        expect(html).toContain('<a ')
        expect(html).toContain('href="/test"')
        expect(html).toContain(expectedSizeClasses[size])
        expect(html).toContain('<svg')
        if (variant === 'link') {
          expect(html).toContain('underline')
        }
      }
    }
  })

  it('visually hides label with sr-only for size="icon" when an icon renders, and keeps readable width when empty', () => {
    const iconHtml = renderToStaticMarkup(
      <AsaasButton
        href="/icon-btn"
        label="Get Started"
        variant="outline"
        size="icon"
        icon={{ name: 'Rocket' }}
      />,
    )
    expect(iconHtml).toContain('size-9 p-0')
    expect(iconHtml).toContain('<svg')
    expect(iconHtml).toContain('class="sr-only"')
    expect(iconHtml).toContain('Get Started')

    const noIconHtml = renderToStaticMarkup(
      <AsaasButton
        href="/no-icon-btn"
        label="Fallback Label"
        variant="primary"
        size="icon"
        icon={{ name: null } as any}
      />,
    )
    expect(noIconHtml).toContain('min-w-9')
    expect(noIconHtml).not.toContain('sr-only')
  })

  it('resolves Lucide icons across PascalCase, kebab-case, JSX, Suffixes, and all dynamicIconImports entries', () => {
    for (const candidate of [
      'ArrowRight',
      'arrow-right',
      'rocket',
      'Rocket',
      'Home',
      'Download',
      'Send',
      'Shield',
      'Settings',
      'LuSparkles',
      'FaArrowRight',
      'lucide:external-link',
    ]) {
      expect(getAsaasIconComponent(candidate)).not.toBeNull()
    }

    for (const dynamicCandidate of [
      'MoveRight',
      'move-right',
      'Trophy',
      'CircleArrowRight',
      'TrendingUp',
      'MoveRightIcon',
      '<Trophy />',
      'LucideTrophy',
      'LuTrendingUp',
    ]) {
      expect(getDynamicLucideIconKey(dynamicCandidate)).toBeTruthy()
      expect(hasAsaasIcon(dynamicCandidate)).toBe(true)

      const html = renderToStaticMarkup(
        <AsaasButton
          href="/dynamic-icon"
          label="Dynamic Icon"
          variant="primary"
          size="sm"
          icon={{ name: dynamicCandidate }}
        />,
      )
      expect(html).toContain('aria-hidden="true"')
      expect(html).toContain('size-3.5')
    }

    // Direct <AsaasIcon name="..." /> works without explicit type="name"
    const directSvg = renderToStaticMarkup(<AsaasIcon name="Sparkles" className="size-4" />)
    expect(directSvg).toContain('<svg')
  })

  it('omits empty icon wrapper spans when CMS icon group has { name: null } or unknown icon name', () => {
    const html = renderToStaticMarkup(
      <AsaasButton
        href="/empty-icon"
        label="No Icon"
        variant="primary"
        size="lg"
        icon={{ name: null } as any}
      />,
    )

    expect(html).toContain('No Icon')
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('aria-hidden="true"')

    const unknownHtml = renderToStaticMarkup(
      <AsaasButton
        href="/unknown-icon"
        label="Unknown Icon"
        variant="primary"
        size="sm"
        icon={{ name: 'CompletelyUnknownIconNameXyz' } as any}
      />,
    )
    expect(unknownHtml).toContain('Unknown Icon')
    expect(unknownHtml).not.toContain('<svg')
    expect(unknownHtml).not.toContain('aria-hidden="true"')
  })
})

describe('End-to-end block rendering with real <AsaasButton /> & <AsaasIcon />', () => {
  it('renders HeroSplitBlock primary/secondary button variants, sizes, icons, and custom colors', () => {
    const html = renderToStaticMarkup(
      <HeroSplitBlock
        id="blk_hero_e2e"
        pageId=""
        title="E2E Hero"
        showTrustProof={false}
        primaryButton={{
          link: { type: 'custom', url: '/go', label: 'Launch App' },
          variant: 'secondary',
          size: 'sm',
          icon: { name: 'rocket' },
          iconPosition: 'right',
        }}
        secondaryButton={{
          link: { type: 'custom', url: '/learn', label: 'Watch Demo' },
          variant: 'link',
          size: 'lg',
          icon: { name: 'arrow-right' },
          iconPosition: 'left',
        }}
      />,
    )

    expect(html).toContain('data-variant="secondary"')
    expect(html).toContain('data-size="sm"')
    expect(html).toContain('h-6')
    expect(html).toContain('background-color:var(--secondary)')

    expect(html).toContain('data-variant="link"')
    expect(html).toContain('data-size="lg"')
    expect(html).toContain('lg:h-11')
    expect(html).toContain('underline')
    expect(html).toContain('<svg')
  })

  it('allows overriding CTABannerBlock button variants without section override colors clobbering outline/link', () => {
    const html = renderToStaticMarkup(
      <CTABannerBlock
        id="blk_cta_e2e"
        blockType="ctaBanner"
        title="CTA Title"
        variant="simple"
        primaryButton={{
          link: { type: 'custom', url: '/cta1', label: 'Outline Primary' },
          variant: 'outline',
          size: 'sm',
        }}
        secondaryButton={{
          link: { type: 'custom', url: '/cta2', label: 'Secondary Solid' },
          variant: 'secondary',
          size: 'default',
        }}
      />,
    )

    expect(html).toContain('data-variant="outline"')
    expect(html).toContain('background-color:transparent')
    expect(html).toContain('data-variant="secondary"')
    expect(html).toContain('background-color:var(--secondary)')
  })
})
