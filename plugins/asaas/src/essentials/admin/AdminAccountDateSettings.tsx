'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import { FieldLabel, ReactSelect, toast, useConfig, useTranslation } from '@payloadcms/ui'
import type { Option } from '@payloadcms/ui/elements/ReactSelect'
import {
  ADMIN_DATE_FORMAT_OPTIONS,
  ADMIN_DATE_LOCALE_OPTIONS,
  formatAdminDate,
  resolveEffectiveDateLocale,
} from '@/core/utils/adminDateDisplay'
import { useAdminDateDisplay } from './AdminDateDisplay.provider'

const SETTINGS_CONTAINER_ATTR = 'data-asaas-date-settings'

export function AdminAccountDateSettings() {
  const pathname = usePathname()
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const {
    dateLocale,
    dateFormat,
    effectiveLocale,
    setDateDisplay,
  } = useAdminDateDisplay()

  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  const [saving, setSaving] = useState(false)

  const baseAdminRoute = (config?.routes?.admin ?? '/admin').replace(/\/+$/, '')
  const isAccountPage =
    pathname === `${baseAdminRoute}/account` || pathname === `${baseAdminRoute}/account/`

  const isArabic = (i18n?.language ?? 'en').toLowerCase().startsWith('ar')

  useEffect(() => {
    if (!isAccountPage || typeof document === 'undefined') {
      document.querySelectorAll(`[${SETTINGS_CONTAINER_ATTR}="true"]`).forEach((el) => el.remove())
      setPortalTarget(null)
      return
    }

    const ensureHost = () => {
      const langSection = document.querySelector<HTMLElement>('.payload-settings__language')
      if (!langSection || !langSection.parentElement) return

      let host = document.querySelector<HTMLElement>(`[${SETTINGS_CONTAINER_ATTR}="true"]`)
      if (!host) {
        host = document.createElement('div')
        host.className = 'payload-settings__date-display'
        host.setAttribute(SETTINGS_CONTAINER_ATTR, 'true')
        host.style.marginTop = '1.25rem'
        host.style.marginBottom = '1.25rem'
        host.style.display = 'flex'
        host.style.flexDirection = 'column'
        host.style.gap = '1rem'
      }

      if (langSection.nextElementSibling !== host) {
        langSection.after(host)
      }

      setPortalTarget((prev) => (prev === host ? prev : host))
    }

    ensureHost()
    const observer = new MutationObserver(() => ensureHost())
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      document.querySelectorAll(`[${SETTINGS_CONTAINER_ATTR}="true"]`).forEach((el) => el.remove())
      setPortalTarget(null)
    }
  }, [isAccountPage])

  const previewNow = useMemo(() => new Date(), [])

  const localeOptions: Option<string>[] = useMemo(() => {
    return ADMIN_DATE_LOCALE_OPTIONS.map((opt) => ({
      label: isArabic ? opt.label.ar : opt.label.en,
      value: opt.value,
    }))
  }, [isArabic])

  const formatOptions: Option<string>[] = useMemo(() => {
    const previewLocale = resolveEffectiveDateLocale(dateLocale, i18n?.language ?? 'en')
    return ADMIN_DATE_FORMAT_OPTIONS.map((opt) => {
      const baseLabel = isArabic ? opt.label.ar : opt.label.en
      const example = formatAdminDate(
        previewNow,
        { dateLocale: previewLocale, dateFormat: opt.value },
        { fallbackLocale: i18n?.language ?? 'en' },
      )
      return {
        label: example ? `${baseLabel} — ${example}` : baseLabel,
        value: opt.value,
      }
    })
  }, [dateLocale, i18n?.language, isArabic, previewNow])

  const selectedLocaleOption = useMemo(
    () =>
      localeOptions.find((o) => o.value === dateLocale) ?? {
        label: dateLocale,
        value: dateLocale,
      },
    [localeOptions, dateLocale],
  )

  const selectedFormatOption = useMemo(
    () =>
      formatOptions.find((o) => o.value === dateFormat) ?? {
        label: dateFormat,
        value: dateFormat,
      },
    [formatOptions, dateFormat],
  )

  const livePreviewText = useMemo(
    () =>
      formatAdminDate(
        new Date(),
        { dateLocale, dateFormat },
        { fallbackLocale: i18n?.language ?? 'en' },
      ),
    [dateLocale, dateFormat, i18n?.language],
  )

  if (!isAccountPage || !portalTarget) {
    return null
  }

  const handleLocaleChange = async (selected: Option | Option[] | null | undefined) => {
    const picked = Array.isArray(selected) ? selected[0] : selected
    const nextLocale = typeof picked?.value === 'string' ? picked.value : null
    if (!nextLocale || nextLocale === dateLocale) return
    setSaving(true)
    try {
      await setDateDisplay({ dateLocale: nextLocale })
      toast.success(isArabic ? 'تم تحديث لغة عرض التاريخ' : 'Date locale preference saved')
    } catch {
      toast.error(isArabic ? 'تعذر حفظ لغة التاريخ' : 'Failed to save date locale preference')
    } finally {
      setSaving(false)
    }
  }

  const handleFormatChange = async (selected: Option | Option[] | null | undefined) => {
    const picked = Array.isArray(selected) ? selected[0] : selected
    const nextFormat = typeof picked?.value === 'string' ? picked.value : null
    if (!nextFormat || nextFormat === dateFormat) return
    setSaving(true)
    try {
      await setDateDisplay({ dateFormat: nextFormat })
      toast.success(isArabic ? 'تم تحديث صيغة عرض التاريخ' : 'Date display format saved')
    } catch {
      toast.error(isArabic ? 'تعذر حفظ صيغة التاريخ' : 'Failed to save date display format')
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <>
      <div>
        <FieldLabel
          htmlFor="admin-date-locale-select"
          label={isArabic ? 'لغة عرض التاريخ' : 'Date Locale'}
        />
        <ReactSelect
          inputId="admin-date-locale-select"
          isClearable={false}
          disabled={saving}
          options={localeOptions}
          value={selectedLocaleOption}
          onChange={(val) => {
            void handleLocaleChange(val)
          }}
        />
      </div>

      <div>
        <FieldLabel
          htmlFor="admin-date-format-select"
          label={isArabic ? 'تنسيق عرض التاريخ' : 'Date Display Format'}
        />
        <ReactSelect
          inputId="admin-date-format-select"
          isClearable={false}
          disabled={saving}
          options={formatOptions}
          value={selectedFormatOption}
          onChange={(val) => {
            void handleFormatChange(val)
          }}
        />
        <div
          style={{
            marginTop: '6px',
            fontSize: '12px',
            color: 'var(--theme-elevation-500, #6b7280)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
          }}
        >
          <span>{isArabic ? 'معاينة:' : 'Preview:'}</span>
          <strong style={{ color: 'var(--theme-text, #111)' }}>{livePreviewText}</strong>
          <span style={{ opacity: 0.75 }}>({effectiveLocale})</span>
        </div>
      </div>
    </>,
    portalTarget,
  )
}
