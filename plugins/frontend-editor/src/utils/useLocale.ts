'use client'

import React from 'react'
import { FrontendEditContext } from '../FrontendEdit.provider'

/**
 * Accurately detects the active frontend locale from the client environment.
 * Checks in order:
 * 1. `<html lang="...">` attribute (e.g. 'ar' or 'ar-SA' -> 'ar')
 * 2. `<html dir="rtl">` attribute (implies 'ar')
 * 3. Standard cookies: 'language', 'NEXT_LOCALE', 'locale', 'payload-lng'
 * 4. Fallback: 'en'
 */
export function detectClientLocale(): string {
  if (typeof document === 'undefined') return 'en'

  // 1. Check document.documentElement.lang
  const htmlLang = document.documentElement?.lang?.trim().toLowerCase()
  if (htmlLang) {
    if (htmlLang === 'ar' || htmlLang.startsWith('ar-') || htmlLang.startsWith('ar_')) return 'ar'
    if (htmlLang === 'en' || htmlLang.startsWith('en-') || htmlLang.startsWith('en_')) return 'en'
    const code = htmlLang.split('-')[0].split('_')[0]
    if (code) return code
  }

  // 2. Check document.documentElement.dir
  if (document.documentElement?.dir?.toLowerCase() === 'rtl') {
    return 'ar'
  }

  // 3. Check cookies: language, NEXT_LOCALE, locale, payload-lng
  try {
    const cookies = document.cookie || ''
    const match = cookies.match(/(?:^|;\s*)(?:language|NEXT_LOCALE|locale|payload-lng)=([^;]+)/i)
    if (match && match[1]) {
      const val = decodeURIComponent(match[1]).trim().toLowerCase()
      if (val === 'ar' || val.startsWith('ar-') || val.startsWith('ar_')) return 'ar'
      if (val === 'en' || val.startsWith('en-') || val.startsWith('en_')) return 'en'
      const code = val.split('-')[0].split('_')[0]
      if (code) return code
    }
  } catch {
    // Ignore cookie read error
  }

  return 'en'
}

/**
 * Hook for resolving the active frontend locale for frontend editing.
 * Prioritizes:
 * 1. Explicit `overrideLocale` passed as argument
 * 2. Active `locale` from `FrontendEditContext` (e.g. from Asaas LocaleProvider)
 * 3. Client environment detection (DOM attributes, cookies) with MutationObserver
 */
export function useLocale(overrideLocale?: string) {
  const feContext = React.useContext(FrontendEditContext)
  const contextLocale = overrideLocale || feContext?.locale

  const [locale, setLocale] = React.useState<string>(() => {
    return contextLocale || detectClientLocale()
  })

  React.useEffect(() => {
    if (contextLocale) {
      setLocale(contextLocale)
      return
    }

    const syncLocale = () => {
      const current = detectClientLocale()
      setLocale((prev) => (prev !== current ? current : prev))
    }

    syncLocale()

    if (
      typeof MutationObserver !== 'undefined' &&
      typeof document !== 'undefined' &&
      document.documentElement
    ) {
      const observer = new MutationObserver(() => {
        syncLocale()
      })
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['lang', 'dir'],
      })
      return () => observer.disconnect()
    }
  }, [contextLocale])

  const isRtl =
    locale === 'ar' ||
    ['fa', 'he', 'ur', 'arc', 'dv', 'ps', 'ku', 'ug', 'syr', 'yi'].includes(
      locale.split(/[-_]/)[0],
    ) ||
    (typeof document !== 'undefined' &&
      document.documentElement?.dir?.toLowerCase() === 'rtl')

  return {
    locale,
    dir: (isRtl ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    t: (key: string) => key,
  }
}

export default useLocale
