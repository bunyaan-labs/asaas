'use client'

import React from 'react'
import { detectClientLocale, isRtlLocale } from '@bunyaan/locale-utils'
import { marketingI18n } from '../i18n'

const MarketingLocaleContext = React.createContext<string | undefined>(undefined)

export interface MarketingLocaleProviderProps {
  locale?: string
  children: React.ReactNode
}

/**
 * Provides the SSR-resolved locale (e.g. from cookies/headers) to all
 * `@bunyaan/payload-marketing` client components so Server Render and initial
 * Client Hydration always agree on `locale` and `dir`.
 */
export function MarketingLocaleProvider({ locale, children }: MarketingLocaleProviderProps) {
  return React.createElement(MarketingLocaleContext.Provider, { value: locale }, children)
}

/**
 * Hook for locale-aware translations in the marketing plugin.
 *
 * Hydration-safe: initialises strictly from `explicitLocale` or `MarketingLocaleProvider`
 * (falling back to `'en'` during SSR / initial hydration render) and only inspects
 * `document` / cookies inside `useEffect`.
 */
export function useLocale(explicitLocale?: string) {
  const ctxLocale = React.useContext(MarketingLocaleContext)
  const resolvedOverride = explicitLocale || ctxLocale
  const [locale, setLocale] = React.useState<string>(() => resolvedOverride || 'en')

  React.useEffect(() => {
    if (resolvedOverride) {
      setLocale(resolvedOverride)
      return
    }

    const sync = () => {
      const detected = detectClientLocale()
      setLocale((prev) => (prev !== detected ? detected : prev))
    }

    sync()

    if (
      typeof MutationObserver !== 'undefined' &&
      typeof document !== 'undefined' &&
      document.documentElement
    ) {
      const observer = new MutationObserver(sync)
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['lang', 'dir'],
      })
      return () => observer.disconnect()
    }
  }, [resolvedOverride])

  /**
   * Helper to look up a dot-separated path in an object
   */
  const resolvePath = (obj: unknown, path: string): string | undefined => {
    const keys = path.split('.')
    let current: unknown = obj
    for (const k of keys) {
      if (current && typeof current === 'object' && k in current) {
        current = (current as Record<string, unknown>)[k]
      } else {
        return undefined
      }
    }
    return typeof current === 'string' ? current : undefined
  }

  /**
   * Translate a key using dot notation.
   * Falls back to aliases, English, and defaultValue.
   */
  const t = React.useCallback(
    (key: string, defaultValue?: string): string => {
      // Alternative alias path (e.g. subscriptionBlock <-> subscription)
      let aliasKey: string | undefined
      if (key.startsWith('subscriptionBlock.')) {
        aliasKey = `subscription.${key.slice('subscriptionBlock.'.length)}`
      } else if (key.startsWith('subscription.')) {
        aliasKey = `subscriptionBlock.${key.slice('subscription.'.length)}`
      }

      // 1. Try current locale
      const dicts = marketingI18n as Record<string, any>
      const baseCode = locale.split(/[-_]/)[0]
      const currentDictionary = dicts[locale] || dicts[baseCode]

      if (currentDictionary) {
        let res = resolvePath(currentDictionary, key)
        if (!res && aliasKey) {
          res = resolvePath(currentDictionary, aliasKey)
        }
        if (res) return res
      }

      // 2. Try English fallback
      if (locale !== 'en') {
        const enDictionary = marketingI18n.en
        let res = resolvePath(enDictionary, key)
        if (!res && aliasKey) {
          res = resolvePath(enDictionary, aliasKey)
        }
        if (res) return res
      }

      // 3. Fallback to defaultValue or key
      return defaultValue || key
    },
    [locale],
  )

  const isRtl = isRtlLocale(locale)

  return {
    locale,
    dir: (isRtl ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    t,
  }
}

export default useLocale
