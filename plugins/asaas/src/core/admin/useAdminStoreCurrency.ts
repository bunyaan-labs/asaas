'use client'

import { useEffect, useState } from 'react'
import { useConfig } from '@payloadcms/ui'
import { resolveStoreEnabledCurrencies } from '../static/currencies'
import { resolveActiveCurrency } from '../utils/resolveActiveCurrency'

const ADMIN_CURRENCY_CACHE_TTL_MS = 5_000

export type AdminRoundingMode =
  | 'roundTo99'
  | 'roundTo95'
  | 'nearestUnit'
  | 'nearestInteger'
  | 'none'

export interface AdminStoreCurrencyState {
  defaultCurrency: string
  enabledCurrencies: string[]
  currencyConversionMode: 'manual' | 'static_rates' | 'live_api'
  rates?: Record<string, number>
  roundingMode?: AdminRoundingMode
  spreadPercent?: number
}

let cachedState: AdminStoreCurrencyState | null = null
let cachedAt = 0
let inFlightPromise: Promise<AdminStoreCurrencyState> | null = null

function tryReadFromLocalStorage(): AdminStoreCurrencyState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem('asaas_admin_store_currency')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.defaultCurrency === 'string' && parsed.defaultCurrency.trim()) {
        return parsed
      }
    }
  } catch {
    // Ignore storage errors in restricted iframe/incognito contexts
  }
  return null
}

function trySaveToLocalStorage(state: AdminStoreCurrencyState): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem('asaas_admin_store_currency', JSON.stringify(state))
  } catch {
    // Ignore storage errors
  }
}

function buildFallbackState(): AdminStoreCurrencyState {
  const local = tryReadFromLocalStorage()
  if (local) return local

  const defaultCurrency = resolveActiveCurrency(null)
  return {
    defaultCurrency,
    enabledCurrencies: resolveStoreEnabledCurrencies(null, defaultCurrency),
    currencyConversionMode: 'manual',
  }
}

export async function fetchAdminStoreCurrencyState(
  apiBase = '/api',
): Promise<AdminStoreCurrencyState> {
  const now = Date.now()
  if (cachedState && now - cachedAt < ADMIN_CURRENCY_CACHE_TTL_MS) {
    return cachedState
  }
  if (inFlightPromise) {
    return inFlightPromise
  }

  if (typeof fetch !== 'function') {
    return buildFallbackState()
  }

  const normalizedBase = apiBase.endsWith('/') ? apiBase.slice(0, -1) : apiBase
  inFlightPromise = fetch(`${normalizedBase}/globals/settings?depth=0`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return buildFallbackState()
      const json = await res.json()
      const defaultCurrency = resolveActiveCurrency(json)
      const enabledCurrencies = resolveStoreEnabledCurrencies(json, defaultCurrency)
      const rawMode = json?.currencyConversionMode
      const currencyConversionMode: 'manual' | 'static_rates' | 'live_api' =
        rawMode === 'static_rates' || rawMode === 'live_api' ? rawMode : 'manual'

      let rates: Record<string, number> | undefined
      if (currencyConversionMode === 'static_rates' && Array.isArray(json?.staticRates)) {
        rates = {}
        for (const row of json.staticRates) {
          if (
            row?.currency &&
            typeof row?.rate === 'number' &&
            Number.isFinite(row.rate) &&
            row.rate > 0
          ) {
            rates[String(row.currency).trim().toUpperCase()] = row.rate
          }
        }
      } else if (
        currencyConversionMode === 'live_api' &&
        json?.fxApiConfig?.cachedRates &&
        typeof json.fxApiConfig.cachedRates === 'object'
      ) {
        rates = {}
        for (const [code, r] of Object.entries(json.fxApiConfig.cachedRates)) {
          const num = typeof r === 'number' ? r : Number(r)
          if (Number.isFinite(num) && num > 0) {
            rates[code.trim().toUpperCase()] = num
          }
        }
      }

      const roundingMode: AdminRoundingMode | undefined =
        typeof json?.roundingMode === 'string'
          ? (json.roundingMode as AdminRoundingMode)
          : undefined
      const spreadPercent =
        typeof json?.fxApiConfig?.spreadPercent === 'number' &&
        Number.isFinite(json.fxApiConfig.spreadPercent)
          ? json.fxApiConfig.spreadPercent
          : undefined

      const next: AdminStoreCurrencyState = {
        defaultCurrency,
        enabledCurrencies,
        currencyConversionMode,
        rates,
        roundingMode,
        spreadPercent,
      }
      cachedState = next
      cachedAt = Date.now()
      trySaveToLocalStorage(next)
      return next
    })
    .catch(() => buildFallbackState())
    .finally(() => {
      inFlightPromise = null
    })

  return inFlightPromise
}

/**
 * Primes the client-side admin currency cache (useful for SSR/clientProps or deterministic tests).
 */
export function primeAdminStoreCurrencyCache(input: {
  defaultCurrency: string
  enabledCurrencies?: string[]
  currencyConversionMode?: 'manual' | 'static_rates' | 'live_api'
  rates?: Record<string, number>
  roundingMode?: AdminRoundingMode
  spreadPercent?: number
}): void {
  const defaultCurrency = resolveActiveCurrency({ defaultCurrency: input.defaultCurrency })
  const enabledCurrencies = resolveStoreEnabledCurrencies(
    input.enabledCurrencies ? { supportedCurrencies: input.enabledCurrencies } : null,
    defaultCurrency,
  )
  const currencyConversionMode =
    input.currencyConversionMode === 'static_rates' || input.currencyConversionMode === 'live_api'
      ? input.currencyConversionMode
      : 'manual'
  cachedState = {
    defaultCurrency,
    enabledCurrencies,
    currencyConversionMode,
    rates: input.rates,
    roundingMode: input.roundingMode,
    spreadPercent: input.spreadPercent,
  }
  cachedAt = Date.now()
  inFlightPromise = null
  trySaveToLocalStorage(cachedState)
}

/**
 * Resets the client-side admin currency cache.
 */
export function resetAdminStoreCurrencyCache(): void {
  cachedState = null
  cachedAt = 0
  inFlightPromise = null
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem('asaas_admin_store_currency')
    } catch {
      // Ignore
    }
  }
}

/**
 * React hook for Payload Admin cells/views to read the live `WebsiteSettings.defaultCurrency`
 * and `enabledCurrencies` with request deduplication and short TTL caching.
 */
export function useAdminStoreCurrency(explicitDefaultCurrency?: string): AdminStoreCurrencyState & {
  isLoaded: boolean
} {
  const ctx = useConfig()
  const apiBase = ctx?.config?.routes?.api || '/api'
  const normalizedExplicit =
    typeof explicitDefaultCurrency === 'string' && explicitDefaultCurrency.trim()
      ? explicitDefaultCurrency.trim().toUpperCase()
      : null

  const [state, setState] = useState<AdminStoreCurrencyState>(() => {
    if (normalizedExplicit) {
      return {
        defaultCurrency: normalizedExplicit,
        enabledCurrencies: resolveStoreEnabledCurrencies(null, normalizedExplicit),
        currencyConversionMode: 'manual',
      }
    }
    if (cachedState && Date.now() - cachedAt < ADMIN_CURRENCY_CACHE_TTL_MS) {
      return cachedState
    }
    return buildFallbackState()
  })

  const [isLoaded, setIsLoaded] = useState<boolean>(() =>
    Boolean(
      normalizedExplicit || (cachedState && Date.now() - cachedAt < ADMIN_CURRENCY_CACHE_TTL_MS),
    ),
  )

  useEffect(() => {
    if (normalizedExplicit) {
      setState((prev) => ({
        ...prev,
        defaultCurrency: normalizedExplicit,
        enabledCurrencies: resolveStoreEnabledCurrencies(null, normalizedExplicit),
      }))
      setIsLoaded(true)
      return
    }

    let active = true
    fetchAdminStoreCurrencyState(apiBase).then((resolved) => {
      if (active) {
        setState(resolved)
        setIsLoaded(true)
      }
    })
    return () => {
      active = false
    }
  }, [apiBase, normalizedExplicit])

  return {
    ...state,
    defaultCurrency: normalizedExplicit || state.defaultCurrency,
    isLoaded,
  }
}
