import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const localeState = {
  dir: 'ltr' as 'ltr' | 'rtl',
  locale: 'en',
}

const cartState = {
  totalCount: 3,
  isLoaded: true,
}

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { enableEcommerce: true },
  }),
}))

vi.mock('@/ecommerce/providers/Cart.provider', () => ({
  useCart: () => cartState,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    dir: localeState.dir,
    locale: localeState.locale,
    t: (key: string) => (key === 'cart.title' ? 'Shopping Cart' : key),
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  usePageUrl: () => '/cart',
}))

import { HeaderCartButton } from './HeaderCartButton'

describe('HeaderCartButton', () => {
  beforeEach(() => {
    localeState.dir = 'ltr'
    localeState.locale = 'en'
    cartState.totalCount = 3
    cartState.isLoaded = true
  })

  it('positions the cart item count badge on the right in LTR', () => {
    const html = renderToStaticMarkup(<HeaderCartButton />)

    expect(html).toContain('dir="ltr"')
    expect(html).toContain('-right-0.5')
    expect(html).not.toContain('-left-0.5')
    expect(html).toContain('>3<')
  })

  it('positions the cart item count badge on the left (other side) in RTL', () => {
    localeState.dir = 'rtl'
    localeState.locale = 'ar'

    const html = renderToStaticMarkup(<HeaderCartButton />)

    expect(html).toContain('dir="rtl"')
    expect(html).toContain('-left-0.5')
    expect(html).not.toContain('-right-0.5')
    expect(html).toContain('>3<')
  })

  it('caps badge display at 99+ and hides badge when cart is empty', () => {
    cartState.totalCount = 120
    expect(renderToStaticMarkup(<HeaderCartButton />)).toContain('>99+<')

    cartState.totalCount = 0
    const emptyHtml = renderToStaticMarkup(<HeaderCartButton />)
    expect(emptyHtml).not.toContain('-right-0.5')
    expect(emptyHtml).not.toContain('-left-0.5')
  })
})
