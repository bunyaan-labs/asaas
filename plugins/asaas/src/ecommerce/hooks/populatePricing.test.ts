import { describe, expect, it, vi } from 'vitest'
import { isAdminPanelRequest, populatePricing } from './populatePricing'

describe('populatePricing afterRead hook', () => {
  it('converts price using static rates lookup table when currencyConversionMode is static_rates', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'USD',
      currencyConversionMode: 'static_rates',
      staticRates: [
        { currency: 'SAR', rate: 3.75 },
        { currency: 'EUR', rate: 0.9 },
      ],
      roundingMode: 'roundTo99',
    })

    const req: any = {
      payload: { findGlobal: mockFindGlobal },
      currency: 'SAR',
      locale: 'en',
    }

    const doc: any = {
      id: 'prod-1',
      title: 'Premium Coffee Maker',
      priceInUSD: 10000, // 100.00 USD
      priceInUSDEnabled: true,
      priceInSAR: 50000, // Manual 500.00 SAR (should be OVERRIDDEN by static_rates)
      priceInSAREnabled: true,
    }

    const result = await populatePricing({
      doc,
      req,
      collection: { slug: 'products' } as any,
      findMany: false,
      context: {},
    })

    expect(result.pricing).toBeDefined()
    expect(result.pricing.currency).toBe('SAR')
    // 100 * 3.75 = 375 -> rounded to .99 = 375.99
    expect(result.pricing.isConverted).toBe(true)
    expect(result.pricing.available).toBe(true)
    // 500.00 SAR manual price must NOT be used
    expect(result.pricing.price).not.toBe(500)
    expect(result.pricing.price).toBe(375.99)
    expect(result.pricing.priceSmallest).toBe(37599)
  })

  it('uses explicit per-currency price when currencyConversionMode is manual', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'USD',
      currencyConversionMode: 'manual',
    })

    const req: any = {
      payload: { findGlobal: mockFindGlobal },
      currency: 'SAR',
      locale: 'en',
    }

    const doc: any = {
      id: 'prod-1',
      title: 'Premium Coffee Maker',
      priceInUSD: 10000,
      priceInUSDEnabled: true,
      priceInSAR: 50000, // Manual 500.00 SAR
      priceInSAREnabled: true,
    }

    const result = await populatePricing({
      doc,
      req,
      collection: { slug: 'products' } as any,
      findMany: false,
      context: {},
    })

    expect(result.pricing).toBeDefined()
    expect(result.pricing.currency).toBe('SAR')
    expect(result.pricing.isConverted).toBe(false)
    expect(result.pricing.available).toBe(true)
    expect(result.pricing.price).toBe(500)
    expect(result.pricing.priceSmallest).toBe(50000)
  })

  it('caches settings promise on req across multiple document reads in a batch', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'USD',
      currencyConversionMode: 'manual',
    })

    const req: any = {
      payload: { findGlobal: mockFindGlobal },
      currency: 'USD',
    }

    const doc1 = { id: 'p1', priceInUSD: 1000 }
    const doc2 = { id: 'p2', priceInUSD: 2000 }

    await populatePricing({ doc: doc1, req, collection: {} as any, findMany: true, context: {} })
    await populatePricing({ doc: doc2, req, collection: {} as any, findMany: true, context: {} })

    // findGlobal must only be called ONCE due to req._asaasSettingsPromise caching
    expect(mockFindGlobal).toHaveBeenCalledTimes(1)
  })

  it('returns doc unchanged if doc is null or missing payload', async () => {
    const res1 = await populatePricing({ doc: null as any, req: {} as any, collection: {} as any, findMany: false, context: {} })
    expect(res1).toBeNull()

    const doc = { id: 'p1' }
    const res2 = await populatePricing({ doc, req: {} as any, collection: {} as any, findMany: false, context: {} })
    expect(res2).toEqual({ id: 'p1' })
  })

  it('ignores storefront currency cookies on Admin Panel requests and uses store defaultCurrency', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'SAR'],
      currencyConversionMode: 'static_rates',
      staticRates: [{ currency: 'SAR', rate: 4.8 }],
    })

    const adminReq: any = {
      payload: { findGlobal: mockFindGlobal },
      url: '/admin/collections/products',
      headers: new Headers({
        cookie: 'currency=SAR; asaas_currency=SAR',
        referer: 'http://localhost:3030/admin/collections/products',
      }),
      locale: 'en',
    }

    expect(isAdminPanelRequest(adminReq)).toBe(true)

    const doc: any = {
      id: 'prod-admin-1',
      priceInGBP: 10000,
      priceInGBPEnabled: true,
      priceInSAR: 48000,
      priceInSAREnabled: true,
    }

    const result = await populatePricing({
      doc,
      req: adminReq,
      collection: { slug: 'products' } as any,
      findMany: false,
      context: {},
    })

    expect(result.pricing.currency).toBe('GBP')
    expect(result.pricing.priceSmallest).toBe(10000)
    expect(result.pricing.formatted).toBe('£100.00')
  })

  it('still uses storefront currency cookie on non-admin frontend requests', async () => {
    const mockFindGlobal = vi.fn().mockResolvedValue({
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'SAR'],
      currencyConversionMode: 'manual',
    })

    const frontendReq: any = {
      payload: { findGlobal: mockFindGlobal },
      url: '/api/products',
      headers: new Headers({
        cookie: 'currency=SAR; asaas_currency=SAR',
        referer: 'http://localhost:3030/products',
      }),
      user: { id: 'admin-1', role: 'admin' },
      locale: 'en',
    }

    expect(isAdminPanelRequest(frontendReq)).toBe(false)

    const doc: any = {
      id: 'prod-front-1',
      priceInGBP: 10000,
      priceInGBPEnabled: true,
      priceInSAR: 48000,
      priceInSAREnabled: true,
    }

    const result = await populatePricing({
      doc,
      req: frontendReq,
      collection: { slug: 'products' } as any,
      findMany: false,
      context: {},
    })

    expect(result.pricing.currency).toBe('SAR')
    expect(result.pricing.priceSmallest).toBe(48000)
  })
})
