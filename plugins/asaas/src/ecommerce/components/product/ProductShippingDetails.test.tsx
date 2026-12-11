import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    t: (key: string, fallback?: string) => {
      const translations: Record<string, string> = {
        'products.shippingDetails': 'Shipping Details',
        'products.noShippingDetails': 'No shipping details available',
        'products.noShippingDetailsDesc':
          'No shipping zones or delivery methods are available for this product at this time.',
        'products.shipsTo': 'Ships to',
        'products.freeAboveThreshold': 'Free delivery on orders over {amount}',
        'products.allOtherCountries': 'Rest of the World (All other countries)',
        'checkout.freeShippingBadge': 'FREE',
      }
      return translations[key] || fallback || key
    },
    locale: 'en',
    dir: 'ltr',
    currency: 'USD',
  }),
}))

import { ProductShippingDetails } from './ProductShippingDetails'
import {
  type SingleProductProps,
  isProductShippable,
} from '@/ecommerce/blocks/single-product/SingleProduct'

describe('ProductShippingDetails component', () => {
  const baseProduct: SingleProductProps = {
    id: 'prod-1',
    title: 'Wireless Headphones',
    shippable: true,
    shippingRule: 'all',
  }

  const sampleZones = [
    {
      id: 'zone-1',
      name: 'North America (US & Canada)',
      zoneType: 'local',
      enabled: true,
      countries: ['US', 'CA'],
      methods: [
        {
          title: 'Standard Courier Delivery',
          code: 'standard',
          enabled: true,
          estimatedDays: '2-4 business days',
          pricingType: 'flat',
          rates: { rateUSD: 500 }, // $5.00
        },
        {
          title: 'Express Overnight Delivery',
          code: 'express',
          enabled: true,
          estimatedDays: '1 business day',
          pricingType: 'free_over_amount',
          rates: { rateUSD: 1500 }, // $15.00
          freeThresholds: { freeAboveUSD: 10000 }, // Free over $100.00
        },
      ],
    },
    {
      id: 'zone-row',
      name: 'Rest of the World',
      zoneType: 'rest_of_world',
      enabled: true,
      countries: ['*'],
      methods: [
        {
          title: 'Global Express Air',
          code: 'intl',
          enabled: true,
          estimatedDays: '5-7 business days',
          pricingType: 'flat',
          rates: { rateUSD: 2500 }, // $25.00
        },
      ],
    },
  ]

  it('renders "No shipping details available" when shipping zones array is empty', () => {
    const html = renderToStaticMarkup(
      <ProductShippingDetails product={baseProduct} shippingZones={[]} />,
    )

    expect(html).toContain('No shipping details available')
    expect(html).toContain('No shipping zones or delivery methods are available')
  })

  it('renders "No shipping details available" when product is marked shippable=false', () => {
    const digitalProduct: SingleProductProps = {
      ...baseProduct,
      shippable: false,
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={digitalProduct} shippingZones={sampleZones} />,
    )

    expect(html).toContain('No shipping details available')
  })

  it('renders "No shipping details available" when product has shippingRule="digital"', () => {
    const digitalRuleProduct: SingleProductProps = {
      ...baseProduct,
      shippable: true,
      shippingRule: 'digital',
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={digitalRuleProduct} shippingZones={sampleZones} />,
    )

    expect(html).toContain('No shipping details available')
  })

  it('renders shipping zones, covered countries, and delivery methods when zones are configured', () => {
    const html = renderToStaticMarkup(
      <ProductShippingDetails product={baseProduct} shippingZones={sampleZones} />,
    )

    // Zone names
    expect(html).toContain('North America (US &amp; Canada)')
    expect(html).toContain('Rest of the World')

    // Countries listed
    expect(html).toContain('United States')
    expect(html).toContain('Canada')

    // Delivery methods
    expect(html).toContain('Standard Courier Delivery')
    expect(html).toContain('Express Overnight Delivery')
    expect(html).toContain('Global Express Air')

    // Formatted delivery rates
    expect(html).toContain('$5.00')
    expect(html).toContain('$15.00')
    expect(html).toContain('$25.00')

    // Estimated delivery times
    expect(html).toContain('2-4 business days')
    expect(html).toContain('1 business day')
    expect(html).toContain('5-7 business days')

    // Free shipping threshold
    expect(html).toContain('Free delivery on orders over $100.00')
  })

  it('filters zones when product has custom allowedShippingZones', () => {
    const customProduct: SingleProductProps = {
      ...baseProduct,
      shippingRule: 'custom',
      allowedShippingZones: ['zone-1'], // only zone-1 allowed, zone-row excluded
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={customProduct} shippingZones={sampleZones} />,
    )

    expect(html).toContain('North America (US &amp; Canada)')
    expect(html).toContain('Standard Courier Delivery')
    expect(html).not.toContain('Global Express Air')
  })

  it('correctly handles whole currency units (e.g. rateUSD: 5 -> $5.00) matching checkout page without dividing by 100', () => {
    const wholeUnitsZones = [
      {
        id: 'zone-whole',
        name: 'Whole Units Zone',
        zoneType: 'local',
        enabled: true,
        countries: ['US'],
        methods: [
          {
            title: 'Economy Ground',
            code: 'economy',
            enabled: true,
            pricingType: 'flat',
            rates: { rateUSD: 5 }, // entered as 5 (meaning $5.00)
          },
          {
            title: 'Courier Express',
            code: 'courier',
            enabled: true,
            pricingType: 'free_over_amount',
            rates: { rateUSD: 20 }, // entered as 20 (meaning $20.00)
            freeThresholds: { freeAboveUSD: 75 }, // entered as 75 (meaning $75.00)
          },
        ],
      },
    ]

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={baseProduct} shippingZones={wholeUnitsZones} />,
    )

    // Must be $5.00 and $20.00 (NOT $0.05 or $0.20)
    expect(html).toContain('$5.00')
    expect(html).toContain('$20.00')
    expect(html).not.toContain('$0.05')
    expect(html).not.toContain('$0.20')
    expect(html).toContain('Free delivery on orders over $75.00')
  })

  it('filters out zones explicitly listed in excludedShippingZones', () => {
    const productWithExclusions: SingleProductProps = {
      ...baseProduct,
      excludedShippingZones: ['zone-1'], // zone-1 excluded, zone-row allowed
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={productWithExclusions} shippingZones={sampleZones} />,
    )

    expect(html).not.toContain('North America (US &amp; Canada)')
    expect(html).toContain('Rest of the World')
    expect(html).toContain('Global Express Air')
  })

  it('renders special delivery method banner when hasSpecialDelivery is true', () => {
    const specialProduct: SingleProductProps = {
      ...baseProduct,
      hasSpecialDelivery: true,
      specialDeliveryType: 'free',
      specialDeliveryTitle: 'Complimentary White Glove Delivery',
      specialDeliveryDays: '1-2 business days',
      specialDeliveryDescription: 'Includes unpacking and full installation.',
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={specialProduct} shippingZones={sampleZones} />,
    )

    expect(html).toContain('Complimentary White Glove Delivery')
    expect(html).toContain('FREE')
    expect(html).toContain('1-2 business days')
    expect(html).toContain('Includes unpacking and full installation.')
    // Standard zone methods should still be shown when not exclusive
    expect(html).toContain('North America (US &amp; Canada)')
  })

  it('renders only the special delivery method when specialDeliveryExclusive is true', () => {
    const exclusiveProduct: SingleProductProps = {
      ...baseProduct,
      hasSpecialDelivery: true,
      specialDeliveryType: 'fixed',
      specialDeliveryTitle: 'Heavy Cargo Freight',
      specialDeliveryPrice: 45,
      specialDeliveryDays: '3-5 business days',
      specialDeliveryExclusive: true,
    }

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={exclusiveProduct} shippingZones={sampleZones} />,
    )

    expect(html).toContain('Heavy Cargo Freight')
    expect(html).toContain('$45.00')
    expect(html).toContain('3-5 business days')
    expect(html).toContain('Exclusive Product Delivery')
    // Standard zone methods must NOT be rendered when exclusive
    expect(html).not.toContain('Standard Courier Delivery')
    expect(html).not.toContain('Global Express Air')
  })

  it('isProductShippable returns false for digital, excluded, or explicitly un-shippable products', () => {
    expect(isProductShippable(null)).toBe(false)
    expect(isProductShippable(undefined)).toBe(false)
    expect(isProductShippable({ shippable: false })).toBe(false)
    expect(isProductShippable({ requiresShipping: false })).toBe(false)
    expect(isProductShippable({ shippingRule: 'digital' })).toBe(false)
    expect(isProductShippable({ shippingRule: 'excluded' })).toBe(false)
    expect(isProductShippable({ shippingRule: 'none' })).toBe(false)
    expect(isProductShippable({ shippingRule: 'custom', allowedShippingZones: [] })).toBe(false)
    expect(isProductShippable({ shippable: true, shippingRule: 'all' })).toBe(true)
    expect(
      isProductShippable({ shippable: true, shippingRule: 'custom', allowedShippingZones: ['z1'] }),
    ).toBe(true)
  })

  it('renders country flag SVG image instead of raw country slug/text (e.g. for united_kingdom)', () => {
    const ukZone = [
      {
        id: 'zone-uk',
        name: 'United Kingdom Zone',
        zoneType: 'local',
        enabled: true,
        countries: ['united_kingdom'],
        methods: [
          {
            title: 'Royal Mail Tracked 24',
            code: 'royal-mail',
            enabled: true,
            pricingType: 'flat',
            rates: { rateUSD: 499 },
          },
        ],
      },
    ]

    const html = renderToStaticMarkup(
      <ProductShippingDetails product={baseProduct} shippingZones={ukZone} />,
    )

    // Flag CDN SVG for UK flag code 'gb'
    expect(html).toContain('gb.svg')
    expect(html).toContain('United Kingdom')
    // Must NOT display raw uppercase text "UNITED_KINGDOM"
    expect(html).not.toContain('UNITED_KINGDOM')
  })
})
