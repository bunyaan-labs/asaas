/**
 * Voucher Currency Conversion Interfaces
 *
 * This module defines the interfaces for multi-currency voucher support.
 * The Marketing plugin is agnostic to how currency conversion is implemented.
 *
 * With the new per-currency balance tracking system:
 * - Each voucher has a `currencies` array with per-currency balances
 * - Validation checks if the target currency exists and has positive balance
 * - Redemption deducts from target currency and proportionally updates others
 * - Exchange rates are used for proportional updates during redemption
 */

import type { VoucherCurrencyBalance } from '../types'

/**
 * Result of resolving a voucher's value in a target currency.
 * Simplified for the new per-currency balance tracking system.
 */
export interface ResolvedVoucherValue {
  /** Whether the voucher is available in this currency */
  available: boolean
  /** Initial value in target currency (from currencies array) */
  initialValue: number
  /** Remaining balance in target currency (from currencies array) */
  remainingBalance: number
  /** The currency code */
  currency: string
  /** How the value was resolved */
  resolutionType: 'direct' | 'unavailable'
  /** True if converted via FX rates (always false in new system - values are stored directly) */
  isConverted: boolean
  /** Reason when unavailable */
  unavailableReason?: string
}

/**
 * Arguments passed to the currency resolver callback.
 * Simplified for the new per-currency balance tracking system.
 */
export interface ResolveVoucherCurrencyArgs {
  /** The voucher document with currencies array */
  voucher: {
    id: string
    currencies: VoucherCurrencyBalance[]
    [key: string]: unknown
  }
  /** Target currency for checkout (e.g., 'USD', 'EUR') */
  targetCurrency: string
  /** The subtotal amount in target currency (for context) */
  subtotal?: number
}

/**
 * Callback type for resolving voucher values in different currencies.
 * With the new system, this simply looks up the currency in the voucher's currencies array.
 */
export type VoucherCurrencyResolver = (
  args: ResolveVoucherCurrencyArgs,
) => Promise<ResolvedVoucherValue> | ResolvedVoucherValue

/**
 * Arguments passed to get exchange rates for proportional updates.
 */
export interface GetExchangeRatesArgs {
  /** Base currency (optional, defaults to store's default) */
  baseCurrency?: string
}

/**
 * Result of getting exchange rates.
 */
export interface ExchangeRatesResult {
  /** Whether rates were successfully retrieved */
  success: boolean
  /** Map of currency codes to exchange rates (1 base = rate target) */
  rates: Record<string, number>
  /** The base currency */
  baseCurrency: string
  /** Error message if retrieval failed */
  error?: string
}

/**
 * Callback type for getting exchange rates for proportional balance updates.
 * Used during redemption to calculate proportional deductions for other currencies.
 */
export type ExchangeRatesProvider = (
  args?: GetExchangeRatesArgs,
) => Promise<ExchangeRatesResult> | ExchangeRatesResult

/**
 * Configuration for voucher currency handling.
 */
export interface VoucherCurrencyConfig {
  /**
   * The store's base/default currency.
   * Used as reference for exchange rates.
   * @default 'USD'
   */
  baseCurrency?: string

  /**
   * Callback to get exchange rates for proportional balance updates.
   * Required for proper proportional redemption across currencies.
   */
  getExchangeRates?: ExchangeRatesProvider
}

// ═══════════════════════════════════════════════════════════════════════════
// RUNTIME CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Module-level currency configuration.
 * Can be set via configureVoucherCurrency() or plugin options.
 */
let currencyConfig: VoucherCurrencyConfig = {
  baseCurrency: 'USD',
}

/**
 * Configures the voucher currency handling at runtime.
 *
 * Call this during application initialization to enable proper
 * proportional balance updates during redemption.
 *
 * @example
 * ```ts
 * // In Asaas plugin initialization:
 * import { configureVoucherCurrency } from '@bunyaan/payload-marketing'
 *
 * configureVoucherCurrency({
 *   baseCurrency: settings.defaultCurrency,
 *   getExchangeRates: asaasExchangeRatesProvider,
 * })
 * ```
 */
export function configureVoucherCurrency(config: VoucherCurrencyConfig): void {
  if (process.env.NODE_ENV === 'development') {
    console.log('[configureVoucherCurrency] Configuring:', {
      baseCurrency: config.baseCurrency,
      hasExchangeRatesProvider: !!config.getExchangeRates,
    })
  }
  currencyConfig = { ...currencyConfig, ...config }
}

/**
 * Gets the current voucher currency configuration.
 */
export function getVoucherCurrencyConfig(): VoucherCurrencyConfig {
  if (process.env.NODE_ENV === 'development') {
    console.log('[getVoucherCurrencyConfig] Current config:', {
      baseCurrency: currencyConfig.baseCurrency,
      hasExchangeRatesProvider: !!currencyConfig.getExchangeRates,
    })
  }
  return currencyConfig
}

/**
 * Resets the currency configuration to defaults.
 * Primarily used for testing.
 */
export function resetVoucherCurrencyConfig(): void {
  currencyConfig = { baseCurrency: 'USD' }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Gets the balance entry for a specific currency from a voucher's currencies array.
 *
 * @param voucher - The voucher document with currencies array
 * @param currency - The currency code (e.g., 'USD', 'GBP')
 * @returns The currency balance entry or undefined if not found
 */
export function getVoucherCurrencyBalance(
  voucher: { currencies?: VoucherCurrencyBalance[] },
  currency: string,
): VoucherCurrencyBalance | undefined {
  if (!voucher.currencies || !Array.isArray(voucher.currencies)) {
    return undefined
  }
  const normalizedCurrency = currency.trim().toUpperCase()
  return voucher.currencies.find(
    (c) => c.currency && c.currency.toUpperCase() === normalizedCurrency,
  )
}

/**
 * @deprecated Legacy function for old `valueInXXX` field names.
 * Use `getVoucherCurrencyBalance()` instead.
 */
export function getVoucherCurrencyFieldName(currency: string): string {
  console.warn(
    '[DEPRECATED] getVoucherCurrencyFieldName() is deprecated. Use getVoucherCurrencyBalance() instead.',
  )
  return `valueIn${currency.toUpperCase()}`
}

/**
 * @deprecated Legacy function for extracting old `valueInXXX` fields.
 * No longer needed with the new currencies array structure.
 */
export function extractVoucherCurrencyValues(
  voucher: Record<string, unknown>,
): Record<string, number> {
  console.warn(
    '[DEPRECATED] extractVoucherCurrencyValues() is deprecated. Access voucher.currencies directly.',
  )
  const result: Record<string, number> = {}

  // Try new structure first
  if (voucher.currencies && Array.isArray(voucher.currencies)) {
    for (const entry of voucher.currencies as VoucherCurrencyBalance[]) {
      if (entry.currency) {
        result[entry.currency] = entry.remainingBalance
      }
    }
    return result
  }

  // Fall back to old structure for backward compatibility
  for (const [key, value] of Object.entries(voucher)) {
    if (key.startsWith('valueIn') && typeof value === 'number' && Number.isFinite(value)) {
      const currency = key.slice('valueIn'.length).toUpperCase()
      if (currency.length === 3) {
        result[currency] = value
      }
    }
  }

  return result
}

/**
 * Creates an unavailable result for currency resolution.
 */
export function createUnavailableResult(currency: string, reason: string): ResolvedVoucherValue {
  return {
    available: false,
    initialValue: 0,
    remainingBalance: 0,
    currency,
    resolutionType: 'unavailable',
    isConverted: false,
    unavailableReason: reason,
  }
}

/**
 * Creates a direct result from the voucher's currencies array.
 */
export function createDirectResult(
  balance: VoucherCurrencyBalance,
  currency: string,
): ResolvedVoucherValue {
  return {
    available: balance.remainingBalance > 0,
    initialValue: balance.initialValue,
    remainingBalance: balance.remainingBalance,
    currency,
    resolutionType: 'direct',
    isConverted: false,
  }
}

/**
 * @deprecated Use `createDirectResult()` instead.
 */
export function createBaseIdentityResult(
  voucher: { initialValue?: number; remainingBalance?: number },
  currency: string,
): ResolvedVoucherValue {
  console.warn(
    '[DEPRECATED] createBaseIdentityResult() is deprecated. Use createDirectResult() instead.',
  )
  return {
    available: (voucher.initialValue ?? 0) > 0 || (voucher.remainingBalance ?? 0) > 0,
    initialValue: voucher.initialValue ?? 0,
    remainingBalance: voucher.remainingBalance ?? 0,
    currency,
    resolutionType: 'direct',
    isConverted: false,
  }
}

/**
 * Calculates proportional balance updates for all currencies during redemption.
 *
 * When a voucher is redeemed in one currency, all other currencies need to be
 * proportionally reduced to reflect the usage.
 *
 * Formula: newBalance = oldBalance - (oldBalance * amountRedeemed / targetOldBalance)
 *
 * @param currencies - Current currencies array
 * @param targetCurrency - Currency being redeemed
 * @param amountRedeemed - Amount being redeemed in target currency
 * @returns Updated currencies array
 */
export function calculateProportionalUpdates(
  currencies: VoucherCurrencyBalance[],
  targetCurrency: string,
  amountRedeemed: number,
): VoucherCurrencyBalance[] {
  const targetUpper = targetCurrency.trim().toUpperCase()
  const targetEntry = currencies.find((c) => c.currency.toUpperCase() === targetUpper)

  if (!targetEntry || targetEntry.remainingBalance <= 0) {
    return currencies
  }

  const targetOldBalance = targetEntry.remainingBalance
  const proportionalRatio = amountRedeemed / targetOldBalance

  return currencies.map((entry) => {
    if (entry.currency.toUpperCase() === targetUpper) {
      // Target currency: direct deduction
      return {
        ...entry,
        remainingBalance: Math.round((entry.remainingBalance - amountRedeemed) * 100) / 100,
      }
    } else {
      // Other currencies: proportional deduction
      const proportionalDeduction = entry.remainingBalance * proportionalRatio
      return {
        ...entry,
        remainingBalance: Math.round((entry.remainingBalance - proportionalDeduction) * 100) / 100,
      }
    }
  })
}

// ═══════════════════════════════════════════════════════════════════════════
// BACKWARD COMPATIBILITY - DEPRECATED TYPES AND FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @deprecated Arguments type kept for backward compatibility.
 */
export interface ConvertToBaseCurrencyArgs {
  amount: number
  fromCurrency: string
  voucher: {
    id: string
    initialValue?: number
    remainingBalance?: number
    [key: string]: unknown
  }
}

/**
 * @deprecated Result type kept for backward compatibility.
 */
export interface ConvertToBaseCurrencyResult {
  success: boolean
  amountInBase: number
  error?: string
}

/**
 * @deprecated Callback type kept for backward compatibility.
 * No longer used in the new per-currency balance system.
 */
export type VoucherBaseCurrencyConverter = (
  args: ConvertToBaseCurrencyArgs,
) => Promise<ConvertToBaseCurrencyResult> | ConvertToBaseCurrencyResult
