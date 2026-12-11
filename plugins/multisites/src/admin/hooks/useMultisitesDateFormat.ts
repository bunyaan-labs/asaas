'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import * as PayloadUI from '@payloadcms/ui'

export const MULTISITES_DATE_DISPLAY_EVENT = 'payload-admin-date-display-changed' as const
export const DEFAULT_MULTISITES_DATE_PREF_KEY = 'admin-date-display' as const

export interface MultisitesDateDisplayPreference {
  dateLocale: string
  dateFormat: string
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

function resolveDateLocale(dateLocale: string | undefined | null, fallbackUi = 'en'): string {
  const clean = typeof dateLocale === 'string' ? dateLocale.trim() : ''
  if (clean && clean !== 'auto') {
    return SHORT_UI_TO_BCP47[clean.toLowerCase()] ?? clean
  }
  const uiClean = (fallbackUi || 'en').trim()
  const lower = uiClean.toLowerCase()
  if (SHORT_UI_TO_BCP47[lower]) return SHORT_UI_TO_BCP47[lower]
  if (uiClean.includes('-')) return uiClean
  const base = lower.split(/[-_]/)[0]
  return SHORT_UI_TO_BCP47[base] ?? 'en-US'
}

function resolvePattern(dateFormat: string | undefined | null, effectiveLocale: string): string {
  const clean = typeof dateFormat === 'string' ? dateFormat.trim() : ''
  if (clean && clean !== 'auto') return clean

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
  if (lower.startsWith('ar')) return 'dd/MM/yyyy, h:mm a'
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

export function formatMultisitesDate(
  input: Date | string | number | null | undefined,
  opts?: {
    dateLocale?: string | null
    dateFormat?: string | null
    fallbackLocale?: string
    mode?: 'datetime' | 'date' | 'time'
  },
): string {
  if (input === null || input === undefined || input === '') return ''
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return String(input)

  const effectiveLocale = resolveDateLocale(opts?.dateLocale, opts?.fallbackLocale ?? 'en')
  const basePattern = resolvePattern(opts?.dateFormat, effectiveLocale)
  const mode = opts?.mode ?? 'datetime'

  let pattern = basePattern
  if (mode === 'date') {
    pattern =
      basePattern
        .replace(/(?:,\s*|\s+)(?:HH|H|hh|h):mm(?::ss)?(?:\s*a)?\s*$/u, '')
        .trim() || basePattern
  } else if (mode === 'time') {
    const match = basePattern.match(/(?:HH|H|hh|h):mm(?::ss)?(?:\s*a)?/u)
    pattern = match ? match[0] : /\bHH?\b/u.test(basePattern) ? 'HH:mm' : 'h:mm a'
  }

  const safeParts = (loc: string, formatOpts: Intl.DateTimeFormatOptions) => {
    try {
      return new Intl.DateTimeFormat(loc, formatOpts).formatToParts(date)
    } catch {
      return new Intl.DateTimeFormat('en-US', formatOpts).formatToParts(date)
    }
  }
  const partVal = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? ''

  const numericParts = safeParts(effectiveLocale, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const shortMonthParts = safeParts(effectiveLocale, { month: 'short' })
  const longMonthParts = safeParts(effectiveLocale, { month: 'long' })
  const time24Parts = safeParts(effectiveLocale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const time12Parts = safeParts(effectiveLocale, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
  const latinDayParts = safeParts('en-US', { day: 'numeric' })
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

function normalizePref(
  raw: unknown,
  defaults: { defaultLocale: string; defaultFormat: string },
): MultisitesDateDisplayPreference {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { dateLocale: defaults.defaultLocale, dateFormat: defaults.defaultFormat }
  }
  const rec = raw as Record<string, unknown>
  return {
    dateLocale:
      typeof rec.dateLocale === 'string' && rec.dateLocale.trim()
        ? rec.dateLocale.trim()
        : defaults.defaultLocale,
    dateFormat:
      typeof rec.dateFormat === 'string' && rec.dateFormat.trim()
        ? rec.dateFormat.trim()
        : defaults.defaultFormat,
  }
}

export function useMultisitesDateFormat(fallbackLocaleOverride?: string) {
  let config: any
  try {
    const useConfigHook = (PayloadUI as Record<string, any>)?.useConfig
    config = typeof useConfigHook === 'function' ? useConfigHook()?.config : undefined
  } catch {
    config = undefined
  }

  let user: { id?: string | number } | null | undefined
  try {
    const useAuthHook = (PayloadUI as Record<string, any>)?.useAuth
    user = typeof useAuthHook === 'function' ? useAuthHook()?.user : undefined
  } catch {
    user = undefined
  }

  let getPreference:
    | (<T = MultisitesDateDisplayPreference | null>(key: string) => Promise<T>)
    | undefined
  try {
    const usePrefsHook = (PayloadUI as Record<string, any>)?.usePreferences
    getPreference = typeof usePrefsHook === 'function' ? usePrefsHook()?.getPreference : undefined
  } catch {
    getPreference = undefined
  }

  let i18n: { language?: string } | undefined
  try {
    const useTranslationHook = (PayloadUI as Record<string, any>)?.useTranslation
    i18n = typeof useTranslationHook === 'function' ? useTranslationHook()?.i18n : undefined
  } catch {
    i18n = undefined
  }

  const defaults = useMemo(() => {
    const customCfg = (
      config?.admin as { custom?: Record<string, unknown> } | undefined
    )?.custom?.multisitesDateDisplay as
      | { defaultLocale?: string; defaultFormat?: string; preferenceKey?: string }
      | undefined

    return {
      defaultLocale:
        typeof customCfg?.defaultLocale === 'string' && customCfg.defaultLocale.trim()
          ? customCfg.defaultLocale.trim()
          : 'auto',
      defaultFormat:
        typeof customCfg?.defaultFormat === 'string' && customCfg.defaultFormat.trim()
          ? customCfg.defaultFormat.trim()
          : 'auto',
      preferenceKey:
        typeof customCfg?.preferenceKey === 'string' && customCfg.preferenceKey.trim()
          ? customCfg.preferenceKey.trim()
          : DEFAULT_MULTISITES_DATE_PREF_KEY,
    }
  }, [config])

  const [pref, setPref] = useState<MultisitesDateDisplayPreference>(() => ({
    dateLocale: defaults.defaultLocale,
    dateFormat: defaults.defaultFormat,
  }))

  useEffect(() => {
    let cancelled = false
    if (!user?.id || typeof getPreference !== 'function') return
    void getPreference<MultisitesDateDisplayPreference | null>(defaults.preferenceKey)
      .then((stored) => {
        if (cancelled) return
        setPref(normalizePref(stored, defaults))
      })
      .catch(() => {
        // Ignore and keep defaults
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, getPreference, defaults])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          preferenceKey?: string
          dateLocale?: string
          dateFormat?: string
        }>
      ).detail
      if (!detail || (detail.preferenceKey && detail.preferenceKey !== defaults.preferenceKey)) {
        return
      }
      setPref(normalizePref(detail, defaults))
    }
    window.addEventListener(MULTISITES_DATE_DISPLAY_EVENT, handler)
    return () => window.removeEventListener(MULTISITES_DATE_DISPLAY_EVENT, handler)
  }, [defaults])

  const uiLocale = fallbackLocaleOverride ?? i18n?.language ?? 'en'
  const effectiveLocale = useMemo(
    () => resolveDateLocale(pref.dateLocale, uiLocale),
    [pref.dateLocale, uiLocale],
  )
  const configAdminDateFormat =
    typeof config?.admin?.dateFormat === 'string' && config.admin.dateFormat.trim()
      ? config.admin.dateFormat.trim()
      : undefined
  const effectiveFormat =
    pref.dateFormat && pref.dateFormat !== 'auto'
      ? pref.dateFormat
      : configAdminDateFormat ?? resolvePattern('auto', effectiveLocale)

  const formatDateTime = useCallback(
    (input: Date | string | number | null | undefined) =>
      formatMultisitesDate(input, {
        dateLocale: effectiveLocale,
        dateFormat: effectiveFormat,
        fallbackLocale: uiLocale,
        mode: 'datetime',
      }),
    [effectiveLocale, effectiveFormat, uiLocale],
  )

  const formatDate = useCallback(
    (input: Date | string | number | null | undefined) =>
      formatMultisitesDate(input, {
        dateLocale: effectiveLocale,
        dateFormat: effectiveFormat,
        fallbackLocale: uiLocale,
        mode: 'date',
      }),
    [effectiveLocale, effectiveFormat, uiLocale],
  )

  const formatTime = useCallback(
    (input: Date | string | number | null | undefined) =>
      formatMultisitesDate(input, {
        dateLocale: effectiveLocale,
        dateFormat: effectiveFormat,
        fallbackLocale: uiLocale,
        mode: 'time',
      }),
    [effectiveLocale, effectiveFormat, uiLocale],
  )

  return { effectiveLocale, dateFormat: effectiveFormat, formatDateTime, formatDate, formatTime }
}
