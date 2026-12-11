'use client'

import React, { createContext, useContext } from 'react'
import { useLocale as useAppLocale } from '@/essentials/providers/Locale.provider'

import {
  switchLocale,
  normalizeToLocaleCode,
  getSupportedLocales,
  getLocaleLabel,
} from '@/core/utils/localeRegistry'

export interface LocaleContextType {
  locale: string
  dir: 'ltr' | 'rtl'
  t: (key: string, fallback?: string) => string
  setLocale?: (locale: string) => void
  switchLocale?: (locale: string, options?: { reload?: boolean }) => string
  availableLocales?: { code: string; label: string; rtl: boolean }[]
}

const defaultLocaleContext: LocaleContextType = {
  locale: 'en',
  dir: 'ltr',
  t: (key: string, fallback?: string) => fallback ?? key,
  setLocale: (next) => switchLocale(next),
  switchLocale: (next, opts) => switchLocale(next, opts),
  availableLocales: [
    { code: 'en', label: 'English', rtl: false },
    { code: 'ar', label: 'العربية', rtl: true },
  ],
}

export const LocaleContext = createContext<LocaleContextType | null>(null)

export function LocaleProvider({
  locale = 'en',
  dir = 'ltr',
  dictionary = {},
  children,
}: {
  locale?: string
  dir?: 'ltr' | 'rtl'
  dictionary?: Record<string, any>
  children: React.ReactNode
}) {
  const t = (key: string, fallback?: string): string => {
    if (!key) return ''
    const parts = key.split('.')
    let current: any = dictionary
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part]
      } else {
        return fallback !== undefined ? fallback : key
      }
    }
    return typeof current === 'string' ? current : fallback !== undefined ? fallback : key
  }

  return (
    <LocaleContext.Provider
      value={{
        locale,
        dir,
        t,
        setLocale: (next) => switchLocale(next),
        switchLocale: (next, opts) => switchLocale(next, opts),
      }}
    >
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale(): LocaleContextType {
  const localCtx = useContext(LocaleContext)
  if (localCtx) return localCtx

  try {
    const appCtx = useAppLocale()
    if (appCtx) {
      return {
        locale: appCtx.locale,
        dir: appCtx.dir,
        setLocale: appCtx.setLocale,
        switchLocale: (next, opts) => switchLocale(next, opts),
        availableLocales: getSupportedLocales().map((loc) => ({
          code: loc.code,
          label: getLocaleLabel(loc.code, loc.code),
          rtl: Boolean(loc.rtl),
        })),
        t: (key: string, fallback?: string) => {
          const val = appCtx.t(key)
          if (val === key && fallback !== undefined) {
            return fallback
          }
          return val
        },
      }
    }
  } catch {
    // Outside of app provider context
  }

  return defaultLocaleContext
}

export function useTranslation() {
  const { t, locale, dir } = useLocale()
  return {
    t,
    locale,
    dir,
    tf: (key: string, fallback: string): string => {
      const value = t(key, fallback)
      return value === key ? fallback : value
    },
  }
}
