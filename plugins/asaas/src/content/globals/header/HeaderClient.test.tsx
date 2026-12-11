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
})
