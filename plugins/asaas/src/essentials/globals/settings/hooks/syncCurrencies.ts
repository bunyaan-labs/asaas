import { CURRENCY_MAP } from '../../../../core/static/currencies'
import { settingsLocales } from '../config.locales'

/**
 * Normalizes Payload select / multi-select inputs (string[], JSON string, or option objects)
 * into a clean string array.
 */
export function coerceStringArray(value: unknown): string[] {
  const normalizeItem = (item: unknown): string | null => {
    if (typeof item === 'string') {
      const trimmed = item.trim()
      return trimmed.length > 0 ? trimmed : null
    }
    if (item && typeof item === 'object') {
      const anyItem = item as Record<string, unknown>
      const candidate =
        anyItem.value ??
        anyItem.currency ??
        anyItem.code ??
        anyItem.slug ??
        anyItem.label ??
        anyItem.id
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate.trim()
      }
    }
    return null
  }

  if (Array.isArray(value)) {
    return value.map(normalizeItem).filter((v): v is string => Boolean(v))
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return []
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) {
          return parsed.map(normalizeItem).filter((v): v is string => Boolean(v))
        }
      } catch {
        return [trimmed]
      }
    }
    return [trimmed]
  }

  return []
}

function coerceValidUpperCurrencies(value: unknown): string[] {
  const raw = coerceStringArray(value)
  const seen = new Set<string>()
  const result: string[] = []
  for (const code of raw) {
    const upper = code.toUpperCase()
    if (CURRENCY_MAP[upper] && !seen.has(upper)) {
      seen.add(upper)
      result.push(upper)
    }
  }
  return result
}

function normalizeSingleCurrency(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const upper = value.trim().toUpperCase()
  return upper && CURRENCY_MAP[upper] ? upper : null
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function prependAndDeduplicate(lead: string, rest: string[]): string[] {
  const seen = new Set<string>([lead])
  const out = [lead]
  for (const code of rest) {
    if (CURRENCY_MAP[code] && !seen.has(code)) {
      seen.add(code)
      out.push(code)
    }
  }
  return out
}

/**
 * Bidirectionally synchronizes `defaultCurrency` (uppercase), `supportedCurrencies` (uppercase),
 * and legacy `currencies` (lowercase) during `Settings.hooks.beforeValidate`.
 *
 * Precedence on mutation:
 * 1. If `supportedCurrencies` changed relative to `originalDoc` baseline → `supportedCurrencies` wins.
 * 2. Else if `currencies` changed relative to `originalDoc` baseline (legacy API caller) → `currencies` wins.
 * 3. Else prefer non-empty `supportedCurrencies` → `currencies` → `originalDoc` baseline.
 * 4. Resolved `defaultCurrency` always leads both arrays so the store's primary currency is
 *    always enabled and legacy `settings.currencies[0]` callers remain consistent.
 */
export function syncSettingsCurrenciesBeforeValidate(
  data: Record<string, unknown>,
  originalDoc?: Record<string, unknown> | null,
  fallbackDefaultCurrency = 'USD',
): Record<string, unknown> {
  const fallbackUpper = normalizeSingleCurrency(fallbackDefaultCurrency) ?? 'USD'

  const origSupportedUpper = coerceValidUpperCurrencies(originalDoc?.['supportedCurrencies'])
  const origLegacyUpper = coerceValidUpperCurrencies(originalDoc?.['currencies'])
  const origBaselineUpper = origSupportedUpper.length > 0 ? origSupportedUpper : origLegacyUpper

  const hasSupportedInData =
    'supportedCurrencies' in data && data['supportedCurrencies'] !== undefined
  const hasLegacyInData = 'currencies' in data && data['currencies'] !== undefined

  const dataSupportedUpper = hasSupportedInData
    ? coerceValidUpperCurrencies(data['supportedCurrencies'])
    : null
  const dataLegacyUpper = hasLegacyInData ? coerceValidUpperCurrencies(data['currencies']) : null

  const supportedChanged =
    dataSupportedUpper !== null && !arraysEqual(dataSupportedUpper, origBaselineUpper)
  const legacyChanged =
    dataLegacyUpper !== null && !arraysEqual(dataLegacyUpper, origBaselineUpper)

  let chosenUpper: string[]
  if (supportedChanged) {
    chosenUpper = dataSupportedUpper!
  } else if (legacyChanged) {
    chosenUpper = dataLegacyUpper!
  } else if (dataSupportedUpper && dataSupportedUpper.length > 0) {
    chosenUpper = dataSupportedUpper
  } else if (dataLegacyUpper && dataLegacyUpper.length > 0) {
    chosenUpper = dataLegacyUpper
  } else {
    chosenUpper = origBaselineUpper
  }

  const explicitDefault =
    normalizeSingleCurrency(data['defaultCurrency']) ??
    normalizeSingleCurrency(originalDoc?.['defaultCurrency']) ??
    chosenUpper[0] ??
    fallbackUpper

  const finalUpper = prependAndDeduplicate(explicitDefault, chosenUpper)

  data['defaultCurrency'] = explicitDefault
  data['supportedCurrencies'] = finalUpper
  data['currencies'] = finalUpper.map((c) => c.toLowerCase())

  // Normalize any staticRates currency codes to uppercase ISO 4217
  if (Array.isArray(data['staticRates'])) {
    data['staticRates'] = (data['staticRates'] as Array<Record<string, unknown>>).map((row) => {
      if (!row || typeof row !== 'object') return row
      const rawCurr = row['currency']
      if (typeof rawCurr === 'string' && rawCurr.trim()) {
        return { ...row, currency: rawCurr.trim().toUpperCase() }
      }
      return row
    })
  }

  return data
}

/**
 * Hydrates `defaultCurrency`, `supportedCurrencies` (uppercase), and `currencies` (lowercase)
 * on `Settings.hooks.afterRead` so pre-Phase-2 documents in MongoDB immediately expose
 * both fields consistently even before their next save.
 */
export function hydrateSettingsCurrenciesAfterRead(
  doc: Record<string, unknown>,
  fallbackDefaultCurrency = 'USD',
): Record<string, unknown> {
  const fallbackUpper = normalizeSingleCurrency(fallbackDefaultCurrency) ?? 'USD'
  const docSupported = coerceValidUpperCurrencies(doc['supportedCurrencies'])
  const docLegacy = coerceValidUpperCurrencies(doc['currencies'])

  const mergedSource = docSupported.length > 0 ? [...docSupported, ...docLegacy] : docLegacy
  const resolvedDefault =
    normalizeSingleCurrency(doc['defaultCurrency']) ?? mergedSource[0] ?? fallbackUpper

  const finalUpper = prependAndDeduplicate(resolvedDefault, mergedSource)

  doc['defaultCurrency'] = resolvedDefault
  doc['supportedCurrencies'] = finalUpper
  doc['currencies'] = finalUpper.map((c) => c.toLowerCase())

  return doc
}

/**
 * Validates `staticRates` rows to prevent duplicate currency entries.
 */
export function validateStaticRatesRows(
  rows: unknown,
  options?: { req?: { locale?: string | null } },
): true | string {
  if (!Array.isArray(rows) || rows.length === 0) return true

  const seen = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const rawCurr = (row as Record<string, unknown>)['currency']
    if (typeof rawCurr !== 'string' || !rawCurr.trim()) continue
    const upper = rawCurr.trim().toUpperCase()
    if (seen.has(upper)) {
      const locale = options?.req?.locale === 'ar' ? 'ar' : 'en'
      return `${settingsLocales.validationDuplicateStaticRateCurrency[locale]} (${upper})`
    }
    seen.add(upper)
  }

  return true
}
