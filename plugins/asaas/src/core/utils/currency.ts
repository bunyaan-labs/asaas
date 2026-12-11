import { CURRENCY_DECIMALS } from '../static/currencies'

/**
 * Currency Utilities
 *
 * Handles conversion between standard currency units (dollars, pounds, dinars, yen)
 * and the currency's smallest unit (cents, pence, fils, whole yen).
 *
 * For example:
 * - 10 USD = 1000 cents (two-decimal)
 * - 10 JPY = 10 yen (zero-decimal)
 * - 10 KWD = 10000 fils (three-decimal)
 */

const ZERO_DECIMAL_CURRENCIES = [
  'bif',
  'clp',
  'djf',
  'gnf',
  'jpy',
  'kmf',
  'krw',
  'mga',
  'pyg',
  'rwf',
  'ugx',
  'vnd',
  'vuv',
  'xaf',
  'xof',
  'xpf',
]

const THREE_DECIMAL_CURRENCIES = ['bhd', 'iqd', 'jod', 'kwd', 'lyd', 'omr', 'tnd']

/**
 * Resolves the decimal exponent for a given currency code.
 */
export function getCurrencyDecimals(currency: string): number {
  if (!currency) return 2
  const codeUpper = currency.toUpperCase()
  const codeLower = currency.toLowerCase()

  if (CURRENCY_DECIMALS[codeUpper] !== undefined) {
    return CURRENCY_DECIMALS[codeUpper]
  }
  if (CURRENCY_DECIMALS[codeLower] !== undefined) {
    return CURRENCY_DECIMALS[codeLower]
  }
  if (ZERO_DECIMAL_CURRENCIES.includes(codeLower)) return 0
  if (THREE_DECIMAL_CURRENCIES.includes(codeLower)) return 3
  return 2
}

/**
 * Converts a human-readable display amount (e.g. 10.50 USD) to the
 * smallest currency unit required by payment gateways (e.g. 1050 cents).
 */
export function toSmallestUnit(amount: number, currency: string): number {
  const decimals = getCurrencyDecimals(currency)
  return Math.round(amount * Math.pow(10, decimals))
}

/**
 * Converts the smallest currency unit received from payment gateways (e.g. 1050 cents)
 * back to the human-readable display amount (e.g. 10.50 USD).
 */
export function fromSmallestUnit(amount: number, currency: string): number {
  const decimals = getCurrencyDecimals(currency)
  return amount / Math.pow(10, decimals)
}

/**
 * Psychological / precision rounding modes for converted prices.
 *
 * Governed by `docs/money-contract.md` §6 — rounding MUST be decimals-aware:
 * - `roundTo99` / `roundTo95` only exist for 2-decimal currencies and are
 *   **one-way markups** (`floor(x) + 0.99` never rounds down);
 * - they are ignored for 0- and 3-decimal currencies (a `1234.99` yen amount is invalid);
 * - `nearestInteger` is coerced to `nearestUnit` for 3-decimal currencies so that no
 *   fils/dirham fraction is destroyed.
 */
export type RoundingMode = 'none' | 'roundTo99' | 'roundTo95' | 'nearestInteger' | 'nearestUnit'

/**
 * Rounds a **major-unit** amount so it is representable in the currency's smallest unit.
 *
 * @param amount   Converted amount in major units (e.g. 19.7341)
 * @param mode     Rounding strategy (see {@link RoundingMode})
 * @param currency ISO 4217 code (case-insensitive) used to resolve decimals
 */
export function applyRounding(amount: number, mode: RoundingMode, currency: string): number {
  if (!Number.isFinite(amount)) return 0

  const decimals = getCurrencyDecimals(currency)
  const factor = Math.pow(10, decimals)

  /** Snap to the currency's smallest representable unit (kills float noise). */
  const toUnit = (value: number) => Math.round(value * factor) / factor

  switch (mode) {
    case 'none':
      // exact decimal, but still representable in the smallest unit
      return toUnit(amount)

    case 'nearestInteger':
      // Meaningless for 3-decimal currencies (would discard up to 500 fils) → coerce.
      return decimals >= 3 ? toUnit(amount) : Math.round(amount)

    case 'roundTo99':
    case 'roundTo95': {
      // Psychological endings are a 2-decimal concept only; otherwise fall back to unit rounding.
      if (decimals !== 2) return toUnit(amount)
      const floor = Math.floor(amount)
      return mode === 'roundTo99'
        ? Number((floor + 0.99).toFixed(2))
        : Number((floor + 0.95).toFixed(2))
    }

    case 'nearestUnit':
    default:
      return toUnit(amount)
  }
}

