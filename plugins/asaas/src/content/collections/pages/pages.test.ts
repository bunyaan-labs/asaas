import type { Field } from 'payload'
import {
  fieldAffectsData,
  flattenTopLevelFields,
  mergeListSearchAndWhere,
} from 'payload/shared'
import { getTranslation, initI18n, type I18nClient } from '@payloadcms/translations'
import { en } from '@payloadcms/translations/languages/en'
import { ar } from '@payloadcms/translations/languages/ar'
import { describe, expect, it } from 'vitest'

import { Pages, pagesFields } from './index'
import { pagesLocales } from './locales'
import { Posts } from '../posts'
import { generateSlugBeforeValidate } from '../../../core/hooks/generateSlugBeforeValidate'
import { getAsaasCollections } from '../../../payload-config/asaas-collections'
import { mergePayloadI18n } from '../../../payload-config/localization.config'

/**
 * Mirrors Payload's `ListControls` + `getTextFieldsToBeSearched` placeholder builder
 * so tests exercise real `Pages.fields`, `flattenTopLevelFields`, and `@payloadcms/translations`.
 */
function buildAdminListSearchPlaceholder(
  listSearchableFields: string[] | undefined,
  fields: Field[],
  i18n: I18nClient,
): string {
  if (listSearchableFields && listSearchableFields.length > 0) {
    const flattenedFields = flattenTopLevelFields(fields as any, {
      i18n: i18n as any,
      moveSubFieldsToTop: true,
    })
    const remainingNames = new Set(listSearchableFields)
    const matchingFields: any[] = []

    for (const field of flattenedFields as any[]) {
      if (fieldAffectsData(field) && remainingNames.has(field.name)) {
        matchingFields.push(field)
        remainingNames.delete(field.name)
      }
    }

    if (matchingFields.length > 0) {
      return matchingFields.reduce((placeholderText, field, index) => {
        const label =
          'label' in field && field.label
            ? field.label
            : 'name' in field
              ? field.name
              : null

        if (index === 0) {
          return `${i18n.t('general:searchBy', {
            label: getTranslation(label, i18n as any),
          })}`
        }
        if (index === matchingFields.length - 1) {
          return `${placeholderText} ${i18n.t('general:or')} ${getTranslation(label, i18n as any)}`
        }
        return `${placeholderText}, ${getTranslation(label, i18n as any)}`
      }, '')
    }
  }

  return i18n.t('general:searchBy', {
    label: getTranslation(pagesLocales.labelTitle, i18n as any),
  })
}

describe('Pages collection admin list search configuration', () => {
  it('configures listSearchableFields to search by title and slug simultaneously', () => {
    expect(Pages.admin?.useAsTitle).toBe('title')
    expect(Pages.admin?.listSearchableFields).toEqual(['title', 'slug'])

    const pagesCollection = getAsaasCollections().find((col) => col.slug === 'pages')
    expect(pagesCollection?.admin?.listSearchableFields).toEqual(['title', 'slug'])
  })

  it('builds a Payload OR where clause across title and slug via mergeListSearchAndWhere', () => {
    const searchOnly = mergeListSearchAndWhere({
      collectionConfig: Pages as any,
      search: 'about-us',
    })

    expect(searchOnly).toEqual({
      or: [{ title: { like: 'about-us' } }, { slug: { like: 'about-us' } }],
    })

    const searchWithExistingFilter = mergeListSearchAndWhere({
      collectionConfig: Pages as any,
      search: 'pricing',
      where: {
        _status: { equals: 'published' },
      },
    })

    expect(searchWithExistingFilter).toEqual({
      and: [
        { _status: { equals: 'published' } },
        {
          or: [{ title: { like: 'pricing' } }, { slug: { like: 'pricing' } }],
        },
      ],
    })

    expect(
      mergeListSearchAndWhere({
        collectionConfig: Pages as any,
        search: '',
        where: { _status: { equals: 'published' } },
      }),
    ).toEqual({ _status: { equals: 'published' } })
  })

  it('resolves searchable fields and updates the search prompt text in English and Arabic', async () => {
    const i18nConfig = mergePayloadI18n()

    const enI18n = await initI18n({
      config: (i18nConfig as any) ?? { supportedLanguages: { en, ar }, fallbackLanguage: 'en' },
      context: 'client',
      language: 'en',
    })
    const arI18n = await initI18n({
      config: (i18nConfig as any) ?? { supportedLanguages: { en, ar }, fallbackLanguage: 'en' },
      context: 'client',
      language: 'ar',
    })

    const enPrompt = buildAdminListSearchPlaceholder(
      Pages.admin?.listSearchableFields,
      pagesFields,
      enI18n as unknown as I18nClient,
    )
    const arPrompt = buildAdminListSearchPlaceholder(
      Pages.admin?.listSearchableFields,
      pagesFields,
      arI18n as unknown as I18nClient,
    )

    expect(enPrompt).toBe('Search by Title Or Slug')
    expect(arPrompt).toBe('البحث عن طريق العنوان أو الرابط (Slug)')
  })
})

describe('generateSlugBeforeValidate hook (Pages & Posts)', () => {
  const runHook = (args: {
    data: Record<string, unknown>
    originalDoc?: Record<string, unknown>
    operation?: 'create' | 'update'
    context?: Record<string, unknown>
  }) =>
    generateSlugBeforeValidate({
      data: args.data,
      originalDoc: args.originalDoc as any,
      operation: args.operation ?? 'update',
      context: args.context ?? {},
      req: {} as any,
      collection: Pages as any,
    })

  it('wires generateSlugBeforeValidate into both Pages and Posts hooks', () => {
    expect(Pages.hooks?.beforeValidate).toContain(generateSlugBeforeValidate)
    expect(Posts.hooks?.beforeValidate).toContain(generateSlugBeforeValidate)
  })

  it('does not overwrite slug when generateSlug is false, null, or undefined', () => {
    for (const generateSlug of [false, null, undefined]) {
      const result = runHook({
        data: { title: 'Changed Title', slug: 'home', generateSlug },
        originalDoc: { title: 'Home', slug: 'home', generateSlug },
      }) as Record<string, unknown>
      expect(result.slug).toBe('home')
    }
  })

  it('skips slug generation during inline edits or when context.skipGenerateSlug is true', () => {
    const inlineResult = runHook({
      data: { title: 'New Title', slug: 'home', generateSlug: true },
      originalDoc: { title: 'Home', slug: 'home', generateSlug: true },
      context: { inlineEdit: true },
    }) as Record<string, unknown>
    expect(inlineResult.slug).toBe('home')

    const skipCtxResult = runHook({
      data: { title: 'New Title', slug: 'custom-slug', generateSlug: true },
      originalDoc: { title: 'Custom', slug: 'custom-slug', generateSlug: false },
      context: { skipGenerateSlug: true },
    }) as Record<string, unknown>
    expect(skipCtxResult.slug).toBe('custom-slug')
  })

  it('preserves existing slug on partial update when title and generateSlug did not change', () => {
    const result = runHook({
      data: { title: 'الرئيسية', slug: 'home', generateSlug: true, layout: [] },
      originalDoc: { title: 'الرئيسية', slug: 'home', generateSlug: true },
      operation: 'update',
    }) as Record<string, unknown>
    expect(result.slug).toBe('home')
  })

  it('generates slug when generateSlug === true on create or when title/toggle changes', () => {
    const onCreate = runHook({
      data: { title: 'About Our Team', generateSlug: true },
      operation: 'create',
    }) as Record<string, unknown>
    expect(onCreate.slug).toBe('about-our-team')

    const onTitleChange = runHook({
      data: { title: 'Updated Page Title', slug: 'old-slug', generateSlug: true },
      originalDoc: { title: 'Old Title', slug: 'old-slug', generateSlug: true },
      operation: 'update',
    }) as Record<string, unknown>
    expect(onTitleChange.slug).toBe('updated-page-title')
  })
})
