import type { Translations } from '@/essentials/providers/types'

/**
 * User-land localization overrides & additions.
 *
 * Keys defined here are deep-merged with the core `asaasLocale.ts` dictionaries
 * via `src/i18n/index.ts`. Upstream changes to `asaasLocale.ts` will not cause
 * merge conflicts with this file.
 */
export const customLocales: Record<string, Translations> = {
  en: {},
  ar: {},
}
