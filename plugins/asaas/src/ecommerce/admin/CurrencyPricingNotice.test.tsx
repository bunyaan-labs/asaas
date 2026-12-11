import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@payloadcms/ui', () => ({
  useConfig: () => ({ config: { routes: { api: '/api' } } }),
  useDocumentInfo: () => ({ id: 'mock-doc-123' }),
  useForm: () => ({
    getField: () => null,
    dispatchFields: () => {},
  }),
}))

import {
  primeAdminStoreCurrencyCache,
  resetAdminStoreCurrencyCache,
} from '../../core/admin/useAdminStoreCurrency'
import { CurrencyPricingNotice } from './CurrencyPricingNotice'

describe('CurrencyPricingNotice Admin Component', () => {
  afterEach(() => {
    resetAdminStoreCurrencyCache()
  })

  it('renders informative note in manual (Fixed Price Per Currency) mode', () => {
    primeAdminStoreCurrencyCache({
      defaultCurrency: 'USD',
      currencyConversionMode: 'manual',
    })

    const html = renderToStaticMarkup(<CurrencyPricingNotice />)

    expect(html).toContain('Fixed Price Per Currency')
    expect(html).toContain('Prices entered below for each enabled currency will be used directly')
    expect(html).not.toContain('⚠️')
  })

  it('renders prominent red alert in static_rates automated conversion mode', () => {
    primeAdminStoreCurrencyCache({
      defaultCurrency: 'USD',
      currencyConversionMode: 'static_rates',
    })

    const html = renderToStaticMarkup(<CurrencyPricingNotice />)

    expect(html).toContain('Manual Secondary Currency Prices are Overridden by Settings')
    expect(html).toContain('Static Exchange Rate Table')
    expect(html).toContain('currently overridden and will NOT be counted')
    expect(html).toContain('role="alert"')
  })

  it('renders prominent red alert in live_api automated conversion mode', () => {
    primeAdminStoreCurrencyCache({
      defaultCurrency: 'SAR',
      currencyConversionMode: 'live_api',
    })

    const html = renderToStaticMarkup(<CurrencyPricingNotice />)

    expect(html).toContain('Manual Secondary Currency Prices are Overridden by Settings')
    expect(html).toContain('Live Exchange Rate API')
    expect(html).toContain('SAR')
    expect(html).toContain('currently overridden and will NOT be counted')
  })

  it('displays the configured store default base currency in manual mode notice', () => {
    primeAdminStoreCurrencyCache({
      defaultCurrency: 'GBP',
      currencyConversionMode: 'manual',
    })

    const html = renderToStaticMarkup(<CurrencyPricingNotice />)

    expect(html).toContain('Store Default Base: GBP')
    expect(html).toContain('Please ensure you set the price in your store&#x27;s default base currency (GBP)')
  })
})

