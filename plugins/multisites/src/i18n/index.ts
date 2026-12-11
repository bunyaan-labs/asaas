import { en } from './en'
import { ar } from './ar'

export { en, ar }

export type SupportedLocale = 'en' | 'ar'

export function resolveMultisitesLocale(locale?: string | null): SupportedLocale {
  if (typeof locale === 'string' && locale.toLowerCase().startsWith('ar')) {
    return 'ar'
  }
  return 'en'
}

export function getMultisitesTranslations(locale?: string | null) {
  return resolveMultisitesLocale(locale) === 'ar' ? ar : en
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number | undefined | null>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = vars[key]
    return val === undefined || val === null ? '' : String(val)
  })
}
