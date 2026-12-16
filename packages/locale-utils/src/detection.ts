import { getLocaleCookie } from './cookies.js'

/** Detect the active locale from the DOM and cookies. Only call in browser contexts. Falls back to 'en'. */
export function detectClientLocale(): string {
  if (typeof document !== 'undefined') {
    const htmlLang = document.documentElement.lang
    if (htmlLang) {
      const code = htmlLang.toLowerCase().split('-')[0]
      if (code) return code
    }
  }
  const cookie = getLocaleCookie()
  if (cookie) {
    const code = cookie.toLowerCase().split('-')[0]
    if (code) return code
  }
  return 'en'
}

/**
 * Normalize and validate a locale code against a supported list.
 * Returns the matched code or the fallback (default: 'en').
 */
export function resolveLocale(
  input: string | null | undefined,
  supportedLocales: Array<{ code: string }>,
  fallback = 'en',
): string {
  if (!input) return fallback
  const normalized = input.toLowerCase().split('-')[0] ?? ''
  const found = supportedLocales.find(
    (l) => l.code.toLowerCase() === normalized,
  )
  return found ? found.code : fallback
}
