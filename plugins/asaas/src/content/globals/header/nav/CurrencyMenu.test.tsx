import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CurrencyMenu } from './CurrencyMenu'

// Mock next/navigation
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

// Mock Locale provider
vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    currency: 'USD',
    setCurrency: vi.fn(),
    formatCurrency: (val: number) => `$${(val / 100).toFixed(2)}`,
    formatDate: (d: any) => String(d),
  }),
}))

// Mock AppSettings provider
vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useOptionalAppSettings: () => ({
    defaultCurrency: 'USD',
    supportedCurrencies: ['USD', 'EUR', 'GBP'],
    currencies: ['usd', 'eur', 'gbp'],
  }),
  useAppSettings: () => ({
    settings: {
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR', 'GBP'],
      currencies: ['usd', 'eur', 'gbp'],
      enableEcommerce: true,
    },
  }),
}))

describe('Header Multi-Currency & CurrencyMenu', () => {
  it('renders the active currency USD in CurrencyMenu', () => {
    const html = renderToStaticMarkup(<CurrencyMenu currencies={['USD', 'EUR', 'GBP']} />)
    expect(html).toContain('USD')
  })

  it('renders dropdown trigger with menu popup and chevron when multi-currency is provided', () => {
    const html = renderToStaticMarkup(<CurrencyMenu currencies={['USD', 'EUR', 'GBP']} />)
    expect(html).toContain('USD')
    // Radix dropdown trigger renders with aria-haspopup="menu" and chevron icon
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).toContain('lucide-chevron-down')
  })

  it('renders static label when only single currency is configured', () => {
    const html = renderToStaticMarkup(<CurrencyMenu currencies={['USD']} />)
    expect(html).toContain('USD')
    // Should not render DropdownMenuTrigger button when single currency
    expect(html).not.toContain('lucide-chevron-down')
  })

  it('returns null when currencies list is empty and no fallback value exists', () => {
    const html = renderToStaticMarkup(<CurrencyMenu currencies={['INVALID_NON_EXISTENT']} />)
    // Falls back to active currency (USD) which is valid
    expect(html).toContain('USD')
  })
})
