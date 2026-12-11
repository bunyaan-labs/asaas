import type { ThemeTypography } from './types'
import { isRtlLocale } from '../core/utils/localeRegistry'

export interface LocaleFontConfig {
  /** CSS font-family string (e.g. '"Montserrat", sans-serif' or 'Tahoma, Arial, sans-serif') */
  fontFamily?: string
  /** Google Fonts stylesheet URL to link in <head> (e.g. 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap') */
  googleFontUrl?: string
}

export type LocaleFontInput = string | LocaleFontConfig

/**
 * Extract CSS font-family name from a Google Fonts URL.
 * e.g. "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap" -> '"Vazirmatn", system-ui, sans-serif'
 */
export function deriveFamilyFromGoogleUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url)
    const first = parsed.searchParams.getAll('family')?.[0]
    if (!first) return undefined
    const name = first.split(':')[0]?.replace(/\+/g, ' ').trim()
    return name ? `"${name}", system-ui, sans-serif` : undefined
  } catch {
    return undefined
  }
}

/**
 * In-memory registry of programmatic locale fonts.
 */
const customLocaleFonts: Record<string, LocaleFontConfig> = {}

/**
 * Normalizes a single font input into a LocaleFontConfig.
 */
function normalizeFontInput(input: LocaleFontInput): LocaleFontConfig {
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.includes('fonts.googleapis.com')
    ) {
      const derived = deriveFamilyFromGoogleUrl(trimmed)
      return {
        googleFontUrl: trimmed,
        fontFamily: derived || 'system-ui, sans-serif',
      }
    }
    return { fontFamily: trimmed }
  }
  if (typeof input === 'object' && input !== null) {
    const config: LocaleFontConfig = {}
    if (input.googleFontUrl?.trim()) {
      config.googleFontUrl = input.googleFontUrl.trim()
      config.fontFamily =
        input.fontFamily?.trim() || deriveFamilyFromGoogleUrl(config.googleFontUrl)
    } else if (input.fontFamily?.trim()) {
      config.fontFamily = input.fontFamily.trim()
    }
    return config
  }
  return {}
}

/**
 * Register programmatic font settings for extended frontend locales.
 *
 * @example
 * ```ts
 * // Single locale with string font-family:
 * registerLocaleFonts('fr', 'Montserrat, system-ui, sans-serif')
 *
 * // Single locale with Google Font URL:
 * registerLocaleFonts('fa', {
 *   googleFontUrl: 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
 * })
 *
 * // Batch registration:
 * registerLocaleFonts({
 *   fr: 'Montserrat, system-ui, sans-serif',
 *   fa: {
 *     fontFamily: 'Vazirmatn, Tahoma, sans-serif',
 *     googleFontUrl: 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
 *   },
 * })
 * ```
 */
export function registerLocaleFonts(
  localeOrMap: string | Record<string, LocaleFontInput>,
  fontConfig?: LocaleFontInput,
): void {
  if (typeof localeOrMap === 'string' && fontConfig) {
    const cleanLocale = localeOrMap.trim().toLowerCase()
    customLocaleFonts[cleanLocale] = normalizeFontInput(fontConfig)
  } else if (typeof localeOrMap === 'object' && localeOrMap !== null) {
    for (const [locale, config] of Object.entries(localeOrMap)) {
      if (!config) continue
      const cleanLocale = locale.trim().toLowerCase()
      customLocaleFonts[cleanLocale] = normalizeFontInput(config)
    }
  }
}

/**
 * Retrieve all programmatically registered locale fonts.
 */
export function getRegisteredLocaleFonts(): Record<string, LocaleFontConfig> {
  return { ...customLocaleFonts }
}

/**
 * Resolve the effective CSS font-family for a given locale, with fallback to typography base or system fonts.
 */
export function getLocaleFontFamily(locale: string, typography?: ThemeTypography): string {
  const clean = locale.trim().toLowerCase()

  // 1. Check typography.localeFontFamilies
  if (typography?.localeFontFamilies?.[clean]) {
    return typography.localeFontFamilies[clean]
  }

  // 2. Direct English / Arabic shortcuts
  if (clean === 'en' && typography?.englishFontFamily) {
    return typography.englishFontFamily
  }
  if (clean === 'ar' && typography?.arabicFontFamily) {
    return typography.arabicFontFamily
  }

  // 3. Programmatically registered font
  if (customLocaleFonts[clean]?.fontFamily) {
    return customLocaleFonts[clean].fontFamily!
  }

  // 4. Fallback based on script direction
  if (isRtlLocale(clean)) {
    return typography?.arabicFontFamily || 'Arial, system-ui, sans-serif'
  }
  return typography?.englishFontFamily || 'Arial, system-ui, sans-serif'
}

/**
 * Reset all registered locale fonts (for unit testing).
 */
export function resetLocaleFonts(): void {
  for (const key of Object.keys(customLocaleFonts)) {
    delete customLocaleFonts[key]
  }
}
