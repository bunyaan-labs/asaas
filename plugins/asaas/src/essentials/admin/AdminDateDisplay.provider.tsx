'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { AcceptedLanguages, Language } from '@payloadcms/translations'
import {
  TranslationProvider,
  useAuth,
  useConfig,
  usePreferences,
  useTranslation,
} from '@payloadcms/ui'
import {
  ADMIN_DATE_DISPLAY_COOKIE,
  ADMIN_DATE_DISPLAY_EVENT,
  ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
  formatAdminDate,
  mapLocaleToPayloadDateFNSKey,
  normalizeAdminDateDisplayPref,
  resolveEffectiveDateFnsPattern,
  resolveEffectiveDateLocale,
  serializeAdminDateDisplayCookie,
  type AdminDateDisplayOptionConfig,
  type AdminDateDisplayPreference,
  type AdminDateFormatMode,
} from '@/core/utils/adminDateDisplay'
import { AdminAccountDateSettings } from './AdminAccountDateSettings'

export interface AdminDateDisplayContextValue {
  dateLocale: string
  dateFormat: string
  preferenceKey: string
  effectiveLocale: string
  effectiveDateFnsPattern: string
  setDateDisplay: (next: Partial<AdminDateDisplayPreference>) => Promise<void>
  formatDateTime: (
    date: Date | string | number | null | undefined,
    opts?: { timeZone?: string; fallbackLocale?: string },
  ) => string
  formatDate: (
    date: Date | string | number | null | undefined,
    opts?: { timeZone?: string; fallbackLocale?: string },
  ) => string
  formatTime: (
    date: Date | string | number | null | undefined,
    opts?: { timeZone?: string; fallbackLocale?: string },
  ) => string
  format: (
    date: Date | string | number | null | undefined,
    opts?: { mode?: AdminDateFormatMode; timeZone?: string; fallbackLocale?: string },
  ) => string
}

const defaultFallbackPref: AdminDateDisplayPreference = {
  dateLocale: 'auto',
  dateFormat: 'auto',
}

const AdminDateDisplayContext = createContext<AdminDateDisplayContextValue>({
  dateLocale: 'auto',
  dateFormat: 'auto',
  preferenceKey: ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
  effectiveLocale: 'en-US',
  effectiveDateFnsPattern: 'MMM d, yyyy, h:mm a',
  setDateDisplay: async () => undefined,
  formatDateTime: (d) =>
    formatAdminDate(d, defaultFallbackPref, { fallbackLocale: 'en', mode: 'datetime' }),
  formatDate: (d) =>
    formatAdminDate(d, defaultFallbackPref, { fallbackLocale: 'en', mode: 'date' }),
  formatTime: (d) =>
    formatAdminDate(d, defaultFallbackPref, { fallbackLocale: 'en', mode: 'time' }),
  format: (d, opts) =>
    formatAdminDate(d, defaultFallbackPref, {
      fallbackLocale: opts?.fallbackLocale ?? 'en',
      mode: opts?.mode ?? 'datetime',
      timeZone: opts?.timeZone,
    }),
})

function writeDatePrefCookie(pref: AdminDateDisplayPreference): void {
  if (typeof document === 'undefined') return
  const maxAge = 60 * 60 * 24 * 365
  document.cookie = `${ADMIN_DATE_DISPLAY_COOKIE}=${serializeAdminDateDisplayCookie(pref)}; path=/; max-age=${maxAge}; SameSite=Lax`
}

function clearDatePrefCookie(): void {
  if (typeof document === 'undefined') return
  document.cookie = `${ADMIN_DATE_DISPLAY_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}

function broadcastDatePref(preferenceKey: string, pref: AdminDateDisplayPreference): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(ADMIN_DATE_DISPLAY_EVENT, {
      detail: {
        preferenceKey,
        dateLocale: pref.dateLocale,
        dateFormat: pref.dateFormat,
      },
    }),
  )
}

export function AdminDateDisplayProvider({
  children,
  initialPreference,
}: {
  children: React.ReactNode
  initialPreference?: Partial<AdminDateDisplayPreference> | null
}) {
  const { config, setConfig } = useConfig()
  const { user } = useAuth()
  const { getPreference, setPreference } = usePreferences()
  const outerTranslation = useTranslation()
  const outerI18n = outerTranslation.i18n

  const pluginDefaults = useMemo(() => {
    const customCfg = (
      config?.admin as { custom?: Record<string, unknown> } | undefined
    )?.custom?.asaasDateDisplay as AdminDateDisplayOptionConfig | undefined

    return {
      defaultLocale: customCfg?.defaultLocale ?? 'auto',
      defaultFormat: customCfg?.defaultFormat ?? 'auto',
      preferenceKey: customCfg?.preferenceKey ?? ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
    }
  }, [config])

  const preferenceKey = pluginDefaults.preferenceKey

  const [pref, setPref] = useState<AdminDateDisplayPreference>(() =>
    normalizeAdminDateDisplayPref(initialPreference, pluginDefaults),
  )

  const prefRef = useRef(pref)
  prefRef.current = pref

  // Hydrate per-user preference from Payload preferences DB on mount / user switch
  useEffect(() => {
    let cancelled = false
    const userId = user?.id
    if (!userId) return

    void getPreference<AdminDateDisplayPreference | null>(preferenceKey)
      .then((stored) => {
        if (cancelled) return
        if (stored && typeof stored === 'object') {
          const normalized = normalizeAdminDateDisplayPref(stored, pluginDefaults)
          setPref(normalized)
          writeDatePrefCookie(normalized)
          broadcastDatePref(preferenceKey, normalized)
        } else {
          // Covers first login or post-"Reset Preferences"
          const defaultsPref = normalizeAdminDateDisplayPref(null, pluginDefaults)
          setPref(defaultsPref)
          clearDatePrefCookie()
          broadcastDatePref(preferenceKey, defaultsPref)
        }
      })
      .catch(() => {
        // Ignore network errors and keep current cookie/default state
      })

    return () => {
      cancelled = true
    }
  }, [user?.id, getPreference, preferenceKey, pluginDefaults])

  // Also stay in sync if another component dispatches ADMIN_DATE_DISPLAY_EVENT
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
      if (!detail || (detail.preferenceKey && detail.preferenceKey !== preferenceKey)) return
      const next = normalizeAdminDateDisplayPref(detail, pluginDefaults)
      if (
        next.dateLocale !== prefRef.current.dateLocale ||
        next.dateFormat !== prefRef.current.dateFormat
      ) {
        setPref(next)
      }
    }
    window.addEventListener(ADMIN_DATE_DISPLAY_EVENT, handler)
    return () => window.removeEventListener(ADMIN_DATE_DISPLAY_EVENT, handler)
  }, [preferenceKey, pluginDefaults])

  const uiLanguage = outerI18n?.language ?? 'en'
  const effectiveLocale = useMemo(
    () => resolveEffectiveDateLocale(pref.dateLocale, uiLanguage),
    [pref.dateLocale, uiLanguage],
  )
  const effectiveDateFnsPattern = useMemo(
    () => resolveEffectiveDateFnsPattern(pref.dateFormat, effectiveLocale),
    [pref.dateFormat, effectiveLocale],
  )

  // Keep Payload's built-in config.admin.dateFormat synchronized for DateCell, DocumentControls, etc.
  useEffect(() => {
    const isUnauthenticated = Boolean((config as { unauthenticated?: boolean } | undefined)?.unauthenticated)
    if (!config?.admin || isUnauthenticated) return
    if (config.admin.dateFormat === effectiveDateFnsPattern) return

    setConfig({
      ...config,
      admin: {
        ...config.admin,
        dateFormat: effectiveDateFnsPattern,
      },
    })
  }, [config, setConfig, effectiveDateFnsPattern])

  const setDateDisplay = useCallback(
    async (partial: Partial<AdminDateDisplayPreference>) => {
      const next = normalizeAdminDateDisplayPref(
        {
          dateLocale: partial.dateLocale ?? prefRef.current.dateLocale,
          dateFormat: partial.dateFormat ?? prefRef.current.dateFormat,
        },
        pluginDefaults,
      )
      setPref(next)
      writeDatePrefCookie(next)
      broadcastDatePref(preferenceKey, next)
      if (user?.id) {
        await setPreference(preferenceKey, next)
      }
    },
    [pluginDefaults, preferenceKey, setPreference, user?.id],
  )

  const format = useCallback(
    (
      date: Date | string | number | null | undefined,
      opts?: { mode?: AdminDateFormatMode; timeZone?: string; fallbackLocale?: string },
    ) =>
      formatAdminDate(date, pref, {
        fallbackLocale: opts?.fallbackLocale ?? uiLanguage,
        mode: opts?.mode ?? 'datetime',
        timeZone: opts?.timeZone,
      }),
    [pref, uiLanguage],
  )

  const formatDateTime = useCallback(
    (
      date: Date | string | number | null | undefined,
      opts?: { timeZone?: string; fallbackLocale?: string },
    ) => format(date, { ...opts, mode: 'datetime' }),
    [format],
  )

  const formatDate = useCallback(
    (
      date: Date | string | number | null | undefined,
      opts?: { timeZone?: string; fallbackLocale?: string },
    ) => format(date, { ...opts, mode: 'date' }),
    [format],
  )

  const formatTime = useCallback(
    (
      date: Date | string | number | null | undefined,
      opts?: { timeZone?: string; fallbackLocale?: string },
    ) => format(date, { ...opts, mode: 'time' }),
    [format],
  )

  const value: AdminDateDisplayContextValue = useMemo(
    () => ({
      dateLocale: pref.dateLocale,
      dateFormat: pref.dateFormat,
      preferenceKey,
      effectiveLocale,
      effectiveDateFnsPattern,
      setDateDisplay,
      formatDateTime,
      formatDate,
      formatTime,
      format,
    }),
    [
      pref.dateLocale,
      pref.dateFormat,
      preferenceKey,
      effectiveLocale,
      effectiveDateFnsPattern,
      setDateDisplay,
      formatDateTime,
      formatDate,
      formatTime,
      format,
    ],
  )

  const targetDateFnsKey = useMemo(() => {
    const outerKey = outerI18n?.dateFNSKey ?? 'en-US'
    if (pref.dateLocale === 'auto') return outerKey
    return mapLocaleToPayloadDateFNSKey(effectiveLocale, outerKey)
  }, [pref.dateLocale, effectiveLocale, outerI18n?.dateFNSKey])

  const shouldOverrideDateFnsLocale = Boolean(
    outerI18n &&
      targetDateFnsKey &&
      outerI18n.dateFNSKey !== targetDateFnsKey &&
      outerTranslation.languageOptions,
  )

  const forwardSwitchLanguage = useCallback(
    async (lang: string) => {
      if (outerTranslation.switchLanguage) {
        await outerTranslation.switchLanguage(lang as AcceptedLanguages)
      }
    },
    [outerTranslation],
  )

  return (
    <AdminDateDisplayContext value={value}>
      {shouldOverrideDateFnsLocale ? (
        <TranslationProvider
          dateFNSKey={targetDateFnsKey as Language['dateFNSKey']}
          fallbackLang={outerI18n.fallbackLanguage as AcceptedLanguages}
          language={outerI18n.language}
          languageOptions={outerTranslation.languageOptions}
          switchLanguageServerAction={forwardSwitchLanguage}
          translations={outerI18n.translations}
        >
          <AdminAccountDateSettings />
          {children}
        </TranslationProvider>
      ) : (
        <>
          <AdminAccountDateSettings />
          {children}
        </>
      )}
    </AdminDateDisplayContext>
  )
}

export function useAdminDateDisplay(): AdminDateDisplayContextValue {
  return useContext(AdminDateDisplayContext)
}
