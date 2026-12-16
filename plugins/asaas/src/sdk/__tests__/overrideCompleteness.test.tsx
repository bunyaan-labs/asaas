import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@payload-config', () => ({ default: {} }))

import {
  _clearComponentOverrides,
  extendAsaasPlugin,
  getComponentOverride,
} from '../../core/extensibility'
import { findBlockComponent, getSlugCandidates } from '../../export/blocksRegistry'
import { defaultBlockComponents } from '../../essentials/RenderBlocks'
import { ProductCard } from '../../ecommerce/components/ProductCard'
import { ServiceCard } from '../../reservations/components/ServiceCard'

describe('UI block & sub-component override completeness', () => {
  afterEach(() => {
    _clearComponentOverrides()
  })

  it('registers giftCardsList and taxBreakdown in RenderBlocks default map and resolves shell aliases', () => {
    expect(defaultBlockComponents.giftCardsList).toBeDefined()
    expect(defaultBlockComponents['gift-cards-list']).toBeDefined()
    expect(defaultBlockComponents.taxBreakdown).toBeDefined()
    expect(defaultBlockComponents['tax-breakdown']).toBeDefined()

    expect(getSlugCandidates('cart-drawer')).toContain('CartDrawer')
    expect(getSlugCandidates('cookie-banner')).toContain('CookieBanner')
    expect(getSlugCandidates('product-card')).toContain('ProductCard')
    expect(getSlugCandidates('service-card')).toContain('ServiceCard')
    expect(getSlugCandidates('gift-cards-list')).toContain('giftCardsList')
  })

  it('honors ProductCard, ServiceCard, CartDrawer, and CookieBanner overrides registered via extendAsaasPlugin', () => {
    const CustomProductCard = ({ product }: any) => (
      <div data-testid="custom-product-card">{String(product.title)}</div>
    )
    const CustomServiceCard = ({ service }: any) => (
      <div data-testid="custom-service-card">{String(service.name)}</div>
    )
    const CustomCartDrawer = () => <div data-testid="custom-cart-drawer" />
    const CustomCookieBanner = () => <div data-testid="custom-cookie-banner" />

    extendAsaasPlugin({
      components: {
        ProductCard: CustomProductCard,
        ServiceCard: CustomServiceCard,
        CartDrawer: CustomCartDrawer,
        CookieBanner: CustomCookieBanner,
      },
    })

    expect(getComponentOverride('CartDrawer')).toBe(CustomCartDrawer)
    expect(getComponentOverride('CookieBanner')).toBe(CustomCookieBanner)

    const productHtml = renderToStaticMarkup(
      <ProductCard product={{ id: 'p1', title: 'Serum X' } as any} />,
    )
    expect(productHtml).toContain('data-testid="custom-product-card"')
    expect(productHtml).toContain('Serum X')

    const serviceHtml = renderToStaticMarkup(
      <ServiceCard service={{ id: 's1', name: 'Consultation' } as any} />,
    )
    expect(serviceHtml).toContain('data-testid="custom-service-card"')
    expect(serviceHtml).toContain('Consultation')

    expect(
      findBlockComponent('taxBreakdown', undefined, defaultBlockComponents),
    ).toBe(defaultBlockComponents.taxBreakdown)
    expect(
      findBlockComponent('giftCardsList', undefined, defaultBlockComponents),
    ).toBe(defaultBlockComponents.giftCardsList)
  })
})
