import { isCategoryAllowed } from './cookieManager'
import type { CookieCategory } from '../types'

export { isCategoryAllowed } from './cookieManager'

// Local type declaration to avoid @types/gtag global requirement
declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

export function loadScriptIfAllowed(
  category: CookieCategory,
  src: string,
  options?: {
    async?: boolean
    defer?: boolean
    id?: string
    onLoad?: () => void
  },
): boolean {
  if (typeof document === 'undefined') return false

  if (!isCategoryAllowed(category)) return false

  const script = document.createElement('script')
  script.src = src
  if (options?.async !== false) script.async = true
  if (options?.defer) script.defer = true
  if (options?.id) script.id = options.id
  if (options?.onLoad) script.onload = options.onLoad

  document.head.appendChild(script)
  return true
}

export function initGoogleAnalytics(measurementId: string): void {
  if (typeof window === 'undefined') return

  if (!isCategoryAllowed('analytics')) return

  window.dataLayer = window.dataLayer || []

  loadScriptIfAllowed('analytics', `https://www.googletagmanager.com/gtag/js?id=${measurementId}`, {
    id: `gtag-${measurementId}`,
    onLoad: () => {
      window.dataLayer = window.dataLayer || []
      function gtag(...args: unknown[]): void {
        window.dataLayer!.push(args)
      }
      gtag('js', new Date())
      gtag('config', measurementId)
    },
  })
}
