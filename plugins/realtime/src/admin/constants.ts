/**
 * Shared admin UI constants for in-app alerts and notifications.
 */

export interface PriorityStyle {
  border: string
  color: string
  bg: string
  dot: string
  badge: string
  badgeText: string
  labels: {
    en: string
    ar: string
  }
}

export const PRIORITY_STYLES: Record<string, PriorityStyle> = {
  '1': {
    border: '#3b82f6',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.12)',
    dot: '#3b82f6',
    badge: 'rgba(59, 130, 246, 0.12)',
    badgeText: '#2563eb',
    labels: { en: 'Low', ar: 'منخفض' },
  },
  '2': {
    border: '#3b82f6',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.12)',
    dot: '#3b82f6',
    badge: 'rgba(59, 130, 246, 0.12)',
    badgeText: '#2563eb',
    labels: { en: 'Low', ar: 'منخفض' },
  },
  '3': {
    border: '#f59e0b',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.14)',
    dot: '#f59e0b',
    badge: 'rgba(245, 158, 11, 0.14)',
    badgeText: '#d97706',
    labels: { en: 'Medium', ar: 'متوسط' },
  },
  '4': {
    border: '#f97316',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.15)',
    dot: '#f97316',
    badge: 'rgba(249, 115, 22, 0.15)',
    badgeText: '#ea580c',
    labels: { en: 'High', ar: 'مرتفع' },
  },
  '5': {
    border: '#ef4444',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.15)',
    dot: '#ef4444',
    badge: 'rgba(239, 68, 68, 0.15)',
    badgeText: '#dc2626',
    labels: { en: 'Critical', ar: 'حرج' },
  },
}

/** Convenience alias for PRIORITY_STYLES */
export const PRIORITY_META = PRIORITY_STYLES

export const CLASSIFICATION_ICONS: Record<string, string> = {
  info: 'ℹ️',
  warning: '⚠️',
  danger: '🚨',
}

/**
 * Resolves the current admin locale from prop, cookie, or HTML lang attribute.
 * Returns the locale string as-is; defaults to 'en'.
 */
export function resolveAdminLocale(propLocale?: string): string {
  if (propLocale) return propLocale
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|;\s*)payload-lng=([^;]*)/)
    if (match?.[1]) return match[1]
    const htmlLang = document.documentElement.lang
    if (htmlLang) return htmlLang
  }
  return 'en'
}
