import { getCachedGlobal } from '../../export/payload'
import { getPayload } from 'payload'
import { getRequestLocale } from '../../core'
import { localeDir } from '../../essentials/providers/types'
import type { Header as HeaderType, Setting } from '../../payload-types'

async function getResolvedConfig(): Promise<any> {
  const configModule = await import('@payload-config')
  const configPromise = configModule.default || configModule
  return await configPromise
}

async function getResolvedPayload() {
  const config = await getResolvedConfig()
  return getPayload({ config })
}

export interface GetHeaderDataOptions {
  /** Global slug to fetch (defaults to configured header global slug or `'header'`) */
  slug?: string
  /** Relationship population depth (default: `1`) */
  depth?: number
  /** Explicit locale override (defaults to active request locale) */
  locale?: string
}

export interface AsaasHeaderData<THeader = HeaderType> {
  header: THeader | null
  settings: Setting | null
  user: any | null
  logoURL: string | null
  darkLogoURL: string | null
  siteName: string | null
  isLoggedIn: boolean
  locale: string
  dir: 'ltr' | 'rtl'
}

/**
 * Server-side helper to fetch and resolve all Header and Site Settings data.
 * Supports a generic type parameter (`getHeaderData<MyHeaderType>()`) and optional
 * custom slug/depth/locale overrides for apps that replace the default Header global.
 */
export async function getHeaderData<THeader = HeaderType>(
  options?: GetHeaderDataOptions,
): Promise<AsaasHeaderData<THeader>> {
  const locale = options?.locale || (await getRequestLocale())
  const dir = localeDir(locale)
  const depth = options?.depth ?? 1

  let resolvedSlug = options?.slug
  if (!resolvedSlug) {
    try {
      const cfg = await getResolvedConfig()
      resolvedSlug = (cfg?.custom as any)?.headerGlobalSlug || 'header'
    } catch {
      resolvedSlug = 'header'
    }
  }
  const targetSlug = resolvedSlug || 'header'

  const [headerData, settingsData, user] = await Promise.all([
    getCachedGlobal(targetSlug, depth)(locale)
      .then((res) => (res as THeader) ?? null)
      .catch(() => null),
    getCachedGlobal('settings', 1)(locale)
      .then((res) => (res as Setting) ?? null)
      .catch(() => null),
    (async () => {
      try {
        const { headers } = await import('next/headers')
        const [headerList, payload] = await Promise.all([headers(), getResolvedPayload()])
        const authResult = await payload.auth({ headers: headerList })
        return authResult.user ?? null
      } catch {
        return null
      }
    })(),
  ])

  const logoURL =
    typeof settingsData?.logo === 'object' && settingsData.logo && 'url' in settingsData.logo
      ? (settingsData.logo.url as string | null)
      : null

  const darkLogoURL =
    typeof settingsData?.darkLogo === 'object' &&
    settingsData.darkLogo &&
    'url' in settingsData.darkLogo
      ? (settingsData.darkLogo.url as string | null)
      : null

  const siteName = settingsData?.siteName ?? null

  return {
    header: headerData ?? null,
    settings: settingsData ?? null,
    user,
    logoURL,
    darkLogoURL,
    siteName,
    isLoggedIn: Boolean(user),
    locale,
    dir,
  }
}
