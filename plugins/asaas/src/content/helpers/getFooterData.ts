import { getCachedGlobal } from '../../export/payload'
import { getRequestLocale } from '../../core'
import { localeDir } from '../../essentials/providers/types'
import type { Footer as FooterType, Setting } from '../../payload-types'
import { normalizeSocialLinks } from '../../essentials/globals/settings/normalizeSocialLinks'

async function getResolvedConfig(): Promise<any> {
  const configModule = await import('@payload-config')
  const configPromise = configModule.default || configModule
  return await configPromise
}

export interface GetFooterDataOptions {
  /** Global slug to fetch (defaults to configured footer global slug or `'footer'`) */
  slug?: string
  /** Relationship population depth (default: `1`) */
  depth?: number
  /** Explicit locale override (defaults to active request locale) */
  locale?: string
}

export interface AsaasFooterData<TFooter = FooterType> {
  footer: TFooter | null
  settings: Setting | null
  logoURL: string | null
  darkLogoURL: string | null
  siteName: string | null
  socialLinks: NonNullable<Setting['socialLinks']>
  contactInfo: {
    phone?: string | null
    email?: string | null
    whatsapp?: string | null
    address?: string | null
  }
  locale: string
  dir: 'ltr' | 'rtl'
}

/**
 * Server-side helper to fetch and resolve all Footer and Site Settings data.
 * Supports a generic type parameter (`getFooterData<MyFooterType>()`) and optional
 * custom slug/depth/locale overrides for apps that replace the default Footer global.
 */
export async function getFooterData<TFooter = FooterType>(
  options?: GetFooterDataOptions,
): Promise<AsaasFooterData<TFooter>> {
  const locale = options?.locale || (await getRequestLocale())
  const dir = localeDir(locale)
  const depth = options?.depth ?? 1

  let resolvedSlug = options?.slug
  if (!resolvedSlug) {
    try {
      const cfg = await getResolvedConfig()
      resolvedSlug = (cfg?.custom as any)?.footerGlobalSlug || 'footer'
    } catch {
      resolvedSlug = 'footer'
    }
  }
  const targetSlug = resolvedSlug || 'footer'

  const [footerData, settingsData] = await Promise.all([
    getCachedGlobal(
      targetSlug,
      depth,
    )(locale)
      .then((res) => (res as TFooter) ?? null)
      .catch(() => null),
    getCachedGlobal(
      'settings',
      1,
    )(locale)
      .then((res) => (res as Setting) ?? null)
      .catch(() => null),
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
  const socialLinks = normalizeSocialLinks(settingsData?.socialLinks) as NonNullable<
    Setting['socialLinks']
  >

  const contactInfo = {
    phone: settingsData?.phone || null,
    email: settingsData?.email || null,
    whatsapp: settingsData?.whatsapp || null,
    address: settingsData?.address || null,
  }

  return {
    footer: footerData ?? null,
    settings: settingsData ?? null,
    logoURL,
    darkLogoURL,
    siteName,
    socialLinks,
    contactInfo,
    locale,
    dir,
  }
}
