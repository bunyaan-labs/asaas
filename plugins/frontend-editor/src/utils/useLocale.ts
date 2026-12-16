'use client'

import React from 'react'
import { detectClientLocale, isRtlLocale } from '@bunyaan/locale-utils'
import { FrontendEditContext } from '../FrontendEdit.provider'

// Re-export for backward compatibility with other plugin files that import detectClientLocale from here
export { detectClientLocale } from '@bunyaan/locale-utils'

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

  const isRtl = isRtlLocale(locale)

  return {
    locale,
    dir: (isRtl ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    t: (key: string) => key,
  }
}

export default useLocale
