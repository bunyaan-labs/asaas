import type { Header as HeaderType } from '@/payload-types'

export type HeaderNavItemLink = NonNullable<NonNullable<HeaderType['navItems']>[number]>['link']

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
