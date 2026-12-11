import type { GlobalConfig } from 'payload'
import { Footer, buildFooterGlobal, type FooterGlobalOption } from '@/content/globals/footer/config'
import { Header, buildHeaderGlobal, type HeaderGlobalOption } from '@/content/globals/header/config'
import { Theme, buildThemeGlobal } from '@/theme/globals/config'
import { Settings, buildSettingsGlobal } from '@/essentials/globals/settings/config'
import { AuthSettings } from '@/auth/config'
import { Analytics } from '@/analytics'
import type { LocaleConfig } from '../core/utils/localeRegistry'

import { MediaHub } from '@/core/media/MediaHub'
import { TaxSettings } from '@/tax/globals/TaxSettings'

export interface AsaasGlobalsOptions {
  header?: HeaderGlobalOption
  footer?: FooterGlobalOption
  locales?: (string | LocaleConfig)[]
  /** Disable the Tax Settings global */
  disableTaxSettings?: boolean
}

export function getAsaasGlobals(options?: AsaasGlobalsOptions): GlobalConfig[] {
  const globals: GlobalConfig[] = [
    options?.locales ? buildThemeGlobal(options.locales) : Theme,
    options?.header !== undefined ? buildHeaderGlobal(options.header) : Header,
    options?.footer !== undefined ? buildFooterGlobal(options.footer) : Footer,
    options?.locales ? buildSettingsGlobal(options.locales) : Settings,
    AuthSettings,
    Analytics,
    MediaHub,
  ]

  // Add Tax Settings global (enabled by default)
  if (options?.disableTaxSettings !== true) {
    globals.push(TaxSettings)
  }

  return globals
}

export const asaasGlobals: GlobalConfig[] = getAsaasGlobals()
