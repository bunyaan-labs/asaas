import 'only-server'
import type { Payload } from 'payload'
import { CURRENCY_MAP } from '../../core/static/currencies'
import type { RoundingMode } from '../../core/utils/currency'
import { resolveActiveCurrency } from '../../core/utils/getActiveCurrency'
import type { CurrencyConversionMode } from './resolvePrice'

/**
 * Staleness multiplier `N` from `docs/money-contract.md` §5.5 & §11 (`plan` §13.2):
 * cached live FX rates older than `cacheTtlHours * FX_STALENESS_MULTIPLIER`
 * MUST be treated as missing (`rates: {}`, `isStale: true`) rather than serving
 * severely outdated exchange rates.
 */
export const FX_STALENESS_MULTIPLIER = 3

export const DEFAULT_FX_CACHE_TTL_HOURS = 6
export const DEFAULT_FX_SPREAD_PERCENT = 2.0
export const DEFAULT_FX_ROUNDING_MODE: RoundingMode = 'roundTo99'

export type FxProviderSlug = 'frankfurter' | 'open_exchange_rates' | 'exchange_rate_api' | 'custom'

export interface FetchProviderRatesOptions {
  provider: FxProviderSlug
  baseCurrency: string
  apiKey?: string | null
  customEndpoint?: string | null
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

export interface SyncFxRatesOptions {
  force?: boolean
  fetchImpl?: typeof fetch
  now?: Date
  timeoutMs?: number
}

export interface FxSyncResult {
  synced: boolean
  base: string
  provider: FxProviderSlug
  rates: Record<string, number>
  rateCount: number
  fetchedAt: string | null
  error: string | null
}

export interface GetActiveRatesOptions {
  /**
   * When `true` (default), automatically attempts an upstream refresh when
   * `currencyConversionMode === 'live_api'` and cached rates are absent, base-mismatched,
   * or older than `cacheTtlHours`.
   */
  refreshIfExpired?: boolean
  fetchImpl?: typeof fetch
  now?: Date
}

export interface ActiveRatesResult {
  base: string
  /** Uppercase ISO 4217 code → units per **1 unit of `base`** (`base` excluded, §5.1–§5.2). */
  rates: Record<string, number>
  fetchedAt: string | null
  isStale: boolean
  mode: CurrencyConversionMode
  spreadPercent: number
  roundingMode: RoundingMode
}

interface CachedLiveFxEntry {
  base: string
  provider: FxProviderSlug
  rates: Record<string, number>
  fetchedAt: string
  fetchedAtMs: number
}

const VALID_ROUNDING_MODES = new Set<RoundingMode>([
  'none',
  'nearestUnit',
  'roundTo99',
  'roundTo95',
  'nearestInteger',
])

const VALID_CONVERSION_MODES = new Set<CurrencyConversionMode>([
  'manual',
  'static_rates',
  'live_api',
])

const VALID_PROVIDERS = new Set<FxProviderSlug>([
  'frankfurter',
  'open_exchange_rates',
  'exchange_rate_api',
  'custom',
])

/**
 * Per-Payload-instance live FX cache & in-flight deduplication (`AGENTS.md` §4.2).
 * Never uses a cross-tenant module global object.
 */
const liveRateCache = new WeakMap<Payload, CachedLiveFxEntry>()
const inFlightSyncs = new WeakMap<Payload, Promise<FxSyncResult>>()

/**
 * Clears the in-process FX rate cache for a specific Payload instance.
 */
export function clearFxRateCache(payload: Payload): void {
  liveRateCache.delete(payload)
}

function resolveRoundingMode(raw: unknown): RoundingMode {
  if (typeof raw === 'string' && VALID_ROUNDING_MODES.has(raw as RoundingMode)) {
    return raw as RoundingMode
  }
  return DEFAULT_FX_ROUNDING_MODE
}

function resolveConversionMode(raw: unknown): CurrencyConversionMode {
  if (typeof raw === 'string' && VALID_CONVERSION_MODES.has(raw as CurrencyConversionMode)) {
    return raw as CurrencyConversionMode
  }
  return 'manual'
}

function resolveProvider(raw: unknown): FxProviderSlug {
  if (typeof raw === 'string' && VALID_PROVIDERS.has(raw as FxProviderSlug)) {
    return raw as FxProviderSlug
  }
  return 'frankfurter'
}

function resolvePositiveNumber(raw: unknown, fallback: number): number {
  const num = Number(raw)
  return Number.isFinite(num) && num > 0 ? num : fallback
}

function resolveNonNegativeNumber(raw: unknown, fallback: number): number {
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : fallback
}

function lookupCaseInsensitiveRate(
  rawRates: Record<string, unknown>,
  currencyUpper: string,
): number | null {
  const direct = rawRates[currencyUpper] ?? rawRates[currencyUpper.toLowerCase()]
  if (typeof direct === 'number' && Number.isFinite(direct) && direct > 0) {
    return direct
  }
  for (const [key, val] of Object.entries(rawRates)) {
    if (key.trim().toUpperCase() === currencyUpper) {
      const num = Number(val)
      return Number.isFinite(num) && num > 0 ? num : null
    }
  }
  return null
}

/**
 * Normalizes a provider's raw exchange rate dictionary (expressed per 1 unit of `sourceBase`)
 * into a clean Asaas registry rate table expressed per **1 unit of `targetBase`**
 * (`docs/money-contract.md` §5.1, §5.2, §5.4).
 *
 * - Filters keys to valid uppercase Asaas registry codes (`CURRENCY_MAP`).
 * - Excludes `targetBase` from the output map (§5.2).
 * - Cross-converts USD- or EUR-based provider payloads when `sourceBase !== targetBase`,
 *   or throws if `targetBase` is absent from the payload (§13.2).
 */
export function normalizeProviderRates(
  rawRates: Record<string, unknown> | null | undefined,
  sourceBase: string,
  targetBase: string,
): Record<string, number> {
  if (!rawRates || typeof rawRates !== 'object' || Array.isArray(rawRates)) {
    throw new Error('FX provider payload did not include a valid rates object.')
  }

  const sourceUpper = (sourceBase || '').trim().toUpperCase()
  const targetUpper = (targetBase || '').trim().toUpperCase()

  if (!sourceUpper || !targetUpper) {
    throw new Error('FX rate normalization requires non-empty source and target base currencies.')
  }

  const normalized: Record<string, number> = {}

  if (sourceUpper === targetUpper) {
    for (const [rawCode, rawVal] of Object.entries(rawRates)) {
      const code = rawCode.trim().toUpperCase()
      if (!code || code === targetUpper || !CURRENCY_MAP[code]) continue
      const num = Number(rawVal)
      if (!Number.isFinite(num) || num <= 0) continue
      normalized[code] = num
    }
  } else {
    const targetRateInSource = lookupCaseInsensitiveRate(rawRates, targetUpper)
    if (targetRateInSource === null) {
      throw new Error(
        `FX provider payload (base ${sourceUpper}) does not contain a valid positive rate for configured base currency ${targetUpper}.`,
      )
    }

    if (CURRENCY_MAP[sourceUpper] && sourceUpper !== targetUpper) {
      normalized[sourceUpper] = 1 / targetRateInSource
    }

    for (const [rawCode, rawVal] of Object.entries(rawRates)) {
      const code = rawCode.trim().toUpperCase()
      if (!code || code === targetUpper || code === sourceUpper || !CURRENCY_MAP[code]) continue
      const num = Number(rawVal)
      if (!Number.isFinite(num) || num <= 0) continue
      normalized[code] = num / targetRateInSource
    }
  }

  if (Object.keys(normalized).length === 0) {
    throw new Error(`FX provider returned zero usable exchange rates for base ${targetUpper}.`)
  }

  return normalized
}

/**
 * Fetches live exchange rates from the configured upstream FX provider and normalizes
 * them relative to 1 unit of `baseCurrency`.
 */
export async function fetchProviderRates(
  options: FetchProviderRatesOptions,
): Promise<Record<string, number>> {
  const baseUpper = (options.baseCurrency || '').trim().toUpperCase()
  if (!baseUpper || !CURRENCY_MAP[baseUpper]) {
    throw new Error(`Unsupported base currency "${options.baseCurrency}" for FX sync.`)
  }

  const fetchFn = options.fetchImpl ?? globalThis.fetch
  if (typeof fetchFn !== 'function') {
    throw new Error('Global fetch is unavailable for FX provider request.')
  }

  const apiKey = typeof options.apiKey === 'string' ? options.apiKey.trim() : ''
  const customEndpoint =
    typeof options.customEndpoint === 'string' ? options.customEndpoint.trim() : ''

  let requestUrl = ''
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  switch (options.provider) {
    case 'frankfurter': {
      requestUrl = `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(baseUpper)}`
      break
    }

    case 'open_exchange_rates': {
      if (!apiKey) {
        throw new Error('Open Exchange Rates API key is missing in Website Settings.')
      }
      // Query without `&base=` so both Free (USD-only) and Enterprise tiers succeed;
      // `normalizeProviderRates` converts USD-based responses to `baseUpper`.
      requestUrl = `https://openexchangerates.org/api/latest.json?app_id=${encodeURIComponent(apiKey)}`
      break
    }

    case 'exchange_rate_api': {
      if (!apiKey) {
        throw new Error('ExchangeRate-API key is missing in Website Settings.')
      }
      requestUrl = `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey)}/latest/${encodeURIComponent(baseUpper)}`
      break
    }

    case 'custom': {
      if (!customEndpoint) {
        throw new Error('Custom FX endpoint URL is missing in Website Settings.')
      }
      const hasApiKeyPlaceholder = /\{(API_KEY|apiKey)\}/.test(customEndpoint)
      requestUrl = customEndpoint
        .replace(/\{(BASE|base)\}/g, encodeURIComponent(baseUpper))
        .replace(/\{(API_KEY|apiKey)\}/g, encodeURIComponent(apiKey))

      let parsedUrl: URL
      try {
        parsedUrl = new URL(requestUrl)
      } catch {
        throw new Error('Custom FX endpoint is not a valid URL.')
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        throw new Error('Custom FX endpoint must use http: or https: protocol.')
      }

      if (apiKey && !hasApiKeyPlaceholder) {
        headers['Authorization'] = `Bearer ${apiKey}`
      }
      break
    }

    default: {
      throw new Error(`Unsupported FX provider "${String(options.provider)}".`)
    }
  }

  const controller = new AbortController()
  const timeoutMs = resolvePositiveNumber(options.timeoutMs, 10_000)
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetchFn(requestUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    throw new Error(
      `FX provider "${options.provider}" responded with HTTP ${response.status} for base ${baseUpper}.`,
    )
  }

  const payloadJson = (await response.json()) as Record<string, unknown> | null
  if (!payloadJson || typeof payloadJson !== 'object') {
    throw new Error(`FX provider "${options.provider}" returned a non-JSON payload.`)
  }

  if (payloadJson['result'] === 'error' || payloadJson['error'] === true) {
    const detail =
      payloadJson['error-type'] ||
      payloadJson['description'] ||
      payloadJson['message'] ||
      'unknown provider error'
    throw new Error(`FX provider "${options.provider}" reported error: ${String(detail)}`)
  }

  const nestedData =
    payloadJson['data'] && typeof payloadJson['data'] === 'object'
      ? (payloadJson['data'] as Record<string, unknown>)
      : null

  const rawSourceBase =
    (typeof payloadJson['base'] === 'string' && payloadJson['base']) ||
    (typeof payloadJson['base_code'] === 'string' && payloadJson['base_code']) ||
    (nestedData && typeof nestedData['base'] === 'string' && nestedData['base']) ||
    baseUpper

  const rawRatesObj =
    (payloadJson['rates'] && typeof payloadJson['rates'] === 'object'
      ? (payloadJson['rates'] as Record<string, unknown>)
      : null) ||
    (payloadJson['conversion_rates'] && typeof payloadJson['conversion_rates'] === 'object'
      ? (payloadJson['conversion_rates'] as Record<string, unknown>)
      : null) ||
    (nestedData && nestedData['rates'] && typeof nestedData['rates'] === 'object'
      ? (nestedData['rates'] as Record<string, unknown>)
      : null)

  if (!rawRatesObj) {
    throw new Error(`FX provider "${options.provider}" response is missing rates map.`)
  }

  // Handle providers like Frankfurter if `amount` != 1
  const baseUnitAmount = Number(payloadJson['amount'] ?? 1)
  const scaledRates: Record<string, unknown> =
    Number.isFinite(baseUnitAmount) && baseUnitAmount > 0 && baseUnitAmount !== 1
      ? Object.fromEntries(
          Object.entries(rawRatesObj).map(([k, v]) => [k, Number(v) / baseUnitAmount]),
        )
      : rawRatesObj

  return normalizeProviderRates(scaledRates, rawSourceBase, baseUpper)
}

function readPersistedLiveRates(fxApiConfig: Record<string, unknown> | null | undefined): {
  cachedBase: string | null
  cachedRates: Record<string, unknown> | null
  lastFetchedAt: string | null
} {
  if (!fxApiConfig || typeof fxApiConfig !== 'object') {
    return { cachedBase: null, cachedRates: null, lastFetchedAt: null }
  }

  const cachedBase =
    typeof fxApiConfig['cachedBaseCurrency'] === 'string' &&
    fxApiConfig['cachedBaseCurrency'].trim()
      ? fxApiConfig['cachedBaseCurrency'].trim().toUpperCase()
      : null

  const rawCachedRates = fxApiConfig['cachedRates']
  const cachedRates =
    rawCachedRates &&
    typeof rawCachedRates === 'object' &&
    !Array.isArray(rawCachedRates) &&
    Object.keys(rawCachedRates as Record<string, unknown>).length > 0
      ? (rawCachedRates as Record<string, unknown>)
      : null

  const lastFetchedAt =
    typeof fxApiConfig['lastFetchedAt'] === 'string' && fxApiConfig['lastFetchedAt'].trim()
      ? fxApiConfig['lastFetchedAt'].trim()
      : null

  return { cachedBase, cachedRates, lastFetchedAt }
}

/**
 * Synchronizes live FX exchange rates from the configured provider and persists
 * last-known-good rates + observability metadata on `WebsiteSettings.fxApiConfig`.
 *
 * Failure policy (`docs/money-contract.md` §5.5 & `plan` §13.2):
 * NEVER clears previously cached last-known-good rates when an upstream fetch fails;
 * records `lastSyncError` and logs the failure.
 */
export async function syncFxRates(
  payload: Payload,
  options: SyncFxRatesOptions = {},
): Promise<FxSyncResult> {
  const canShareInFlight = !options.fetchImpl && !options.now
  if (canShareInFlight) {
    const existingPromise = inFlightSyncs.get(payload)
    if (existingPromise) {
      return existingPromise
    }
  }

  const runSync = async (): Promise<FxSyncResult> => {
    const settings = (await payload.findGlobal({
      slug: 'settings',
      depth: 0,
      overrideAccess: true,
    })) as unknown as Record<string, unknown> | null

    const base = resolveActiveCurrency(settings)
    const fxApiConfig =
      settings?.['fxApiConfig'] && typeof settings['fxApiConfig'] === 'object'
        ? (settings['fxApiConfig'] as Record<string, unknown>)
        : {}

    const provider = resolveProvider(fxApiConfig['provider'])
    const apiKey = typeof fxApiConfig['apiKey'] === 'string' ? fxApiConfig['apiKey'] : null
    const customEndpoint =
      typeof fxApiConfig['customEndpoint'] === 'string' ? fxApiConfig['customEndpoint'] : null

    try {
      const rates = await fetchProviderRates({
        provider,
        baseCurrency: base,
        apiKey,
        customEndpoint,
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs,
      })

      const nowDate = options.now ?? new Date()
      const fetchedAt = nowDate.toISOString()
      const rateCount = Object.keys(rates).length

      await payload.updateGlobal({
        slug: 'settings',
        data: {
          fxApiConfig: {
            ...fxApiConfig,
            provider,
            cachedBaseCurrency: base,
            cachedRates: rates,
            lastFetchedAt: fetchedAt,
            rateCount,
            lastSyncError: null,
          },
        } as any,
        context: { skipFxCacheInvalidation: true },
        overrideAccess: true,
      })

      liveRateCache.set(payload, {
        base,
        provider,
        rates,
        fetchedAt,
        fetchedAtMs: nowDate.getTime(),
      })

      payload.logger?.info?.(
        `[Asaas FX] Synced ${rateCount} exchange rates for base ${base} via ${provider}.`,
      )

      return {
        synced: true,
        base,
        provider,
        rates,
        rateCount,
        fetchedAt,
        error: null,
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      payload.logger?.error?.(`[Asaas FX] Failed to sync live rates (${provider}): ${errorMessage}`)

      const persisted = readPersistedLiveRates(fxApiConfig)
      const memCached = liveRateCache.get(payload)

      let preservedRates: Record<string, number> = {}
      if (memCached && memCached.base === base) {
        preservedRates = memCached.rates
      } else if (persisted.cachedRates && persisted.cachedBase) {
        try {
          preservedRates = normalizeProviderRates(persisted.cachedRates, persisted.cachedBase, base)
        } catch {
          preservedRates = {}
        }
      }

      const preservedFetchedAt = memCached?.fetchedAt ?? persisted.lastFetchedAt ?? null

      // Record `lastSyncError` WITHOUT overwriting `cachedRates`, `cachedBaseCurrency`, `lastFetchedAt`, or `rateCount`
      try {
        await payload.updateGlobal({
          slug: 'settings',
          data: {
            fxApiConfig: {
              ...fxApiConfig,
              provider,
              lastSyncError: errorMessage,
            },
          } as any,
          context: { skipFxCacheInvalidation: true },
          overrideAccess: true,
        })
      } catch {
        // Ignore secondary write error so caller still receives preserved fallback state
      }

      return {
        synced: false,
        base,
        provider,
        rates: preservedRates,
        rateCount: Object.keys(preservedRates).length,
        fetchedAt: preservedFetchedAt,
        error: errorMessage,
      }
    }
  }

  if (!canShareInFlight) {
    return runSync()
  }

  const promise = runSync().finally(() => {
    inFlightSyncs.delete(payload)
  })
  inFlightSyncs.set(payload, promise)
  return promise
}

function buildStaticRatesMap(staticRates: unknown, baseUpper: string): Record<string, number> {
  if (!Array.isArray(staticRates)) return {}
  const rates: Record<string, number> = {}

  for (const row of staticRates) {
    if (!row || typeof row !== 'object') continue
    const rec = row as Record<string, unknown>
    const rawCode = rec['currency']
    if (typeof rawCode !== 'string') continue
    const code = rawCode.trim().toUpperCase()
    if (!code || code === baseUpper || !CURRENCY_MAP[code]) continue
    const numRate = Number(rec['rate'])
    if (!Number.isFinite(numRate) || numRate <= 0) continue
    rates[code] = numRate
  }

  return rates
}

/**
 * Single authoritative exchange rate & conversion policy reader for all Asaas subsystems
 * (`resolvePrice`, checkout validation, `CurrencyMenu`, `<Price>`)
 * per `docs/money-contract.md` §5 and `plan` §13.3.
 */
export async function getActiveRates(
  payload: Payload,
  options: GetActiveRatesOptions = {},
): Promise<ActiveRatesResult> {
  const settings = (await payload.findGlobal({
    slug: 'settings',
    depth: 0,
    overrideAccess: true,
  })) as unknown as Record<string, unknown> | null

  const base = resolveActiveCurrency(settings)
  const mode = resolveConversionMode(settings?.['currencyConversionMode'])
  const roundingMode = resolveRoundingMode(settings?.['roundingMode'])

  // 1. Manual mode: never convert (`rates: {}`)
  if (mode === 'manual') {
    return {
      base,
      rates: {},
      fetchedAt: null,
      isStale: false,
      mode: 'manual',
      spreadPercent: 0,
      roundingMode,
    }
  }

  // 2. Static rates mode: build directly from `settings.staticRates` (`base` excluded)
  if (mode === 'static_rates') {
    const rates = buildStaticRatesMap(settings?.['staticRates'], base)
    return {
      base,
      rates,
      fetchedAt: null,
      isStale: false,
      mode: 'static_rates',
      spreadPercent: 0,
      roundingMode,
    }
  }

  // 3. Live API mode: TTL cache + staleness policy (`cacheTtlHours * FX_STALENESS_MULTIPLIER`)
  const fxApiConfig =
    settings?.['fxApiConfig'] && typeof settings['fxApiConfig'] === 'object'
      ? (settings['fxApiConfig'] as Record<string, unknown>)
      : {}

  const provider = resolveProvider(fxApiConfig['provider'])
  const cacheTtlHours = resolvePositiveNumber(
    fxApiConfig['cacheTtlHours'],
    DEFAULT_FX_CACHE_TTL_HOURS,
  )
  const spreadPercent = resolveNonNegativeNumber(
    fxApiConfig['fxSpreadPercent'],
    DEFAULT_FX_SPREAD_PERCENT,
  )
  const nowDate = options.now ?? new Date()
  const nowMs = nowDate.getTime()

  const persisted = readPersistedLiveRates(fxApiConfig)
  const memCached = liveRateCache.get(payload)

  // Prefer the newest coherent cache snapshot matching the configured provider
  let candidateBase: string | null = persisted.cachedBase
  let candidateRatesRaw: Record<string, unknown> | null = persisted.cachedRates
  let candidateFetchedAt: string | null = persisted.lastFetchedAt
  let candidateFetchedAtMs: number =
    persisted.lastFetchedAt !== null ? Date.parse(persisted.lastFetchedAt) : Number.NaN

  if (
    memCached &&
    memCached.provider === provider &&
    (!Number.isFinite(candidateFetchedAtMs) || memCached.fetchedAtMs >= candidateFetchedAtMs)
  ) {
    candidateBase = memCached.base
    candidateRatesRaw = memCached.rates
    candidateFetchedAt = memCached.fetchedAt
    candidateFetchedAtMs = memCached.fetchedAtMs
  }

  const hasTimestamp = Number.isFinite(candidateFetchedAtMs)
  const ageHours = hasTimestamp ? Math.max(0, (nowMs - candidateFetchedAtMs) / 3_600_000) : Infinity
  const hasRates = candidateRatesRaw !== null && candidateBase !== null
  const isBaseMismatch = hasRates && candidateBase !== base
  const isExpired = !hasRates || !hasTimestamp || isBaseMismatch || ageHours >= cacheTtlHours

  if (isExpired && options.refreshIfExpired !== false) {
    const syncResult = await syncFxRates(payload, {
      fetchImpl: options.fetchImpl,
      now: nowDate,
    })

    if (syncResult.synced) {
      return {
        base: syncResult.base,
        rates: syncResult.rates,
        fetchedAt: syncResult.fetchedAt,
        isStale: false,
        mode: 'live_api',
        spreadPercent,
        roundingMode,
      }
    }
  }

  // Evaluate remaining cached snapshot (either fresh, `refreshIfExpired === false`, or fallback after failed sync)
  if (!hasRates || !hasTimestamp || !candidateRatesRaw || !candidateBase) {
    return {
      base,
      rates: {},
      fetchedAt: null,
      isStale: true,
      mode: 'live_api',
      spreadPercent,
      roundingMode,
    }
  }

  // Staleness hard cutoff (`money-contract.md` §5.5): age > `cacheTtlHours * 3` ⇒ treat as missing!
  if (ageHours > cacheTtlHours * FX_STALENESS_MULTIPLIER) {
    return {
      base,
      rates: {},
      fetchedAt: candidateFetchedAt,
      isStale: true,
      mode: 'live_api',
      spreadPercent,
      roundingMode,
    }
  }

  try {
    const normalizedRates = normalizeProviderRates(candidateRatesRaw, candidateBase, base)
    if (!isBaseMismatch && candidateFetchedAt) {
      liveRateCache.set(payload, {
        base,
        provider,
        rates: normalizedRates,
        fetchedAt: candidateFetchedAt,
        fetchedAtMs: candidateFetchedAtMs,
      })
    }

    return {
      base,
      rates: normalizedRates,
      fetchedAt: candidateFetchedAt,
      isStale: false,
      mode: 'live_api',
      spreadPercent,
      roundingMode,
    }
  } catch {
    return {
      base,
      rates: {},
      fetchedAt: candidateFetchedAt,
      isStale: true,
      mode: 'live_api',
      spreadPercent,
      roundingMode,
    }
  }
}
