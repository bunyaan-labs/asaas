import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import {
  clearFxRateCache,
  fetchProviderRates,
  FX_STALENESS_MULTIPLIER,
  getActiveRates,
  normalizeProviderRates,
  syncFxRates,
} from './fxSync.service'
import { buildFxSyncTask, FX_SYNC_DEFAULT_CRON, FX_SYNC_DEFAULT_QUEUE, FX_SYNC_TASK_SLUG } from './fxSyncTask'

function createMockPayload(initialSettings: Record<string, unknown>) {
  let state: Record<string, unknown> = structuredClone(initialSettings)
  const updateCalls: Record<string, unknown>[] = []

  const payload = {
    findGlobal: vi.fn(async ({ slug }: { slug: string }) => {
      if (slug !== 'settings') return null
      return structuredClone(state)
    }),
    updateGlobal: vi.fn(async ({ slug, data }: { slug: string; data: Record<string, unknown> }) => {
      if (slug === 'settings') {
        state = {
          ...state,
          ...data,
          fxApiConfig: {
            ...((state['fxApiConfig'] as Record<string, unknown>) || {}),
            ...((data['fxApiConfig'] as Record<string, unknown>) || {}),
          },
        }
        updateCalls.push(structuredClone(data))
      }
      return structuredClone(state)
    }),
    logger: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
    },
  } as unknown as Payload

  return {
    payload,
    getState: () => state,
    setState: (next: Record<string, unknown>) => {
      state = structuredClone(next)
    },
    updateCalls,
  }
}

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('fxSync.service — money-contract.md §5 & plan §13.2–§13.3', () => {
  describe('1. normalizeProviderRates (§5.1, §5.2, §5.4)', () => {
    it('keeps registry currencies, excludes base currency, and strips non-registry or invalid values', () => {
      const rates = normalizeProviderRates(
        {
          GBP: 1,
          usd: 1.31,
          EUR: 1.18,
          SAR: 4.91,
          BTC: 0.000019, // not in Asaas registry
          ZERO: 0,
          TRY: -2,
        },
        'GBP',
        'GBP',
      )

      expect(rates['GBP']).toBeUndefined()
      expect(rates['BTC']).toBeUndefined()
      expect(rates['TRY']).toBeUndefined()
      expect(rates).toEqual({
        USD: 1.31,
        EUR: 1.18,
        SAR: 4.91,
      })
    })

    it('normalizes USD-based provider responses to a non-USD configured base currency (e.g. GBP, SAR)', () => {
      // 1 USD = 0.80 GBP, 1 USD = 3.75 SAR, 1 USD = 150 JPY
      // Therefore for base GBP: 1 GBP = 1.25 USD, 1 GBP = 4.6875 SAR, 1 GBP = 187.5 JPY
      const rates = normalizeProviderRates(
        {
          USD: 1,
          GBP: 0.8,
          SAR: 3.75,
          JPY: 150,
        },
        'USD',
        'GBP',
      )

      expect(rates['GBP']).toBeUndefined()
      expect(rates['USD']).toBeCloseTo(1.25, 8)
      expect(rates['SAR']).toBeCloseTo(4.6875, 8)
      expect(rates['JPY']).toBeCloseTo(187.5, 8)
    })

    it('rejects foreign-base payloads when the configured base currency is missing from the payload', () => {
      // Frankfurter (ECB) does not list SAR
      expect(() =>
        normalizeProviderRates(
          {
            USD: 1.08,
            GBP: 0.85,
          },
          'EUR',
          'SAR',
        ),
      ).toThrow(/does not contain a valid positive rate for configured base currency SAR/i)
    })
  })

  describe('2. Provider HTTP adapters (frankfurter, open_exchange_rates, exchange_rate_api, custom)', () => {
    it('fetches from Frankfurter and scales when amount !== 1', async () => {
      const fetchMock = vi.fn(async (url: string | URL | Request) => {
        expect(String(url)).toBe('https://api.frankfurter.dev/v1/latest?base=GBP')
        return mockJsonResponse({
          amount: 10,
          base: 'GBP',
          rates: { USD: 13.1, EUR: 11.8 },
        })
      }) as unknown as typeof fetch

      const rates = await fetchProviderRates({
        provider: 'frankfurter',
        baseCurrency: 'GBP',
        fetchImpl: fetchMock,
      })

      expect(rates['USD']).toBeCloseTo(1.31, 6)
      expect(rates['EUR']).toBeCloseTo(1.18, 6)
    })

    it('fetches USD-based payload from Open Exchange Rates and normalizes to SAR', async () => {
      const fetchMock = vi.fn(async (url: string | URL | Request) => {
        expect(String(url)).toBe('https://openexchangerates.org/api/latest.json?app_id=oxr_test_key')
        return mockJsonResponse({
          base: 'USD',
          rates: {
            SAR: 3.75,
            AED: 3.6725,
            KWD: 0.3075,
          },
        })
      }) as unknown as typeof fetch

      const rates = await fetchProviderRates({
        provider: 'open_exchange_rates',
        baseCurrency: 'SAR',
        apiKey: 'oxr_test_key',
        fetchImpl: fetchMock,
      })

      expect(rates['SAR']).toBeUndefined()
      expect(rates['USD']).toBeCloseTo(1 / 3.75, 8)
      expect(rates['AED']).toBeCloseTo(3.6725 / 3.75, 8)
      expect(rates['KWD']).toBeCloseTo(0.3075 / 3.75, 8)
    })

    it('fetches from ExchangeRate-API and rejects provider error envelopes', async () => {
      const okFetch = vi.fn(async (url: string | URL | Request) => {
        expect(String(url)).toBe('https://v6.exchangerate-api.com/v6/era_key/latest/USD')
        return mockJsonResponse({
          result: 'success',
          base_code: 'USD',
          conversion_rates: { USD: 1, GBP: 0.78, SAR: 3.75 },
        })
      }) as unknown as typeof fetch

      const rates = await fetchProviderRates({
        provider: 'exchange_rate_api',
        baseCurrency: 'USD',
        apiKey: 'era_key',
        fetchImpl: okFetch,
      })
      expect(rates).toEqual({ GBP: 0.78, SAR: 3.75 })

      const errFetch = vi.fn(async () =>
        mockJsonResponse({ result: 'error', 'error-type': 'invalid-key' }),
      ) as unknown as typeof fetch

      await expect(
        fetchProviderRates({
          provider: 'exchange_rate_api',
          baseCurrency: 'USD',
          apiKey: 'bad_key',
          fetchImpl: errFetch,
        }),
      ).rejects.toThrow(/invalid-key/)
    })

    it('substitutes {BASE} and attaches Bearer token for custom endpoints while blocking non-http protocols', async () => {
      let capturedAuth = ''
      const customFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        expect(String(url)).toBe('https://fx.internal.example/rates/GBP')
        capturedAuth = (init?.headers as Record<string, string>)?.['Authorization'] || ''
        return mockJsonResponse({
          data: { base: 'GBP', rates: { USD: 1.29 } },
        })
      }) as unknown as typeof fetch

      const rates = await fetchProviderRates({
        provider: 'custom',
        baseCurrency: 'GBP',
        apiKey: 'secret_token',
        customEndpoint: 'https://fx.internal.example/rates/{BASE}',
        fetchImpl: customFetch,
      })
      expect(capturedAuth).toBe('Bearer secret_token')
      expect(rates).toEqual({ USD: 1.29 })

      await expect(
        fetchProviderRates({
          provider: 'custom',
          baseCurrency: 'GBP',
          customEndpoint: 'file:///etc/passwd',
          fetchImpl: customFetch,
        }),
      ).rejects.toThrow(/http: or https:/)
    })
  })

  describe('3. getActiveRates, TTL caching, failure preservation & 3× staleness cutoff', () => {
    it('returns empty rates in manual mode', async () => {
      const { payload } = createMockPayload({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'manual',
        staticRates: [{ currency: 'USD', rate: 1.3 }],
      })

      const active = await getActiveRates(payload)
      expect(active).toEqual({
        base: 'GBP',
        rates: {},
        fetchedAt: null,
        isStale: false,
        mode: 'manual',
        spreadPercent: 0,
        roundingMode: 'roundTo99',
      })
    })

    it('builds uppercase rate map excluding base in static_rates mode', async () => {
      const { payload } = createMockPayload({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'static_rates',
        roundingMode: 'nearestUnit',
        staticRates: [
          { currency: 'usd', rate: 1.31 },
          { currency: 'GBP', rate: 1.0 }, // base excluded
          { currency: 'SAR', rate: 4.91 },
          { currency: 'EUR', rate: 0 }, // invalid excluded
        ],
      })

      const active = await getActiveRates(payload)
      expect(active).toEqual({
        base: 'GBP',
        rates: { USD: 1.31, SAR: 4.91 },
        fetchedAt: null,
        isStale: false,
        mode: 'static_rates',
        spreadPercent: 0,
        roundingMode: 'nearestUnit',
      })
    })

    it('serves fresh live_api rates without upstream fetch and refreshes automatically once TTL expires', async () => {
      const t0 = new Date('2026-10-28T10:00:00.000Z')
      const { payload, getState } = createMockPayload({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'live_api',
        roundingMode: 'roundTo99',
        fxApiConfig: {
          provider: 'frankfurter',
          fxSpreadPercent: 2.5,
          cacheTtlHours: 6,
          cachedBaseCurrency: 'GBP',
          cachedRates: { USD: 1.28, EUR: 1.16 },
          lastFetchedAt: t0.toISOString(),
          rateCount: 2,
        },
      })

      const fetchSpy = vi.fn(async () =>
        mockJsonResponse({
          base: 'GBP',
          rates: { USD: 1.32, EUR: 1.2 },
        }),
      ) as unknown as typeof fetch

      // Within 6h TTL (t0 + 3h): zero HTTP calls
      const fresh = await getActiveRates(payload, {
        fetchImpl: fetchSpy,
        now: new Date(t0.getTime() + 3 * 3_600_000),
      })
      expect(fetchSpy).not.toHaveBeenCalled()
      expect(fresh.rates).toEqual({ USD: 1.28, EUR: 1.16 })
      expect(fresh.isStale).toBe(false)
      expect(fresh.spreadPercent).toBe(2.5)

      // Past 6h TTL (t0 + 7h): refreshes from provider and persists new snapshot
      const tRefresh = new Date(t0.getTime() + 7 * 3_600_000)
      const refreshed = await getActiveRates(payload, {
        fetchImpl: fetchSpy,
        now: tRefresh,
      })
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(refreshed.rates).toEqual({ USD: 1.32, EUR: 1.2 })
      expect(refreshed.fetchedAt).toBe(tRefresh.toISOString())
      expect(refreshed.isStale).toBe(false)

      const persistedFx = getState()['fxApiConfig'] as Record<string, unknown>
      expect(persistedFx['rateCount']).toBe(2)
      expect(persistedFx['lastSyncError']).toBeNull()
    })

    it('preserves last-known-good rates on failed refresh within 3× TTL, and marks missing/stale beyond 3× TTL (§5.5)', async () => {
      expect(FX_STALENESS_MULTIPLIER).toBe(3)

      const t0 = new Date('2026-10-28T00:00:00.000Z')
      const { payload, getState } = createMockPayload({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'live_api',
        fxApiConfig: {
          provider: 'frankfurter',
          cacheTtlHours: 6,
          fxSpreadPercent: 2.0,
          cachedBaseCurrency: 'GBP',
          cachedRates: { USD: 1.3, SAR: 4.88 },
          lastFetchedAt: t0.toISOString(),
          rateCount: 2,
        },
      })

      const failingFetch = vi.fn(async () =>
        mockJsonResponse({ error: true, message: 'upstream gateway timeout' }, 503),
      ) as unknown as typeof fetch

      // 1. At t0 + 10h (expired > 6h, but <= 18h = 3 * 6h):
      // Refresh fails, last-known-good rates MUST be preserved & served!
      const withinGrace = await getActiveRates(payload, {
        fetchImpl: failingFetch,
        now: new Date(t0.getTime() + 10 * 3_600_000),
      })
      expect(failingFetch).toHaveBeenCalledTimes(1)
      expect(withinGrace.isStale).toBe(false)
      expect(withinGrace.rates).toEqual({ USD: 1.3, SAR: 4.88 })

      const savedAfterFail = getState()['fxApiConfig'] as Record<string, unknown>
      expect(savedAfterFail['cachedRates']).toEqual({ USD: 1.3, SAR: 4.88 })
      expect(savedAfterFail['lastFetchedAt']).toBe(t0.toISOString())
      expect(String(savedAfterFail['lastSyncError'])).toMatch(/HTTP 503/)

      // 2. At t0 + 19h (> 18h = 3 * 6h):
      // Refresh fails again AND age exceeds `cacheTtlHours * 3` ⇒ MUST treat as missing (`rates: {}, isStale: true`)!
      const beyondStaleCutoff = await getActiveRates(payload, {
        fetchImpl: failingFetch,
        now: new Date(t0.getTime() + 19 * 3_600_000),
      })
      expect(beyondStaleCutoff.isStale).toBe(true)
      expect(beyondStaleCutoff.rates).toEqual({})
      expect(beyondStaleCutoff.fetchedAt).toBe(t0.toISOString())
    })

    it('isolates in-process FX cache per Payload instance (no cross-tenant leakage)', async () => {
      const tenantA = createMockPayload({
        defaultCurrency: 'GBP',
        currencyConversionMode: 'live_api',
        fxApiConfig: { provider: 'frankfurter', cacheTtlHours: 6 },
      })
      const tenantB = createMockPayload({
        defaultCurrency: 'USD',
        currencyConversionMode: 'live_api',
        fxApiConfig: { provider: 'frankfurter', cacheTtlHours: 6 },
      })

      await syncFxRates(tenantA.payload, {
        fetchImpl: (async () =>
          mockJsonResponse({ base: 'GBP', rates: { USD: 1.31 } })) as unknown as typeof fetch,
      })
      await syncFxRates(tenantB.payload, {
        fetchImpl: (async () =>
          mockJsonResponse({ base: 'USD', rates: { SAR: 3.75 } })) as unknown as typeof fetch,
      })

      const ratesA = await getActiveRates(tenantA.payload, { refreshIfExpired: false })
      const ratesB = await getActiveRates(tenantB.payload, { refreshIfExpired: false })

      expect(ratesA.base).toBe('GBP')
      expect(ratesA.rates).toEqual({ USD: 1.31 })
      expect(ratesB.base).toBe('USD')
      expect(ratesB.rates).toEqual({ SAR: 3.75 })

      clearFxRateCache(tenantA.payload)
    })
  })

  describe('4. Payload Jobs Queue task (asaas:fx-sync)', () => {
    it('builds hourly asaas:fx-sync task with valid interfaceName and skips when mode !== live_api', async () => {
      const task = buildFxSyncTask()
      expect(task.slug).toBe(FX_SYNC_TASK_SLUG)
      expect(task.interfaceName).toBe('TaskAsaasFxSync')
      expect(task.schedule).toEqual([
        { cron: FX_SYNC_DEFAULT_CRON, queue: FX_SYNC_DEFAULT_QUEUE },
      ])

      const { payload } = createMockPayload({
        defaultCurrency: 'USD',
        currencyConversionMode: 'manual',
      })

      const handler = task.handler as (args: any) => Promise<any>
      const skippedRes = await handler({
        input: { force: false },
        req: { payload },
      })
      expect(skippedRes.output.skipped).toBe(true)
      expect(skippedRes.output.synced).toBe(false)
    })
  })
})

