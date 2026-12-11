'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  applyRounding,
  fromSmallestUnit,
  toSmallestUnit,
  type RoundingMode,
} from '../../core/utils/currency'
import { formatAmount } from '../../core/utils/formatPrice'
import { CURRENCY_MAP } from '../../core/static/currencies'
import { useOptionalAppSettings } from './AppSettings.provider'
import {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '../../payments/currency/resolveItemPrice'

export type CurrencyConversionMode = 'manual' | 'static_rates' | 'live_api'

export type ClientResolvePriceOptions = ResolveItemPriceOptions
export type ClientPriceResult = ResolvedItemPrice

export interface CurrencyContextType {
  /** The currently active storefront currency (e.g. 'USD', 'EUR', 'GBP'). */
  currency: string
  /** Change the active currency. Sets cookie, updates state, and reacts across all subscribed blocks. */
  setCurrency: (code: string) => void
  /** Store default base currency (e.g. 'USD'). */
  defaultCurrency: string
  /** List of customer-facing supported currencies. */
  supportedCurrencies: string[]
  /** Active price conversion method: 'manual' | 'static_rates' | 'live_api'. */
  conversionMode: CurrencyConversionMode
  /** Rates table where rates[CUR] = units of CUR per 1 unit of defaultCurrency. */
  rates: Record<string, number>
  /** Active rounding mode for FX converted prices. */
  roundingMode: RoundingMode
  /** Multiplicative FX spread markup percentage (e.g. 2.0). */
  spreadPercent: number
  /**
   * Core price resolver: converts products, variants, services, courses, or raw amounts
   * into the active target currency based on the store's selected currency conversion mode.
   * Pass `parentDoc` in options to enable variant->parent price inheritance in manual mode.
   */
  resolvePrice: (itemOrAmount: unknown, options?: ClientResolvePriceOptions) => ClientPriceResult
  /**
   * Formats an item or amount into a localized currency string.
   */
  formatPrice: (itemOrAmount: unknown, options?: ClientResolvePriceOptions) => string
}

export const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined)

const readCurrencyCookie = (): string | undefined => {
  if (typeof document === 'undefined') return undefined
  const match = document.cookie.match(/(?:^|;\s*)(?:currency|asaas_currency|NEXT_CURRENCY)=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : undefined
}

export interface CurrencyProviderProps {
  children: ReactNode
  initialCurrency?: string
  defaultCurrency?: string
  supportedCurrencies?: string[]
  conversionMode?: CurrencyConversionMode
  rates?: Record<string, number>
  roundingMode?: RoundingMode
  spreadPercent?: number
}

export const CurrencyProvider: React.FC<CurrencyProviderProps> = ({
  children,
  initialCurrency,
  defaultCurrency: propDefaultCurrency,
  supportedCurrencies: propSupportedCurrencies,
  conversionMode: propConversionMode,
  rates: propRates,
  roundingMode: propRoundingMode,
  spreadPercent: propSpreadPercent,
}) => {
  const settings = useOptionalAppSettings()

  // 1. Resolve store base settings
  const defaultCurrency = useMemo(() => {
    if (propDefaultCurrency && CURRENCY_MAP[propDefaultCurrency.toUpperCase()]) {
      return propDefaultCurrency.toUpperCase()
    }
    if (typeof settings?.defaultCurrency === 'string' && settings.defaultCurrency.trim()) {
      return settings.defaultCurrency.trim().toUpperCase()
    }
    if (Array.isArray(settings?.supportedCurrencies) && settings.supportedCurrencies[0]) {
      return settings.supportedCurrencies[0].toUpperCase()
    }
    if (Array.isArray(settings?.currencies) && settings.currencies[0]) {
      return settings.currencies[0].toUpperCase()
    }
    return 'USD'
  }, [propDefaultCurrency, settings])

  const supportedCurrencies = useMemo(() => {
    if (propSupportedCurrencies && propSupportedCurrencies.length > 0) {
      return propSupportedCurrencies
        .map((c) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
        .filter((c) => Boolean(c && CURRENCY_MAP[c]))
    }
    const raw =
      settings?.supportedCurrencies && settings.supportedCurrencies.length > 0
        ? settings.supportedCurrencies
        : settings?.currencies && settings.currencies.length > 0
          ? settings.currencies
          : Object.keys(CURRENCY_MAP)
    return (raw || [])
      .map((c) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
      .filter((c) => Boolean(c && CURRENCY_MAP[c]))
  }, [propSupportedCurrencies, settings])

  const conversionMode: CurrencyConversionMode =
    propConversionMode ||
    (settings?.currencyConversionMode === 'static_rates' ||
    settings?.currencyConversionMode === 'live_api'
      ? settings.currencyConversionMode
      : 'manual')

  const roundingMode: RoundingMode = propRoundingMode || settings?.roundingMode || 'roundTo99'
  const spreadPercent =
    typeof propSpreadPercent === 'number'
      ? propSpreadPercent
      : typeof settings?.fxApiConfig?.fxSpreadPercent === 'number'
        ? settings.fxApiConfig.fxSpreadPercent
        : 0

  const rates: Record<string, number> = useMemo(() => {
    const map: Record<string, number> = {}

    if (conversionMode !== 'manual') {
      map[defaultCurrency] = 1.0

      if (settings?.rates && typeof settings.rates === 'object') {
        for (const [k, v] of Object.entries(settings.rates)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            map[k.toUpperCase()] = v
          }
        }
      }

      if (Array.isArray(settings?.staticRates)) {
        for (const row of settings.staticRates) {
          if (typeof row?.currency === 'string' && typeof row?.rate === 'number' && row.rate > 0) {
            map[row.currency.toUpperCase()] = row.rate
          }
        }
      }
    }

    if (propRates && typeof propRates === 'object') {
      for (const [k, v] of Object.entries(propRates)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          map[k.toUpperCase()] = v
        }
      }
    }

    return map
  }, [conversionMode, defaultCurrency, propRates, settings])

  // 2. Active currency state
  // During SSR and initial client hydration, initialCurrency (server-resolved cookie)
  // or defaultCurrency is used so server and client rendered HTML match identically.
  const isSupportedCurrency = useCallback(
    (code: string | undefined | null): code is string => {
      if (!code) return false
      const upper = code.trim().toUpperCase()
      if (!CURRENCY_MAP[upper]) return false
      return supportedCurrencies.length === 0 || supportedCurrencies.includes(upper)
    },
    [supportedCurrencies],
  )

  const [currency, setCurrencyState] = useState<string>(() => {
    const initUpper = initialCurrency?.trim().toUpperCase()
    if (
      initUpper &&
      CURRENCY_MAP[initUpper] &&
      (supportedCurrencies.length === 0 || supportedCurrencies.includes(initUpper))
    ) {
      return initUpper
    }
    return defaultCurrency
  })

  // Synchronize state on client after initial hydration if client cookie differs
  useEffect(() => {
    const cookie = readCurrencyCookie()?.trim().toUpperCase()
    if (cookie && isSupportedCurrency(cookie)) {
      if (cookie !== currency) {
        setCurrencyState(cookie)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('currency-changed', { detail: { currency: cookie } }),
          )
        }
      }
    } else {
      if (cookie && defaultCurrency && typeof document !== 'undefined') {
        const maxAge = 60 * 60 * 24 * 365
        document.cookie = `currency=${defaultCurrency}; path=/; max-age=${maxAge}; SameSite=Lax`
        document.cookie = `asaas_currency=${defaultCurrency}; path=/; max-age=${maxAge}; SameSite=Lax`
        document.cookie = `NEXT_CURRENCY=${defaultCurrency}; path=/; max-age=${maxAge}; SameSite=Lax`
      }
      if (defaultCurrency && defaultCurrency !== currency) {
        setCurrencyState(defaultCurrency)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('currency-changed', { detail: { currency: defaultCurrency } }),
          )
        }
      }
    }
  }, [defaultCurrency, currency, isSupportedCurrency])

  const setCurrency = useCallback(
    (next: string) => {
      const val = (next || '').trim().toUpperCase()
      if (!isSupportedCurrency(val)) return

      const maxAge = 60 * 60 * 24 * 365
      document.cookie = `currency=${val}; path=/; max-age=${maxAge}; SameSite=Lax`
      document.cookie = `asaas_currency=${val}; path=/; max-age=${maxAge}; SameSite=Lax`
      document.cookie = `NEXT_CURRENCY=${val}; path=/; max-age=${maxAge}; SameSite=Lax`

      setCurrencyState(val)

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('currency-changed', { detail: { currency: val } }))
      }
    },
    [isSupportedCurrency],
  )

  // 3. Polymorphic Price Resolver
  const resolvePrice = useCallback(
    (itemOrAmount: unknown, options: ClientResolvePriceOptions = {}): ClientPriceResult => {
      return resolveItemPrice(itemOrAmount, {
        baseCurrency: options.baseCurrency || defaultCurrency,
        targetCurrency: options.targetCurrency || currency,
        conversionMode,
        rates,
        roundingMode,
        spreadPercent,
        enabledCurrencies: supportedCurrencies,
        locale: options.locale,
        allowZero: options.allowZero ?? true,
        fallbackToBase: options.fallbackToBase ?? conversionMode !== 'manual',
        isSmallestUnit: options.isSmallestUnit,
        ...options,
      })
    },
    [
      currency,
      defaultCurrency,
      conversionMode,
      rates,
      roundingMode,
      spreadPercent,
      supportedCurrencies,
    ],
  )

  const formatPrice = useCallback(
    (itemOrAmount: unknown, options?: ClientResolvePriceOptions): string => {
      const res = resolvePrice(itemOrAmount, options)
      return res.formatted
    },
    [resolvePrice],
  )

  const contextValue = useMemo(
    (): CurrencyContextType => ({
      currency,
      setCurrency,
      defaultCurrency,
      supportedCurrencies,
      conversionMode,
      rates,
      roundingMode,
      spreadPercent,
      resolvePrice,
      formatPrice,
    }),
    [
      currency,
      setCurrency,
      defaultCurrency,
      supportedCurrencies,
      conversionMode,
      rates,
      roundingMode,
      spreadPercent,
      resolvePrice,
      formatPrice,
    ],
  )

  return <CurrencyContext.Provider value={contextValue}>{children}</CurrencyContext.Provider>
}

/**
 * Primary React hook for accessing active storefront currency, changing currency,
 * and performing multi-currency pricing calculations according to store settings.
 */
export function useCurrency(): CurrencyContextType {
  const context = useContext(CurrencyContext)
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider')
  }
  return context
}

/**
 * Safe optional hook for components that may render outside CurrencyProvider.
 */
export function useOptionalCurrency(): CurrencyContextType | undefined {
  return useContext(CurrencyContext)
}
