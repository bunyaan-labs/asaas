import { describe, expect, it } from 'vitest'

import { applyRounding, fromSmallestUnit, getCurrencyDecimals, toSmallestUnit } from './currency'

/**
 * Money-contract §10 obligations 1–2: unit round-trips across decimal classes and
 * the full `applyRounding` matrix from §6.
 */

describe('getCurrencyDecimals', () => {
  it('resolves registry decimals case-insensitively', () => {
    expect(getCurrencyDecimals('GBP')).toBe(2)
    expect(getCurrencyDecimals('gbp')).toBe(2)
    expect(getCurrencyDecimals('JPY')).toBe(0)
    expect(getCurrencyDecimals('IDR')).toBe(0)
    expect(getCurrencyDecimals('KWD')).toBe(3)
    // money-contract §0 — JOD is a 3-decimal currency (the plan previously claimed 2).
    expect(getCurrencyDecimals('JOD')).toBe(3)
  })

  it('falls back to 2 decimals for unknown codes', () => {
    expect(getCurrencyDecimals('ZZZ')).toBe(2)
    expect(getCurrencyDecimals('')).toBe(2)
  })
})

describe('toSmallestUnit / fromSmallestUnit', () => {
  it.each([
    ['GBP', 29.99, 2999],
    ['USD', 5, 500],
    ['JPY', 1200, 1200],
    ['KWD', 12.345, 12345],
    ['BHD', 1.005, 1005],
    ['IDR', 15000, 15000],
  ])('converts %s %s (major) → %s (smallest)', (code, major, smallest) => {
    expect(toSmallestUnit(major as number, code as string)).toBe(smallest)
  })

  it('never produces fractional smallest units', () => {
    for (const code of ['GBP', 'JPY', 'KWD']) {
      const stored = toSmallestUnit(19.7351, code)
      expect(Number.isInteger(stored)).toBe(true)
    }
  })

  it('round-trips major → smallest → major for 0/2/3-decimal currencies', () => {
    for (const [code, value] of [
      ['GBP', 29.99],
      ['JPY', 1200],
      ['KWD', 12.345],
    ] as const) {
      expect(fromSmallestUnit(toSmallestUnit(value, code), code)).toBeCloseTo(value, 6)
    }
  })
})

describe('applyRounding (money-contract §6 matrix)', () => {
  describe('decimals = 2 (GBP)', () => {
    it('none keeps 2 decimals', () => {
      expect(applyRounding(19.7341, 'none', 'GBP')).toBe(19.73)
    })
    it('roundTo99 applies floor + 0.99 and is a one-way markup', () => {
      expect(applyRounding(19.0, 'roundTo99', 'GBP')).toBe(19.99)
      expect(applyRounding(19.99, 'roundTo99', 'GBP')).toBe(19.99)
      expect(applyRounding(20.5, 'roundTo99', 'GBP')).toBe(20.99)
    })
    it('roundTo95 applies floor + 0.95', () => {
      expect(applyRounding(19.0, 'roundTo95', 'GBP')).toBe(19.95)
    })
    it('nearestInteger returns whole units', () => {
      expect(applyRounding(19.4, 'nearestInteger', 'GBP')).toBe(19)
      expect(applyRounding(19.6, 'nearestInteger', 'GBP')).toBe(20)
    })
  })

  describe('decimals = 0 (JPY) — psychological endings are ignored', () => {
    it('none rounds half-up to a whole unit', () => {
      expect(applyRounding(1234.7, 'none', 'JPY')).toBe(1235)
    })
    it('roundTo99 does NOT create 1234.99', () => {
      expect(applyRounding(1234.7, 'roundTo99', 'JPY')).toBe(1235)
      expect(Number.isInteger(applyRounding(1234.7, 'roundTo99', 'JPY'))).toBe(true)
    })
    it('roundTo95 is ignored too', () => {
      expect(applyRounding(1234.7, 'roundTo95', 'JPY')).toBe(1235)
    })
    it('nearestInteger is a whole unit', () => {
      expect(applyRounding(1234.4, 'nearestInteger', 'JPY')).toBe(1234)
    })
  })

  describe('decimals = 3 (KWD) — integer rounding is coerced to the smallest unit', () => {
    it('none keeps 3 decimals', () => {
      expect(applyRounding(12.3456, 'none', 'KWD')).toBe(12.346)
    })
    it('roundTo99 is ignored (no invalid fils amounts)', () => {
      expect(applyRounding(12.3456, 'roundTo99', 'KWD')).toBe(12.346)
    })
    it('nearestInteger does not destroy fils', () => {
      expect(applyRounding(12.3456, 'nearestInteger', 'KWD')).toBe(12.346)
    })
  })

  describe('nearestUnit is always representable', () => {
    it.each([
      ['GBP', 19.7341, 19.73],
      ['JPY', 1234.6, 1235],
      ['KWD', 12.3456, 12.346],
    ])('%s %s → %s', (code, input, expected) => {
      const rounded = applyRounding(input as number, 'nearestUnit', code as string)
      expect(rounded).toBe(expected)
      // must be storable in the smallest unit without loss
      const smallest = toSmallestUnit(rounded, code as string)
      expect(fromSmallestUnit(smallest, code as string)).toBe(rounded)
    })
  })

  it('guards against non-finite input', () => {
    expect(applyRounding(Number.NaN, 'none', 'GBP')).toBe(0)
    expect(applyRounding(Number.POSITIVE_INFINITY, 'roundTo99', 'GBP')).toBe(0)
  })
})
