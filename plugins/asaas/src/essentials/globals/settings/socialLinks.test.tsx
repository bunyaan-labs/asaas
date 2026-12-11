import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/auth/roleChecks', () => ({
  getRoleChecks: () => ({
    isAdmin: () => true,
  }),
}))

vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, ...rest }: any) => <img src={src} alt={alt} {...rest} />,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (key: string) => key,
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: {},
  }),
}))

import { buildSettingsGlobal } from './config'
import {
  hydrateSocialLinksAfterRead,
  normalizeSocialLinks,
  normalizeSocialLinksBeforeValidate,
} from './normalizeSocialLinks'
import { ICON_NAME_FIELD_COMPONENT } from '../../../core/fields/icon.field'
import { PASTE_TEXT_FIELD_COMPONENT } from '../../../core/fields/pasteText.field'
import { FooterClient } from '../../../content/globals/footer/FooterClient'
import { resolveSocialLinkItem, SocialLinkIcon } from '../../../content/globals/footer/socialLinks'

function flattenFields(fields: any[]): any[] {
  const result: any[] = []
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue
    if (field.name) result.push(field)
    if (field.type === 'row' && Array.isArray(field.fields)) {
      result.push(...flattenFields(field.fields))
    }
  }
  return result
}

describe('Website Settings socialLinks schema', () => {
  it('replaces hardcoded network select with editable name, pasteable url input, and iconField', () => {
    const settingsConfig = buildSettingsGlobal()
    const tabsField: any = settingsConfig.fields.find((f: any) => f.type === 'tabs')
    const socialTab = tabsField.tabs.find((t: any) => t.label?.en === 'Social Media')
    expect(socialTab).toBeDefined()

    const socialLinksField = socialTab.fields.find((f: any) => f.name === 'socialLinks')
    expect(socialLinksField).toBeDefined()
    expect(socialLinksField.type).toBe('array')

    const innerFields = flattenFields(socialLinksField.fields)
    const names = innerFields.map((f: any) => f.name)

    expect(names).toContain('name')
    expect(names).toContain('url')
    expect(names).toContain('icon')
    expect(names).not.toContain('network')

    const nameField = innerFields.find((f: any) => f.name === 'name')
    expect(nameField.type).toBe('text')
    expect(nameField.required).toBe(true)
    expect(nameField.localized).toBe(true)

    const urlField = innerFields.find((f: any) => f.name === 'url')
    expect(urlField.type).toBe('text')
    expect(urlField.required).toBe(true)
    expect(urlField.admin?.components?.Field).toBe(PASTE_TEXT_FIELD_COMPONENT)

    const iconGroupField = innerFields.find((f: any) => f.name === 'icon')
    expect(iconGroupField.type).toBe('group')
    const iconNameField = iconGroupField.fields.find((f: any) => f.name === 'name')
    expect(iconNameField.admin?.components?.Field).toBe(ICON_NAME_FIELD_COMPONENT)
  })
})

describe('normalizeSocialLinks & legacy hydration', () => {
  it('migrates legacy { network, url: LinkGroup } items and preserves new items', () => {
    const doc: Record<string, unknown> = {
      socialLinks: [
        {
          id: 'legacy-1',
          network: 'x',
          url: { type: 'custom', url: 'https://x.com/asaas', newTab: true },
        },
        {
          id: 'modern-2',
          name: { en: 'GitHub', ar: 'جيت هاب' },
          url: 'github.com/bunyaan',
          icon: { name: 'FaGithub' },
        },
      ],
    }

    hydrateSocialLinksAfterRead(doc)
    expect(doc.socialLinks).toEqual([
      {
        id: 'legacy-1',
        name: 'X',
        url: 'https://x.com/asaas',
        icon: { name: 'FaXTwitter' },
      },
      {
        id: 'modern-2',
        name: { en: 'GitHub', ar: 'جيت هاب' },
        url: 'https://github.com/bunyaan',
        icon: { name: 'FaGithub' },
      },
    ])

    const validatedData: Record<string, unknown> = {
      socialLinks: [
        {
          network: 'instagram',
          url: { type: 'custom', url: 'https://instagram.com/asaas' },
        },
      ],
    }
    normalizeSocialLinksBeforeValidate(validatedData)
    expect(validatedData.socialLinks).toEqual([
      {
        name: 'Instagram',
        url: 'https://instagram.com/asaas',
        icon: { name: 'FaInstagram' },
      },
    ])

    expect(normalizeSocialLinks(null)).toEqual([])
  })
})

describe('Footer social links rendering', () => {
  it('resolves new { name, url, icon } rows, localized names, brand icons, and Lucide icons', () => {
    const resolvedGitHub = resolveSocialLinkItem(
      {
        name: { en: 'GitHub', ar: 'جيت هاب' },
        url: 'https://github.com/bunyaan',
        icon: { name: 'FaGithub' },
      },
      'ar',
    )
    expect(resolvedGitHub).toEqual({
      href: 'https://github.com/bunyaan',
      newTab: true,
      label: 'جيت هاب',
      iconName: 'FaGithub',
    })

    const brandSvg = renderToStaticMarkup(<SocialLinkIcon iconName="FaDiscord" />)
    expect(brandSvg).toContain('<svg')

    const lucideSvg = renderToStaticMarkup(<SocialLinkIcon iconName="Share2" />)
    expect(lucideSvg).toContain('<svg')

    const html = renderToStaticMarkup(
      <FooterClient
        footerData={
          {
            sections: [
              {
                id: 'sec-social',
                blockType: 'social',
                title: 'Connect',
              },
            ],
          } as any
        }
        logoURL={null}
        siteName="Asaas"
        settingsSocialLinks={[
          {
            id: 's1',
            name: 'GitHub',
            url: 'https://github.com/bunyaan',
            icon: { name: 'FaGithub' },
          },
          {
            id: 's2',
            name: 'Community Forum',
            url: 'https://community.asaas.dev',
            icon: { name: 'MessageCircle' },
          },
        ]}
      />,
    )

    expect(html).toContain('href="https://github.com/bunyaan"')
    expect(html).toContain('aria-label="GitHub"')
    expect(html).toContain('href="https://community.asaas.dev"')
    expect(html).toContain('aria-label="Community Forum"')
  })
})
