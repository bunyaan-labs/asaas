import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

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

import { FooterClient } from './FooterClient'

function buildMenuSection(id: string, title: string) {
  return {
    id,
    blockType: 'menu' as const,
    title,
    items: [
      {
        id: `${id}-item-1`,
        link: {
          type: 'custom' as const,
          label: `${title} Link 1`,
          url: `/${id}-1`,
        },
      },
      {
        id: `${id}-item-2`,
        link: {
          type: 'custom' as const,
          label: `${title} Link 2`,
          url: `/${id}-2`,
        },
      },
    ],
  }
}

describe('FooterClient responsive layout and centering', () => {
  it('renders 4 sub-menus in a 2-column grid on mobile and 4 columns on large screens with centered sub-menu items', () => {
    const html = renderToStaticMarkup(
      <FooterClient
        footerData={
          {
            sections: [
              buildMenuSection('company', 'Company'),
              buildMenuSection('shop', 'Shop'),
              { id: 'contact', blockType: 'contact', title: 'Contact' },
              { id: 'social', blockType: 'social', title: 'Follow Us' },
            ],
          } as any
        }
        logoURL={null}
        siteName="Asaas"
        contactInfo={{
          phone: '+1 555 0100',
          email: 'hello@asaas.dev',
        }}
        settingsSocialLinks={[
          {
            id: 's1',
            name: 'GitHub',
            url: 'https://github.com/bunyaan',
            icon: { name: 'FaGithub' },
          },
        ]}
      />,
    )

    expect(html).toContain('data-testid="footer-sections-grid"')
    const gridMatch = html.match(/data-testid="footer-sections-grid"\s+class="([^"]+)"/)
    expect(gridMatch).not.toBeNull()
    const gridClasses = gridMatch![1].split(/\s+/)
    expect(gridClasses).toContain('grid-cols-2')
    expect(gridClasses).toContain('lg:grid-cols-4')

    // All 4 sub-menu sections center their content inside their own containers
    const menuSectionMatches = [
      ...html.matchAll(/data-testid="footer-section-menu"\s+class="([^"]+)"/g),
    ]
    expect(menuSectionMatches).toHaveLength(2)
    for (const match of menuSectionMatches) {
      const classes = match[1].split(/\s+/)
      expect(classes).toContain('items-center')
      expect(classes).toContain('text-center')
    }

    const contactMatch = html.match(/data-testid="footer-section-contact"\s+class="([^"]+)"/)
    expect(contactMatch?.[1].split(/\s+/)).toEqual(
      expect.arrayContaining(['items-center', 'text-center']),
    )

    const socialMatch = html.match(/data-testid="footer-section-social"\s+class="([^"]+)"/)
    expect(socialMatch?.[1].split(/\s+/)).toEqual(
      expect.arrayContaining(['items-center', 'text-center']),
    )

    // Menu <nav>, contact rows, and social button row are centered too
    expect(html).toContain('<nav class="flex flex-col items-center gap-2 text-center">')
    expect(html).toContain('<div class="flex flex-wrap items-center justify-center gap-2">')
  })

  it('gives footer social icon links distinct foreground and background colors for visibility across footer themes', () => {
    const html = renderToStaticMarkup(
      <FooterClient
        footerData={
          {
            sections: [{ id: 'social', blockType: 'social', title: 'Follow Us' }],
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
            name: 'Instagram',
            url: 'https://instagram.com/bunyaan',
            icon: { name: 'FaInstagram' },
          },
        ]}
      />,
    )

    const linkMatches = [...html.matchAll(/data-testid="footer-social-link"\s+class="([^"]+)"/g)]
    expect(linkMatches).toHaveLength(2)

    for (const match of linkMatches) {
      const classes = match[1].split(/\s+/)
      // Ensures icon color contrasts cleanly against its own pill background rather than matching bg-muted on dark footers
      expect(classes).not.toContain('bg-muted')
      expect(classes).toContain('bg-footer-foreground/15')
      expect(classes).toContain('text-footer-foreground')
      expect(classes).toContain('border-footer-foreground/20')
      expect(classes).toContain('hover:bg-footer-foreground')
      expect(classes).toContain('hover:text-footer-bg')
    }
  })

  it('uses a single centered column when only 1 sub-menu is visible', () => {
    const html = renderToStaticMarkup(
      <FooterClient
        footerData={
          {
            sections: [buildMenuSection('company', 'Company')],
          } as any
        }
        logoURL={null}
        siteName="Asaas"
      />,
    )

    const gridMatch = html.match(/data-testid="footer-sections-grid"\s+class="([^"]+)"/)
    expect(gridMatch).not.toBeNull()
    expect(gridMatch![1].split(/\s+/)).toContain('grid-cols-1')
  })

  it('avoids hover:text-primary and border-t-4 border-border on brand-colored footers and supports dual/dark logos', () => {
    const html = renderToStaticMarkup(
      <FooterClient
        footerData={
          {
            sections: [buildMenuSection('company', 'Company'), { id: 'contact', blockType: 'contact' }],
          } as any
        }
        logoURL="/footer-light.svg"
        darkLogoURL="/footer-dark.svg"
        siteName="Asaas"
        contactInfo={{
          phone: '+1 555 0100',
          email: 'hello@asaas.dev',
          whatsapp: '+15550100',
        }}
      />,
    )

    expect(html).not.toContain('hover:text-primary')
    expect(html).not.toContain('border-t-4')
    expect(html).toContain('border-footer-foreground/15')
    expect(html).toContain('hover:text-footer-foreground')
    expect(html).toContain('--footer-logo-light-display')
    expect(html).toContain('--footer-logo-dark-display')
  })

  it('returns empty markup when hideFooter is true', () => {
    const html = renderToStaticMarkup(
      <FooterClient
        footerData={{ hideFooter: true, sections: [buildMenuSection('company', 'Company')] } as any}
        logoURL={null}
        siteName="Asaas"
      />,
    )
    expect(html).toBe('')
  })
})
