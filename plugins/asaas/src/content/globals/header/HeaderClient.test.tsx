import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ children, href, style, ...rest }: any) => (
    <a href={href} style={style} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/shop',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

vi.mock('@/theme/providers/HeaderTheme.provider', () => ({
  useHeaderTheme: () => ({ headerTheme: undefined, setHeaderTheme: vi.fn() }),
}))

vi.mock('@/theme/providers/Theme.provider', () => ({
  useTheme: () => ({ themeMode: 'light', setThemeMode: vi.fn(), isDark: false, toggleTheme: vi.fn() }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    currency: 'USD',
    setCurrency: vi.fn(),
    setLocale: vi.fn(),
    t: (key: string) => key,
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { enableEcommerce: true, defaultCurrency: 'USD', currencies: ['USD'] },
  }),
  useOptionalAppSettings: () => ({
    enableEcommerce: true,
    defaultCurrency: 'USD',
    currencies: ['USD'],
  }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({ totalCount: 3, isLoaded: true }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: () => '/cart',
}))

vi.mock('@/search/components/SiteSearch', () => ({
  SiteSearch: ({ containerClassName }: any) => (
    <div data-testid="site-search" data-container-class={containerClassName} />
  ),
}))

import { HeaderClient } from './HeaderClient'
import { HeaderCartButton } from '@/ecommerce/components/cart/HeaderCartButton'
import { ThemeSwitcher } from './ThemeSwitcher'
import {
  hasHeaderDrawerContent,
  isHeaderDropdownItem,
  isHeaderNavItemActive,
  normalizeHeaderNavItems,
} from './nav/shared'

const baseHeaderData = {
  variant: 'A',
  showSiteName: true,
  showSearch: true,
  showLanguage: true,
  showCurrency: true,
  showCart: true,
  showThemeModes: true,
  navItems: [
    {
      link: {
        type: 'custom',
        label: 'Shop',
        url: '/shop',
      },
    },
    {
      link: {
        type: 'custom',
        label: 'About',
        url: '/about',
      },
    },
  ],
  ctas: [
    {
      button: {
        variant: 'primary',
        link: {
          type: 'custom',
          label: 'Get Started',
          url: '/start',
        },
      },
    },
  ],
} as any

describe('HeaderClient theme alignment and contrast', () => {
  it.each(['A', 'B', 'C'] as const)(
    'renders variant %s with theme chrome vars, adaptive logo filter, and high-contrast primary CTA',
    (variant) => {
      const html = renderToStaticMarkup(
        <HeaderClient
          data={{ ...baseHeaderData, variant }}
          logoURL={null}
          darkLogoURL={null}
          siteName="Asaas"
          isLoggedIn={false}
        />,
      )

      // Uses header chrome tokens cleanly and never forces data-theme="light" on <header>
      expect(html).toContain('bg-header-bg/95')
      expect(html).toContain('text-header-foreground')
      expect(html).toContain('border-header-foreground/15')
      expect(html).not.toContain('data-theme="light"')

      // Default logo uses CSS variable filter rather than broken invert dark:invert-0
      expect(html).not.toContain('invert dark:invert-0')
      expect(html).toContain('--header-logo-filter')

      // Primary CTA button in header adapts to inverse header contrast instead of blending with primary bg
      expect(html).toContain('--header-foreground')
      expect(html).toContain('--header-bg')

      // Variant C avoids duplicating a secondary border-border hairline on <nav>
      if (variant === 'C') {
        expect(html).not.toContain('border-b border-border')
      }
    },
  )

  it('switches dual custom logos dynamically using header logo display variables', () => {
    const html = renderToStaticMarkup(
      <HeaderClient
        data={{ ...baseHeaderData, variant: 'A' }}
        logoURL="/logo-light.svg"
        darkLogoURL="/logo-dark.svg"
        siteName="Asaas"
        isLoggedIn={false}
      />,
    )

    expect(html).toContain('/logo-light.svg')
    expect(html).toContain('/logo-dark.svg')
    expect(html).toContain('--header-logo-light-display')
    expect(html).toContain('--header-logo-dark-display')
    expect(html).not.toContain('dark:hidden')
  })

  it('renders HeaderCartButton badge in contrasting header-foreground colors instead of primary on primary', () => {
    const html = renderToStaticMarkup(<HeaderCartButton />)
    expect(html).toContain('bg-header-foreground')
    expect(html).toContain('text-header-bg')
    expect(html).toContain('ring-header-bg')
    expect(html).toContain('hover:bg-current/15')
    expect(html).not.toContain('bg-primary')
  })

  it('renders ThemeSwitcher without hardcoded text-foreground/hover:bg-muted', () => {
    const html = renderToStaticMarkup(<ThemeSwitcher />)
    expect(html).toContain('h-8')
    expect(html).not.toContain('text-foreground')
    expect(html).not.toContain('hover:bg-muted')
  })

  it.each(['A', 'B', 'C'] as const)(
    'returns empty markup when hideHeader is true for variant %s',
    (variant) => {
      const html = renderToStaticMarkup(
        <HeaderClient
          data={{ ...baseHeaderData, variant, hideHeader: true }}
          logoURL={null}
          darkLogoURL={null}
          siteName="Asaas"
          isLoggedIn={false}
        />,
      )
      expect(html).toBe('')
    },
  )

  it.each(['A', 'B', 'C'] as const)(
    'hides mobile hamburger menu and disables drawer when drawer has no content for variant %s',
    (variant) => {
      const emptyHeaderData = {
        variant,
        showSiteName: true,
        showSearch: false,
        showLanguage: false,
        showCurrency: false,
        showCart: false,
        showThemeModes: false,
        showNotifications: false,
        navItems: [],
        ctas: [],
      } as any

      const html = renderToStaticMarkup(
        <HeaderClient
          data={emptyHeaderData}
          logoURL={null}
          darkLogoURL={null}
          siteName="Asaas"
          isLoggedIn={false}
        />,
      )

      expect(html).toContain('<header')
      expect(html).not.toContain('data-testid="header-mobile-menu-trigger"')
      expect(html).not.toContain('lucide-menu')
    },
  )

  it('shows mobile hamburger trigger when at least one drawer item exists', () => {
    const html = renderToStaticMarkup(
      <HeaderClient
        data={
          {
            variant: 'A',
            showSiteName: true,
            showSearch: false,
            showLanguage: false,
            showCurrency: false,
            showCart: false,
            showThemeModes: false,
            showNotifications: false,
            navItems: [{ link: { type: 'custom', label: 'About', url: '/about' } }],
            ctas: [],
          } as any
        }
        logoURL={null}
        darkLogoURL={null}
        siteName="Asaas"
        isLoggedIn={false}
      />,
    )

    expect(html).toContain('data-testid="header-mobile-menu-trigger"')
  })

  it.each(['A', 'B', 'C'] as const)(
    'distinguishes 1-level dropdown menu items from direct links in variant %s',
    (variant) => {
      const menuHeaderData = {
        ...baseHeaderData,
        variant,
        navItems: [
          {
            id: 'direct-home',
            link: { type: 'custom', label: 'Home', url: '/' },
          },
          {
            id: 'products-menu',
            link: { type: 'custom', label: 'Products' },
            children: [
              {
                id: 'child-all',
                link: { type: 'custom', label: 'All Products', url: '/products' },
                description: 'Browse our catalog',
              },
              {
                id: 'child-new',
                link: { type: 'custom', label: 'New Arrivals', url: '/products/new' },
              },
            ],
          },
        ],
      } as any

      const html = renderToStaticMarkup(
        <HeaderClient
          data={menuHeaderData}
          logoURL={null}
          darkLogoURL={null}
          siteName="Asaas"
          isLoggedIn={false}
        />,
      )

      expect(html).toContain('data-nav-item-type="link"')
      expect(html).toContain('data-nav-item-type="menu"')
      expect(html).toContain('aria-haspopup="menu"')
      expect(html).toContain('lucide-chevron-down')
      expect(html).toContain('text-header-foreground')
      expect(html).toContain('bg-header-foreground/10')
      expect(html).toContain('border-header-foreground/20')
    },
  )

  it('uses header theme tokens (not generic popover/muted tokens) in HeaderNavItems and theme tokens in HeaderMenuDrawer', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const navItemsSrc = fs.readFileSync(
      path.join(__dirname, 'nav/HeaderNavItems.tsx'),
      'utf8',
    )
    expect(navItemsSrc).toContain('useHeaderTheme')
    expect(navItemsSrc).toContain('var(--header-bg, var(--primary))')
    expect(navItemsSrc).toContain('var(--header-foreground, var(--primary-foreground))')
    expect(navItemsSrc).toContain('bg-header-bg/95')
    expect(navItemsSrc).toContain('text-header-foreground')
    expect(navItemsSrc).toContain('bg-header-foreground/15')
    expect(navItemsSrc).toContain("'data-theme': headerTheme")
    expect(navItemsSrc).not.toContain('bg-popover')
    expect(navItemsSrc).not.toContain('text-muted-foreground')

    const drawerSrc = fs.readFileSync(
      path.join(__dirname, 'nav/HeaderMenuDrawer.tsx'),
      'utf8',
    )
    expect(drawerSrc).toContain('bg-background text-foreground border-border')
    expect(drawerSrc).toContain('bg-surface/70')
    expect(drawerSrc).toContain('bg-primary/10 text-primary')
    expect(drawerSrc).toContain('text-muted-foreground')
    expect(drawerSrc).toContain('text-header-foreground')
    expect(drawerSrc).not.toContain('border-current/10')
  })

  it('normalizes nav items, detects dropdown active state, and evaluates empty drawer accurately', () => {
    const normalized = normalizeHeaderNavItems([
      {
        id: 'm1',
        link: { type: 'custom', label: 'Services' },
        children: [
          {
            id: 'c1',
            link: { type: 'custom', label: 'Consulting', url: '/services/consulting' },
            description: 'Expert advice',
          },
        ],
      },
      {
        id: 'l1',
        link: { type: 'custom', label: 'Contact', url: '/contact' },
      },
    ] as any)

    expect(normalized).toHaveLength(2)
    expect(isHeaderDropdownItem(normalized[0])).toBe(true)
    expect(isHeaderDropdownItem(normalized[1])).toBe(false)
    expect(isHeaderNavItemActive('/services/consulting', normalized[0])).toBe(true)
    expect(isHeaderNavItemActive('/about', normalized[0])).toBe(false)

    expect(
      hasHeaderDrawerContent({
        navItems: [],
        ctas: [],
        showSearch: false,
        showLanguage: false,
        showCurrency: false,
        showThemeModes: false,
        languages: ['en'],
        currencies: ['USD'],
      }),
    ).toBe(false)

    expect(
      hasHeaderDrawerContent({
        navItems: [],
        ctas: [],
        showSearch: false,
        showLanguage: false,
        showCurrency: true,
        showThemeModes: false,
        languages: [],
        currencies: [],
      }),
    ).toBe(false)

    expect(
      hasHeaderDrawerContent({
        navItems: normalized,
        ctas: [],
        showSearch: false,
        showLanguage: false,
        showCurrency: false,
        showThemeModes: false,
        languages: [],
        currencies: [],
      }),
    ).toBe(true)
  })
})
