export type CurrencyPlacement = 'prefix' | 'suffix'

export interface AsaasCurrency {
  code: string
  decimals: number
  /** English label (kept for backward compatibility — prefer `getCurrencyLabel()`). */
  label: string
  /** Arabic label. */
  labelAr: string
  symbol: string
  /**
   * Where the symbol sits relative to the amount.
   * Seeded to match the historical formatter output — see `docs/money-contract.md` §7.
   */
  placement: CurrencyPlacement
  /** Whether a space separates the symbol and the amount. */
  spaceSeparated: boolean
}

/**
 * Full currency definitions compatible with Asaas website settings.
 *
 * ⚠️ Money rules for every currency here are governed by `docs/money-contract.md`:
 * stored amounts are integer smallest units, and symbol placement/decimals come from this registry.
 *
 * NOTE: this list is a **superset** of the currencies that have ever shipped
 * (USD…MXN) plus the additions (DKK, MYR, IDR). No code has been removed, so
 * persisted `settings.currencies` values never become invalid.
 */
export const asaasEcommerceCurrencies: AsaasCurrency[] = [
  { code: 'USD', decimals: 2, label: 'US Dollar', labelAr: 'دولار أمريكي', symbol: '$', placement: 'prefix', spaceSeparated: false },
  { code: 'EUR', decimals: 2, label: 'Euro', labelAr: 'يورو', symbol: '€', placement: 'prefix', spaceSeparated: false },
  { code: 'GBP', decimals: 2, label: 'British Pound', labelAr: 'جنيه إسترليني', symbol: '£', placement: 'prefix', spaceSeparated: false },
  { code: 'SAR', decimals: 2, label: 'Saudi Riyal', labelAr: 'ريال سعودي', symbol: 'ر.س', placement: 'suffix', spaceSeparated: true },
  { code: 'AED', decimals: 2, label: 'UAE Dirham', labelAr: 'درهم إماراتي', symbol: 'د.إ', placement: 'suffix', spaceSeparated: true },
  { code: 'KWD', decimals: 3, label: 'Kuwaiti Dinar', labelAr: 'دينار كويتي', symbol: 'د.ك', placement: 'suffix', spaceSeparated: true },
  { code: 'QAR', decimals: 2, label: 'Qatari Riyal', labelAr: 'ريال قطري', symbol: 'ر.ق', placement: 'suffix', spaceSeparated: true },
  { code: 'BHD', decimals: 3, label: 'Bahraini Dinar', labelAr: 'دينار بحريني', symbol: 'د.ب', placement: 'suffix', spaceSeparated: true },
  { code: 'OMR', decimals: 3, label: 'Omani Rial', labelAr: 'ريال عماني', symbol: 'ر.ع', placement: 'suffix', spaceSeparated: true },
  { code: 'JOD', decimals: 3, label: 'Jordanian Dinar', labelAr: 'دينار أردني', symbol: 'د.أ', placement: 'suffix', spaceSeparated: true },
  { code: 'EGP', decimals: 2, label: 'Egyptian Pound', labelAr: 'جنيه مصري', symbol: 'ج.م', placement: 'suffix', spaceSeparated: true },
  { code: 'CAD', decimals: 2, label: 'Canadian Dollar', labelAr: 'دولار كندي', symbol: 'CA$', placement: 'prefix', spaceSeparated: false },
  { code: 'AUD', decimals: 2, label: 'Australian Dollar', labelAr: 'دولار أسترالي', symbol: 'A$', placement: 'prefix', spaceSeparated: false },
  { code: 'JPY', decimals: 0, label: 'Japanese Yen', labelAr: 'ين ياباني', symbol: '¥', placement: 'prefix', spaceSeparated: false },
  { code: 'TRY', decimals: 2, label: 'Turkish Lira', labelAr: 'ليرة تركية', symbol: '₺', placement: 'prefix', spaceSeparated: false },
  { code: 'CHF', decimals: 2, label: 'Swiss Franc', labelAr: 'فرنك سويسري', symbol: 'CHF', placement: 'prefix', spaceSeparated: false },
  { code: 'CNY', decimals: 2, label: 'Chinese Yuan', labelAr: 'يوان صيني', symbol: '¥', placement: 'prefix', spaceSeparated: false },
  { code: 'SEK', decimals: 2, label: 'Swedish Krona', labelAr: 'كرونة سويدية', symbol: 'kr', placement: 'prefix', spaceSeparated: false },
  { code: 'NZD', decimals: 2, label: 'New Zealand Dollar', labelAr: 'دولار نيوزيلندي', symbol: 'NZ$', placement: 'prefix', spaceSeparated: false },
  { code: 'SGD', decimals: 2, label: 'Singapore Dollar', labelAr: 'دولار سنغافوري', symbol: 'S$', placement: 'prefix', spaceSeparated: false },
  { code: 'HKD', decimals: 2, label: 'Hong Kong Dollar', labelAr: 'دولار هونغ كونغ', symbol: 'HK$', placement: 'prefix', spaceSeparated: false },
  { code: 'NOK', decimals: 2, label: 'Norwegian Krone', labelAr: 'كرونة نرويجية', symbol: 'kr', placement: 'prefix', spaceSeparated: false },
  { code: 'KRW', decimals: 0, label: 'South Korean Won', labelAr: 'وون كوري جنوبي', symbol: '₩', placement: 'prefix', spaceSeparated: false },
  { code: 'INR', decimals: 2, label: 'Indian Rupee', labelAr: 'روبية هندية', symbol: '₹', placement: 'prefix', spaceSeparated: false },
  { code: 'RUB', decimals: 2, label: 'Russian Ruble', labelAr: 'روبل روسي', symbol: '₽', placement: 'prefix', spaceSeparated: false },
  { code: 'ZAR', decimals: 2, label: 'South African Rand', labelAr: 'راند جنوب أفريقي', symbol: 'R', placement: 'prefix', spaceSeparated: false },
  { code: 'BRL', decimals: 2, label: 'Brazilian Real', labelAr: 'ريال برازيلي', symbol: 'R$', placement: 'prefix', spaceSeparated: false },
  { code: 'MXN', decimals: 2, label: 'Mexican Peso', labelAr: 'بيزو مكسيكي', symbol: 'MX$', placement: 'prefix', spaceSeparated: false },
  { code: 'DKK', decimals: 2, label: 'Danish Krone', labelAr: 'كرونة دنماركية', symbol: 'kr', placement: 'prefix', spaceSeparated: false },
  { code: 'MYR', decimals: 2, label: 'Malaysian Ringgit', labelAr: 'رينغيت ماليزي', symbol: 'RM', placement: 'prefix', spaceSeparated: false },
  { code: 'IDR', decimals: 0, label: 'Indonesian Rupiah', labelAr: 'روبية إندونيسية', symbol: 'Rp', placement: 'prefix', spaceSeparated: false },
]

/** Map of uppercase ISO 4217 currency code to its metadata definition. */
export const CURRENCY_MAP: Record<string, AsaasCurrency> = asaasEcommerceCurrencies.reduce(
  (acc, curr) => {
    acc[curr.code.toUpperCase()] = curr
    return acc
  },
  {} as Record<string, AsaasCurrency>,
)

/** Case-insensitive registry lookup. */
export function getCurrencyMeta(code: string | null | undefined): AsaasCurrency | undefined {
  if (!code) return undefined
  return CURRENCY_MAP[code.toUpperCase()]
}

/**
 * Resolves the deduplicated list of store-enabled uppercase ISO 4217 currency codes
 * from a `WebsiteSettings` document (supporting `defaultCurrency`, `supportedCurrencies`,
 * and legacy lowercase `currencies`).
 *
 * Pure and safe for both server hooks and `'use client'` Admin / Storefront components.
 */
export function resolveStoreEnabledCurrencies(
  settings?: unknown,
  fallbackCurrency = 'USD',
): string[] {
  const doc = settings as Record<string, unknown> | null | undefined
  const seen = new Set<string>()
  const result: string[] = []

  const pushIfValid = (raw: unknown) => {
    if (typeof raw !== 'string') return
    const upper = raw.trim().toUpperCase()
    if (!upper || !CURRENCY_MAP[upper] || seen.has(upper)) return
    seen.add(upper)
    result.push(upper)
  }

  // 1. Canonical defaultCurrency always leads when configured
  pushIfValid(doc?.['defaultCurrency'])

  // 2. Canonical supportedCurrencies (uppercase array)
  const supported = doc?.['supportedCurrencies']
  if (Array.isArray(supported)) {
    for (const item of supported) {
      pushIfValid(item)
    }
  }

  // 3. Legacy `currencies` array (lowercase strings or `{ currency: string }` objects)
  const legacy = doc?.['currencies']
  if (Array.isArray(legacy)) {
    for (const item of legacy) {
      if (typeof item === 'string') {
        pushIfValid(item)
      } else if (item && typeof item === 'object') {
        pushIfValid((item as Record<string, unknown>)['currency'])
      }
    }
  }

  // 4. Fallback when settings is empty/unseeded
  if (result.length === 0) {
    pushIfValid(fallbackCurrency)
    if (result.length === 0) {
      result.push('USD')
    }
  }

  return result
}

/**
 * Localized currency label, e.g. `getCurrencyLabel('GBP', 'ar')` → `'جنيه إسترليني'`.
 * Falls back to the code when the currency is unknown.
 */
export function getCurrencyLabel(code: string, locale: 'en' | 'ar' = 'en'): string {
  const meta = getCurrencyMeta(code)
  if (!meta) return code.toUpperCase()
  return locale === 'ar' ? meta.labelAr : meta.label
}

/** `{ en, ar }` labels for Payload fields and options that accept `StaticLabel`. */
export function getCurrencyStaticLabel(code: string): { en: string; ar: string } {
  const meta = getCurrencyMeta(code)
  if (!meta) return { en: code.toUpperCase(), ar: code.toUpperCase() }
  return { en: meta.label, ar: meta.labelAr }
}

/**
 * Select options for fields that store **uppercase** ISO codes
 * (e.g. the new `settings.defaultCurrency`).
 */
export const CURRENCY_OPTIONS: { label: { en: string; ar: string }; value: string }[] =
  asaasEcommerceCurrencies.map((c) => ({
    label: { en: `${c.code} (${c.symbol}) — ${c.label}`, ar: `${c.code} (${c.symbol}) — ${c.labelAr}` },
    value: c.code,
  }))

/**
 * Select options for the legacy `settings.currencies` field, which persists
 * **lowercase** codes. Values are intentionally lowercase for backward
 * compatibility; codes are uppercased on read (`getActiveCurrencyFromPayload`).
 */
export const currencySelectOptions: { label: { en: string; ar: string }; value: string }[] =
  asaasEcommerceCurrencies.map((c) => ({
    label: { en: `${c.code} (${c.symbol}) — ${c.label}`, ar: `${c.code} (${c.symbol}) — ${c.labelAr}` },
    value: c.code.toLowerCase(),
  }))

export const CURRENCY_SYMBOLS: Record<string, string> = asaasEcommerceCurrencies.reduce(
  (acc, curr) => {
    acc[curr.code.toUpperCase()] = curr.symbol
    acc[curr.code.toLowerCase()] = curr.symbol
    return acc
  },
  {} as Record<string, string>,
)

export const CURRENCY_DECIMALS: Record<string, number> = asaasEcommerceCurrencies.reduce(
  (acc, curr) => {
    acc[curr.code.toUpperCase()] = curr.decimals ?? 2
    acc[curr.code.toLowerCase()] = curr.decimals ?? 2
    return acc
  },
  {} as Record<string, number>,
)
