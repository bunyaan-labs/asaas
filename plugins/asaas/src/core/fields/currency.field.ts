import type { FieldHook, PayloadRequest, SelectField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { CURRENCY_OPTIONS, resolveStoreEnabledCurrencies } from '../static/currencies'
import { currencyFieldLocales } from './fields.locales'

export const STORE_CURRENCY_FIELD_COMPONENT =
  '@bunyaan/asaas/admin/StoreCurrencySelectField#StoreCurrencySelectField'

export interface CurrencyFieldOptions {
  /** Field name in the collection schema. @default 'currency' */
  name?: string
  /** Field label. Defaults to localized 'Currency' / 'العملة'. */
  label?: any
  /** Whether the field is mandatory. @default false */
  required?: boolean
  /**
   * Default ISO 4217 code.
   * - For `scope: 'all'`: defaults to `'USD'`.
   * - For `scope: string[]`: defaults to `'USD'` if in scope, else `scope[0]`.
   * - For `scope: 'store'`: when omitted, dynamically defaults to `WebsiteSettings.defaultCurrency`.
   */
  defaultValue?: string
  /**
   * Currency options scoping:
   * - `'all'` (default): All 31 ISO 4217 currencies from `CURRENCY_OPTIONS`
   * - `'store'`: Dynamically scoped to currencies enabled in `WebsiteSettings`
   * - `string[]`: Explicit subset of uppercase ISO codes (e.g. `['USD', 'EUR', 'GBP', 'SAR']`)
   */
  scope?: 'all' | 'store' | string[]
  /** Additional field overrides merged into the `SelectField` definition. */
  overrides?: Partial<SelectField>
}

const REQUEST_CACHE_KEY = '__asaasStoreEnabledCurrencies'

function getEnvFallbackCurrency(): string {
  const candidates = [process.env['ASAAS_DEFAULT_CURRENCY'], process.env['DEFAULT_CURRENCY']]
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim().toUpperCase()
    }
  }
  return 'USD'
}

async function loadStoreEnabledCurrenciesForRequest(
  req?: PayloadRequest | null,
): Promise<string[] | null> {
  const payload = req?.payload
  if (!payload || typeof payload.findGlobal !== 'function') {
    return null
  }

  const hasSettingsGlobal = Array.isArray(payload.config?.globals)
    ? payload.config.globals.some((g: { slug?: string }) => g?.slug === 'settings')
    : true

  if (!hasSettingsGlobal) {
    return null
  }

  const ctx = req?.context as Record<string, unknown> | undefined
  if (ctx && Array.isArray(ctx[REQUEST_CACHE_KEY])) {
    return ctx[REQUEST_CACHE_KEY] as string[]
  }

  try {
    const settingsDoc = await payload.findGlobal({
      slug: 'settings' as any,
      depth: 0,
      overrideAccess: true,
    })
    const codes = resolveStoreEnabledCurrencies(settingsDoc, getEnvFallbackCurrency())
    if (ctx) {
      ctx[REQUEST_CACHE_KEY] = codes
    }
    return codes
  } catch {
    return resolveStoreEnabledCurrencies(null, getEnvFallbackCurrency())
  }
}

function normalizeCurrencyInput(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed ? trimmed.toUpperCase() : value
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      typeof item === 'string' && item.trim() ? item.trim().toUpperCase() : item,
    )
  }
  return value
}

export const currencyField = (options: CurrencyFieldOptions = {}): SelectField => {
  const {
    name = 'currency',
    label = currencyFieldLocales.currency,
    required = false,
    defaultValue,
    scope = 'all',
    overrides = {},
  } = options

  let fieldOptions = CURRENCY_OPTIONS
  let resolvedStaticDefault: string | undefined

  if (Array.isArray(scope)) {
    const uppercaseScope = scope.map((s) => s.trim().toUpperCase()).filter(Boolean)
    fieldOptions = CURRENCY_OPTIONS.filter((opt) => uppercaseScope.includes(opt.value))
    if (defaultValue !== undefined) {
      resolvedStaticDefault = defaultValue.trim().toUpperCase()
    } else if (uppercaseScope.includes('USD')) {
      resolvedStaticDefault = 'USD'
    } else {
      resolvedStaticDefault = uppercaseScope[0]
    }
  } else if (scope === 'store') {
    if (defaultValue !== undefined) {
      resolvedStaticDefault = defaultValue.trim().toUpperCase()
    }
  } else {
    resolvedStaticDefault = (defaultValue ?? 'USD').trim().toUpperCase()
  }

  const allowedOptionSet = new Set(fieldOptions.map((o) => o.value))

  const normalizeCurrencyHook: FieldHook = async ({ operation, req, value }) => {
    const normalized = normalizeCurrencyInput(value)
    const isEmpty =
      normalized === undefined ||
      normalized === null ||
      normalized === '' ||
      (Array.isArray(normalized) && normalized.length === 0)

    if (scope === 'store' && isEmpty && operation === 'create' && !overrides.hasMany) {
      const enabled = await loadStoreEnabledCurrenciesForRequest(req)
      if (enabled && enabled.length > 0) {
        return enabled[0]
      }
      return resolvedStaticDefault ?? getEnvFallbackCurrency()
    }

    return normalized
  }

  const defaultField: SelectField = {
    name,
    label,
    type: 'select',
    required,
    ...(resolvedStaticDefault !== undefined ? { defaultValue: resolvedStaticDefault } : {}),
    options: fieldOptions,
    hooks: {
      beforeValidate: [normalizeCurrencyHook],
    },
    admin: {
      description: {
        en: 'Select the currency code (ISO 4217).',
        ar: 'اختر رمز العملة وفق المعيار الدولي (ISO 4217).',
      },
      ...(scope === 'store'
        ? {
            components: {
              Field: STORE_CURRENCY_FIELD_COMPONENT,
            },
          }
        : {}),
    },
  }

  if (scope === 'store') {
    const customValidate = overrides.validate
    defaultField.validate = (async (value: unknown, validateOptions: any) => {
      const isEmpty =
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)

      if (isEmpty) {
        if (required || overrides.required) {
          return 'Currency is required.'
        }
        return customValidate ? customValidate(value as any, validateOptions) : true
      }

      const rawValues = Array.isArray(value) ? value : [value]
      const normalizedValues = rawValues.map((v) =>
        typeof v === 'string' ? v.trim().toUpperCase() : String(v),
      )

      for (const code of normalizedValues) {
        if (!allowedOptionSet.has(code)) {
          return `Invalid ISO 4217 currency code "${code}".`
        }
      }

      const enabledCodes = await loadStoreEnabledCurrenciesForRequest(validateOptions?.req)
      if (enabledCodes && enabledCodes.length > 0) {
        const previousRaw = validateOptions?.previousValue
        const previousSet = new Set<string>(
          (Array.isArray(previousRaw) ? previousRaw : previousRaw ? [previousRaw] : [])
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim().toUpperCase()),
        )

        for (const code of normalizedValues) {
          if (!enabledCodes.includes(code) && !previousSet.has(code)) {
            return `Currency "${code}" is not enabled in Website Settings (enabled: ${enabledCodes.join(', ')}).`
          }
        }
      }

      return customValidate ? customValidate(value as any, validateOptions) : true
    }) as any
  }

  const { validate: _overrideValidate, ...restOverrides } = overrides
  const merged = deepMerge(
    defaultField,
    scope === 'store' ? (restOverrides as Partial<SelectField>) : overrides,
  )

  if (overrides.hooks?.beforeValidate) {
    merged.hooks = {
      ...merged.hooks,
      beforeValidate: [normalizeCurrencyHook, ...overrides.hooks.beforeValidate],
    }
  }

  return merged
}
