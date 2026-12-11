'use client'

/**
 * LocaleProvider — unified locale context for the frontend.
 *
 * What it provides:
 *  - locale        active locale (initialised from server-read cookie)
 *  - dir           'ltr' | 'rtl' derived from locale
 *  - setLocale()   switch locale + write `language` cookie + update <html> attrs
 *  - t()           translate a dot-notation key against the active i18n dictionary
 *
 * Usage:
 *   const { locale, dir, t } = useLocale()
 *   <p aria-label={t('heroCarousel.previousSlide')}>…</p>
 */

import React, { createContext, use, useCallback, useEffect, useMemo, useState } from 'react'
import { i18n } from '@/essentials/i18n'
import type { AppLocale, LocaleContextType } from './types'
import { localeDir } from './types'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const readCookie = (key: string): string | undefined => {
  if (typeof document === 'undefined') return undefined
  const match = document.cookie
    .split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${key}=`))
  return match?.split('=')?.[1]
}

import { normalizeToLocaleCode } from '@/core/utils/localeRegistry'
import { formatAmount } from '@/core/utils/formatPrice'
import { toSmallestUnit } from '@/core/utils/currency'
import { CURRENCY_MAP } from '@/core/static/currencies'
import { useOptionalCurrency } from './Currency.provider'

const readLocaleCookie = (): AppLocale => {
  const value =
    readCookie('language') ||
    readCookie('NEXT_LOCALE') ||
    readCookie('locale') ||
    readCookie('payload-lng')
  return (normalizeToLocaleCode(value) as AppLocale) || 'en'
}

const readCurrencyCookie = (): string | undefined => {
  return readCookie('currency') || readCookie('asaas_currency') || readCookie('NEXT_CURRENCY')
}

const resolveIntlLocale = (loc: string): string => {
  if (loc === 'ar') return 'ar-SA'
  if (loc === 'en') return 'en-US'
  if (loc === 'fr') return 'fr-FR'
  if (loc === 'de') return 'de-DE'
  if (loc === 'es') return 'es-ES'
  if (loc === 'it') return 'it-IT'
  if (loc === 'tr') return 'tr-TR'
  if (loc === 'zh') return 'zh-CN'
  if (loc === 'ja') return 'ja-JP'
  return loc
}

/**
 * Resolve a dot-notation key like 'heroCarousel.previousSlide'
 * from the flat/nested translation dictionary.
 */
const resolve = (dict: Record<string, unknown>, key: string): string | undefined => {
  const [ns, ...rest] = key.split('.')
  const section = dict[ns]
  if (typeof section === 'string') return section
  if (section && typeof section === 'object' && rest.length) {
    const nested = (section as Record<string, unknown>)[rest.join('.')]
    if (typeof nested === 'string') return nested
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const initialContext: LocaleContextType = {
  locale: 'en',
  dir: 'ltr',
  setLocale: () => undefined,
  t: (key) => key,
  currency: 'USD',
  setCurrency: () => undefined,
  dateFormat: 'MM/DD/YYYY',
  formatCurrency: (value) => value.toString(),
  formatDate: (date) => new Date(date).toLocaleDateString(),
}

const LocaleContext = createContext<LocaleContextType>(initialContext)

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export const LocaleProvider = ({
  children,
  initialLocale,
  initialCurrency,
}: {
  children: React.ReactNode
  /**
   * Server-resolved locale passed from layout.tsx.
   * Falls back to reading the client cookie so the provider is self-contained
   * even if `initialLocale` is not provided.
   */
  initialLocale?: AppLocale
  initialCurrency?: string
}) => {
  // Initialise lazily: prefer the server-resolved value, then cookie, then 'en'.
  const [locale, setLocaleState] = useState<AppLocale>(() => {
    return initialLocale ?? readLocaleCookie()
  })

  const { settings } = useAppSettings()

  const currencyCtx = useOptionalCurrency()

  // Canonical store default currency from settings (e.g. Website Settings -> Languages & Currencies)
  const defaultCurrency =
    typeof settings?.defaultCurrency === 'string' && settings.defaultCurrency.trim()
      ? settings.defaultCurrency.trim().toUpperCase()
      : Array.isArray(settings?.currencies) && settings.currencies.length > 0
        ? settings.currencies[0].toUpperCase()
        : 'USD'

  const supportedCurrencies = useMemo(() => {
    const raw =
      settings?.supportedCurrencies && settings.supportedCurrencies.length > 0
        ? settings.supportedCurrencies
        : settings?.currencies && settings.currencies.length > 0
          ? settings.currencies
          : []
    return raw
      .map((c) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
      .filter((c) => Boolean(c && CURRENCY_MAP[c]))
  }, [settings])

  const isSupportedCurrency = useCallback(
    (code?: string | null): code is string => {
      if (!code) return false
      const upper = code.trim().toUpperCase()
      if (!CURRENCY_MAP[upper]) return false
      return supportedCurrencies.length === 0 || supportedCurrencies.includes(upper)
    },
    [supportedCurrencies],
  )

  const [localCurrency, setLocalCurrencyState] = useState<string>(() => {
    const initUpper = initialCurrency?.trim().toUpperCase()
    if (
      initUpper &&
      CURRENCY_MAP[initUpper] &&
      (supportedCurrencies.length === 0 || supportedCurrencies.includes(initUpper))
    ) {
      return initUpper
    }
    return defaultCurrency
  })

  // Synchronize state on client after initial hydration if client cookie differs
  useEffect(() => {
    const cookie = readCurrencyCookie()?.trim().toUpperCase()
    if (cookie && isSupportedCurrency(cookie)) {
      if (cookie !== localCurrency) {
        setLocalCurrencyState(cookie)
      }
    } else if (defaultCurrency && defaultCurrency !== localCurrency) {
      setLocalCurrencyState(defaultCurrency)
    }
  }, [localCurrency, defaultCurrency, isSupportedCurrency])

  const currency = currencyCtx ? currencyCtx.currency : localCurrency

  const dir = localeDir(locale)

  const setLocale = useCallback((next: AppLocale | string) => {
    const clean = normalizeToLocaleCode(String(next))
    const maxAge = 60 * 60 * 24 * 365
    // Write cookies (expires in 1 year, path=/ so all routes & server see them)
    document.cookie = `language=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `payload-lng=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `NEXT_LOCALE=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`
    document.cookie = `locale=${clean}; path=/; max-age=${maxAge}; SameSite=Lax`

    // Update <html> attributes so CSS direction rules apply immediately
    document.documentElement.lang = clean
    document.documentElement.dir = localeDir(clean)

    setLocaleState(clean as AppLocale)
  }, [])

  // Translation function — memoised per locale so referential identity is stable
  const t = useMemo(() => {
    const baseCode = String(locale).split(/[-_]/)[0]
    const dict = (i18n[locale] || i18n[baseCode] || {}) as Record<string, unknown>
    const fallback = (i18n['en'] || {}) as Record<string, unknown>

    return (key: string, fallbackText?: string): string => {
      return resolve(dict, key) ?? resolve(fallback, key) ?? fallbackText ?? key
    }
  }, [locale])

  // ── Currency & Date ──────────────────────────────────────────────────────
  const setCurrency = useCallback(
    (next: string) => {
      if (currencyCtx) {
        currencyCtx.setCurrency(next)
      } else {
        const value = (next || '').trim().toUpperCase()
        if (!value || !CURRENCY_MAP[value]) return
        const maxAge = 60 * 60 * 24 * 365
        document.cookie = `currency=${value}; path=/; max-age=${maxAge}; SameSite=Lax`
        document.cookie = `asaas_currency=${value}; path=/; max-age=${maxAge}; SameSite=Lax`
        document.cookie = `NEXT_CURRENCY=${value}; path=/; max-age=${maxAge}; SameSite=Lax`
        setLocalCurrencyState(value)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('currency-changed', { detail: { currency: value } }),
          )
        }
      }
    },
    [currencyCtx],
  )

  const dateFormat = dir === 'rtl' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'

  const formatCurrency = useCallback(
    (value: number) => {
      // Smallest-unit decimals-aware formatting per money-contract.md §1 & §6
      return formatAmount(Math.round(value), currency, locale)
    },
    [locale, currency],
  )

  const formatDate = useCallback(
    (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = new Date(date)
      if (isNaN(d.getTime())) return ''
      return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...options,
      }).format(d)
    },
    [locale],
  )

  const value: LocaleContextType = useMemo(
    () => ({
      locale,
      dir,
      setLocale,
      t,
      currency,
      setCurrency,
      dateFormat,
      formatCurrency,
      formatDate,
    }),
    [locale, dir, setLocale, t, currency, setCurrency, dateFormat, formatCurrency, formatDate],
  )

  return <LocaleContext value={value}>{children}</LocaleContext>
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export const useLocale = (): LocaleContextType => use(LocaleContext)
