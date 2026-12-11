import { describe, expect, it } from 'vitest'
import { resolveItemPrice } from './resolveItemPrice'

describe('resolveItemPrice — Lookup Table vs Manual Price Resolution', () => {
  const sampleProduct = {
    id: 'prod_123',
    title: 'Flagship Leather Jacket',
    currency: 'USD',
    priceInUSD: 10000, // $100.00 USD (Base)
    priceInUSDEnabled: true,
    compareAtPriceInUSD: 15000, // $150.00 USD (Compare-at)
    priceInSAR: 50000, // 500.00 SAR (Manual fixed price)
    priceInSAREnabled: true,
    compareAtPriceInSAR: 75000, // 750.00 SAR
    priceInEUR: 12000, // 120.00 EUR (Manual fixed price)
    priceInEUREnabled: true,
    priceInGBPEnabled: false,
  }

  const lookupTableRates = {
    SAR: 3.75, // 1 USD = 3.75 SAR
    EUR: 0.9, // 1 USD = 0.90 EUR
    GBP: 0.8, // 1 USD = 0.80 GBP
  }

  describe('When Currency Conversion Mode is "Lookup Table" (static_rates)', () => {
    it('always shows the lookup table rate price and STRICTLY OVERRIDES manual fixed prices', () => {
      // In lookup table mode, $100 * 3.75 = 375.00 SAR (NOT 500.00 SAR!)
      const resultSAR = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'SAR',
        conversionMode: 'static_rates',
        rates: lookupTableRates,
        roundingMode: 'none',
      })

      expect(resultSAR.available).toBe(true)
      expect(resultSAR.currency).toBe('SAR')
      expect(resultSAR.amount).toBe(375) // 375.00 SAR
      expect(resultSAR.amountSmallest).toBe(37500)
      expect(resultSAR.formatted).toContain('375.00')
      expect(resultSAR.resolutionType).toBe('fx_converted')
      expect(resultSAR.isConverted).toBe(true)
      expect(resultSAR.rateApplied).toBe(3.75)

      // Compare-at price is also converted via lookup table ($150 * 3.75 = 562.50 SAR, NOT 750.00 SAR!)
      expect(resultSAR.hasDiscount).toBe(true)
      expect(resultSAR.compareAtAmount).toBe(562.5)
      expect(resultSAR.compareAtAmountSmallest).toBe(56250)
      expect(resultSAR.discountPercent).toBe(33) // (562.5 - 375) / 562.5 = 33%
    })

    it('converts to EUR via lookup table ($100 * 0.90 = €90.00) instead of manual €120.00', () => {
      const resultEUR = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'static_rates',
        rates: lookupTableRates,
        roundingMode: 'none',
      })

      expect(resultEUR.available).toBe(true)
      expect(resultEUR.currency).toBe('EUR')
      expect(resultEUR.amount).toBe(90) // €90.00 (NOT €120.00!)
      expect(resultEUR.amountSmallest).toBe(9000)
      expect(resultEUR.formatted).toContain('90.00')
      expect(resultEUR.resolutionType).toBe('fx_converted')
      expect(resultEUR.isConverted).toBe(true)
    })

    it('returns base price directly when target equals store default currency (USD)', () => {
      const resultUSD = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'USD',
        conversionMode: 'static_rates',
        rates: lookupTableRates,
      })

      expect(resultUSD.available).toBe(true)
      expect(resultUSD.currency).toBe('USD')
      expect(resultUSD.amount).toBe(100)
      expect(resultUSD.amountSmallest).toBe(10000)
      expect(resultUSD.formatted).toContain('100.00')
      expect(resultUSD.resolutionType).toBe('base_identity')
      expect(resultUSD.isConverted).toBe(false)
    })

    it('returns unavailable when target currency has no rate in lookup table', () => {
      const resultKWD = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'KWD',
        conversionMode: 'static_rates',
        rates: lookupTableRates, // KWD is not in rates
      })

      expect(resultKWD.available).toBe(false)
      expect(resultKWD.unavailableReason).toBe('missing_rate')
      expect(resultKWD.formatted).toBe('—')
    })
  })

  describe('When Currency Conversion Mode is "Fixed Price Per Currency" (manual)', () => {
    it('uses the explicit manual fixed price per currency', () => {
      const resultSAR = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'SAR',
        conversionMode: 'manual',
        rates: lookupTableRates,
      })

      expect(resultSAR.available).toBe(true)
      expect(resultSAR.currency).toBe('SAR')
      expect(resultSAR.amount).toBe(500) // Manual 500.00 SAR
      expect(resultSAR.amountSmallest).toBe(50000)
      expect(resultSAR.resolutionType).toBe('explicit_triad')
      expect(resultSAR.isConverted).toBe(false)
      expect(resultSAR.hasDiscount).toBe(true)
      expect(resultSAR.compareAtAmount).toBe(750)
    })

    it('returns unavailable when target currency is unpriced or disabled in manual mode (no FX conversion)', () => {
      const resultGBP = resolveItemPrice(sampleProduct, {
        baseCurrency: 'USD',
        targetCurrency: 'GBP',
        conversionMode: 'manual',
        rates: lookupTableRates, // Has rate for GBP, but mode is manual!
      })

      // In manual mode, it MUST NOT convert using rates!
      expect(resultGBP.available).toBe(false)
      expect(resultGBP.unavailableReason).toBe('manual_mode_no_override')
      expect(resultGBP.formatted).toBe('—')
    })
  })

  describe('Accepts pre-fetched WebsiteSettings object', () => {
    const mockSettings = {
      defaultCurrency: 'USD',
      currencyConversionMode: 'static_rates',
      staticRates: [
        { currency: 'SAR', rate: 3.75 },
        { currency: 'EUR', rate: 0.9 },
      ],
      roundingMode: 'none',
      fxApiConfig: { spreadPercent: 0 },
    }

    it('automatically extracts baseCurrency, conversionMode, and staticRates from settings', () => {
      const result = resolveItemPrice(sampleProduct, {
        targetCurrency: 'SAR',
        settings: mockSettings,
      })

      expect(result.available).toBe(true)
      expect(result.currency).toBe('SAR')
      expect(result.amount).toBe(375)
      expect(result.resolutionType).toBe('fx_converted')
    })
  })

  describe('Polymorphic item support (Services, Courses, Numbers)', () => {
    it('resolves major-unit services correctly in static_rates lookup table mode', () => {
      const serviceDoc = {
        id: 'svc_consultation',
        name: '30-Minute Medical Consultation',
        price: 150, // Major units ($150.00 USD)
        currency: 'USD',
      }

      const result = resolveItemPrice(serviceDoc, {
        baseCurrency: 'USD',
        targetCurrency: 'SAR',
        conversionMode: 'static_rates',
        rates: lookupTableRates,
        roundingMode: 'none',
      })

      expect(result.available).toBe(true)
      expect(result.currency).toBe('SAR')
      expect(result.amount).toBe(562.5) // $150 * 3.75 = 562.50 SAR
      expect(result.amountSmallest).toBe(56250)
      expect(result.resolutionType).toBe('fx_converted')
    })

    it('resolves custom course documents with storePrice', () => {
      const courseDoc = {
        id: 'course_ai',
        title: 'Advanced AI Development',
        storePrice: 20000, // $200.00 in smallest units
      }

      const result = resolveItemPrice(courseDoc, {
        baseCurrency: 'USD',
        targetCurrency: 'EUR',
        conversionMode: 'static_rates',
        rates: lookupTableRates,
        roundingMode: 'none',
      })

      expect(result.available).toBe(true)
      expect(result.currency).toBe('EUR')
      expect(result.amount).toBe(180) // $200 * 0.90 = €180.00
      expect(result.amountSmallest).toBe(18000)
    })
  })
})

