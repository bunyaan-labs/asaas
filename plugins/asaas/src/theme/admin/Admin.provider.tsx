import React from 'react'
import { cookies } from 'next/headers'
import { AppSettingsProvider } from '@/essentials/providers/AppSettings.provider'
import { LocaleProvider } from '@/essentials/providers/Locale.provider'
import { ThemeProvider } from '@/theme/providers/Theme.provider'
import { settingsCache } from '@/essentials/actions/getAppSettings'
import { NavScrollRestoration } from '@/essentials/admin/NavScrollRestoration'
import { ModalMobileScrollFix } from '@/essentials/admin/ModalMobileScrollFix'
import { DocHeaderBackButton } from '@/essentials/admin/DocHeaderBackButton'
import { AdminDateDisplayProvider } from '@/essentials/admin/AdminDateDisplay.provider'
import {
  ADMIN_DATE_DISPLAY_COOKIE,
  parseAdminDateDisplayCookie,
} from '@/core/utils/adminDateDisplay'
import { AdminThemeVariables } from '@/theme/admin/AdminThemeVariables'
import { AdminCustomIcons } from '@/admin/icons/AdminCustomIcons'
import type { AppLocale } from '@/essentials/providers/types'

export async function AdminProvider({ children }: { children: React.ReactNode }) {
  const appSettings = await settingsCache()
  // Get Locale from Payload's cookie
  const cookieStore = await cookies()
  const locale = (cookieStore.get('payload-lng')?.value || 'en') as AppLocale
  const initialDatePref = parseAdminDateDisplayCookie(
    cookieStore.get(ADMIN_DATE_DISPLAY_COOKIE)?.value,
  )

  return (
    <AppSettingsProvider settings={appSettings}>
      {/* Inject CMS theme → Payload admin CSS variables for the entire admin panel */}
      <AdminThemeVariables />
      <AdminCustomIcons />
      <NavScrollRestoration />
      <ModalMobileScrollFix />
      <DocHeaderBackButton />
      <AdminDateDisplayProvider initialPreference={initialDatePref}>
        <LocaleProvider initialLocale={locale}>
          <ThemeProvider>{children}</ThemeProvider>
        </LocaleProvider>
      </AdminDateDisplayProvider>
    </AppSettingsProvider>
  )
}
