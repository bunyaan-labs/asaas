export const LOCALE_COOKIE_NAMES = ['language', 'NEXT_LOCALE', 'locale', 'payload-lng'] as const

export function getLocaleCookie(): string | undefined {
  if (typeof document === 'undefined') return undefined
  for (const name of LOCALE_COOKIE_NAMES) {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
    if (match?.[1]) return decodeURIComponent(match[1])
  }
  return undefined
}

export function setLocaleCookie(code: string, maxAge = 365 * 24 * 60 * 60): void {
  if (typeof document === 'undefined') return
  for (const name of LOCALE_COOKIE_NAMES) {
    document.cookie = `${name}=${encodeURIComponent(code)}; path=/; max-age=${maxAge}`
  }
}
