import { isRtlLocale } from '../../core/utils/localeRegistry'

/** Supported locales in the application core. Standard defaults are 'en' | 'ar', extensible to any custom locale string. */
export type AppLocale = 'en' | 'ar' | (string & {})

/** Text direction derived from locale. */
export type AppDir = 'ltr' | 'rtl'

/** Returns the text direction for a given locale. */
export const localeDir = (locale: string): AppDir => (isRtlLocale(locale) ? 'rtl' : 'ltr')

// ---------------------------------------------------------------------------
// Translation dictionary
// ---------------------------------------------------------------------------

/**
 * A flat or nested translation dictionary.
 * Values must be strings (no JSX — keep translations serialisable).
 */
export type Translations = Record<string, string | Record<string, string>>

/** The full i18n map: one entry per supported locale. */
export type I18nMap = Record<string, Translations>

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

export interface LocaleContextType {
  /** Currently active locale. */
  locale: AppLocale
  /** Text direction for the active locale. */
  dir: AppDir
  /**
   * Change the active locale.
   * Also writes the `language` cookie so the server reads the same value
   * on the next request (SSR + Payload CMS queries).
   */
  setLocale: (locale: AppLocale | string) => void
  /**
   * Translate a dot-notation key against the active locale's dictionary.
   * Falls back to the English string when the key is missing in the active locale.
   * Falls back to the key itself when not found in either locale.
   *
   * @example
   *   t('heroCarousel.previousSlide') // → 'السريحة السابقة' (ar)
   */
  t: (key: string, fallback?: string) => string
  /** The currency code for the active locale (e.g., 'USD', 'SAR'). */
  currency: string
  /** Change the active currency and write it to the currency cookie. */
  setCurrency: (currency: string) => void
  /** The default date format string (e.g., 'MM/DD/YYYY', 'DD/MM/YYYY'). */
  dateFormat: string
  /** Format a number as currency using the active locale and currency. */
  formatCurrency: (value: number) => string
  /** Format a date using the active locale. */
  formatDate: (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => string
}
