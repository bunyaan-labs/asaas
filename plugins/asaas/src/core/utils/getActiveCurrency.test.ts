import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resolveActiveCurrency } from './getActiveCurrency'

/**
 * Money-contract §10 obligation 6: the active-currency precedence chain.
 * `resolveActiveCurrency` is pure (no DB), so these assertions are deterministic.
 */

const ORIGINAL_ENV = {
  ASAAS_DEFAULT_CURRENCY: process.env['ASAAS_DEFAULT_CURRENCY'],
  DEFAULT_CURRENCY: process.env['DEFAULT_CURRENCY'],
}

beforeEach(() => {
  delete process.env['ASAAS_DEFAULT_CURRENCY']
  delete process.env['DEFAULT_CURRENCY']
})

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  vi.unstubAllEnvs()
})

describe('resolveActiveCurrency precedence (contract §8)', () => {
  it('1 — prefers settings.defaultCurrency over settings.currencies[0]', () => {
    expect(resolveActiveCurrency({ defaultCurrency: 'GBP', currencies: ['usd', 'eur'] })).toBe('GBP')
  })

  it('1 — uppercases a lowercase defaultCurrency', () => {
    expect(resolveActiveCurrency({ defaultCurrency: 'gbp', currencies: ['usd'] })).toBe('GBP')
  })

  it('1b — prefers supportedCurrencies[0] when defaultCurrency is absent', () => {
    expect(
      resolveActiveCurrency({ supportedCurrencies: ['kwd', 'usd'], currencies: ['sar'] }),
    ).toBe('KWD')
  })

  it('2 — falls back to the first entry of the legacy currencies array', () => {
    expect(resolveActiveCurrency({ currencies: ['sar', 'usd'] })).toBe('SAR')
  })

  it('2 — supports the legacy object shape { currency }', () => {
    expect(resolveActiveCurrency({ currencies: [{ currency: 'aed' }] })).toBe('AED')
  })

  it('3 — uses ASAAS_DEFAULT_CURRENCY when settings provide nothing', () => {
    vi.stubEnv('ASAAS_DEFAULT_CURRENCY', 'jod')
    expect(resolveActiveCurrency({})).toBe('JOD')
    expect(resolveActiveCurrency(undefined)).toBe('JOD')
    expect(resolveActiveCurrency(null)).toBe('JOD')
  })

  it('4 — prefers ASAAS_DEFAULT_CURRENCY over DEFAULT_CURRENCY', () => {
    vi.stubEnv('ASAAS_DEFAULT_CURRENCY', 'KWD')
    vi.stubEnv('DEFAULT_CURRENCY', 'USD')
    expect(resolveActiveCurrency({})).toBe('KWD')
  })

  it('4 — falls back to DEFAULT_CURRENCY', () => {
    vi.stubEnv('DEFAULT_CURRENCY', 'ngn')
    expect(resolveActiveCurrency({})).toBe('NGN')
  })

  it('5 — last resort is USD for empty/absent settings and no env', () => {
    expect(resolveActiveCurrency({})).toBe('USD')
    expect(resolveActiveCurrency(undefined)).toBe('USD')
    expect(resolveActiveCurrency({ currencies: [] })).toBe('USD')
    expect(resolveActiveCurrency({ currencies: ['   '] })).toBe('USD')
    expect(resolveActiveCurrency({ defaultCurrency: '  ' })).toBe('USD')
  })

  it('precedence order is settings.defaultCurrency > currencies[0] > env', () => {
    vi.stubEnv('ASAAS_DEFAULT_CURRENCY', 'EUR')
    expect(resolveActiveCurrency({ defaultCurrency: 'GBP', currencies: ['sar'] })).toBe('GBP')
    expect(resolveActiveCurrency({ currencies: ['sar'] })).toBe('SAR')
  })
})
