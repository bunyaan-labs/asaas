import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const { mockAsaasState } = vi.hoisted(() => ({
  mockAsaasState: {
    current: null as any,
  },
}))

vi.mock('@bunyaan/asaas/sdk', () => ({
  useAsaas: () => mockAsaasState.current,
  EditableText: ({ value, pageId, blockId, field, locale, multiline }: any) =>
    React.createElement(
      'span',
      {
        'data-editable-text': field,
        'data-editable-page': pageId ?? '',
        'data-editable-block': blockId ?? '',
        'data-editable-locale': locale ?? '',
        'data-editable-multiline': multiline ? 'true' : 'false',
      },
      value,
    ),
  EditableImage: ({ value, pageId, blockId, field, fitField, locale, collection, alt, className }: any) =>
    React.createElement('img', {
      src: value?.image?.url || '/placeholder.png',
      alt: alt || '',
      className,
      'data-editable-image': field,
      'data-editable-fit-field': fitField ?? '',
      'data-editable-page': pageId ?? '',
      'data-editable-block': blockId ?? '',
      'data-editable-locale': locale ?? '',
      'data-editable-collection': collection ?? '',
    }),
  resolveButtonFieldProps: (_btn: any, defaults: any) => ({
    variant: defaults?.variant || 'primary',
    size: defaults?.size || 'large',
  }),
  resolveLink: (linkObj: any) =>
    linkObj?.url ? { href: linkObj.url, newTab: Boolean(linkObj.newTab) } : null,
  cn: (...inputs: any[]) => inputs.filter(Boolean).join(' '),
}))

vi.mock('@bunyaan/asaas/ui', () => ({
  AsaasButton: ({
    label,
    href,
    newTab: _newTab,
    variant: _variant,
    size: _size,
    className,
  }: any) => React.createElement('a', { href: href || '#', className }, label),
  AsaasIcon: ({ name, className }: any) =>
    React.createElement('span', { 'data-icon': name, className }),
}))

import { LearningHeroBlock } from '../../src/blocks/learning-hero/config'
import { demoExtraBlocks } from '../../src/blocks/config'
import { demoBlockComponents } from '../../src/blocks/components'
import { LearningHeroBlockComponent } from '../../src/blocks/learning-hero/Component'

function createMockAsaas(locale: 'en' | 'ar', isEditorActive = true) {
  const isRtl = locale === 'ar'
  return {
    i18n: {
      locale,
      dir: isRtl ? 'rtl' : 'ltr',
      isRtl,
      localizeText: (val: any) => {
        if (!val) return ''
        if (typeof val === 'string') return val
        return val[locale] || val.en || val.ar || ''
      },
    },
    theme: {
      sectionBg: (alt?: boolean) =>
        alt ? 'bg-surface theme-alt-bg text-foreground' : 'bg-background text-foreground',
    },
    routing: {
      urls: {
        contact: '/contact',
      },
    },
    editor: {
      isActive: isEditorActive,
      editableProps: (pageId: string, blockId: string, field: string) => ({
        pageId,
        blockId,
        field,
        locale,
      }),
    },
  }
}

function flattenFields(fields: any[]): any[] {
  const result: any[] = []
  for (const field of fields || []) {
    if (!field) continue
    result.push(field)
    if (Array.isArray(field.fields)) {
      result.push(...flattenFields(field.fields))
    }
  }
  return result
}

describe('LearningHero custom block (Frontend Editor showcase for text, stat metrics & localized images)', () => {
  beforeEach(() => {
    mockAsaasState.current = createMockAsaas('en', true)
  })

  it('defines a localized Payload schema with text, stat numbers-as-text, and localized page-media image group', () => {
    expect(LearningHeroBlock.slug).toBe('learningHero')
    expect(LearningHeroBlock.labels?.singular).toEqual({
      en: 'Learning Hero (Inline Editor Demo)',
      ar: 'واجهة تعليمية (عرض المحرر المباشر)',
    })

    const flat = flattenFields(LearningHeroBlock.fields as any[])
    const byName = new Map(flat.filter((f) => f.name).map((f) => [f.name, f]))

    expect(byName.get('headline')?.type).toBe('textarea')
    expect(byName.get('headline')?.localized).toBe(true)
    expect(byName.get('headlineAccent')?.localized).toBe(true)
    expect(byName.get('subtitle')?.localized).toBe(true)

    // Numbers/metrics stored as localized text fields for consistent Frontend Editor UX
    expect(byName.get('primaryStatValue')?.type).toBe('text')
    expect(byName.get('primaryStatValue')?.localized).toBe(true)
    expect(byName.get('secondaryStatValue')?.type).toBe('text')
    expect(byName.get('secondaryStatValue')?.localized).toBe(true)
    expect(byName.get('floatingStatValue')?.type).toBe('text')
    expect(byName.get('floatingStatValue')?.localized).toBe(true)

    // Localized editableImageField group bound to page-media
    const heroImageField = byName.get('heroImage')
    expect(heroImageField?.type).toBe('group')
    expect(heroImageField?.localized).toBe(true)
    const uploadInner = heroImageField?.fields?.find((f: any) => f.name === 'image')
    expect(uploadInner?.type).toBe('upload')
    expect(uploadInner?.relationTo).toBe('page-media')

    // Registered in demo block exports
    expect(demoExtraBlocks).toContain(LearningHeroBlock)
    expect(demoBlockComponents.learningHero).toBe(LearningHeroBlockComponent)
    expect(demoBlockComponents['learning-hero']).toBe(LearningHeroBlockComponent)
  })

  it('wires EditableText and EditableImage with active locale across EN (LTR) and AR (RTL)', () => {
    const enHtml = renderToStaticMarkup(
      React.createElement(LearningHeroBlockComponent, {
        pageId: 'page-1',
        blockId: 'blk-1',
        alternateBgColor: false,
        chartBars: [
          { label: { en: 'Foundations', ar: 'الأساسيات' }, percentage: '54' },
          { label: { en: 'Projects', ar: 'المشاريع' }, percentage: '88' },
        ],
      }),
    )

    expect(enHtml).toContain('dir="ltr"')
    expect(enHtml).toContain('data-testid="learning-hero-edit-hint"')
    expect(enHtml).toContain('Investing in')
    expect(enHtml).toContain('Your Future')
    expect(enHtml).toContain('50+')
    expect(enHtml).toContain('1M+')
    expect(enHtml).toContain('175K')
    expect(enHtml).toContain('Learning Chart')

    for (const expectedField of [
      'headline',
      'headlineAccent',
      'subtitle',
      'ctaButton.link.label',
      'primaryStatValue',
      'primaryStatLabel',
      'secondaryStatValue',
      'secondaryStatLabel',
      'floatingStatValue',
      'floatingStatLabel',
      'chartTitle',
      'chartScaleTop',
      'chartScaleMid',
      'chartScaleLow',
      'chartBars.0.percentage',
      'chartBars.1.percentage',
    ]) {
      expect(enHtml).toContain(`data-editable-text="${expectedField}"`)
    }
    expect(enHtml).toContain('data-editable-locale="en"')
    expect(enHtml).toContain('data-editable-image="heroImage"')
    expect(enHtml).toContain('data-editable-fit-field="heroImage.fit"')
    expect(enHtml).toContain('data-editable-collection="page-media"')
    expect(enHtml).toContain('data-editable-page="page-1"')
    expect(enHtml).toContain('data-editable-block="blk-1"')

    // Switch to Arabic (RTL) + alternate background + editor inactive
    mockAsaasState.current = createMockAsaas('ar', false)
    const arHtml = renderToStaticMarkup(
      React.createElement(LearningHeroBlockComponent, {
        pageId: 'page-1',
        id: 'blk-1',
        alternateBgColor: true,
        floatingStatValue: { en: '175K', ar: '175 ألف' },
      }),
    )

    expect(arHtml).toContain('dir="rtl"')
    expect(arHtml).toContain('theme-alt-bg')
    expect(arHtml).not.toContain('data-testid="learning-hero-edit-hint"')
    expect(arHtml).toContain('مستقبلك المهني')
    expect(arHtml).toContain('175 ألف')
    expect(arHtml).toContain('data-editable-locale="ar"')
  })

  it('enforces Asaas theme hygiene, boundary separation, and schema decoupling rules', () => {
    const componentSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/blocks/learning-hero/Component.tsx'),
      'utf8',
    )
    const configSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/blocks/learning-hero/config.ts'),
      'utf8',
    )

    expect(componentSrc).not.toMatch(
      /\b(bg-white|text-black|bg-gray-|text-gray-|bg-slate-|text-slate-)\b/,
    )
    expect(componentSrc).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(componentSrc).not.toMatch(
      /from ['"](payload|@payload-config|@bunyaan\/asaas\/sdk\/server|lucide-react|sonner)['"]/,
    )
    expect(componentSrc).toContain('useAsaas(')

    expect(configSrc).not.toContain("'use client'")
    expect(configSrc).not.toMatch(/from ['"]react['"]/)
  })
})
