export const ADMIN_DATE_DISPLAY_PREFERENCE_KEY = 'admin-date-display' as const
export const ADMIN_DATE_DISPLAY_COOKIE = 'asaas-admin-date-pref' as const
export const ADMIN_DATE_DISPLAY_EVENT = 'payload-admin-date-display-changed' as const

export interface AdminDateDisplayPreference {
  dateLocale: string
  dateFormat: string
}

export interface AdminDateDisplayOptionConfig {
  defaultLocale?: string
  defaultFormat?: string
  preferenceKey?: string
}

export type AdminDateFormatMode = 'datetime' | 'date' | 'time'

export interface AdminDateSelectOption {
  value: string
  label: {
    en: string
    ar: string
  }
}

export const ADMIN_DATE_LOCALE_OPTIONS: readonly AdminDateSelectOption[] = [
  { value: 'auto', label: { en: 'Auto (match admin language)', ar: 'تلقائي (مطابق للغة لوحة التحكم)' } },
  { value: 'en-US', label: { en: 'English (US) — en-US', ar: 'الإنجليزية (الولايات المتحدة) — en-US' } },
  { value: 'en-GB', label: { en: 'English (UK) — en-GB', ar: 'الإنجليزية (المملكة المتحدة) — en-GB' } },
  { value: 'ar-SA', label: { en: 'Arabic (Saudi Arabia) — ar-SA', ar: 'العربية (السعودية) — ar-SA' } },
  { value: 'ar-EG', label: { en: 'Arabic (Egypt) — ar-EG', ar: 'العربية (مصر) — ar-EG' } },
  { value: 'ar-AE', label: { en: 'Arabic (UAE) — ar-AE', ar: 'العربية (الإمارات) — ar-AE' } },
  { value: 'fr-FR', label: { en: 'French (France) — fr-FR', ar: 'الفرنسية (فرنسا) — fr-FR' } },
  { value: 'de-DE', label: { en: 'German (Germany) — de-DE', ar: 'الألمانية (ألمانيا) — de-DE' } },
  { value: 'es-ES', label: { en: 'Spanish (Spain) — es-ES', ar: 'الإسبانية (إسبانيا) — es-ES' } },
  { value: 'tr-TR', label: { en: 'Turkish (Turkey) — tr-TR', ar: 'التركية (تركيا) — tr-TR' } },
  { value: 'ja-JP', label: { en: 'Japanese (Japan) — ja-JP', ar: 'اليابانية (اليابان) — ja-JP' } },
  { value: 'zh-CN', label: { en: 'Chinese (Simplified) — zh-CN', ar: 'الصينية (المبسطة) — zh-CN' } },
] as const

export const ADMIN_DATE_FORMAT_OPTIONS: readonly AdminDateSelectOption[] = [
  { value: 'auto', label: { en: 'Auto (based on date locale)', ar: 'تلقائي (حسب لغة التاريخ)' } },
  { value: 'dd/MM/yyyy, HH:mm', label: { en: 'DD/MM/YYYY, 24h (dd/MM/yyyy, HH:mm)', ar: 'يوم/شهر/سنة، 24 ساعة (dd/MM/yyyy, HH:mm)' } },
  { value: 'dd/MM/yyyy, h:mm a', label: { en: 'DD/MM/YYYY, 12h (dd/MM/yyyy, h:mm a)', ar: 'يوم/شهر/سنة، 12 ساعة (dd/MM/yyyy, h:mm a)' } },
  { value: 'MM/dd/yyyy, h:mm a', label: { en: 'MM/DD/YYYY, 12h (MM/dd/yyyy, h:mm a)', ar: 'شهر/يوم/سنة، 12 ساعة (MM/dd/yyyy, h:mm a)' } },
  { value: 'yyyy-MM-dd HH:mm', label: { en: 'ISO-style (yyyy-MM-dd HH:mm)', ar: 'قياسي (yyyy-MM-dd HH:mm)' } },
  { value: 'd MMM yyyy, HH:mm', label: { en: 'Day Month Year, 24h (d MMM yyyy, HH:mm)', ar: 'يوم شهر سنة، 24 ساعة (d MMM yyyy, HH:mm)' } },
  { value: 'MMM d, yyyy, h:mm a', label: { en: 'Month Day, Year, 12h (MMM d, yyyy, h:mm a)', ar: 'شهر يوم، سنة، 12 ساعة (MMM d, yyyy, h:mm a)' } },
  { value: 'MMMM do yyyy, h:mm a', label: { en: 'Full Month Day Year (MMMM do yyyy, h:mm a)', ar: 'اسم الشهر الكامل (MMMM do yyyy, h:mm a)' } },
] as const

export function normalizeAdminDateDisplayPref(
  raw: unknown,
  defaults?: { defaultLocale?: string; defaultFormat?: string },
): AdminDateDisplayPreference {
  const defaultLocale =
    typeof defaults?.defaultLocale === 'string' && defaults.defaultLocale.trim()
      ? defaults.defaultLocale.trim()
      : 'auto'
  const defaultFormat =
    typeof defaults?.defaultFormat === 'string' && defaults.defaultFormat.trim()
      ? defaults.defaultFormat.trim()
      : 'auto'

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { dateLocale: defaultLocale, dateFormat: defaultFormat }
  }

  const record = raw as Record<string, unknown>
  const dateLocale =
    typeof record.dateLocale === 'string' && record.dateLocale.trim()
      ? record.dateLocale.trim()
      : defaultLocale
  const dateFormat =
    typeof record.dateFormat === 'string' && record.dateFormat.trim()
      ? record.dateFormat.trim()
      : defaultFormat

  return { dateLocale, dateFormat }
}

export function parseAdminDateDisplayCookie(
  rawCookieValue: string | undefined | null,
): Partial<AdminDateDisplayPreference> | null {
  if (!rawCookieValue || typeof rawCookieValue !== 'string') return null
  try {
    const decoded = decodeURIComponent(rawCookieValue)
    const parsed = JSON.parse(decoded)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const rec = parsed as Record<string, unknown>
    const result: Partial<AdminDateDisplayPreference> = {}
    if (typeof rec.dateLocale === 'string' && rec.dateLocale.trim()) {
      result.dateLocale = rec.dateLocale.trim()
    }
    if (typeof rec.dateFormat === 'string' && rec.dateFormat.trim()) {
      result.dateFormat = rec.dateFormat.trim()
    }
    return Object.keys(result).length > 0 ? result : null
  } catch {
    return null
  }
}

export function serializeAdminDateDisplayCookie(pref: AdminDateDisplayPreference): string {
  return encodeURIComponent(
    JSON.stringify({
      dateLocale: pref.dateLocale,
      dateFormat: pref.dateFormat,
    }),
  )
}

const SHORT_UI_TO_BCP47: Record<string, string> = {
  ar: 'ar-SA',
  en: 'en-US',
  fr: 'fr-FR',
  de: 'de-DE',
  es: 'es-ES',
  it: 'it-IT',
  tr: 'tr-TR',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  'zh-cn': 'zh-CN',
  'zh-tw': 'zh-TW',
  pt: 'pt-PT',
  nl: 'nl-NL',
  ru: 'ru-RU',
}

export function resolveEffectiveDateLocale(
  dateLocale: string | undefined | null,
  fallbackUiLocale = 'en',
): string {
  const clean = typeof dateLocale === 'string' ? dateLocale.trim() : ''
  if (clean && clean !== 'auto') {
    const mapped = SHORT_UI_TO_BCP47[clean.toLowerCase()]
    return mapped ?? clean
  }
  const uiClean = (fallbackUiLocale || 'en').trim()
  const lower = uiClean.toLowerCase()
  if (SHORT_UI_TO_BCP47[lower]) return SHORT_UI_TO_BCP47[lower]
  const base = lower.split(/[-_]/)[0]
  if (uiClean.includes('-')) return uiClean
  return SHORT_UI_TO_BCP47[base] ?? 'en-US'
}

export function resolveEffectiveDateFnsPattern(
  dateFormat: string | undefined | null,
  effectiveLocale: string,
): string {
  const clean = typeof dateFormat === 'string' ? dateFormat.trim() : ''
  if (clean && clean !== 'auto') {
    return clean
  }

  const lower = effectiveLocale.toLowerCase()
  if (
    lower === 'en-gb' ||
    lower.startsWith('fr') ||
    lower.startsWith('de') ||
    lower.startsWith('es') ||
    lower.startsWith('it') ||
    lower.startsWith('nl') ||
    lower.startsWith('pt') ||
    lower.startsWith('tr')
  ) {
    return 'dd/MM/yyyy, HH:mm'
  }
  if (lower.startsWith('ar')) {
    return 'dd/MM/yyyy, h:mm a'
  }
  if (lower.startsWith('ja') || lower.startsWith('zh') || lower.startsWith('ko')) {
    return 'yyyy-MM-dd HH:mm'
  }
  return 'MMM d, yyyy, h:mm a'
}

const PAYLOAD_DATE_FNS_EXACT: Record<string, string> = {
  ar: 'ar',
  az: 'az',
  bg: 'bg',
  ca: 'ca',
  cs: 'cs',
  da: 'da',
  de: 'de',
  'en-us': 'en-US',
  es: 'es',
  et: 'et',
  'fa-ir': 'fa-IR',
  fa: 'fa-IR',
  fr: 'fr',
  he: 'he',
  hr: 'hr',
  hu: 'hu',
  id: 'id',
  is: 'is',
  it: 'it',
  ja: 'ja',
  ko: 'ko',
  lt: 'lt',
  lv: 'lv',
  nb: 'nb',
  nl: 'nl',
  pl: 'pl',
  pt: 'pt',
  ro: 'ro',
  ru: 'ru',
  sk: 'sk',
  sv: 'sv',
  ta: 'ta',
  th: 'th',
  tr: 'tr',
  uk: 'uk',
  vi: 'vi',
  'zh-cn': 'zh-CN',
  'zh-tw': 'zh-TW',
  zh: 'zh-CN',
}

/**
 * Strictly maps a BCP 47 locale tag to one of the supported `@payloadcms/translations`
 * `importDateFNSLocale` keys so Payload's internal `DateCell` / `DocumentControls`
 * never receives an unsupported key that resolves to `undefined`.
 */
export function mapLocaleToPayloadDateFNSKey(
  bcp47Locale: string,
  fallbackKey = 'en-US',
): string {
  const lower = (bcp47Locale || '').trim().toLowerCase().replace(/_/g, '-')
  if (!lower || lower === 'auto') return fallbackKey
  if (PAYLOAD_DATE_FNS_EXACT[lower]) return PAYLOAD_DATE_FNS_EXACT[lower]

  const base = lower.split('-')[0]
  if (base === 'en') return 'en-US'
  if (base === 'zh') {
    return lower.includes('tw') || lower.includes('hk') || lower.includes('hant')
      ? 'zh-TW'
      : 'zh-CN'
  }
  if (PAYLOAD_DATE_FNS_EXACT[base]) return PAYLOAD_DATE_FNS_EXACT[base]
  return fallbackKey
}

function getEnglishOrdinal(day: number): string {
  const mod100 = day % 100
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`
  switch (day % 10) {
    case 1:
      return `${day}st`
    case 2:
      return `${day}nd`
    case 3:
      return `${day}rd`
    default:
      return `${day}th`
  }
}

function stripTimeFromPattern(pattern: string): string {
  const stripped = pattern
    .replace(/(?:,\s*|\s+)(?:HH|H|hh|h):mm(?::ss)?(?:\s*a)?\s*$/u, '')
    .trim()
  return stripped || pattern
}

function extractTimeFromPattern(pattern: string): string {
  const match = pattern.match(/(?:HH|H|hh|h):mm(?::ss)?(?:\s*a)?/u)
  if (match) return match[0]
  return /\bHH?\b/u.test(pattern) ? 'HH:mm' : 'h:mm a'
}

export function formatAdminDate(
  input: Date | string | number | null | undefined,
  pref?: Partial<AdminDateDisplayPreference> | null,
  opts?: {
    fallbackLocale?: string
    mode?: AdminDateFormatMode
    timeZone?: string
  },
): string {
  if (input === null || input === undefined || input === '') return ''
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return String(input)

  const fallbackLocale = opts?.fallbackLocale ?? 'en'
  const effectiveLocale = resolveEffectiveDateLocale(pref?.dateLocale, fallbackLocale)
  const basePattern = resolveEffectiveDateFnsPattern(pref?.dateFormat, effectiveLocale)
  const mode = opts?.mode ?? 'datetime'
  const timeZone = opts?.timeZone

  let pattern = basePattern
  if (mode === 'date') {
    pattern = stripTimeFromPattern(basePattern)
  } else if (mode === 'time') {
    pattern = extractTimeFromPattern(basePattern)
  }

  const safeFormatParts = (
    loc: string,
    formatOpts: Intl.DateTimeFormatOptions,
  ): Intl.DateTimeFormatPart[] => {
    try {
      return new Intl.DateTimeFormat(loc, {
        ...formatOpts,
        ...(timeZone ? { timeZone } : {}),
      }).formatToParts(date)
    } catch {
      return new Intl.DateTimeFormat('en-US', {
        ...formatOpts,
        ...(timeZone ? { timeZone } : {}),
      }).formatToParts(date)
    }
  }

  const partVal = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ''

  const numericParts = safeFormatParts(effectiveLocale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const shortMonthParts = safeFormatParts(effectiveLocale, { month: 'short' })
  const longMonthParts = safeFormatParts(effectiveLocale, { month: 'long' })
  const time24Parts = safeFormatParts(effectiveLocale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const time12Parts = safeFormatParts(effectiveLocale, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
  const latinDayParts = safeFormatParts('en-US', { day: 'numeric' })
  const latinDayNum = Number(partVal(latinDayParts, 'day')) || date.getDate()

  const monthNumeric = partVal(numericParts, 'month')
  const dayNumeric = partVal(numericParts, 'day')

  const tokens: Record<string, string> = {
    yyyy: partVal(numericParts, 'year'),
    MMMM: partVal(longMonthParts, 'month'),
    MMM: partVal(shortMonthParts, 'month'),
    MM: monthNumeric.padStart(2, '0'),
    M: monthNumeric.replace(/^0(?=\d)/u, ''),
    dd: dayNumeric.padStart(2, '0'),
    do: effectiveLocale.toLowerCase().startsWith('en')
      ? getEnglishOrdinal(latinDayNum)
      : dayNumeric.replace(/^0(?=\d)/u, ''),
    d: dayNumeric.replace(/^0(?=\d)/u, ''),
    HH: partVal(time24Parts, 'hour').padStart(2, '0'),
    H: partVal(time24Parts, 'hour').replace(/^0(?=\d)/u, ''),
    hh: partVal(time12Parts, 'hour').padStart(2, '0'),
    h: partVal(time12Parts, 'hour').replace(/^0(?=\d)/u, ''),
    mm: partVal(time24Parts, 'minute').padStart(2, '0'),
    ss: partVal(time24Parts, 'second').padStart(2, '0'),
    a: partVal(time12Parts, 'dayPeriod') || '',
  }

  return pattern.replace(
    /yyyy|MMMM|MMM|MM|M|dd|do|d|HH|H|hh|h|mm|ss|a/gu,
    (matched) => tokens[matched] ?? matched,
  )
}
