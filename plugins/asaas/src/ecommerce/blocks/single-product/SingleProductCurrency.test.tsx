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

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}))

vi.mock('@bunyaan/payload-social/client', () => ({
  Favourite: () => <button type="button">Favourite</button>,
  RatingSummary: () => <div data-testid="rating-summary" />,
  ReviewsSection: () => <div data-testid="reviews-section" />,
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, isEditModeActive: false }),
  EditableText: ({ value, placeholder }: any) => <span>{value || placeholder || ''}</span>,
}))

vi.mock('@/ecommerce/components/ProductShareDialog', () => ({
  ProductShareDialog: () => <button type="button">Share</button>,
}))

vi.mock('@/ecommerce/components/product/ProductShippingDetails', () => ({
  ProductShippingDetails: () => <div />,
}))

vi.mock('@/ecommerce/providers/Checkout.provider', () => ({
  useCheckout: () => ({
    startCheckout: vi.fn(),
    addToCart: vi.fn(),
  }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({
    addItem: vi.fn(),
    items: [],
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: {
      enableEcommerce: true,
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'USD', 'EUR'],
      currencyConversionMode: 'manual',
    },
  }),
  useOptionalAppSettings: () => ({
    enableEcommerce: true,
    defaultCurrency: 'GBP',
    supportedCurrencies: ['GBP', 'USD', 'EUR'],
    currencyConversionMode: 'manual',
  }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    currency: 'GBP',
    locale: 'en',
    dir: 'ltr',
    setCurrency: vi.fn(),
    setLocale: vi.fn(),
    t: (key: string, fallback?: string) => fallback || key,
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: (slug: string) => `/${slug}`,
}))

vi.mock('@/ui', () => ({
  Breadcrumb: ({ children }: any) => <nav>{children}</nav>,
  BreadcrumbItem: ({ children }: any) => <div>{children}</div>,
  BreadcrumbLink: ({ children }: any) => <span>{children}</span>,
  BreadcrumbList: ({ children }: any) => <div>{children}</div>,
  BreadcrumbPage: ({ children }: any) => <span>{children}</span>,
  BreadcrumbSeparator: () => <span>/</span>,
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
  MediaRenderer: ({ src }: any) => (
    <div
      data-testid="media-renderer"
      data-src={src?.url || (typeof src === 'string' ? src : '')}
    />
  ),
  MultilineText: ({ text }: any) => <p>{text}</p>,
}))

import { SingleProduct } from './SingleProduct'
import { SingleProductHeroBlock } from '../single-product-hero/SingleProductHeroBlock'

describe('Regular and subscription product currency availability (manual mode)', () => {
  const usdOnlyRegularProduct = {
    id: 'prod_reg_usd',
    slug: 'dev-toolkit',
    title: 'Developer Toolkit',
    inventory: -1,
    sellThisProduct: true,
    isSubscription: false,
    priceInUSD: 12000,
    priceInUSDEnabled: true,
    priceInGBPEnabled: false,
    priceInEUREnabled: false,
  }

  const usdOnlySubscriptionProduct = {
    id: 'prod_sub_usd',
    slug: 'pro-membership',
    title: 'Pro Membership',
    inventory: -1,
    sellThisProduct: true,
    isSubscription: true,
    subscriptionInterval: 'month',
    priceInUSD: 12000,
    priceInUSDEnabled: true,
    priceInGBPEnabled: false,
    priceInEUREnabled: false,
  }

  it('blocks purchase and shows Unavailable in GBP (not Out of Stock or £120) for USD-only regular and subscription products', () => {
    for (const product of [usdOnlyRegularProduct, usdOnlySubscriptionProduct]) {
      const html = renderToStaticMarkup(
        <CurrencyProvider
          initialCurrency="GBP"
          defaultCurrency="GBP"
          supportedCurrencies={['GBP', 'USD', 'EUR']}
          conversionMode="manual"
        >
          <SingleProduct product={product} reviewsEnabled={false} shippingZones={[]} />
        </CurrencyProvider>,
      )

      expect(html).toContain('Unavailable in GBP')
      expect(html).toContain('Unavailable (GBP)')
      expect(html).not.toContain('£120.00')
      expect(html).not.toContain('Out of Stock')
      expect(html).not.toContain('>Add to Cart<')
      expect(html).not.toContain('>Buy Now<')
    }
  })

  it('allows purchase in USD for both regular and subscription products when priced in USD', () => {
    for (const product of [usdOnlyRegularProduct, usdOnlySubscriptionProduct]) {
      const html = renderToStaticMarkup(
        <CurrencyProvider
          initialCurrency="USD"
          defaultCurrency="GBP"
          supportedCurrencies={['GBP', 'USD', 'EUR']}
          conversionMode="manual"
        >
          <SingleProduct product={product} reviewsEnabled={false} shippingZones={[]} />
        </CurrencyProvider>,
      )

      expect(html).toContain('$120.00')
      expect(html).toContain('>Add to Cart<')
      expect(html).toContain('>Buy Now<')
    }
  })

  it('shows Unavailable in GBP badge and hides buy buttons in SingleProductHeroBlock', () => {
    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <SingleProductHeroBlock product={usdOnlySubscriptionProduct as any} />
      </CurrencyProvider>,
    )

    expect(html).toContain('Unavailable in GBP')
    expect(html).not.toContain('£120.00')
    expect(html).not.toContain('>Add to Cart<')
    expect(html).not.toContain('>Buy Now<')
  })

  it('shows In Stock for mixed-stock multi-variation shirt (Small+Red positive, Large+Red unlimited -1, Small+Green positive) and keeps swatches clickable', () => {
    const shirtProduct = {
      id: 'prod_shirt_mixed',
      slug: 'classic-shirt',
      title: 'Classic Shirt',
      sellThisProduct: true,
      enableVariants: true,
      inventory: -1,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
      variantTypes: [
        {
          id: 'vt-size',
          name: 'size',
          label: 'Size',
          displayType: 'size',
          options: [
            { id: 'sz-s', label: 'Small', value: 's' },
            { id: 'sz-m', label: 'Medium', value: 'm' },
            { id: 'sz-l', label: 'Large', value: 'l' },
          ],
        },
        {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          displayType: 'color',
          options: [
            { id: 'c-red', label: 'Red', value: 'red', colorValue: '#ef4444' },
            { id: 'c-green', label: 'Green', value: 'green', colorValue: '#22c55e' },
            { id: 'c-blue', label: 'Blue', value: 'blue', colorValue: '#3b82f6' },
          ],
        },
      ],
      variants: [
        { id: 'v-sr', title: 'Shirt - Red - Small', inventory: 5, options: ['sz-s', 'c-red'] },
        { id: 'v-lr', title: 'Shirt - Large - Red', inventory: -1, options: ['sz-l', 'c-red'] },
        { id: 'v-sg', title: 'Shirt - Green - Small', inventory: 3, options: ['sz-s', 'c-green'] },
        { id: 'v-sb', title: 'Shirt - Blue - Small', inventory: 0, options: ['sz-s', 'c-blue'] },
        { id: 'v-mr', title: 'Shirt - Medium - Red', inventory: 0, options: ['sz-m', 'c-red'] },
        { id: 'v-mg', title: 'Shirt - Green - Medium', inventory: 0, options: ['sz-m', 'c-green'] },
        { id: 'v-mb', title: 'Shirt - Blue - Medium', inventory: 0, options: ['sz-m', 'c-blue'] },
        { id: 'v-lg', title: 'Shirt - Green - Large', inventory: 0, options: ['sz-l', 'c-green'] },
        { id: 'v-lb', title: 'Shirt - Blue - Large', inventory: 0, options: ['sz-l', 'c-blue'] },
      ],
    }

    const html = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <SingleProduct product={shirtProduct as any} reviewsEnabled={false} shippingZones={[]} />
      </CurrencyProvider>,
    )

    expect(html).toContain('>In Stock<')
    expect(html).toContain('>Add to Cart<')
    expect(html).toContain('>Buy Now<')
    expect(html).toMatch(/aria-label="Medium"[^>]*data-out-of-stock="true"/)
    expect(html).toMatch(/aria-label="Blue"[^>]*data-out-of-stock="true"/)
    expect(html).not.toMatch(/aria-label="Small"[^>]*data-out-of-stock="true"/)
    expect(html).not.toMatch(/aria-label="Large"[^>]*data-out-of-stock="true"/)
    expect(html).not.toMatch(/aria-label="Red"[^>]*data-out-of-stock="true"/)
    expect(html).not.toMatch(/aria-label="Green"[^>]*data-out-of-stock="true"/)
    expect(html).not.toContain('aria-disabled="true"')

    // When all variants are 0 stock, shows Out of Stock and disables purchase actions
    const allOosProduct = {
      ...shirtProduct,
      inventory: 0,
      variants: shirtProduct.variants.map((v) => ({ ...v, inventory: 0 })),
    }
    const oosHtml = renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <SingleProduct product={allOosProduct as any} reviewsEnabled={false} shippingZones={[]} />
      </CurrencyProvider>,
    )

    expect(oosHtml).toContain('>Out of Stock<')
    expect(oosHtml).not.toContain('>In Stock<')
    expect(oosHtml).toMatch(/<button[^>]*disabled=""[^>]*data-asaas-button="Out of Stock"/)
  })

  it('does not duplicate variation images already present in product gallery and includes only non-gallery variation images in SingleProduct & SingleProductHeroBlock', () => {
    const prod = {
      id: 'prod_gallery_dedupe',
      slug: 'gallery-dedupe-shirt',
      title: 'Gallery Dedupe Shirt',
      sellThisProduct: true,
      enableVariants: true,
      inventory: 10,
      priceInUSD: 2500,
      priceInUSDEnabled: true,
      thumbnail: { id: 'm-main', url: '/media/main.jpg' },
      gallery: [
        { id: 'm-red', url: '/media/red-gallery.jpg' },
        { id: 'm-back', url: '/media/back.jpg' },
      ],
      variantTypes: [
        {
          id: 'vt-color',
          name: 'color',
          label: 'Color',
          displayType: 'color',
          options: [
            { id: 'c-red', label: 'Red', value: 'red', colorValue: '#ff0000' },
            { id: 'c-green', label: 'Green', value: 'green', colorValue: '#00ff00' },
          ],
        },
      ],
      variants: [
        // Red reuses image already in product gallery (`/media/red-gallery.jpg`) -> must NOT appear twice
        {
          id: 'v-red',
          title: 'Red',
          inventory: 5,
          options: ['c-red'],
          image: { id: 'm-red', url: '/media/red-gallery.jpg' },
        },
        // Green has image NOT in product gallery (`/media/green-only.jpg`) -> must be added once
        {
          id: 'v-green',
          title: 'Green',
          inventory: 5,
          options: ['c-green'],
          image: { id: 'm-green', url: '/media/green-only.jpg' },
        },
      ],
    }

    for (const html of [
      renderToStaticMarkup(
        <CurrencyProvider
          initialCurrency="USD"
          defaultCurrency="GBP"
          supportedCurrencies={['GBP', 'USD', 'EUR']}
          conversionMode="manual"
        >
          <SingleProduct product={prod as any} reviewsEnabled={false} shippingZones={[]} />
        </CurrencyProvider>,
      ),
      renderToStaticMarkup(
        <CurrencyProvider
          initialCurrency="USD"
          defaultCurrency="GBP"
          supportedCurrencies={['GBP', 'USD', 'EUR']}
          conversionMode="manual"
        >
          <SingleProductHeroBlock product={prod as any} />
        </CurrencyProvider>,
      ),
    ]) {
      // Main showcase shows /media/main.jpg (plus thumbnail 1 = /media/main.jpg)
      // Thumbnail strip has 4 slides: main, red-gallery, back, green-only (NOT 5)
      expect(html).toContain('aria-label="Image 4"')
      expect(html).not.toContain('aria-label="Image 5"')
      expect(html.split('data-src="/media/red-gallery.jpg"').length - 1).toBe(1)
      expect(html.split('data-src="/media/back.jpg"').length - 1).toBe(1)
      expect(html.split('data-src="/media/green-only.jpg"').length - 1).toBe(1)
    }
  })
})
