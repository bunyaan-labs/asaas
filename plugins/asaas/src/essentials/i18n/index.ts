/**
 * Static UI strings for all page-block components.
 *
 * Structure:  i18n[locale][block][key]
 *
 * Rules:
 *  - All keys present in 'en' MUST also be present in 'ar'.
 *  - Values are plain strings only (no JSX).
 *  - Group keys by block slug (matching blockType in Payload).
 *  - Shared / global strings live under the 'common' namespace.
 */

import type { I18nMap, Translations } from '@/essentials/providers/types'
import { i18n as asaasBaseI18n } from './asaasLocale'
import { customLocales } from './userLocales'

/**
 * Deep merge a single locale's translations dictionary.
 */
function deepMergeTranslationDict(
  baseDict: Translations,
  customDict: Translations,
): Translations {
  const mergedDict: Translations = { ...baseDict }

  for (const key of Object.keys(customDict)) {
    const baseVal = baseDict[key]
    const customVal = customDict[key]

    if (
      typeof baseVal === 'object' &&
      baseVal !== null &&
      typeof customVal === 'object' &&
      customVal !== null
    ) {
      mergedDict[key] = { ...baseVal, ...customVal }
    } else {
      mergedDict[key] = customVal
    }
  }

  return mergedDict
}

/**
 * Deep merge core base translations with user-land custom locales and extra languages.
 */
function mergeI18nMaps(base: I18nMap, custom: Record<string, Translations>): I18nMap {
  const result: I18nMap = { ...base }

  for (const locale of Object.keys(custom)) {
    const baseDict = result[locale] || {}
    const customDict = custom[locale] || {}
    result[locale] = deepMergeTranslationDict(baseDict, customDict)
  }

  return result
}

export const i18n: I18nMap = mergeI18nMaps(asaasBaseI18n, customLocales)

/**
 * Register user-land or plugin translations at runtime.
 *
 * Can accept either:
 * - A single locale code and translations dictionary: `registerTranslations('fr', { common: { search: 'Rechercher' } })`
 * - A map of locales to dictionaries: `registerTranslations({ fr: { ... }, de: { ... } })`
 */
export function registerTranslations(
  localeOrMap: string | Record<string, Translations>,
  translations?: Translations,
): void {
  if (typeof localeOrMap === 'string' && translations) {
    const cleanLocale = localeOrMap.trim().toLowerCase()
    const existing = i18n[cleanLocale] || {}
    i18n[cleanLocale] = deepMergeTranslationDict(existing, translations)
  } else if (typeof localeOrMap === 'object' && localeOrMap !== null) {
    for (const [loc, dict] of Object.entries(localeOrMap)) {
      if (!dict) continue
      const cleanLocale = loc.trim().toLowerCase()
      const existing = i18n[cleanLocale] || {}
      i18n[cleanLocale] = deepMergeTranslationDict(existing, dict)
    }
  }
}

/**
 * Retrieve the active translation dictionary for a specific locale, falling back to English.
 */
export function getTranslations(locale?: string): Translations {
  if (!locale) return i18n['en'] || {}
  const clean = locale.trim().toLowerCase()
  return i18n[clean] || i18n[clean.split(/[-_]/)[0]] || i18n['en'] || {}
}
