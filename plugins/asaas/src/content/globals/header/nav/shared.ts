import type { Header as HeaderType } from '@/payload-types'

export type HeaderNavItemLink = NonNullable<NonNullable<HeaderType['navItems']>[number]>['link']

export type HeaderNavChildItem = {
  id?: string | null
  link?: HeaderNavItemLink
  description?: string | null
}

export type HeaderNavItem = {
  id?: string | null
  link?: HeaderNavItemLink
  children: HeaderNavChildItem[]
}

export const getHrefFromLink = (link?: HeaderNavItemLink | null): string | null => {
  if (!link) return null

  if (
    link.type === 'reference' &&
    typeof link.reference?.value === 'object' &&
    (link.reference.value as any)?.slug
  ) {
    const slug = (link.reference.value as any).slug as string
    const prefix = link.reference?.relationTo !== 'pages' ? `/${link.reference?.relationTo}` : ''
    return `${prefix}/${slug}`
  }

  return link.url ?? null
}

export const isActiveHref = (pathname: string, href: string): boolean => {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export const getLocalizedLabel = (label: any, locale: string): string => {
  if (typeof label === 'string') return label
  if (typeof label === 'object' && label !== null) {
    return label[locale] || label.en || label.ar || ''
  }
  return ''
}

export const normalizeHeaderNavItems = (rawItems?: HeaderType['navItems'] | null): HeaderNavItem[] => {
  if (!Array.isArray(rawItems)) return []

  const normalized: HeaderNavItem[] = []

  for (const rawItem of rawItems) {
    if (!rawItem) continue

    const rawChildren = Array.isArray((rawItem as any).children)
      ? ((rawItem as any).children as Array<Record<string, any>>)
      : []

    const children: HeaderNavChildItem[] = rawChildren
      .filter((child) => {
        if (!child?.link) return false
        const href = getHrefFromLink(child.link)
        const label = getLocalizedLabel(child.link?.label, 'en').trim()
        return Boolean(href || label)
      })
      .map((child) => ({
        id: child.id ?? null,
        link: child.link as HeaderNavItemLink,
        description: typeof child.description === 'string' ? child.description : null,
      }))

    const link = rawItem.link as HeaderNavItemLink | undefined
    const href = getHrefFromLink(link)
    const label = getLocalizedLabel(link?.label, 'en').trim()

    if (href || label || children.length > 0) {
      normalized.push({
        id: (rawItem as any).id ?? null,
        link,
        children,
      })
    }
  }

  return normalized
}

export const isHeaderDropdownItem = (item: HeaderNavItem): boolean =>
  Array.isArray(item.children) && item.children.length > 0

export const isHeaderNavItemActive = (pathname: string, item: HeaderNavItem): boolean => {
  const parentHref = getHrefFromLink(item.link)
  if (parentHref && isActiveHref(pathname, parentHref)) return true

  return item.children.some((child) => {
    const childHref = getHrefFromLink(child.link)
    return Boolean(childHref && isActiveHref(pathname, childHref))
  })
}

export const hasHeaderDrawerContent = ({
  navItems,
  ctas,
  showSearch,
  showLanguage,
  showCurrency,
  showThemeModes,
  languages,
  currencies,
}: {
  navItems: HeaderNavItem[]
  ctas: Array<any>
  showSearch: boolean
  showLanguage: boolean
  showCurrency: boolean
  showThemeModes: boolean
  languages: string[]
  currencies: string[]
}): boolean => {
  const hasVisibleNavItems = navItems.some((item) => {
    if (isHeaderDropdownItem(item)) return true
    const href = getHrefFromLink(item.link)
    const label = getLocalizedLabel(item.link?.label, 'en').trim()
    return Boolean(href || label)
  })

  const hasVisibleCtas =
    Array.isArray(ctas) &&
    ctas.some((cta) => Boolean(getHrefFromLink(cta?.button?.link) || cta?.button?.link?.onClick))

  const hasLanguageControl = Boolean(showLanguage)
  const hasCurrencyControl = Boolean(showCurrency && currencies.length > 0)
  const hasThemeControl = Boolean(showThemeModes)
  const hasSearchControl = Boolean(showSearch)

  // Unused param retained in signature for explicit caller parity
  void languages

  return (
    hasVisibleNavItems ||
    hasVisibleCtas ||
    hasSearchControl ||
    hasLanguageControl ||
    hasCurrencyControl ||
    hasThemeControl
  )
}

export interface HeaderCtaVisualProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'link' | 'destructive' | 'custom' | string
  backgroundColor?: string
  textColor?: string
  borderColor?: string
  [key: string]: any
}

/**
 * Adapts CTA button colors so buttons inside the brand-themed Header stay high-contrast
 * and never blend invisibly into `--header-bg` (e.g. when `--header-bg` matches `--primary`).
 * Explicit author overrides (`backgroundColor` / `textColor`) are always preserved.
 */
export const resolveHeaderCtaButtonProps = <T extends HeaderCtaVisualProps>(
  buttonProps: T,
): T => {
  if (buttonProps.backgroundColor || buttonProps.textColor) {
    return buttonProps
  }

  const variant = buttonProps.variant || 'primary'

  switch (variant) {
    case 'primary':
    case 'default':
      return {
        ...buttonProps,
        backgroundColor: 'var(--header-foreground, var(--primary-foreground))',
        textColor: 'var(--header-bg, var(--primary))',
        borderColor: 'var(--header-foreground, var(--primary-foreground))',
      }
    case 'secondary':
      return {
        ...buttonProps,
        backgroundColor: 'color-mix(in srgb, var(--header-foreground, var(--primary-foreground)) 16%, transparent)',
        textColor: 'var(--header-foreground, var(--primary-foreground))',
        borderColor: 'color-mix(in srgb, var(--header-foreground, var(--primary-foreground)) 28%, transparent)',
      }
    case 'outline':
      return {
        ...buttonProps,
        backgroundColor: 'transparent',
        textColor: 'var(--header-foreground, var(--primary-foreground))',
        borderColor: 'color-mix(in srgb, var(--header-foreground, var(--primary-foreground)) 60%, transparent)',
      }
    case 'ghost':
      return {
        ...buttonProps,
        backgroundColor: 'transparent',
        textColor: 'var(--header-foreground, var(--primary-foreground))',
        borderColor: 'color-mix(in srgb, var(--header-foreground, var(--primary-foreground)) 30%, transparent)',
      }
    case 'link':
      return {
        ...buttonProps,
        backgroundColor: 'transparent',
        textColor: 'var(--header-foreground, var(--primary-foreground))',
      }
    default:
      return buttonProps
  }
}
