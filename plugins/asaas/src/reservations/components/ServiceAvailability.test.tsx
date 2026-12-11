import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CurrencyProvider } from '@/essentials/providers/Currency.provider'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@bunyaan/payload-social/client', () => ({
  Favourite: () => <button type="button">Favourite</button>,
  RatingSummary: () => <div data-testid="rating-summary" />,
  ReviewsSection: () => <div data-testid="reviews-section" />,
}))

vi.mock('@payloadcms/richtext-lexical/react', () => ({
  RichText: () => <div data-testid="rich-text" />,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    currency: 'GBP',
    locale: 'en',
    dir: 'ltr',
    setCurrency: vi.fn(),
    setLocale: vi.fn(),
    t: (key: string) => {
      const map: Record<string, string> = {
        'booking.bookNow': 'Book Now',
        'booking.unavailable': 'Unavailable',
        'booking.free': 'Free',
        'booking.freeService': 'Free',
        'booking.minutes': 'min',
      }
      return map[key] || key
    },
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: {
      enableEcommerce: true,
      enableBookings: true,
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'USD', 'EUR'],
      currencyConversionMode: 'manual',
      bookingSlug: 'booking',
      servicesSlug: 'services',
    },
  }),
  useOptionalAppSettings: () => ({
    enableEcommerce: true,
    enableBookings: true,
    defaultCurrency: 'GBP',
    supportedCurrencies: ['GBP', 'USD', 'EUR'],
    currencyConversionMode: 'manual',
    bookingSlug: 'booking',
    servicesSlug: 'services',
  }),
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ href, label, disabled, className }: any) =>
    href && !disabled ? (
      <a href={href} className={className} data-asaas-button={label}>
        {label}
      </a>
    ) : (
      <button type="button" disabled={Boolean(disabled)} className={className} data-asaas-button={label}>
        {label}
      </button>
    ),
  MediaRenderer: () => <div data-testid="media-renderer" />,
  Price: ({ doc }: any) => <span data-testid="price">{doc?.priceInUSD ? '$120.00' : '—'}</span>,
}))

import { ServiceCard } from './ServiceCard'
import { ServiceDetailClient } from './ServiceDetail.client'

describe('Service currency availability guards (ServiceCard & ServiceDetail)', () => {
  const usdOnlyService = {
    id: 'svc_troubleshooting',
    slug: 'troubleshooting',
    name: 'Troubleshooting',
    duration: 60,
    paymentRequirement: 'full' as const,
    priceInUSD: 12000,
    priceInUSDEnabled: true,
    priceInGBPEnabled: false,
    priceInEUREnabled: false,
    active: true,
  }

  it('blocks booking on ServiceCard when selected currency GBP has no price in manual mode', () => {
    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <ServiceCard service={usdOnlyService} />
      </CurrencyProvider>,
    )

    expect(html).toContain('Unavailable (GBP)')
    expect(html).not.toContain('Unavailable in GBP')
    expect(html).not.toContain('href="/booking?serviceId=svc_troubleshooting"')
    expect(html).not.toContain('Book Now')
  })

  it('allows booking on ServiceCard when visitor switches to USD', () => {
    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <ServiceCard service={usdOnlyService} />
      </CurrencyProvider>,
    )

    expect(html).toContain('href="/booking?serviceId=svc_troubleshooting"')
    expect(html).toContain('Book Now')
    expect(html).not.toContain('Unavailable in USD')
  })

  it('blocks booking on ServiceDetailClient and hides booking button when currency is unavailable', () => {
    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <ServiceDetailClient service={usdOnlyService} locale="en" />
      </CurrencyProvider>,
    )

    expect(html).toContain('Unavailable in GBP')
    expect(html).toContain('This service is not priced in GBP')
    expect(html).not.toContain('Full Payment Required Online')
    expect(html).not.toContain('href="/booking?serviceId=svc_troubleshooting"')
    expect(html).not.toContain('Book Now')
  })

  it('allows booking on ServiceDetailClient when GBP price is later added by admin', () => {
    const gbpEnabledService = {
      ...usdOnlyService,
      priceInGBP: 9500,
      priceInGBPEnabled: true,
    }

    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <ServiceDetailClient service={gbpEnabledService} locale="en" />
      </CurrencyProvider>,
    )

    expect(html).toContain('href="/booking?serviceId=svc_troubleshooting"')
    expect(html).toContain('Book Now')
    expect(html).not.toContain('Unavailable in GBP')
  })
})
