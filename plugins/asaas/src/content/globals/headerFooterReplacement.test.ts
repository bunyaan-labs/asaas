import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockGetCachedGlobal = vi.fn()
const mockConfigCustom: Record<string, unknown> = {}

vi.mock('@payload-config', () => ({
  default: Promise.resolve({
    custom: mockConfigCustom,
  }),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn(async () => ({
    auth: vi.fn(async () => ({ user: null })),
  })),
}))

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
  cookies: vi.fn(async () => ({
    get: () => undefined,
  })),
}))

vi.mock('../../export/payload', () => ({
  getCachedGlobal: (slug: string, depth?: number) => mockGetCachedGlobal(slug, depth),
}))

vi.mock('../../core', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    getRequestLocale: vi.fn(async () => 'en'),
  }
})

import {
  buildHeaderGlobal,
  headerFields,
  isGlobalConfig,
} from './header/config'
import { buildFooterGlobal, footerFields } from './footer/config'
import {
  createRevalidateGlobalHook,
  revalidateHeader,
} from './header/hooks/revalidateHeader'
import { revalidateFooter } from './footer/hooks/revalidateFooter'
import { getAsaasGlobals } from '../../payload-config/asaas-globals'
import { AsaasPluginOptionsSchema } from '../../core/validation/optionsSchema'
import { getHeaderData } from '../helpers/getHeaderData'
import { getFooterData } from '../helpers/getFooterData'

describe('Header & Footer Global Replacement (Reference API)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete mockConfigCustom.headerGlobalSlug
    delete mockConfigCustom.footerGlobalSlug
  })

  it('detects Payload GlobalConfig references via isGlobalConfig()', () => {
    const customGlobal: GlobalConfig = {
      slug: 'header',
      fields: [{ name: 'tagline', type: 'text' }],
    }

    expect(isGlobalConfig(customGlobal)).toBe(true)
    expect(isGlobalConfig({ extraFields: [{ name: 'x', type: 'text' }] })).toBe(false)
    expect(isGlobalConfig({ config: customGlobal })).toBe(false)
    expect(isGlobalConfig(false)).toBe(false)
    expect(isGlobalConfig(undefined)).toBe(false)
  })

  it('replaces Header & Footer globals directly from GlobalConfig references while preserving defaults and auto-revalidation', () => {
    const customAfterChange: GlobalAfterChangeHook = ({ doc }) => doc

    const customHeaderConfig: GlobalConfig = {
      slug: 'header',
      label: 'Brand Header',
      versions: { drafts: true },
      hooks: { afterChange: [customAfterChange] },
      fields: [{ name: 'promoBanner', type: 'text', localized: true }],
    }

    const customFooterConfig: GlobalConfig = {
      slug: 'site-footer',
      label: 'Brand Footer',
      admin: { group: 'Brand Navigation' },
      access: { read: () => true, update: () => false },
      fields: [{ name: 'legalText', type: 'textarea', localized: true }],
    }

    const builtHeader = buildHeaderGlobal(customHeaderConfig)
    expect(builtHeader.slug).toBe('header')
    expect(builtHeader.label).toBe('Brand Header')
    expect(builtHeader.versions).toEqual({ drafts: true })
    expect(builtHeader.fields).toEqual(customHeaderConfig.fields)
    expect(builtHeader.admin?.group).toBeDefined()
    expect(builtHeader.access?.read).toBeTypeOf('function')
    expect(builtHeader.access?.update).toBeTypeOf('function')
    expect(builtHeader.hooks?.afterChange).toContain(customAfterChange)
    expect(builtHeader.hooks?.afterChange).toContain(revalidateHeader)

    const builtFooter = buildFooterGlobal(customFooterConfig)
    expect(builtFooter.slug).toBe('site-footer')
    expect(builtFooter.label).toBe('Brand Footer')
    expect(builtFooter.admin?.group).toBe('Brand Navigation')
    expect(builtFooter.access?.update).toBe(customFooterConfig.access?.update)
    expect(builtFooter.fields).toEqual(customFooterConfig.fields)
    // Custom slug receives dynamic revalidation hook
    expect(builtFooter.hooks?.afterChange).toHaveLength(1)
    expect(builtFooter.hooks?.afterChange?.[0]).not.toBe(revalidateFooter)
  })

  it('supports options wrapper { config, revalidate: false, extraFields } and false disabling', () => {
    const customHeader: GlobalConfig = {
      slug: 'header',
      fields: [{ name: 'title', type: 'text' }],
    }

    const wrappedHeader = buildHeaderGlobal({
      config: customHeader,
      revalidate: false,
      extraFields: [{ name: 'extra', type: 'checkbox' }],
    })

    expect(wrappedHeader.fields).toHaveLength(2)
    expect(wrappedHeader.hooks?.afterChange).toHaveLength(0)

    const globalsDisabled = getAsaasGlobals({ header: false, footer: false })
    const headerGlobal = globalsDisabled.find((g) => g.slug === 'header')
    const footerGlobal = globalsDisabled.find((g) => g.slug === 'footer')

    expect(headerGlobal?.admin?.hidden).toBe(true)
    expect(footerGlobal?.admin?.hidden).toBe(true)
  })

  it('remains backwards compatible with extraFields and fields callback on built-in schemas', () => {
    const extendedHeader = buildHeaderGlobal({
      extraFields: [{ name: 'bannerNotice', type: 'text' }],
    })
    expect(extendedHeader.fields).toHaveLength(headerFields.length + 1)

    const filteredFooter = buildFooterGlobal({
      fields: (defaults) => defaults.slice(0, 1),
    })
    expect(filteredFooter.fields).toHaveLength(1)
    expect(footerFields.length).toBeGreaterThan(1)
  })

  it('validates direct GlobalConfig, { config, component }, and false in AsaasPluginOptionsSchema', () => {
    const CustomComp = () => null
    const customHeader: GlobalConfig = {
      slug: 'header',
      fields: [{ name: 'announcement', type: 'text' }],
    }
    const customFooter: GlobalConfig = {
      slug: 'footer',
      fields: [{ name: 'tagline', type: 'text' }],
    }

    expect(
      AsaasPluginOptionsSchema.safeParse({
        header: customHeader,
        footer: customFooter,
      }).success,
    ).toBe(true)

    expect(
      AsaasPluginOptionsSchema.safeParse({
        header: { config: customHeader, component: CustomComp, revalidate: true },
        footer: { config: customFooter, component: CustomComp, revalidate: false },
      }).success,
    ).toBe(true)

    expect(
      AsaasPluginOptionsSchema.safeParse({
        header: false,
        footer: false,
      }).success,
    ).toBe(true)
  })

  it('resolves custom slugs automatically in getHeaderData<T>() and getFooterData<T>() and handles errors gracefully', async () => {
    mockConfigCustom.headerGlobalSlug = 'site-header'
    mockConfigCustom.footerGlobalSlug = 'site-footer'

    mockGetCachedGlobal.mockImplementation((slug: string) => async () => {
      if (slug === 'site-header') {
        return { announcementText: 'Welcome' }
      }
      if (slug === 'site-footer') {
        return { tagline: 'Built with Asaas' }
      }
      if (slug === 'settings') {
        return {
          siteName: 'Acme Store',
          logo: { url: '/logo-light.svg' },
          darkLogo: { url: '/logo-dark.svg' },
          email: 'hello@acme.test',
          socialLinks: [],
        }
      }
      throw new Error(`Unexpected global slug: ${slug}`)
    })

    type MyHeader = { announcementText?: string }
    type MyFooter = { tagline?: string }

    const headerRes = await getHeaderData<MyHeader>()
    expect(mockGetCachedGlobal).toHaveBeenCalledWith('site-header', 1)
    expect(headerRes.header?.announcementText).toBe('Welcome')
    expect(headerRes.logoURL).toBe('/logo-light.svg')
    expect(headerRes.darkLogoURL).toBe('/logo-dark.svg')
    expect(headerRes.siteName).toBe('Acme Store')

    const footerRes = await getFooterData<MyFooter>()
    expect(mockGetCachedGlobal).toHaveBeenCalledWith('site-footer', 1)
    expect(footerRes.footer?.tagline).toBe('Built with Asaas')
    expect(footerRes.contactInfo.email).toBe('hello@acme.test')

    // Graceful null fallback when global fetch throws
    mockGetCachedGlobal.mockImplementation(() => async () => {
      throw new Error('Global not found')
    })
    const fallbackHeader = await getHeaderData({ slug: 'missing-header' })
    expect(fallbackHeader.header).toBeNull()
    expect(fallbackHeader.settings).toBeNull()
  })

  it('memoizes createRevalidateGlobalHook per slug, merges hook arrays without overwriting revalidateHeader, and preserves access.update in overrides', () => {
    const hookA = createRevalidateGlobalHook('custom-header')
    const hookB = createRevalidateGlobalHook('custom-header')
    expect(hookA).toBe(hookB)
    expect(createRevalidateGlobalHook('header')).toBe(revalidateHeader)
    expect(createRevalidateGlobalHook('footer')).toBe(revalidateFooter)

    const customAfterChange: GlobalAfterChangeHook = ({ doc }) => doc
    const customRead = () => true

    const builtHeader = buildHeaderGlobal({
      hooks: { afterChange: [customAfterChange] },
      overrides: {
        access: { read: customRead },
      },
    })

    // Must preserve both the custom hook and revalidateHeader instead of overwriting
    expect(builtHeader.hooks?.afterChange).toContain(customAfterChange)
    expect(builtHeader.hooks?.afterChange).toContain(revalidateHeader)

    // Partial access override inside overrides must not strip default update protection
    expect(builtHeader.access?.read).toBe(customRead)
    expect(builtHeader.access?.update).toBeTypeOf('function')
  })

  it('includes hideHeader/hideFooter defaults and 1-level sortable dropdown children in Header schema', () => {
    const hideHeaderField = headerFields.find((f: any) => f.name === 'hideHeader') as any
    expect(hideHeaderField).toBeDefined()
    expect(hideHeaderField.type).toBe('checkbox')
    expect(hideHeaderField.defaultValue).toBe(false)

    const navItemsField = headerFields.find((f: any) => f.name === 'navItems') as any
    expect(navItemsField).toBeDefined()
    expect(navItemsField.type).toBe('array')
    expect(navItemsField.admin?.isSortable).toBe(true)

    const childrenField = navItemsField.fields.find((f: any) => f.name === 'children') as any
    expect(childrenField).toBeDefined()
    expect(childrenField.type).toBe('array')
    expect(childrenField.admin?.isSortable).toBe(true)
    // Strictly 1 level deep — no nested children inside children
    expect(childrenField.fields.find((f: any) => f.name === 'children')).toBeUndefined()

    const firstRow = footerFields[0] as any
    const hideFooterField = firstRow?.fields?.find((f: any) => f.name === 'hideFooter') as any
    expect(hideFooterField).toBeDefined()
    expect(hideFooterField.type).toBe('checkbox')
    expect(hideFooterField.defaultValue).toBe(false)
  })
})
