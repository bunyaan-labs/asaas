export const AI_DATE_DISPLAY_EVENT = 'payload-admin-date-display-changed' as const
export const DEFAULT_AI_DATE_PREFERENCE_KEY = 'admin-date-display' as const

export interface AIDateDisplayPreference {
  dateLocale: string
  dateFormat: string
}

export type AIDateFormatMode = 'datetime' | 'date' | 'time'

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

export function resolveAIDateLocale(
  dateLocale: string | undefined | null,
  fallbackUiLocale = 'en',
): string {
  const clean = typeof dateLocale === 'string' ? dateLocale.trim() : ''
  if (clean && clean !== 'auto') {
    return SHORT_UI_TO_BCP47[clean.toLowerCase()] ?? clean
  }
  const uiClean = (fallbackUiLocale || 'en').trim()
  const lower = uiClean.toLowerCase()
  if (SHORT_UI_TO_BCP47[lower]) return SHORT_UI_TO_BCP47[lower]
  if (uiClean.includes('-')) return uiClean
  const base = lower.split(/[-_]/)[0]
  return SHORT_UI_TO_BCP47[base] ?? 'en-US'
}

export function resolveAIDatePattern(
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

export function formatAIDate(
  input: Date | string | number | null | undefined,
  opts?: {
    dateLocale?: string | null
    dateFormat?: string | null
    fallbackLocale?: string
    mode?: AIDateFormatMode
    timeZone?: string
  },
): string {
  if (input === null || input === undefined || input === '') return ''
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return String(input)

  const effectiveLocale = resolveAIDateLocale(opts?.dateLocale, opts?.fallbackLocale ?? 'en')
  const basePattern = resolveAIDatePattern(opts?.dateFormat, effectiveLocale)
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
