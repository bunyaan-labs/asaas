import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@bunyaan/payload-social/client', () => ({
  Favourite: ({ className, style }: any) => (
    <button type="button" data-testid="favourite-btn" className={className} style={style}>
      Favourite
    </button>
  ),
}))

vi.mock('@/ecommerce/components/ProductShareDialog', () => ({
  ProductShareDialog: ({ className }: any) => (
    <button type="button" data-testid="share-btn" className={className}>
      Share
    </button>
  ),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => ({
    addItem: vi.fn(),
    items: [],
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { enableEcommerce: true },
  }),
}))

vi.mock('@/essentials/providers/Currency.provider', () => {
  const ctx = {
    currency: 'USD',
    defaultCurrency: 'USD',
    resolvePrice: () => ({
      available: true,
      amountSmallest: 2999,
      compareAtAmountSmallest: null,
      currency: 'USD',
      formatted: '$29.99',
      hasDiscount: false,
      discountPercent: 0,
    }),
  }
  return {
    useCurrency: () => ctx,
    useOptionalCurrency: () => ctx,
  }
})

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    currency: 'USD',
    locale: 'en',
    dir: 'ltr',
    t: (key: string) => {
      const map: Record<string, string> = {
        'products.view': 'View',
        'products.viewOptions': 'View Options',
        'products.addToCart': 'Add to Cart',
        'products.outOfStock': 'Out of Stock',
      }
      return map[key] || ''
    },
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: () => '/products',
}))

vi.mock('@/ui', async () => {
  return {
    AsaasButton: ({ href, label, onClick, className }: any) =>
      href ? (
        <a href={href} className={className}>
          {label}
        </a>
      ) : (
        <button type="button" onClick={onClick} className={className}>
          {label}
        </button>
      ),
    MediaRenderer: ({ alt }: any) => <img alt={alt || ''} />,
    Dialog: ({ children }: any) => <div>{children}</div>,
    DialogContent: ({ children }: any) => <div>{children}</div>,
    DialogHeader: ({ children }: any) => <div>{children}</div>,
    DialogTitle: ({ children }: any) => <div>{children}</div>,
    DialogDescription: ({ children }: any) => <div>{children}</div>,
    DialogTrigger: ({ children }: any) => <div>{children}</div>,
  }
})

import { ProductCard } from './ProductCard'

describe('<ProductCard> variation CTAs, infinite inventory & compact Favourite button', () => {
  it('renders View first and Add to Cart for simple product with -1 infinite inventory (never shows Low Stock or Out of Stock)', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_simple',
          slug: 'simple-tee',
          title: 'Simple Cotton Tee',
          inventory: -1,
          enableVariants: false,
        }}
      />,
    )

    const viewIdx = html.indexOf('>View<')
    const addIdx = html.indexOf('>Add to Cart<')
    expect(viewIdx).toBeGreaterThan(-1)
    expect(addIdx).toBeGreaterThan(viewIdx)
    expect(html).not.toContain('Out of Stock')
    expect(html).not.toContain('Only -1 left')
    expect(html).not.toContain('View Options')
    // Compact favourite button styling applied
    expect(html).toContain('height:26px')
    expect(html).toContain('font-size:11px')
  })

  it('renders interactive single-variation selector + View + Add to Cart when product has 1 variation attribute', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_one_var',
          slug: 'mug-colors',
          title: 'Ceramic Mug',
          enableVariants: true,
          variantTypes: [
            {
              id: 'vt_size',
              name: 'size',
              label: 'Size',
              displayType: 'size',
              options: [
                { id: 'opt_s', label: 'Small', value: 's' },
                { id: 'opt_l', label: 'Large', value: 'l' },
              ],
            },
          ],
          variants: [
            { id: 'var_s', title: 'Small', inventory: 5, options: ['opt_s'] },
            { id: 'var_l', title: 'Large', inventory: -1, options: ['opt_l'] },
          ],
        }}
      />,
    )

    expect(html).toContain('Size:')
    expect(html).toContain('>Small<')
    expect(html).toContain('>Large<')
    expect(html).toContain('>View<')
    expect(html).toContain('>Add to Cart<')
    expect(html).not.toContain('View Options')
    expect(html).not.toContain('Out of Stock')
  })

  it('renders Add to Cart and View Options both linking to the product options page when product has 2+ variation attributes', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_multi_var',
          slug: 'hoodie',
          title: 'Heavy Hoodie',
          enableVariants: true,
          variantTypes: [
            {
              id: 'vt_color',
              name: 'color',
              label: 'Color',
              displayType: 'color',
              options: [{ id: 'opt_black', label: 'Black', value: 'black', colorValue: '#000000' }],
            },
            {
              id: 'vt_size',
              name: 'size',
              label: 'Size',
              displayType: 'size',
              options: [{ id: 'opt_m', label: 'Medium', value: 'm' }],
            },
          ],
          variants: [
            { id: 'var_bm', title: 'Black / M', inventory: 10, options: ['opt_black', 'opt_m'] },
          ],
        }}
      />,
    )

    const addIdx = html.indexOf('>Add to Cart<')
    const optionsIdx = html.indexOf('>View Options<')
    expect(addIdx).toBeGreaterThan(-1)
    expect(optionsIdx).toBeGreaterThan(addIdx)
    expect(html).not.toContain('>View<')
    expect(html).toContain('<a href="/products/hoodie" class="flex-1">Add to Cart</a>')
    expect(html).toContain('<a href="/products/hoodie" class="shrink-0">View Options</a>')
  })

  it('treats variable product as Out of Stock when all variations have 0 inventory', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_sold_out_vars',
          slug: 'sold-out',
          title: 'Sold Out Tee',
          inventory: -1,
          enableVariants: true,
          variants: [{ id: 'v1', title: 'S', inventory: 0 }],
        }}
      />,
    )

    expect(html).toContain('Out of Stock')
    expect(html).toContain('>View<')
    expect(html).not.toContain('>Add to Cart<')
  })

  it('shows View and hides Add to Cart / View Options for out-of-stock multi-variation products', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_sold_out_multi',
          slug: 'sold-out-hoodie',
          title: 'Sold Out Hoodie',
          enableVariants: true,
          variantTypes: [
            { id: 'vt_color', name: 'color', label: 'Color', options: [] },
            { id: 'vt_size', name: 'size', label: 'Size', options: [] },
          ],
          variants: [{ id: 'v1', title: 'Black / M', inventory: 0 }],
        }}
      />,
    )

    expect(html).toContain('Out of Stock')
    expect(html).toContain('>View<')
    expect(html).not.toContain('>Add to Cart<')
    expect(html).not.toContain('>View Options<')
  })

  it('blocks Add to Cart / View Options and marks Unavailable when sellThisProduct is false', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_not_for_sale',
          slug: 'paused-item',
          title: 'Paused Item',
          inventory: -1,
          sellThisProduct: false,
        }}
      />,
    )

    expect(html).toContain('Unavailable')
    expect(html).not.toContain('>Add to Cart<')
    expect(html).not.toContain('>View Options<')
  })

  it('does not emit React key warnings or crash when shallow depth leaves variantTypes.options unpopulated as bare IDs', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      // Single-variation product fetched via FeaturedProducts manual mode (depth 2 on pages -> depth 3 options are string IDs)
      const singleShallowHtml = renderToStaticMarkup(
        <ProductCard
          product={{
            id: 'prod_shallow_single',
            slug: 'shallow-single',
            title: 'Shallow Single Product',
            enableVariants: true,
            variantTypes: [
              {
                id: 'vt_size',
                name: 'size',
                label: 'Size',
                displayType: 'size',
                options: { docs: ['opt_s', 'opt_l'] } as any,
              },
            ],
            variants: [
              { id: 'v_s', title: 'Small', inventory: 5, options: ['opt_s'] },
              { id: 'v_l', title: 'Large', inventory: 3, options: ['opt_l'] },
            ],
          }}
        />,
      )

      // Falls back cleanly to variant titles without rendering undefined keys
      expect(singleShallowHtml).toContain('>Small<')
      expect(singleShallowHtml).toContain('>Large<')

      // Multi-variation product with bare IDs in color options + missing IDs on variants/categories
      const multiShallowHtml = renderToStaticMarkup(
        <ProductCard
          product={{
            id: 'prod_shallow_multi',
            slug: 'shallow-multi',
            title: 'Shallow Multi Product',
            enableVariants: true,
            categories: [{ title: 'Accessories' }, { title: 'Featured' }],
            variantTypes: [
              {
                id: 'vt_color',
                name: 'color',
                label: 'Color',
                displayType: 'color',
                options: ['opt_red', 'opt_blue'] as any,
              },
              {
                id: 'vt_size',
                name: 'size',
                label: 'Size',
                displayType: 'size',
                options: ['opt_m'] as any,
              },
            ],
            variants: [
              { id: 'v_rm', title: 'Red / M', inventory: 4, options: ['opt_red', 'opt_m'] },
            ],
          }}
        />,
      )

      expect(multiShallowHtml).toContain('>Accessories<')
      expect(multiShallowHtml).toContain('>Featured<')
      expect(multiShallowHtml).toContain('>Add to Cart<')
      expect(multiShallowHtml).toContain('>View Options<')

      const allErrors = errorSpy.mock.calls.flat().join(' ')
      expect(allErrors).not.toContain('unique "key" prop')
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('handles populated options lacking ids without duplicate key warnings', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const html = renderToStaticMarkup(
        <ProductCard
          product={{
            id: 'prod_missing_opt_ids',
            slug: 'missing-opt-ids',
            title: 'No ID Options',
            enableVariants: true,
            variantTypes: [
              {
                id: 'vt_size',
                name: 'size',
                label: 'Size',
                displayType: 'size',
                options: [
                  { label: 'S', value: 's' },
                  { label: 'M', value: 'm' },
                ] as any,
              },
            ],
            variants: [
              { title: 'S', inventory: 5, options: [{ label: 'S', value: 's' }] } as any,
              { title: 'M', inventory: 2, options: [{ label: 'M', value: 'm' }] } as any,
            ],
          }}
        />,
      )

      expect(html).toContain('>S<')
      expect(html).toContain('>M<')
      const allErrors = errorSpy.mock.calls.flat().join(' ')
      expect(allErrors).not.toContain('unique "key" prop')
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('orders single-variation swatches by Values Definition order (_variantOptions_options_order) rather than variant order', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        product={{
          id: 'prod_single_def_order',
          slug: 'single-def-order',
          title: 'Ordered Tee',
          enableVariants: true,
          variantTypes: [
            {
              id: 'vt_color',
              name: 'color',
              label: 'Color',
              displayType: 'text',
              options: [
                { id: 'c_3', label: 'Green', value: 'green', _variantOptions_options_order: 'a2' },
                { id: 'c_1', label: 'Red', value: 'red', _variantOptions_options_order: 'a0' },
                { id: 'c_2', label: 'Blue', value: 'blue', _variantOptions_options_order: 'a1' },
              ] as any,
            },
          ],
          variants: [
            { id: 'v3', title: 'Green', inventory: 4, options: ['c_3'] },
            { id: 'v2', title: 'Blue', inventory: 4, options: ['c_2'] },
            { id: 'v1', title: 'Red', inventory: 4, options: ['c_1'] },
          ],
        }}
      />,
    )

    const idxRed = html.indexOf('>Red<')
    const idxBlue = html.indexOf('>Blue<')
    const idxGreen = html.indexOf('>Green<')
    expect(idxRed).toBeGreaterThan(-1)
    expect(idxRed).toBeLessThan(idxBlue)
    expect(idxBlue).toBeLessThan(idxGreen)
  })
})
