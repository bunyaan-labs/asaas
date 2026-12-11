import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  CurrencyProvider,
  useCurrency,
  type CurrencyContextType,
} from './Currency.provider'

function TestConsumer({
  onRender,
}: {
  onRender: (ctx: CurrencyContextType) => void
}) {
  const ctx = useCurrency()
  onRender(ctx)
  return <div data-testid="currency">{ctx.currency}</div>
}

describe('CurrencyProvider & useCurrency()', () => {
  it('initializes with default currency and supported currencies', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR', 'GBP']}
        conversionMode="static_rates"
        rates={{ USD: 1.0, EUR: 0.9, GBP: 0.8 }}
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    expect(capturedCtx).not.toBeNull()
    expect(capturedCtx!.currency).toBe('USD')
    expect(capturedCtx!.defaultCurrency).toBe('USD')
    expect(capturedCtx!.supportedCurrencies).toEqual(['USD', 'EUR', 'GBP'])
    expect(capturedCtx!.conversionMode).toBe('static_rates')
    expect(capturedCtx!.rates).toEqual({ USD: 1.0, EUR: 0.9, GBP: 0.8 })
  })

  it('respects initialCurrency prop when provided', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="EUR"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    expect(capturedCtx!.currency).toBe('EUR')
  })

  it('resolves explicit triad prices in manual (Fixed Price Per Currency) mode', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="EUR"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
        conversionMode="manual"
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const doc = {
      priceInUSD: 10000, // 100.00 USD in base
      currency: 'USD',
      priceInEUR: 8500, // Explicit override: 85.00 EUR
      priceInEUREnabled: true,
      compareAtPriceInEUR: 9500,
    }

    const result = capturedCtx!.resolvePrice(doc)
    expect(result.resolutionType).toBe('explicit_triad')
    expect(result.amountSmallest).toBe(8500)
    expect(result.amount).toBe(85)
    expect(result.currency).toBe('EUR')
    expect(result.compareAtAmountSmallest).toBe(9500)
    expect(result.compareAtAmount).toBe(95)
    expect(result.formatted).toBe('€85.00')
  })

  it('overrides explicit triad prices in static_rates automated conversion mode', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="EUR"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
        conversionMode="static_rates"
        rates={{ USD: 1.0, EUR: 0.9 }}
        roundingMode="none"
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const doc = {
      priceInUSD: 10000, // 100.00 USD in base
      currency: 'USD',
      priceInEUR: 8500, // Explicit manual price: 85.00 EUR (overridden by 100 * 0.9 = 90.00 EUR)
      priceInEUREnabled: true,
      compareAtPriceInEUR: 9500,
    }

    const result = capturedCtx!.resolvePrice(doc)
    expect(result.resolutionType).toBe('fx_converted')
    expect(result.amountSmallest).toBe(9000)
    expect(result.amount).toBe(90)
    expect(result.currency).toBe('EUR')
    expect(result.formatted).toBe('€90.00')
  })

  it('performs FX conversion using rates and rounding when no triad is present', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="EUR"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
        conversionMode="static_rates"
        rates={{ USD: 1.0, EUR: 0.85 }}
        roundingMode="none"
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const doc = {
      priceInUSD: 10000, // 100.00 USD in cents
      currency: 'USD',
      // No priceInEUR
    }

    const result = capturedCtx!.resolvePrice(doc)
    expect(result.resolutionType).toBe('fx_converted')
    expect(result.amountSmallest).toBe(8500) // 100.00 * 0.85 = 85.00 EUR -> 8500 minor units
    expect(result.amount).toBe(85)
    expect(result.currency).toBe('EUR')
    expect(result.formatted).toBe('€85.00')
  })

  it('returns base identity when target matches base and no triad exists', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const doc = {
      storePrice: 4999,
      currency: 'USD',
    }

    const result = capturedCtx!.resolvePrice(doc)
    expect(result.resolutionType).toBe('base_identity')
    expect(result.amountSmallest).toBe(4999)
    expect(result.amount).toBe(49.99)
    expect(result.currency).toBe('USD')
    expect(result.formatted).toBe('$49.99')
  })

  it('converts raw numeric amount', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'GBP']}
        conversionMode="static_rates"
        rates={{ USD: 1.0, GBP: 0.8 }}
        roundingMode="none"
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    // Minor units amount (5000 = $50.00 USD)
    const result = capturedCtx!.resolvePrice(5000, {
      baseCurrency: 'USD',
      isSmallestUnit: true,
    })
    expect(result.resolutionType).toBe('fx_converted')
    expect(result.amountSmallest).toBe(4000) // 5000 * 0.8 = 4000 minor units (£40.00)
    expect(result.amount).toBe(40)
    expect(result.currency).toBe('GBP')
    expect(result.formatted).toBe('£40.00')
  })

  it('handles service documents stored in major units', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="EUR"
        defaultCurrency="USD"
        supportedCurrencies={['USD', 'EUR']}
        conversionMode="static_rates"
        rates={{ USD: 1.0, EUR: 0.9 }}
        roundingMode="none"
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const serviceDoc = {
      price: 50, // 50 USD in major units
      currency: 'USD',
      type: 'fixed',
    }

    const result = capturedCtx!.resolvePrice(serviceDoc)
    expect(result.resolutionType).toBe('fx_converted')
    expect(result.amountSmallest).toBe(4500) // 50 * 0.9 = 45 EUR -> 4500 minor units
    expect(result.amount).toBe(45)
    expect(result.currency).toBe('EUR')
    expect(result.formatted).toBe('€45.00')
  })

  it('formatPrice helper formats minor unit values according to active currency', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['USD', 'GBP']}
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    const formatted = capturedCtx!.formatPrice(12345)
    expect(formatted).toBe('£123.45')
  })

  it('falls back to defaultCurrency when initialCurrency is not in supportedCurrencies', () => {
    let capturedCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP']}
      >
        <TestConsumer onRender={(ctx) => (capturedCtx = ctx)} />
      </CurrencyProvider>,
    )

    expect(capturedCtx!.currency).toBe('GBP')
    const res = capturedCtx!.resolvePrice({
      priceInGBP: 2999,
      priceInGBPEnabled: true,
    })
    expect(res.available).toBe(true)
    expect(res.currency).toBe('GBP')
    expect(res.formatted).toBe('£29.99')
  })

  it('never injects hardcoded conversion rates or fabricates GBP prices from USD in manual mode when defaultCurrency is GBP', () => {
    let gbpCtx: CurrencyContextType | null = null
    let usdCtx: CurrencyContextType | null = null

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="GBP"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <TestConsumer onRender={(ctx) => (gbpCtx = ctx)} />
      </CurrencyProvider>,
    )

    renderToStaticMarkup(
      <CurrencyProvider
        initialCurrency="USD"
        defaultCurrency="GBP"
        supportedCurrencies={['GBP', 'USD', 'EUR']}
        conversionMode="manual"
      >
        <TestConsumer onRender={(ctx) => (usdCtx = ctx)} />
      </CurrencyProvider>,
    )

    expect(gbpCtx!.rates).toEqual({})

    const usdOnlyService = {
      id: 'svc_troubleshooting',
      paymentRequirement: 'full',
      priceInUSD: 12000,
      priceInUSDEnabled: true,
      priceInGBPEnabled: false,
      priceInEUREnabled: false,
    }

    const gbpRes = gbpCtx!.resolvePrice(usdOnlyService)
    expect(gbpRes.available).toBe(false)
    expect(gbpRes.formatted).toBe('—')

    const eurRes = gbpCtx!.resolvePrice(usdOnlyService, { targetCurrency: 'EUR' })
    expect(eurRes.available).toBe(false)

    const usdRes = usdCtx!.resolvePrice(usdOnlyService)
    expect(usdRes.available).toBe(true)
    expect(usdRes.currency).toBe('USD')
    expect(usdRes.formatted).toBe('$120.00')
  })
})
