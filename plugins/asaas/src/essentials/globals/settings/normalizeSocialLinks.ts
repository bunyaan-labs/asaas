import { normalizeLocalizedField, sanitizeUrl } from '../../../core/utils/resolveLink'

export interface SocialLinkIconValue {
  name?: string | null
}

export interface NormalizedSocialLinkItem {
  id?: string | null
  name: string | Record<string, string>
  url: string
  icon?: SocialLinkIconValue | null
  /** Legacy field preserved only as fallback when hydrating older documents */
  network?: string | null
}

const LEGACY_NETWORK_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  x: 'X',
  twitter: 'X',
  tiktok: 'TikTok',
  youtube: 'YouTube',
}

const LEGACY_NETWORK_ICONS: Record<string, string> = {
  facebook: 'FaFacebook',
  instagram: 'FaInstagram',
  linkedin: 'FaLinkedin',
  x: 'FaXTwitter',
  twitter: 'FaXTwitter',
  tiktok: 'FaTiktok',
  youtube: 'FaYoutube',
}

function extractLegacyLinkUrl(rawUrl: unknown, locale = 'en'): string {
  if (typeof rawUrl === 'string') {
    return sanitizeUrl(rawUrl)
  }
  if (rawUrl && typeof rawUrl === 'object') {
    const record = rawUrl as Record<string, unknown>
    if (record.type === 'reference' && record.reference && typeof record.reference === 'object') {
      const ref = record.reference as Record<string, unknown>
      const val = ref.value as Record<string, unknown> | undefined
      if (val && typeof val === 'object' && typeof val.slug === 'string') {
        const prefix =
          ref.relationTo && ref.relationTo !== 'pages' ? `/${String(ref.relationTo)}` : ''
        return sanitizeUrl(`${prefix}/${val.slug}`)
      }
    }
    if (typeof record.url === 'string') {
      return sanitizeUrl(record.url)
    }
    if (record.url && typeof record.url === 'object') {
      return sanitizeUrl(normalizeLocalizedField(record.url as Record<string, string>, locale))
    }
  }
  return ''
}

/**
 * Normalizes a single social link entry, migrating legacy `{ network, url: { type, url } }`
 * rows seamlessly into `{ name, url, icon: { name } }`.
 */
export function normalizeSocialLinkRow(row: unknown): NormalizedSocialLinkItem | null {
  if (!row || typeof row !== 'object') return null
  const record = row as Record<string, unknown>

  const legacyNetwork =
    typeof record.network === 'string' ? record.network.trim().toLowerCase() : ''

  const rawName = record.name
  const resolvedName: string | Record<string, string> =
    typeof rawName === 'string'
      ? rawName
      : rawName && typeof rawName === 'object'
        ? (rawName as Record<string, string>)
        : LEGACY_NETWORK_LABELS[legacyNetwork] || legacyNetwork || ''

  const resolvedUrl = extractLegacyLinkUrl(record.url)

  const rawIcon = record.icon
  const existingIconName =
    rawIcon && typeof rawIcon === 'object' && typeof (rawIcon as any).name === 'string'
      ? (rawIcon as any).name.trim()
      : ''

  const resolvedIconName =
    existingIconName || (legacyNetwork ? LEGACY_NETWORK_ICONS[legacyNetwork] || '' : '')

  return {
    ...(record.id !== undefined ? { id: record.id as string | null } : {}),
    name: resolvedName,
    url: resolvedUrl,
    icon: resolvedIconName ? { name: resolvedIconName } : { name: '' },
    ...(legacyNetwork ? { network: legacyNetwork } : {}),
  }
}

/**
 * Normalizes an array of Website Settings `socialLinks` rows cleanly.
 */
export function normalizeSocialLinks(rows: unknown): NormalizedSocialLinkItem[] {
  if (!Array.isArray(rows)) return []
  return rows
    .map((row) => normalizeSocialLinkRow(row))
    .filter((item): item is NormalizedSocialLinkItem => Boolean(item))
}

/**
 * Hydrates legacy `socialLinks` records after read so older DB documents render
 * and validate cleanly inside the updated Website Settings Admin UI.
 */
export function hydrateSocialLinksAfterRead(doc: Record<string, unknown>): void {
  if (!Array.isArray(doc.socialLinks)) return
  doc.socialLinks = normalizeSocialLinks(doc.socialLinks).map((item) => ({
    ...(item.id !== undefined ? { id: item.id } : {}),
    name: item.name,
    url: item.url,
    icon: item.icon,
  }))
}

/**
 * Normalizes incoming `socialLinks` payloads before validation so both the
 * new `{ name, url: string, icon }` format and legacy `{ network, url: LinkGroup }` payloads validate.
 */
export function normalizeSocialLinksBeforeValidate(data: Record<string, unknown>): void {
  if (!Array.isArray(data.socialLinks)) return
  data.socialLinks = normalizeSocialLinks(data.socialLinks).map((item) => ({
    ...(item.id !== undefined ? { id: item.id } : {}),
    name: item.name,
    url: item.url,
    icon: item.icon,
  }))
}
