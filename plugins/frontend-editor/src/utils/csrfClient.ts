/**
 * Browser-safe CSRF header helper for frontend-editor client components.
 *
 * Reads the double-submit cookie (`__Host-csrf-token`) when accessible in the browser
 * and attaches it as the `x-csrf-token` request header on inline-edit requests.
 */

export const CSRF_COOKIE_NAME = '__Host-csrf-token'
export const CSRF_HEADER_NAME = 'x-csrf-token'

export function getCsrfTokenFromDocument(): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const eqIdx = part.indexOf('=')
    if (eqIdx === -1) continue
    const key = part.slice(0, eqIdx).trim()
    if (key === CSRF_COOKIE_NAME) {
      const raw = part.slice(eqIdx + 1).trim()
      if (!raw) return null
      try {
        return decodeURIComponent(raw)
      } catch {
        return raw
      }
    }
  }
  return null
}

export function getCsrfHeaders(): Record<string, string> {
  const token = getCsrfTokenFromDocument()
  return token ? { [CSRF_HEADER_NAME]: token } : {}
}
