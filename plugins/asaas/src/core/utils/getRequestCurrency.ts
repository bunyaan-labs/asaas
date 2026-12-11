import { CURRENCY_MAP } from '../static/currencies'

/**
 * Resolve the current visitor request currency on the server (RSC / Server Actions / Payload hooks).
 * Inspects `req` (if supplied) or `next/headers` cookies in standard order:
 * `currency`, `asaas_currency`, `NEXT_CURRENCY`.
 */
export const getRequestCurrency = async (req?: any): Promise<string | undefined> => {
  try {
    if (req) {
      if (typeof req.currency === 'string' && req.currency.trim()) {
        const clean = req.currency.trim().toUpperCase()
        if (CURRENCY_MAP[clean]) return clean
      }
      const cookieHeader = req.headers?.get?.('cookie') || req.headers?.cookie
      if (typeof cookieHeader === 'string') {
        const match = cookieHeader.match(/(?:^|;\s*)(?:currency|asaas_currency|NEXT_CURRENCY)=([^;]+)/)
        if (match?.[1]) {
          const clean = decodeURIComponent(match[1]).trim().toUpperCase()
          if (clean && CURRENCY_MAP[clean]) return clean
        }
      }
      if (req.cookies) {
        const val =
          req.cookies.get?.('currency')?.value ||
          req.cookies.get?.('asaas_currency')?.value ||
          req.cookies.get?.('NEXT_CURRENCY')?.value ||
          (typeof req.cookies.currency === 'string' ? req.cookies.currency : undefined) ||
          (typeof req.cookies.asaas_currency === 'string' ? req.cookies.asaas_currency : undefined) ||
          (typeof req.cookies.NEXT_CURRENCY === 'string' ? req.cookies.NEXT_CURRENCY : undefined)
        if (val) {
          const clean = decodeURIComponent(val).trim().toUpperCase()
          if (clean && CURRENCY_MAP[clean]) return clean
        }
      }
    }

    const { cookies } = await import('next/headers')
    const cookieStore = await cookies()
    const value =
      cookieStore.get('currency')?.value ||
      cookieStore.get('asaas_currency')?.value ||
      cookieStore.get('NEXT_CURRENCY')?.value

    if (value) {
      const clean = decodeURIComponent(value).trim().toUpperCase()
      if (clean && CURRENCY_MAP[clean]) return clean
    }

    return undefined
  } catch {
    return undefined
  }
}
