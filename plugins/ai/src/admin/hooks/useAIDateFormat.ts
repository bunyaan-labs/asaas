'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import * as PayloadUI from '@payloadcms/ui'
import {
  AI_DATE_DISPLAY_EVENT,
  DEFAULT_AI_DATE_PREFERENCE_KEY,
  formatAIDate,
  resolveAIDateLocale,
  resolveAIDatePattern,
  type AIDateDisplayPreference,
  type AIDateFormatMode,
} from '../../utils/dateDisplay'

interface AdminCustomDateConfig {
  defaultLocale?: string
  defaultFormat?: string
  preferenceKey?: string
}

function normalizePref(
  raw: unknown,
  defaults: { defaultLocale: string; defaultFormat: string },
): AIDateDisplayPreference {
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

/**
 * Decoupled client hook for `@bunyaan/payload-ai` components.
 * Reads serializable defaults from `config.admin.custom.aiDateDisplay`,
 * per-user saved preferences from Payload's `payload-preferences`, and live
 * updates broadcast on `payload-admin-date-display-changed`.
 */
export function useAIDateFormat() {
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
    | (<T = AIDateDisplayPreference | null>(key: string) => Promise<T>)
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
    )?.custom?.aiDateDisplay as AdminCustomDateConfig | undefined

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
          : DEFAULT_AI_DATE_PREFERENCE_KEY,
    }
  }, [config])

  const [pref, setPref] = useState<AIDateDisplayPreference>(() => ({
    dateLocale: defaults.defaultLocale,
    dateFormat: defaults.defaultFormat,
  }))

  useEffect(() => {
    setPref((prev) => ({
      dateLocale: prev.dateLocale === 'auto' ? defaults.defaultLocale : prev.dateLocale,
      dateFormat: prev.dateFormat === 'auto' ? defaults.defaultFormat : prev.dateFormat,
    }))
  }, [defaults.defaultLocale, defaults.defaultFormat])

  useEffect(() => {
    let cancelled = false
    if (!user?.id || typeof getPreference !== 'function') return
    void getPreference<AIDateDisplayPreference | null>(defaults.preferenceKey)
      .then((stored) => {
        if (cancelled) return
        setPref(normalizePref(stored, defaults))
      })
      .catch(() => {
        // Ignore network errors and keep defaults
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
    window.addEventListener(AI_DATE_DISPLAY_EVENT, handler)
    return () => window.removeEventListener(AI_DATE_DISPLAY_EVENT, handler)
  }, [defaults])

  const uiLocale = i18n?.language ?? 'en'
  const effectiveLocale = useMemo(
    () => resolveAIDateLocale(pref.dateLocale, uiLocale),
    [pref.dateLocale, uiLocale],
  )

  const configAdminDateFormat =
    typeof config?.admin?.dateFormat === 'string' && config.admin.dateFormat.trim()
      ? config.admin.dateFormat.trim()
      : undefined

  const effectiveFormat =
    pref.dateFormat && pref.dateFormat !== 'auto'
      ? pref.dateFormat
      : configAdminDateFormat ?? resolveAIDatePattern('auto', effectiveLocale)

  const format = useCallback(
    (
      input: Date | string | number | null | undefined,
      opts?: { mode?: AIDateFormatMode; timeZone?: string },
    ) =>
      formatAIDate(input, {
        dateLocale: effectiveLocale,
        dateFormat: effectiveFormat,
        fallbackLocale: uiLocale,
        mode: opts?.mode ?? 'datetime',
        timeZone: opts?.timeZone,
      }),
    [effectiveLocale, effectiveFormat, uiLocale],
  )

  const formatDateTime = useCallback(
    (input: Date | string | number | null | undefined, opts?: { timeZone?: string }) =>
      format(input, { mode: 'datetime', timeZone: opts?.timeZone }),
    [format],
  )

  const formatDate = useCallback(
    (input: Date | string | number | null | undefined, opts?: { timeZone?: string }) =>
      format(input, { mode: 'date', timeZone: opts?.timeZone }),
    [format],
  )

  const formatTime = useCallback(
    (input: Date | string | number | null | undefined, opts?: { timeZone?: string }) =>
      format(input, { mode: 'time', timeZone: opts?.timeZone }),
    [format],
  )

  return {
    dateLocale: pref.dateLocale,
    dateFormat: effectiveFormat,
    effectiveLocale,
    format,
    formatDateTime,
    formatDate,
    formatTime,
  }
}
