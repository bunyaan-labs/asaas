import { en } from '@payloadcms/translations/languages/en'
import { ar } from '@payloadcms/translations/languages/ar'
import type { Config } from 'payload'
import {
  DEFAULT_LOCALES,
  registerLocales,
  registerLocaleAliases,
  normalizeLocaleConfig,
  type LocaleConfig,
} from '../core/utils/localeRegistry'
import { registerTranslations } from '../essentials/i18n'
import { registerLocaleFonts, type LocaleFontInput } from '../theme/localeFontsRegistry'
import type { Translations } from '../essentials/providers/types'

export interface CustomLocalizationOptions {
  /**
   * Additional or overriding supported admin languages for Payload i18n
   * (e.g. `{ fr, de }` from `@payloadcms/translations/languages/*`)
   */
  supportedLanguages?: Record<string, any>
  /**
   * List of locales to support.
   * Accepts strings (e.g. `'fr'`, `'de'`) or full `LocaleConfig` objects.
   * Default locales `'en'` and `'ar'` are included automatically unless overridden.
   */
  locales?: (string | LocaleConfig)[]
  /**
   * The default locale code (defaults to `'en'`)
   */
  defaultLocale?: string
  /**
   * Fallback language for Payload CMS admin panel i18n
   */
  fallbackLanguage?: string
  /**
   * Whether to fallback to default locale when a field translation is missing (defaults to true)
   */
  fallback?: boolean
  /**
   * Frontend translations to register for custom locales
   */
  translations?: Record<string, Translations>
  /**
   * Locale aliases mapping variant tags (or alternate codes) to their base locale code.
   * E.g. `{ 'en-US': 'en', 'fa-IR': 'fa' }` causes `normalizeToLocaleCode('fa-IR')` to return `'fa'`.
   */
  aliases?: Record<string, string>
  /**
   * Per-locale font overrides. Each key is a locale code; the value is either a CSS
   * font-family string or an object with `fontFamily` and an optional `googleFontUrl`.
   * E.g. `{ fa: { fontFamily: 'Vazirmatn, sans-serif', googleFontUrl: 'https://...' } }`
   */
  fonts?: Record<string, string | { fontFamily: string; googleFontUrl?: string }>
}

/**
 * Merge existing incoming Payload i18n configuration with custom localization options.
 */
export const mergePayloadI18n = (
  existingI18n?: Config['i18n'],
  options: CustomLocalizationOptions = {},
): Config['i18n'] => {
  return {
    supportedLanguages: {
      en,
      ar,
      ...(existingI18n?.supportedLanguages || {}),
      ...(options.supportedLanguages || {}),
    },
    fallbackLanguage: (options.fallbackLanguage as any) || existingI18n?.fallbackLanguage || 'en',
  }
}

export const getPayloadI18n = (options: CustomLocalizationOptions = {}): Config['i18n'] =>
  mergePayloadI18n(undefined, options)

/**
 * Merge incoming Payload localization configuration with custom localization options.
 * Deduplicates locales by code, normalizes RTL settings, and registers them into the core registry.
 */
export const mergePayloadLocalization = (
  existingLocalization?: Config['localization'],
  options: CustomLocalizationOptions = {},
): Config['localization'] => {
  const mergedMap = new Map<string, LocaleConfig>()

  // 1. Seed with Asaas default locales
  for (const def of DEFAULT_LOCALES) {
    mergedMap.set(def.code.toLowerCase(), def)
  }

  // 2. Merge existing localization locales from incoming config (if any)
  if (existingLocalization && Array.isArray(existingLocalization.locales)) {
    for (const item of existingLocalization.locales) {
      if (!item) continue
      const norm = normalizeLocaleConfig(item as any)
      mergedMap.set(norm.code, norm)
    }
  }

  // 3. Merge custom locales passed to plugin options
  if (options.locales && Array.isArray(options.locales)) {
    for (const item of options.locales) {
      if (!item) continue
      const norm = normalizeLocaleConfig(item)
      mergedMap.set(norm.code, norm)
    }
  }

  const finalLocales = Array.from(mergedMap.values())

  // Register in runtime locale registry so frontend components and select fields pick them up
  registerLocales(finalLocales)

  // Register frontend translations if provided
  if (options.translations) {
    registerTranslations(options.translations)
  }

  // Register custom locale aliases (e.g. 'en-US' -> 'en', 'fa-IR' -> 'fa')
  if (options.aliases) {
    registerLocaleAliases(options.aliases)
  }

  // Register per-locale font overrides
  if (options.fonts) {
    for (const [code, fontValue] of Object.entries(options.fonts)) {
      registerLocaleFonts(code, fontValue as LocaleFontInput)
    }
  }

  const defaultLocale =
    options.defaultLocale || (existingLocalization as any)?.defaultLocale || 'en'

  return {
    locales: finalLocales,
    defaultLocale,
    fallback:
      typeof options.fallback === 'boolean'
        ? options.fallback
        : ((existingLocalization as any)?.fallback ?? true),
  }
}

export const getPayloadLocalization = (
  options: CustomLocalizationOptions = {},
): Config['localization'] => mergePayloadLocalization(undefined, options)

export const payloadI18n: Config['i18n'] = getPayloadI18n()
export const payloadLocalization: Config['localization'] = getPayloadLocalization()
