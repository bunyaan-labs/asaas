export const RTL_LOCALES = new Set([
  'ar', 'fa', 'he', 'ur', 'arc', 'dv', 'ps', 'ku', 'ug', 'syr', 'yi',
])

export function isRtlLocale(code: string): boolean {
  return RTL_LOCALES.has(code?.toLowerCase()?.split('-')[0] ?? '')
}

export function getLocaleDirection(code: string): 'ltr' | 'rtl' {
  return isRtlLocale(code) ? 'rtl' : 'ltr'
}
