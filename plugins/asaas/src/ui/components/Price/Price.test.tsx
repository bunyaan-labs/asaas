import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Price } from './Price'
import { CurrencyProvider } from '../../../essentials/providers/Currency.provider'

// Mock useLocale to provide deterministic currency and locale
vi.mock('../../../essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    currency: 'USD',
    locale: 'en',
    dir: 'ltr',
    setCurrency: vi.fn(),
    setLocale: vi.fn(),
    t: (key: string) => key,
  }),
}))

describe('<Price> Multi-Currency Component (Phase 7)', () => {
  it('renders explicit smallest-unit amount with decimals-aware formatting', () => {
    const html = renderToStaticMarkup(<Price amount={2999} currency="USD" />)
    expect(html).toContain('$29.99')
  })

  it('renders 0-decimal JPY and 3-decimal KWD without fractional corruption', () => {
    const jpyHtml = renderToStaticMarkup(<Price amount={1500} currency="JPY" />)
    expect(jpyHtml).toContain('¥1,500')

    const kwdHtml = renderToStaticMarkup(<Price amount={39750} currency="KWD" />)
    expect(kwdHtml).toContain('39.750')
  })

  it('resolves price from document per-currency triad fields', () => {
    const doc = {
      id: 'prod_1',
      title: 'Ergonomic Chair',
      priceInGBP: 4500, // 45.00 GBP
      priceInGBPEnabled: true,
      compareAtPriceInGBP: 6000, // 60.00 GBP (strikethrough)
    }

    const html = renderToStaticMarkup(<Price doc={doc} currency="GBP" />)
    expect(html).toContain('£45.00')
    expect(html).toContain('£60.00')
    expect(html).toContain('-25%')
  })

  it('returns fallback text when item is unpriced and allowZero is false', () => {
    const html = renderToStaticMarkup(
      <Price doc={{ id: 'draft_1' }} currency="USD" fallback="Contact Us" />,
    )
    expect(html).toContain('Contact Us')
  })

  it('renders free price when allowZero is true', () => {
    const html = renderToStaticMarkup(<Price amount={0} allowZero currency="USD" />)
    expect(html).toContain('$0.00')
  })

  it('renders doc.pricing directly when present and currency matches', () => {
    const doc = {
      id: 'prod_9',
      pricing: {
        price: 375,
        priceSmallest: 37500,
        currency: 'SAR',
        formatted: '375.00 ر.س',
        available: true,
        hasDiscount: true,
        compareAtPrice: 500,
        compareAtPriceSmallest: 50000,
        formattedCompare: '500.00 ر.س',
        discountPercent: 25,
      },
    }

    const html = renderToStaticMarkup(<Price doc={doc} currency="SAR" />)
    expect(html).toContain('375.00')
    expect(html).toContain('500.00')
    expect(html).toContain('-25%')
  })

  it('renders converted price in static_rates mode overriding manual product prices', () => {
    const doc = {
      id: 'prod_10',
      priceInUSD: 10000, // 100 USD base
      priceInUSDEnabled: true,
      priceInSAR: 50000, // Manual 500 SAR (must be overridden)
      priceInSAREnabled: true,
    }

    const html = renderToStaticMarkup(
      <CurrencyProvider
        defaultCurrency="USD"
        initialCurrency="SAR"
        conversionMode="static_rates"
        rates={{ USD: 1.0, SAR: 3.75 }}
        roundingMode="none"
      >
        <Price doc={doc} currency="SAR" />
      </CurrencyProvider>,
    )

    // 100 * 3.75 = 375.00 SAR (not 500.00 SAR)
    expect(html).toContain('375.00')
    expect(html).not.toContain('500.00')
  })
})
