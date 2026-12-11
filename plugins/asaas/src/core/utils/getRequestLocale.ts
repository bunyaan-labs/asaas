export type AppLocale = string

/**
 * Resolve the current request locale on the server (RSC / Server Actions).
 * Inspects cookies in standard order: `language`, `NEXT_LOCALE`, `locale`, `payload-lng`.
 */
export const getRequestLocale = async (): Promise<string> => {
  try {
    const { cookies } = await import('next/headers')
    const cookieStore = await cookies()
    const value =
      cookieStore.get('language')?.value ||
      cookieStore.get('NEXT_LOCALE')?.value ||
      cookieStore.get('locale')?.value ||
      cookieStore.get('payload-lng')?.value

    if (value) {
      const clean = decodeURIComponent(value).trim().toLowerCase()
      if (clean) return clean
    }

    return 'en'
  } catch {
    return 'en'
  }
}
