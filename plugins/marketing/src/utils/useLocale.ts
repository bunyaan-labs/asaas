'use client'

import React from 'react'
import { detectClientLocale, isRtlLocale } from '@bunyaan/locale-utils'
import { marketingI18n } from '../i18n'

/**
 * Hook for locale-aware translations in the marketing plugin.
 *
 * @returns Object with locale, text direction, and translation function
 *
 * @example
 * ```tsx
 * const { locale, dir, t } = useLocale()
 * // Use dot notation for nested keys
 * const title = t('subscription.title')
 * ```
 */
export function useLocale() {
  const [locale, setLocale] = React.useState<string>(detectClientLocale)

  React.useEffect(() => {
    setLocale(detectClientLocale())
  }, [])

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
