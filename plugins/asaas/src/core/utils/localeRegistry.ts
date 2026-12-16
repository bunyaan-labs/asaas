/**
 * Unified Locale & Language Registry for Asaas and downstream plugins.
 *
 * Supports registering and querying locales across both server and client environments.
 */

export interface LocaleConfig {
  /** ISO-639 language code or BCP-47 language tag (e.g. 'en', 'ar', 'fr', 'de', 'es', 'zh-CN') */
  code: string
  /** Human-readable label (e.g. 'English', 'Français') or localized label map */
  label: string | Record<string, string>
  /** Whether the text direction is Right-to-Left. Auto-detected if omitted. */
  rtl?: boolean
  /** Optional fallback locale code for this locale */
  fallbackLocale?: string
}

/** Built-in base locales supported by the Asaas core */
export const DEFAULT_LOCALES: LocaleConfig[] = [
  { code: 'en', label: 'English', rtl: false },
  { code: 'ar', label: 'العربية', rtl: true },
]

/** Comprehensive set of known Right-to-Left (RTL) language codes */
export const RTL_LOCALES = new Set([
  'ar', // Arabic
  'fa', // Persian (Farsi)
  'he', // Hebrew
  'ur', // Urdu
  'arc', // Aramaic
  'dv', // Divehi
  'ps', // Pashto
  'ku', // Kurdish (Sorani)
  'ug', // Uyghur
  'syr', // Syriac
  'yi', // Yiddish
])

/** Common language display names for auto-labeling */
const KNOWN_LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ar: 'العربية',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  it: 'Italiano',
  pt: 'Português',
  tr: 'Türkçe',
  ru: 'Русский',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  nl: 'Nederlands',
  pl: 'Polski',
  hi: 'हिन्दी',
  ur: 'اردو',
  fa: 'فارسی',
  he: 'עבריت',
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  el: 'Ελληνικά',
  sv: 'Svenska',
  da: 'Dansk',
  fi: 'Suomi',
  no: 'Norsk',
}

/**
 * In-memory map of registered locales (code -> LocaleConfig).
 * Initialized with DEFAULT_LOCALES.
 */
const activeLocalesMap = new Map<string, LocaleConfig>()

for (const loc of DEFAULT_LOCALES) {
  activeLocalesMap.set(loc.code.toLowerCase(), loc)
}

/**
 * Check whether a locale code or tag is Right-to-Left (RTL).
 */
export function isRtlLocale(locale?: string | null): boolean {
  if (!locale) return false
  const cleanCode = locale.trim().toLowerCase().split(/[-_]/)[0]
  const registered =
    activeLocalesMap.get(cleanCode) || activeLocalesMap.get(locale.trim().toLowerCase())
  if (registered && typeof registered.rtl === 'boolean') {
    return registered.rtl
  }
  return RTL_LOCALES.has(cleanCode)
}

/**
 * Normalize a locale input into a full LocaleConfig object.
 */
export function normalizeLocaleConfig(input: string | LocaleConfig): LocaleConfig {
  if (typeof input === 'string') {
    const code = input.trim().toLowerCase()
    const baseCode = code.split(/[-_]/)[0]
    let label = KNOWN_LANGUAGE_NAMES[code] || KNOWN_LANGUAGE_NAMES[baseCode]

    if (!label && typeof Intl !== 'undefined' && typeof Intl.DisplayNames !== 'undefined') {
      try {
        const displayNames = new Intl.DisplayNames([code], { type: 'language' })
        label = displayNames.of(code) || code.toUpperCase()
      } catch {
        label = code.toUpperCase()
      }
    }

    return {
      code,
      label: label || code.toUpperCase(),
      rtl: isRtlLocale(code),
    }
  }

  const code = input.code.trim().toLowerCase()
  const baseCode = code.split(/[-_]/)[0]
  const rtl = typeof input.rtl === 'boolean' ? input.rtl : isRtlLocale(code)
  let label = input.label

  if (!label) {
    label = KNOWN_LANGUAGE_NAMES[code] || KNOWN_LANGUAGE_NAMES[baseCode] || code.toUpperCase()
  }

  return {
    ...input,
    code,
    label,
    rtl,
  }
}

/**
 * Register one or more locales into the Asaas Locale Registry.
 *
 * Developers in downstream apps can call this to extend the platform
 * with additional languages at runtime or during initialization.
 *
 * @example
 * ```ts
 * registerLocales([
 *   { code: 'fr', label: 'Français', rtl: false },
 *   { code: 'de', label: 'Deutsch', rtl: false },
 * ])
 * ```
 */
export function registerLocales(locales: (string | LocaleConfig)[]): LocaleConfig[] {
  for (const item of locales) {
    if (!item) continue
    const config = normalizeLocaleConfig(item)
    activeLocalesMap.set(config.code, config)
  }
  return getSupportedLocales()
}

/**
 * Get all currently registered locales.
 */
export function getSupportedLocales(): LocaleConfig[] {
  return Array.from(activeLocalesMap.values())
}

/**
 * Developer-registered custom locale aliases (e.g. 'en-US' -> 'en', 'fa-IR' -> 'fa').
 * Populated by `registerLocaleAliases()`.
 */
const customAliasesMap = new Map<string, string>()

/**
 * Register custom locale aliases so that variant tags resolve to their base codes.
 * E.g., `registerLocaleAliases({ 'en-US': 'en', 'fa-IR': 'fa' })` causes
 * `normalizeToLocaleCode('fa-IR')` to return `'fa'`.
 *
 * @example
 * ```ts
 * registerLocaleAliases({ 'en-US': 'en', 'pt-BR': 'pt', 'fa-IR': 'fa' })
 * ```
 */
export function registerLocaleAliases(aliases: Record<string, string>): void {
  for (const [from, to] of Object.entries(aliases)) {
    customAliasesMap.set(from.trim().toLowerCase(), to.trim().toLowerCase())
  }
}

/** Common aliases and translations mapping language names in English to ISO codes */
const LANGUAGE_ALIASES: Record<string, string> = {
  english: 'en',
  arabic: 'ar',
  french: 'fr',
  german: 'de',
  spanish: 'es',
  italian: 'it',
  portuguese: 'pt',
  turkish: 'tr',
  russian: 'ru',
  chinese: 'zh',
  japanese: 'ja',
  korean: 'ko',
  dutch: 'nl',
  polish: 'pl',
  hindi: 'hi',
  urdu: 'ur',
  persian: 'fa',
  farsi: 'fa',
  hebrew: 'he',
  indonesian: 'id',
  malay: 'ms',
  thai: 'th',
  vietnamese: 'vi',
  greek: 'el',
  swedish: 'sv',
  danish: 'da',
  finnish: 'fi',
  norwegian: 'no',
}

/**
 * Find the configuration for a registered locale by its code or name.
 */
export function getLocaleConfig(codeOrName?: string | null): LocaleConfig | undefined {
  if (!codeOrName) return undefined
  const clean = codeOrName.trim().toLowerCase()
  const direct = activeLocalesMap.get(clean) || activeLocalesMap.get(clean.split(/[-_]/)[0])
  if (direct) return direct

  // Check developer-registered custom aliases (e.g. 'en-US' -> 'en', 'fa-IR' -> 'fa')
  const customAlias = customAliasesMap.get(clean)
  if (customAlias) {
    return activeLocalesMap.get(customAlias) || normalizeLocaleConfig(customAlias)
  }

  // Check common language aliases (e.g. 'arabic' -> 'ar', 'english' -> 'en')
  if (LANGUAGE_ALIASES[clean]) {
    const aliasedCode = LANGUAGE_ALIASES[clean]
    return activeLocalesMap.get(aliasedCode) || normalizeLocaleConfig(aliasedCode)
  }

  // Check if codeOrName matches any registered locale's label or known language name
  for (const [registeredCode, config] of activeLocalesMap.entries()) {
    if (typeof config.label === 'string' && config.label.trim().toLowerCase() === clean) {
      return config
    }
    const knownName = KNOWN_LANGUAGE_NAMES[registeredCode]
    if (knownName && knownName.trim().toLowerCase() === clean) {
      return config
    }
  }

  // Check known language names dictionary keys/values
  for (const [knownCode, knownName] of Object.entries(KNOWN_LANGUAGE_NAMES)) {
    if (knownName.trim().toLowerCase() === clean || knownCode.toLowerCase() === clean) {
      return activeLocalesMap.get(knownCode) || normalizeLocaleConfig(knownCode)
    }
  }

  return undefined
}

/**
 * Normalizes an arbitrary string (language code, name, or label) into a standard ISO language code.
 * E.g., 'English' -> 'en', 'Arabic' -> 'ar', 'EN' -> 'en', 'ar-SA' -> 'ar'.
 */
export function normalizeToLocaleCode(input?: string | null): string {
  if (!input) return 'en'
  const clean = input.trim().toLowerCase()
  const config = getLocaleConfig(clean)
  if (config?.code) return config.code
  return clean.split(/[-_]/)[0] || 'en'
}

/**
 * Programmatically switches the active application language in browser environments.
 *
 * Normalizes the input language code/name, writes standard cookies (`language`, `payload-lng`,
 * `NEXT_LOCALE`, `locale`) with a 1-year expiration, updates HTML `lang` and `dir` attributes,
 * and optionally refreshes/reloads the page to re-render server-rendered localized blocks.
 *
 * @param next Language code, tag, or name (e.g. 'ar', 'en', 'fr', 'Arabic', 'English')
 * @param options.reload Whether to reload the page to refresh server components (default: true)
 * @returns The normalized ISO locale code that was set
 */
export function switchLocale(next: string, options?: { reload?: boolean }): string {
  const clean = normalizeToLocaleCode(next)
  if (typeof document !== 'undefined') {
    const maxAge = 60 * 60 * 24 * 365
    document.cookie = `language=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `payload-lng=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `NEXT_LOCALE=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `locale=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`

    document.documentElement.lang = clean
    document.documentElement.dir = isRtlLocale(clean) ? 'rtl' : 'ltr'

    if (options?.reload !== false && typeof window !== 'undefined') {
      window.location.reload()
    }
  }
  return clean
}

/**
 * Get the display label for a locale code.
 *
 * @param code Locale code (e.g. 'en', 'ar', 'fr')
 * @param currentLocaleOrFallback Optional viewing locale code or fallback label string
 * @param fallbackLabel Optional explicit fallback label if locale cannot be resolved
 */
export function getLocaleLabel(
  code?: string | null,
  currentLocaleOrFallback?: string,
  fallbackLabel?: string,
): string {
  if (!code) return fallbackLabel || ''
  const clean = code.trim().toLowerCase()
  const config = getLocaleConfig(clean)

  let currentLocale: string | undefined
  let fallback: string | undefined

  if (fallbackLabel !== undefined) {
    currentLocale = currentLocaleOrFallback
    fallback = fallbackLabel
  } else if (currentLocaleOrFallback) {
    // If currentLocaleOrFallback has spaces or is not a locale code, treat as fallback label
    if (
      currentLocaleOrFallback.includes(' ') ||
      currentLocaleOrFallback.length > 8 ||
      !/^[a-z]{2,3}(?:[-_][a-z0-9]+)?$/i.test(currentLocaleOrFallback)
    ) {
      fallback = currentLocaleOrFallback
    } else {
      currentLocale = currentLocaleOrFallback
    }
  }

  if (config) {
    if (typeof config.label === 'string') return config.label
    if (typeof config.label === 'object' && config.label !== null) {
      if (currentLocale && config.label[currentLocale]) return config.label[currentLocale]
      if (config.label['en']) return config.label['en']
      const firstVal = Object.values(config.label)[0]
      if (firstVal) return firstVal
    }
  }

  const baseCode = clean.split(/[-_]/)[0]
  if (KNOWN_LANGUAGE_NAMES[clean]) return KNOWN_LANGUAGE_NAMES[clean]
  if (KNOWN_LANGUAGE_NAMES[baseCode]) return KNOWN_LANGUAGE_NAMES[baseCode]

  if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames !== 'undefined') {
    try {
      const displayNames = new Intl.DisplayNames([currentLocale || 'en'], {
        type: 'language',
        fallback: 'none',
      })
      const name = displayNames.of(clean)
      if (name && name.toLowerCase() !== clean.toLowerCase()) return name
    } catch {
      // Fallback
    }
  }

  return fallback || clean.toUpperCase()
}

/**
 * Get options array formatted for Payload CMS select fields (e.g. Settings.languages).
 */
export function getLanguageSelectOptions(): { label: string; value: string }[] {
  return getSupportedLocales().map((loc) => ({
    label: getLocaleLabel(loc.code),
    value: loc.code,
  }))
}

/**
 * Resolve a locale input (code, name, or BCP-47 tag) to a registered `LocaleConfig`.
 * Unlike `getLocaleConfig`, this always returns a config — falling back to `'en'`
 * when the input cannot be matched to a registered locale.
 *
 * @example
 * ```ts
 * resolveLocale('fa')     // -> { code: 'fa', label: 'فارسی', rtl: true }
 * resolveLocale('Arabic') // -> { code: 'ar', label: 'العربية', rtl: true }
 * resolveLocale()         // -> { code: 'en', label: 'English', rtl: false }
 * ```
 */
export function resolveLocale(input?: string | null): LocaleConfig {
  if (!input) {
    return activeLocalesMap.get('en') || DEFAULT_LOCALES[0]
  }
  const config = getLocaleConfig(input)
  if (config) return config
  const code = normalizeToLocaleCode(input)
  return activeLocalesMap.get(code) || normalizeLocaleConfig(code)
}

/**
 * Reset registered locales back to default 'en' and 'ar' (for testing).
 */
export function resetLocales(): void {
  activeLocalesMap.clear()
  for (const def of DEFAULT_LOCALES) {
    activeLocalesMap.set(def.code, def)
  }
  customAliasesMap.clear()
}
