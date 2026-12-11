import { describe, expect, it } from 'vitest'

import {
  asaasEcommerceCurrencies,
  CURRENCY_MAP,
  CURRENCY_OPTIONS,
  currencySelectOptions,
  getCurrencyLabel,
  getCurrencyMeta,
  resolveStoreEnabledCurrencies,
} from './currencies'

/**
 * Registry invariants.

 * These encode the pre-flight C4 resolution: the registry is a **superset** of every
 * currency that has shipped (so persisted `settings.currencies` values can never become
 * invalid), and `JOD` stays a 3-decimal currency.
 */

const VALID_DECIMALS = [0, 2, 3]

describe('currency registry invariants', () => {
  it('has no duplicate codes', () => {
    const codes = asaasEcommerceCurrencies.map((c) => c.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('uses uppercase ISO codes and valid decimals', () => {
    for (const currency of asaasEcommerceCurrencies) {
      expect(currency.code).toMatch(/^[A-Z]{3}$/)
      expect(VALID_DECIMALS).toContain(currency.decimals)
    }
  })

  it('keeps JOD at 3 decimals (pre-flight C4)', () => {
    expect(getCurrencyMeta('JOD')?.decimals).toBe(3)
  })

  it('retains every previously shipped currency — no removals that would invalidate stored settings', () => {
    const previouslyShipped = [
      'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'EGP',
      'CAD', 'AUD', 'JPY', 'TRY', 'CHF', 'CNY', 'SEK', 'NZD', 'SGD', 'HKD', 'NOK',
      'KRW', 'INR', 'RUB', 'ZAR', 'BRL', 'MXN',
    ]
    const present = new Set(asaasEcommerceCurrencies.map((c) => c.code))
    for (const code of previouslyShipped) {
      expect(present.has(code)).toBe(true)
    }
  })

  it('includes the plan additions', () => {
    const present = new Set(asaasEcommerceCurrencies.map((c) => c.code))
    for (const code of ['DKK', 'MYR', 'IDR']) {
      expect(present.has(code)).toBe(true)
    }
  })

  it('provides bilingual labels for every currency', () => {
    for (const currency of asaasEcommerceCurrencies) {
      expect(currency.label.length).toBeGreaterThan(0)
      expect(currency.labelAr.length).toBeGreaterThan(0)
      expect(currency.labelAr).not.toBe(currency.label)
    }
  })

  it('provides a symbol and a placement for every currency', () => {
    for (const currency of asaasEcommerceCurrencies) {
      expect(currency.symbol.length).toBeGreaterThan(0)
      expect(['prefix', 'suffix']).toContain(currency.placement)
      expect(typeof currency.spaceSeparated).toBe('boolean')
    }
  })
})

describe('registry helpers', () => {
  it('resolves meta case-insensitively', () => {
    expect(getCurrencyMeta('gbp')?.code).toBe('GBP')
    expect(getCurrencyMeta('GBP')?.code).toBe('GBP')
    expect(getCurrencyMeta(null)).toBeUndefined()
    expect(getCurrencyMeta('ZZZ')).toBeUndefined()
  })

  it('returns localized labels and falls back to the code', () => {
    expect(getCurrencyLabel('GBP', 'en')).toBe('British Pound')
    expect(getCurrencyLabel('GBP', 'ar')).toBe('جنيه إسترليني')
    expect(getCurrencyLabel('GBP')).toBe('British Pound')
    expect(getCurrencyLabel('ZZZ', 'ar')).toBe('ZZZ')
  })

  it('exposes uppercase options for defaultCurrency and lowercase options for currencies', () => {
    const uppercase = CURRENCY_OPTIONS.map((o) => o.value)
    const lowercase = currencySelectOptions.map((o) => o.value)
    expect(uppercase).toContain('GBP')
    expect(uppercase).not.toContain('gbp')
    expect(lowercase).toContain('gbp')
    expect(lowercase).not.toContain('GBP')
    // both lists cover the whole registry and carry bilingual labels
    expect(uppercase).toHaveLength(asaasEcommerceCurrencies.length)
    expect(lowercase).toHaveLength(asaasEcommerceCurrencies.length)
    expect(typeof CURRENCY_OPTIONS[0].label.en).toBe('string')
    expect(typeof CURRENCY_OPTIONS[0].label.ar).toBe('string')
  })

  it('indexes all 31 currencies in CURRENCY_MAP by uppercase code', () => {
    expect(Object.keys(CURRENCY_MAP)).toHaveLength(asaasEcommerceCurrencies.length)
    for (const c of asaasEcommerceCurrencies) {
      expect(CURRENCY_MAP[c.code]).toEqual(c)
    }
  })

  it('resolves store-enabled currencies across defaultCurrency, supportedCurrencies, and legacy currencies', () => {
    const resolved = resolveStoreEnabledCurrencies({
      defaultCurrency: 'sar',
      supportedCurrencies: ['USD', 'SAR', 'KWD', 'INVALID'],
      currencies: ['eur', 'usd', { currency: 'jod' }, { currency: 'zzz' }],
    })
    expect(resolved).toEqual(['SAR', 'USD', 'KWD', 'EUR', 'JOD'])
  })

  it('falls back safely when settings document is empty or unseeded', () => {
    expect(resolveStoreEnabledCurrencies(null)).toEqual(['USD'])
    expect(resolveStoreEnabledCurrencies({}, 'gbp')).toEqual(['GBP'])
    expect(resolveStoreEnabledCurrencies({ currencies: [] }, 'INVALID')).toEqual(['USD'])
  })
})
