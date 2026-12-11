import { describe, expect, it } from 'vitest'
import { resolvePrice } from './resolvePrice'

describe('resolvePrice — money-contract.md §3–§7 compliance', () => {
  describe('1. Identity & unit handling (decimals ∈ {0, 2, 3})', () => {
    it('resolves smallest-unit base amounts identically when target === base', () => {
      const gbp = resolvePrice({
        baseAmount: 2999,
        baseCurrency: 'gbp',
        targetCurrency: 'GBP',
      })
      expect(gbp).toEqual({
        available: true,
        amount: 29.99,
        smallestUnitAmount: 2999,
        currency: 'GBP',
        formatted: '£29.99',
        isConverted: false,
      })

      const jpy = resolvePrice({
        baseAmount: 1200,
        baseCurrency: 'JPY',
        targetCurrency: 'jpy',
      })
      expect(jpy).toEqual({
        available: true,
        amount: 1200,
        smallestUnitAmount: 1200,
        currency: 'JPY',
        formatted: '¥1200',
        isConverted: false,
      })

      const kwd = resolvePrice({
        baseAmount: 12345,
        baseCurrency: 'KWD',
        targetCurrency: 'KWD',
      })
      expect(kwd).toEqual({
        available: true,
        amount: 12.345,
        smallestUnitAmount: 12345,
        currency: 'KWD',
        formatted: '12.345 د.ك',
        isConverted: false,
      })
    })

    it('supports major-unit inputs when isSmallestUnit is explicitly false (services exception §2.3)', () => {
      const res = resolvePrice({
        baseAmount: 180,
        isSmallestUnit: false,
        baseCurrency: 'usd',
        targetCurrency: 'USD',
      })
      expect(res.available).toBe(true)
      expect(res.amount).toBe(180)
      expect(res.smallestUnitAmount).toBe(18000)
      expect(res.formatted).toBe('$180.00')
      expect(res.isConverted).toBe(false)
    })

    it('reads baseAmount from overrides.priceIn<BASE> when baseAmount is omitted', () => {
      const res = resolvePrice({
        baseCurrency: 'USD',
        targetCurrency: 'USD',
        overrides: {
          priceInUSD: 4500,
          priceInUSDEnabled: true,
        },
      })
      expect(res.available).toBe(true)
      expect(res.smallestUnitAmount).toBe(4500)
      expect(res.amount).toBe(45)
    })
  })

  describe('2. Explicit per-currency price & Enabled flag semantics (§3 & §4.1)', () => {
    it('uses explicit priceIn<TARGET> in manual (Fixed Price Per Currency) mode without applying rounding', () => {
      const res = resolvePrice({
        baseAmount: 10000, // £100.00
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'manual',
        rates: { USD: 1.31 },
        spreadPercent: 2.5,
        roundingMode: 'roundTo99',
        overrides: {
          priceInGBP: 10000,
          priceInGBPEnabled: true,
          priceInUSD: 12450, // $124.50 explicit override — must NOT round to $124.99!
          priceInUSDEnabled: true,
        },
      })

      expect(res).toEqual({
        available: true,
        amount: 124.5,
        smallestUnitAmount: 12450,
        currency: 'USD',
        formatted: '$124.50',
        isConverted: false,
      })
      expect(res.rateUsed).toBeUndefined()
    })

    it('overrides explicit priceIn<TARGET> when mode is static_rates or live_api', () => {
      // Base: £100.00, rate USD = 1.30, spread = 0, roundTo99: 100 * 1.30 = 130.00 -> 130.99
      const res = resolvePrice({
        baseAmount: 10000, // £100.00
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'live_api',
        rates: { USD: 1.3 },
        spreadPercent: 0,
        roundingMode: 'roundTo99',
        overrides: {
          priceInGBP: 10000,
          priceInGBPEnabled: true,
          priceInUSD: 12450, // explicit manual price is overridden by FX conversion
          priceInUSDEnabled: true,
        },
      })

      expect(res.isConverted).toBe(true)
      expect(res.rateUsed).toBe(1.3)
      expect(res.amount).toBe(130.99)
      expect(res.smallestUnitAmount).toBe(13099)
      expect(res.formatted).toBe('$130.99')
    })

    it('ignores lingering priceIn<TARGET> when priceIn<TARGET>Enabled is false', () => {
      const manualRes = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'manual',
        overrides: {
          priceInUSD: 12450,
          priceInUSDEnabled: false,
        },
      })
      expect(manualRes.available).toBe(false)
      expect(manualRes.unavailableReason).toBe('manual_mode_no_override')

      const fxRes = resolvePrice({
        baseAmount: 10000, // £100.00
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'static_rates',
        rates: { USD: 1.3 },
        roundingMode: 'none',
        overrides: {
          priceInUSD: 12450,
          priceInUSDEnabled: false,
        },
      })
      expect(fxRes.available).toBe(true)
      expect(fxRes.isConverted).toBe(true)
      expect(fxRes.smallestUnitAmount).toBe(13000)
      expect(fxRes.rateUsed).toBe(1.3)
    })

    it('converts from base when target currency is enabled on item without an explicit price (§3.2)', () => {
      const res = resolvePrice({
        baseAmount: 10000, // £100.00
        baseCurrency: 'GBP',
        targetCurrency: 'SAR',
        mode: 'live_api',
        rates: { SAR: 4.8 },
        spreadPercent: 0,
        roundingMode: 'nearestUnit',
        overrides: {
          priceInGBP: 10000,
          priceInGBPEnabled: true,
          priceInSAR: null,
          priceInSAREnabled: true,
        },
      })

      expect(res.available).toBe(true)
      expect(res.isConverted).toBe(true)
      expect(res.currency).toBe('SAR')
      expect(res.smallestUnitAmount).toBe(48000)
      expect(res.formatted).toBe('480.00 ر.س')
      expect(res.rateUsed).toBe(4.8)
    })

    it('enforces store-level enabledCurrencies gate even when explicit price and FX rate exist (§3.5)', () => {
      const res = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'EUR',
        enabledCurrencies: ['GBP', 'USD'],
        mode: 'live_api',
        rates: { EUR: 1.18 },
        overrides: {
          priceInEUR: 11500,
          priceInEUREnabled: true,
        },
      })

      expect(res.available).toBe(false)
      expect(res.unavailableReason).toBe('currency_disabled')
      expect(res.smallestUnitAmount).toBe(0)
    })

    it('enforces strictItemEnabled when opted in', () => {
      const res = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'EUR',
        strictItemEnabled: true,
        mode: 'live_api',
        rates: { EUR: 1.18 },
        overrides: {
          priceInGBP: 10000,
          priceInGBPEnabled: true,
          priceInEUREnabled: false,
        },
      })

      expect(res.available).toBe(false)
      expect(res.unavailableReason).toBe('currency_disabled')
    })
  })

  describe('3. Anti-relabel & unavailability guarantees (§3.3, §3.4, §4.4)', () => {
    it('never converts in manual mode even if rates are passed, and never relabels base as target', () => {
      const res = resolvePrice({
        baseAmount: 2999,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'manual',
        rates: { USD: 1.31 },
      })

      expect(res.available).toBe(false)
      expect(res.unavailableReason).toBe('manual_mode_no_override')
      expect(res.amount).toBe(0)
      expect(res.smallestUnitAmount).toBe(0)
      expect(res.formatted).toBe('')
    })

    it('returns available: false when FX rate is missing, zero, or negative', () => {
      const badRatesList: Record<string, number>[] = [
        {},
        { USD: 0 },
        { USD: -1.2 },
        { USD: Number.NaN },
      ]
      for (const badRates of badRatesList) {
        const res = resolvePrice({
          baseAmount: 2999,
          baseCurrency: 'GBP',
          targetCurrency: 'USD',
          mode: 'live_api',
          rates: badRates,
        })
        expect(res.available).toBe(false)
        expect(res.unavailableReason).toBe('missing_rate')
        expect(res.smallestUnitAmount).toBe(0)
      }
    })

    it('preserves baseCurrency label (never targetCurrency) when fallbackToBase is explicitly requested (§4 step 3)', () => {
      const res = resolvePrice({
        baseAmount: 2999,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'live_api',
        rates: {}, // missing USD rate
        fallbackToBase: true,
      })

      expect(res.available).toBe(true)
      expect(res.currency).toBe('GBP') // NEVER 'USD'!
      expect(res.smallestUnitAmount).toBe(2999)
      expect(res.formatted).toBe('£29.99')
      expect(res.isConverted).toBe(false)
    })

    it('rejects zero/null base prices by default unless allowZero is true', () => {
      const unpriced = resolvePrice({
        baseAmount: 0,
        baseCurrency: 'USD',
        targetCurrency: 'USD',
      })
      expect(unpriced.available).toBe(false)
      expect(unpriced.unavailableReason).toBe('invalid_base_amount')

      const freeItem = resolvePrice({
        baseAmount: 0,
        allowZero: true,
        baseCurrency: 'USD',
        targetCurrency: 'SAR',
        mode: 'static_rates',
        rates: { SAR: 3.75 },
      })
      expect(freeItem.available).toBe(true)
      expect(freeItem.smallestUnitAmount).toBe(0)
      expect(freeItem.currency).toBe('SAR')
      expect(freeItem.formatted).toBe('0.00 ر.س')
    })
  })

  describe('4. FX spread & decimals-aware rounding matrix (§5 & §6)', () => {
    it('applies fxSpreadPercent multiplicatively once before rounding', () => {
      // Base: £100.00 (10000p), rate USD = 1.30, spread = 2% → 100 * 1.30 * 1.02 = 132.60
      const noneRes = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'live_api',
        rates: { USD: 1.3 },
        spreadPercent: 2,
        roundingMode: 'none',
      })
      expect(noneRes.amount).toBe(132.6)
      expect(noneRes.smallestUnitAmount).toBe(13260)
      expect(noneRes.rateUsed).toBe(1.3)

      // With roundTo99: floor(132.60) + 0.99 = 132.99 (13299 cents)
      const psych99 = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'live_api',
        rates: { USD: 1.3 },
        spreadPercent: 2,
        roundingMode: 'roundTo99',
      })
      expect(psych99.amount).toBe(132.99)
      expect(psych99.smallestUnitAmount).toBe(13299)
      expect(psych99.formatted).toBe('$132.99')

      // With roundTo95: floor(132.60) + 0.95 = 132.95 (13295 cents)
      const psych95 = resolvePrice({
        baseAmount: 10000,
        baseCurrency: 'GBP',
        targetCurrency: 'USD',
        mode: 'live_api',
        rates: { USD: 1.3 },
        spreadPercent: 2,
        roundingMode: 'roundTo95',
      })
      expect(psych95.amount).toBe(132.95)
      expect(psych95.smallestUnitAmount).toBe(13295)
    })

    it('ignores roundTo99 / roundTo95 for 0-decimal currencies (JPY) and produces integer yen (§6.4)', () => {
      // $10.00 * 154.37 = 1543.7 JPY → nearestUnit = 1544 JPY (never 1543.99!)
      for (const mode of [
        'roundTo99',
        'roundTo95',
        'nearestUnit',
        'nearestInteger',
        'none',
      ] as const) {
        const res = resolvePrice({
          baseAmount: 1000,
          baseCurrency: 'USD',
          targetCurrency: 'JPY',
          mode: 'live_api',
          rates: { JPY: 154.37 },
          roundingMode: mode,
        })
        expect(res.available).toBe(true)
        expect(Number.isInteger(res.amount)).toBe(true)
        expect(Number.isInteger(res.smallestUnitAmount)).toBe(true)
        expect(res.amount).toBe(1544)
        expect(res.smallestUnitAmount).toBe(1544)
        expect(res.formatted).toBe('¥1544')
      }
    })

    it('coerces nearestInteger and ignores roundTo99/roundTo95 for 3-decimal currencies (KWD/JOD, §6.5)', () => {
      // $100.00 * 0.30745 = 30.745 KWD = 30745 fils (must NOT destroy 745 fils via nearestInteger!)
      for (const mode of [
        'nearestInteger',
        'roundTo99',
        'roundTo95',
        'nearestUnit',
        'none',
      ] as const) {
        const res = resolvePrice({
          baseAmount: 10000,
          baseCurrency: 'USD',
          targetCurrency: 'KWD',
          mode: 'live_api',
          rates: { KWD: 0.30745 },
          roundingMode: mode,
        })
        expect(res.available).toBe(true)
        expect(res.amount).toBe(30.745)
        expect(res.smallestUnitAmount).toBe(30745)
        expect(res.formatted).toBe('30.745 د.ك')
      }
    })
  })
})
