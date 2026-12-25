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

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, isEditModeActive: false, editModeActive: false }),
  EditableText: ({ value, placeholder }: any) => <span>{value || placeholder || ''}</span>,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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
  AsaasInput: (props: any) => <input {...props} />,
  MediaRenderer: () => <div data-testid="media-renderer" />,
  Price: ({ doc }: any) => <span data-testid="price">{doc?.priceInUSD ? '$120.00' : '—'}</span>,
}))

import { ServiceCard } from './ServiceCard'
import { ServiceDetailClient } from './ServiceDetail.client'
import { SingleServiceBlockConfig } from '../blocks/single-service/config'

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

  it('blocks booking on ServiceDetailClient and hides booking form when currency is unavailable', () => {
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
    expect(html).not.toContain('service-booking-form')
  })

  it('renders inline service booking form underneath description (without Book Now link) when GBP price is available', () => {
    const gbpEnabledService = {
      ...usdOnlyService,
      description: 'Detailed diagnostic and repair service.',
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

    expect(html).not.toContain('Unavailable in GBP')
    expect(html).not.toContain('href="/booking?serviceId=svc_troubleshooting"')
    expect(html).not.toContain('Book Now')
    expect(html).toContain('id="service-booking-form"')
    expect(html).toContain('Book Your Appointment')

    const aboutIdx = html.indexOf('Detailed diagnostic and repair service.')
    const bookingIdx = html.indexOf('id="service-booking-form"')
    const reviewsIdx = html.indexOf('id="service-social-reviews"')
    expect(aboutIdx).toBeGreaterThan(-1)
    expect(bookingIdx).toBeGreaterThan(aboutIdx)
    expect(reviewsIdx).toBeGreaterThan(bookingIdx)
  })

  it('exposes allowResourceSelection option in SingleService block config and adjusts inline form copy when disabled', () => {
    const field = (SingleServiceBlockConfig.fields as any[]).find(
      (f) => f?.name === 'allowResourceSelection',
    )
    expect(field).toBeDefined()
    expect(field.type).toBe('checkbox')
    expect(field.defaultValue).toBe(true)

    const gbpEnabledService = {
      ...usdOnlyService,
      description: 'Detailed diagnostic and repair service.',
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
        <ServiceDetailClient
          service={gbpEnabledService}
          locale="en"
          allowResourceSelection={false}
        />
      </CurrencyProvider>,
    )

    expect(html).toContain('id="service-booking-form"')
    expect(html).toContain('Choose your preferred date and time slot')
    expect(html).not.toContain('Choose your preferred specialist and time slot')
  })
})
