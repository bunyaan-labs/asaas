/**
 * Asaas Voucher Currency Adapter
 *
 * This module provides implementations of the Marketing plugin's voucher
 * currency interfaces using Asaas's multi-currency infrastructure.
 *
 * With the new per-currency balance tracking system:
 * - Each voucher has a `currencies` array with per-currency balances
 * - Validation simply looks up the currency in the array
 * - Redemption deducts from target currency and proportionally updates others
 * - This adapter provides exchange rates for proportional updates (if needed)
 */

import type { Payload } from 'payload'
import type {
  VoucherCurrencyResolver,
  VoucherCurrencyConfig,
  ResolvedVoucherValue,
  ExchangeRatesProvider,
  ExchangeRatesResult,
} from '@bunyaan/payload-marketing'
import {
  createUnavailableResult,
  createDirectResult,
  getVoucherCurrencyBalance,
} from '@bunyaan/payload-marketing'
import { getAppSettings } from '../essentials/actions/getAppSettings'

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Currency conversion modes supported by Asaas.
 */
export type AsaasCurrencyConversionMode = 'manual' | 'static_rates' | 'live_api'

/**
 * Exchange rate configuration from Website Settings.
 */
export interface AsaasExchangeRate {
  currency: string
  rate: number
}

/**
 * Minimal currency settings needed from Asaas Website Settings.
 */
export interface AsaasCurrencySettings {
  defaultCurrency: string
  currencyConversionMode: AsaasCurrencyConversionMode
  supportedCurrencies?: string[]
  exchangeRates?: AsaasExchangeRate[]
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Extracts currency settings from Asaas Website Settings.
 *
 * @param _payload - The Payload instance (reserved for future use)
 * @returns Currency settings or null if unavailable
 */
export async function getAsaasCurrencySettings(
  _payload: Payload,
): Promise<AsaasCurrencySettings | null> {
  try {
    const settings = await getAppSettings()

    if (!settings) return null

    // Extract the relevant currency settings
    const defaultCurrency = settings.defaultCurrency || 'USD'
    const conversionMode = settings.currencyConversionMode || 'manual'

    // Build supported currencies list
    const supportedCurrencies: string[] = [defaultCurrency]
    if (Array.isArray(settings.supportedCurrencies)) {
      for (const item of settings.supportedCurrencies) {
        if (typeof item === 'string') {
          const code = item.toUpperCase()
          if (!supportedCurrencies.includes(code)) {
            supportedCurrencies.push(code)
          }
        }
      }
    }

    // Extract exchange rates from both staticRates and the combined rates object
    const exchangeRates: AsaasExchangeRate[] = []

    // First, use the combined rates object if available (preferred)
    if (settings.rates && typeof settings.rates === 'object') {
      for (const [currency, rate] of Object.entries(settings.rates)) {
        if (typeof rate === 'number' && Number.isFinite(rate)) {
          exchangeRates.push({
            currency: currency.toUpperCase(),
            rate,
          })
        }
      }
    }
    // Fall back to staticRates if rates object is empty
    else if (Array.isArray(settings.staticRates)) {
      for (const rateItem of settings.staticRates) {
        if (
          rateItem &&
          typeof rateItem === 'object' &&
          'currency' in rateItem &&
          'rate' in rateItem
        ) {
          if (typeof rateItem.currency === 'string' && typeof rateItem.rate === 'number') {
            exchangeRates.push({
              currency: rateItem.currency.toUpperCase(),
              rate: rateItem.rate,
            })
          }
        }
      }
    }

    return {
      defaultCurrency,
      currencyConversionMode: conversionMode,
      supportedCurrencies,
      exchangeRates,
    }
  } catch (error) {
    console.error('[AsaasVoucherCurrencyAdapter] Failed to get currency settings:', error)
    return null
  }
}

/**
 * Gets the exchange rate for a target currency from the rates array.
 */
function getExchangeRate(rates: AsaasExchangeRate[], targetCurrency: string): number | null {
  const rate = rates.find((r) => r.currency.toUpperCase() === targetCurrency.toUpperCase())
  return rate?.rate ?? null
}

// ═══════════════════════════════════════════════════════════════════════════
// CURRENCY RESOLVER IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Creates an Asaas voucher currency resolver.
 *
 * With the new per-currency balance tracking system, this resolver simply
 * looks up the target currency in the voucher's currencies array.
 *
 * @param payload - The Payload instance
 * @returns A currency resolver function
 */
export function createAsaasVoucherCurrencyResolver(payload: Payload): VoucherCurrencyResolver {
  return async ({ voucher, targetCurrency }): Promise<ResolvedVoucherValue> => {
    const targetUpper = targetCurrency.trim().toUpperCase()

    // Look up the currency in the voucher's currencies array
    const currencyBalance = getVoucherCurrencyBalance(voucher, targetUpper)

    if (!currencyBalance) {
      // Currency not configured for this voucher
      const availableCurrencies = voucher.currencies
        ?.filter((c) => c.remainingBalance > 0)
        .map((c) => c.currency)
        .join(', ')

      return createUnavailableResult(
        targetUpper,
        availableCurrencies
          ? `currency_not_configured: Available: ${availableCurrencies}`
          : 'currency_not_configured',
      )
    }

    // Check if the currency has positive balance
    if (currencyBalance.remainingBalance <= 0) {
      return createUnavailableResult(targetUpper, 'no_remaining_balance')
    }

    // Return direct result from the currencies array
    return createDirectResult(currencyBalance, targetUpper)
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXCHANGE RATES PROVIDER IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Creates an Asaas exchange rates provider.
 *
 * This provider fetches current exchange rates from Website Settings
 * for use in proportional balance updates during redemption.
 *
 * @param payload - The Payload instance
 * @returns An exchange rates provider function
 */
export function createAsaasExchangeRatesProvider(payload: Payload): ExchangeRatesProvider {
  return async (args): Promise<ExchangeRatesResult> => {
    const settings = await getAsaasCurrencySettings(payload)

    if (!settings) {
      return {
        success: false,
        rates: {},
        baseCurrency: args?.baseCurrency || 'USD',
        error: 'Currency settings not available.',
      }
    }

    const { defaultCurrency, exchangeRates } = settings
    const baseCurrency = args?.baseCurrency || defaultCurrency

    // Convert exchange rates array to map
    const rates: Record<string, number> = {}
    if (exchangeRates && Array.isArray(exchangeRates)) {
      for (const rate of exchangeRates) {
        rates[rate.currency.toUpperCase()] = rate.rate
      }
    }

    // Always include base currency with rate 1
    rates[baseCurrency.toUpperCase()] = 1

    return {
      success: true,
      rates,
      baseCurrency,
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION HELPER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Creates a VoucherCurrencyConfig for Asaas.
 *
 * This should be called during Asaas plugin initialization to configure
 * the Marketing plugin's voucher currency handling.
 *
 * With the new per-currency balance tracking system, this configuration
 * is primarily used for providing exchange rates for proportional updates.
 *
 * @param payload - The Payload instance
 * @param baseCurrency - The store's base currency (defaults to 'USD')
 * @returns A VoucherCurrencyConfig object
 *
 * @example
 * ```ts
 * import { configureVoucherCurrency } from '@bunyaan/payload-marketing'
 * import { createAsaasVoucherCurrencyConfig } from '@bunyaan/payload-asaas'
 *
 * // During Asaas initialization:
 * const currencyConfig = createAsaasVoucherCurrencyConfig(payload, 'SAR')
 * configureVoucherCurrency(currencyConfig)
 * ```
 */
export function createAsaasVoucherCurrencyConfig(
  payload: Payload,
  baseCurrency: string = 'USD',
): VoucherCurrencyConfig {
  return {
    baseCurrency: baseCurrency.toUpperCase(),
    getExchangeRates: createAsaasExchangeRatesProvider(payload),
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// BACKWARD COMPATIBILITY - DEPRECATED EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @deprecated Use `createAsaasVoucherCurrencyResolver()` instead.
 * This function is kept for backward compatibility but the resolver
 * now simply looks up currencies in the voucher's currencies array.
 */
export function createAsaasBaseCurrencyConverter(payload: Payload) {
  console.warn(
    '[DEPRECATED] createAsaasBaseCurrencyConverter() is deprecated. ' +
      'The new per-currency balance system does not require base currency conversion.',
  )

  // Return a no-op converter for backward compatibility
  return async () => ({
    success: true,
    amountInBase: 0,
  })
}
