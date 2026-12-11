export interface LinkField {
  type?: string | null
  newTab?: boolean | null
  url?: string | null
  label?: string | Record<string, string> | null
  reference?: {
    relationTo: 'pages' | 'posts'
    value: string | number | { slug?: string }
  } | null
}

/**
 * Normalizes a potentially-localized Payload field value.
 * When Payload returns `{en: 'Hello', ar: 'مرحبا'}` instead of a plain string
 * (e.g. when locale is missing or fallback mode returns all locales),
 * this picks the correct locale string or falls back gracefully.
 */
export const normalizeLocalizedField = (
  value: string | Record<string, string> | null | undefined,
  locale = 'en',
): string => {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    return value[locale] || value.en || value.ar || Object.values(value).find(Boolean) || ''
  }
  return ''
}

export const sanitizeUrl = (url: string | null | undefined): string => {
  if (!url) return ''
  const trimmed = url.trim()
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('?') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return trimmed
  }
  if (trimmed.includes('.')) {
    return `https://${trimmed}`
  }
  return trimmed
}

/**
 * Resolves a Payload CMS link group field into a standardized format
 * containing the final URL (href), the label, and whether it should open in a new tab.
 */
export const resolveLink = (linkObj?: LinkField | null, locale = 'en') => {
  if (!linkObj) return null
  const rawHref =
    linkObj.type === 'reference' &&
    linkObj.reference &&
    typeof linkObj.reference.value === 'object' &&
    linkObj.reference.value &&
    linkObj.reference.value.slug
      ? `${linkObj.reference.relationTo !== 'pages' ? `/${linkObj.reference.relationTo}` : ''}/${
          linkObj.reference.value.slug
        }`
      : linkObj.url

  const href = sanitizeUrl(rawHref)

  return {
    href: href || '',
    label: normalizeLocalizedField(linkObj.label, locale),
    newTab: !!linkObj.newTab,
  }
}
