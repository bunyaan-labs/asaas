import { describe, expect, it } from 'vitest'

import { formatAmount } from './formatPrice'

/**
 * Money-contract §10 obligation 5: symbol placement, spacing and decimals come from
 * the registry. No locale is passed here so the assertions stay deterministic
 * (no Intl grouping differences between environments).
 */

describe('formatAmount', () => {
  it('formats prefix currencies without a space (2 decimals)', () => {
    expect(formatAmount(2999, 'GBP')).toBe('£29.99')
    expect(formatAmount(500, 'USD')).toBe('$5.00')
    expect(formatAmount(0, 'USD')).toBe('$0.00')
  })

  it('formats suffix currencies with a space', () => {
    expect(formatAmount(2999, 'SAR')).toBe('29.99 ر.س')
    expect(formatAmount(2999, 'AED')).toBe('29.99 د.إ')
    expect(formatAmount(12345, 'KWD')).toBe('12.345 د.ك')
  })

  it('formats zero-decimal currencies with no decimal part', () => {
    expect(formatAmount(1200, 'JPY')).toBe('¥1200')
    expect(formatAmount(15000, 'IDR')).toBe('Rp15000')
  })

  it('formats three-decimal currencies with three decimals', () => {
    expect(formatAmount(12345, 'KWD')).toBe('12.345 د.ك')
    expect(formatAmount(1005, 'BHD')).toBe('1.005 د.ب')
  })

  it('is case-insensitive', () => {
    expect(formatAmount(2999, 'gbp')).toBe('£29.99')
    expect(formatAmount(2999, 'sar')).toBe('29.99 ر.س')
  })

  it('falls back to the code for unknown currencies', () => {
    expect(formatAmount(100, 'ZZZ')).toBe('ZZZ1.00')
  })
})
