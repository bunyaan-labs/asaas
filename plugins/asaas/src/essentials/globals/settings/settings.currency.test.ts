import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Field } from 'payload'
import { buildSettingsGlobal } from './config'
import { settingsLocales } from './config.locales'
import { decryptSettingsFields, encryptSettingsFields } from './hooks/encryptFields'
import {
  hydrateSettingsCurrenciesAfterRead,
  syncSettingsCurrenciesBeforeValidate,
  validateStaticRatesRows,
} from './hooks/syncCurrencies'
import { sanitizeAppSettings } from './sanitizeAppSettings'

function flattenNamedFields(fields: Field[]): Record<string, any> {
  const out: Record<string, any> = {}
  const walk = (list: Field[], prefix = '') => {
    for (const f of list) {
      if ('name' in f && f.name) {
        const key = prefix ? `${prefix}.${f.name}` : f.name
        out[key] = f
        if ('fields' in f && Array.isArray(f.fields)) {
          walk(f.fields, f.type === 'group' || f.type === 'array' ? key : prefix)
        }
      } else if (f.type === 'tabs' && Array.isArray(f.tabs)) {
        for (const tab of f.tabs) {
          walk(tab.fields, 'name' in tab && tab.name ? tab.name : prefix)
        }
      } else if ('fields' in f && Array.isArray(f.fields)) {
        walk(f.fields, prefix)
      }
    }
  }
  walk(fields)
  return out
}

function expectBilingualLabel(label: any) {
  expect(label).toBeTruthy()
  expect(typeof label.en).toBe('string')
  expect(label.en.trim().length).toBeGreaterThan(0)
  expect(typeof label.ar).toBe('string')
  expect(label.ar.trim().length).toBeGreaterThan(0)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('WebsiteSettings Phase 2 schema & bilingual locales', () => {
  it('registers all multi-currency & FX configuration fields with bilingual en/ar labels', () => {
    const globalConfig = buildSettingsGlobal()
    const byPath = flattenNamedFields(globalConfig.fields)

    const requiredPaths = [
      'defaultCountry',
      'timezone',
      'defaultCurrency',
      'supportedCurrencies',
      'currencies',
      'currencyConversionMode',
      'staticRates',
      'staticRates.currency',
      'staticRates.rate',
      'fxApiConfig',
      'fxApiConfig.provider',
      'fxApiConfig.apiKey',
      'fxApiConfig.customEndpoint',
      'fxApiConfig.fxSpreadPercent',
      'fxApiConfig.cacheTtlHours',
      'fxApiConfig.lastFetchedAt',
      'fxApiConfig.rateCount',
      'fxApiConfig.lastSyncError',
      'roundingMode',
    ]

    for (const path of requiredPaths) {
      expect(byPath[path], `Expected settings field "${path}" to exist`).toBeDefined()
      expectBilingualLabel(byPath[path].label)
    }

    // Legacy `currencies` field stays on schema for DB/API compatibility, hidden from Admin UI
    expect(byPath['currencies'].admin?.hidden).toBe(true)

    // Verify all select options carry bilingual { en, ar } labels
    for (const selectPath of [
      'currencyConversionMode',
      'fxApiConfig.provider',
      'roundingMode',
    ]) {
      const opts = byPath[selectPath].options as Array<{ label: any; value: string }>
      expect(opts.length).toBeGreaterThan(0)
      for (const opt of opts) {
        expectBilingualLabel(opt.label)
      }
    }

    // Verify roundingMode covers all 5 money-contract §6 modes and documents markup semantics
    const roundingValues = (byPath['roundingMode'].options as Array<{ value: string }>).map(
      (o) => o.value,
    )
    expect(roundingValues).toEqual([
      'none',
      'nearestUnit',
      'roundTo99',
      'roundTo95',
      'nearestInteger',
    ])
    expect(settingsLocales.descriptionRoundingMode.en).toContain('one-way markup')
  })

  it('configures defaultCountry, timezone, and currency defaults (UK, London, GBP, no extra currencies)', () => {
    const globalConfig = buildSettingsGlobal()
    const byPath = flattenNamedFields(globalConfig.fields)

    // defaultCountry
    expect(byPath['defaultCountry']).toBeDefined()
    expect(byPath['defaultCountry'].type).toBe('select')
    expect(byPath['defaultCountry'].defaultValue).toBe('united_kingdom')
    expectBilingualLabel(byPath['defaultCountry'].label)

    // timezone
    expect(byPath['timezone']).toBeDefined()
    expect(byPath['timezone'].type).toBe('select')
    expect(byPath['timezone'].defaultValue).toBe('Europe/London')
    expectBilingualLabel(byPath['timezone'].label)
    const tzOptions = byPath['timezone'].options as Array<{ label: string; value: string }>
    expect(tzOptions.length).toBeGreaterThan(100)
    expect(tzOptions.some((o) => o.value === 'Europe/London')).toBe(true)

    // defaultCurrency & supportedCurrencies
    expect(byPath['defaultCurrency'].defaultValue).toBe('GBP')
    expect(byPath['supportedCurrencies'].defaultValue).toEqual(['GBP'])
    expect(byPath['currencies'].defaultValue).toEqual(['gbp'])
  })

  it('protects fxApiConfig.apiKey and lastSyncError with admin-only field access', async () => {
    const globalConfig = buildSettingsGlobal()
    const byPath = flattenNamedFields(globalConfig.fields)
    const apiKeyField = byPath['fxApiConfig.apiKey']

    expect(await apiKeyField.access.read({ req: { user: null } } as any)).toBe(false)
    expect(
      await apiKeyField.access.read({ req: { user: { id: '1', role: 'member' } } } as any),
    ).toBe(false)
    expect(
      await apiKeyField.access.read({ req: { user: { id: '2', role: 'editor' } } } as any),
    ).toBe(false)
    expect(
      await apiKeyField.access.read({ req: { user: { id: '3', role: 'admin' } } } as any),
    ).toBe(true)
    expect(
      await apiKeyField.access.update({ req: { user: { id: '2', role: 'editor' } } } as any),
    ).toBe(false)
    expect(
      await apiKeyField.access.update({ req: { user: { id: '3', role: 'admin' } } } as any),
    ).toBe(true)
  })
})

describe('WebsiteSettings bidirectional currency sync & encryption hooks', () => {
  it('syncs Admin UI edits on supportedCurrencies to lowercase currencies (even when stale currencies is submitted)', () => {
    const originalDoc = {
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR'],
      currencies: ['usd', 'eur'],
    }
    const submittedForm = {
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR', 'SAR', 'KWD'],
      currencies: ['usd', 'eur'], // stale hidden form state
    }

    const synced = syncSettingsCurrenciesBeforeValidate(submittedForm, originalDoc, 'USD')
    expect(synced.defaultCurrency).toBe('USD')
    expect(synced.supportedCurrencies).toEqual(['USD', 'EUR', 'SAR', 'KWD'])
    expect(synced.currencies).toEqual(['usd', 'eur', 'sar', 'kwd'])
  })

  it('syncs Admin UI removals on supportedCurrencies cleanly and always keeps defaultCurrency first', () => {
    const originalDoc = {
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'USD', 'EUR'],
      currencies: ['gbp', 'usd', 'eur'],
    }
    const submittedForm = {
      defaultCurrency: 'GBP',
      supportedCurrencies: ['EUR'], // admin removed USD and omitted GBP
      currencies: ['gbp', 'usd', 'eur'],
    }

    const synced = syncSettingsCurrenciesBeforeValidate(submittedForm, originalDoc, 'USD')
    expect(synced.supportedCurrencies).toEqual(['GBP', 'EUR'])
    expect(synced.currencies).toEqual(['gbp', 'eur'])
  })

  it('syncs legacy programmatic updates on currencies to uppercase supportedCurrencies', () => {
    const originalDoc = {
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR'],
      currencies: ['usd', 'eur'],
    }
    const legacyPatch = {
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR'], // merged from originalDoc by Payload before beforeValidate
      currencies: ['usd', 'jod', 'aed'],
    }

    const synced = syncSettingsCurrenciesBeforeValidate(legacyPatch, originalDoc, 'USD')
    expect(synced.supportedCurrencies).toEqual(['USD', 'JOD', 'AED'])
    expect(synced.currencies).toEqual(['usd', 'jod', 'aed'])
  })

  it('hydrates pre-Phase-2 MongoDB documents on afterRead', () => {
    const rawLegacyDoc = {
      currencies: ['sar', 'usd', 'eur'],
    }

    const hydrated = hydrateSettingsCurrenciesAfterRead(rawLegacyDoc, 'USD')
    expect(hydrated.defaultCurrency).toBe('SAR')
    expect(hydrated.supportedCurrencies).toEqual(['SAR', 'USD', 'EUR'])
    expect(hydrated.currencies).toEqual(['sar', 'usd', 'eur'])
  })

  it('validates staticRates against duplicate target currencies in en and ar', () => {
    expect(
      validateStaticRatesRows([
        { currency: 'USD', rate: 1.31 },
        { currency: 'SAR', rate: 4.91 },
      ]),
    ).toBe(true)

    const enErr = validateStaticRatesRows(
      [
        { currency: 'USD', rate: 1.31 },
        { currency: 'usd', rate: 1.32 },
      ],
      { req: { locale: 'en' } },
    )
    expect(String(enErr)).toContain('Duplicate')
    expect(String(enErr)).toContain('(USD)')

    const arErr = validateStaticRatesRows(
      [
        { currency: 'SAR', rate: 3.75 },
        { currency: 'SAR', rate: 3.76 },
      ],
      { req: { locale: 'ar' } },
    )
    expect(String(arErr)).toContain('تكرار')
    expect(String(arErr)).toContain('(SAR)')
  })

  it('encrypts and decrypts fxApiConfig.apiKey at rest when FIELD_ENCRYPTION_KEY is set', () => {
    vi.stubEnv(
      'FIELD_ENCRYPTION_KEY',
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    )

    const data: Record<string, any> = {
      fxApiConfig: {
        provider: 'open_exchange_rates',
        apiKey: 'oxr_live_super_secret_key_123',
      },
    }

    const encrypted = encryptSettingsFields({ data } as any)
    expect(encrypted.fxApiConfig.apiKey).toMatch(/^enc:/)
    expect(encrypted.fxApiConfig.apiKey).not.toContain('oxr_live_super_secret_key_123')

    const decrypted = decryptSettingsFields({ doc: encrypted } as any)
    expect(decrypted.fxApiConfig.apiKey).toBe('oxr_live_super_secret_key_123')
  })

  it('exposes safe currency settings in PublicAppSettings while stripping fxApiConfig secrets', () => {
    const publicSettings = sanitizeAppSettings({
      id: 'settings_1',
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP', 'USD', 'SAR'],
      currencies: ['gbp', 'usd', 'sar'],
      currencyConversionMode: 'live_api',
      roundingMode: 'nearestUnit',
      fxApiConfig: {
        provider: 'exchange_rate_api',
        apiKey: 'SECRET_FX_KEY_DO_NOT_LEAK',
        customEndpoint: 'https://internal.fx.local/rates/{BASE}',
        fxSpreadPercent: 1.5,
        cacheTtlHours: 4,
        lastFetchedAt: '2026-10-28T12:00:00.000Z',
        rateCount: 30,
        lastSyncError: 'Internal stack trace',
        cachedRates: { USD: 1.31 },
      },
    } as any)

    expect(publicSettings.defaultCurrency).toBe('GBP')
    expect(publicSettings.supportedCurrencies).toEqual(['GBP', 'USD', 'SAR'])
    expect(publicSettings.currencies).toEqual(['gbp', 'usd', 'sar'])
    expect(publicSettings.currencyConversionMode).toBe('live_api')
    expect(publicSettings.roundingMode).toBe('nearestUnit')
    expect(publicSettings.fxApiConfig).toEqual({
      provider: 'exchange_rate_api',
      fxSpreadPercent: 1.5,
      cacheTtlHours: 4,
      lastFetchedAt: '2026-10-28T12:00:00.000Z',
      rateCount: 30,
    })
    expect((publicSettings.fxApiConfig as any).apiKey).toBeUndefined()
    expect((publicSettings.fxApiConfig as any).customEndpoint).toBeUndefined()
    expect((publicSettings.fxApiConfig as any).lastSyncError).toBeUndefined()
    expect((publicSettings.fxApiConfig as any).cachedRates).toBeUndefined()
  })
})

