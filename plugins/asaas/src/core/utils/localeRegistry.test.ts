import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALES,
  isRtlLocale,
  registerLocales,
  getSupportedLocales,
  getLocaleConfig,
  getLocaleLabel,
  getLanguageSelectOptions,
  normalizeLocaleConfig,
} from './localeRegistry'
import {
  registerTranslations,
  getTranslations,
  i18n,
} from '../../essentials/i18n'
import {
  mergePayloadLocalization,
  mergePayloadI18n,
} from '../../payload-config/localization.config'

describe('Locale Registry & Multi-language Support', () => {
  it('initializes with default English and Arabic locales', () => {
    const locales = getSupportedLocales()
    const codes = locales.map((l) => l.code)

    expect(codes).toContain('en')
    expect(codes).toContain('ar')

    const enConfig = getLocaleConfig('en')
    expect(enConfig?.rtl).toBe(false)

    const arConfig = getLocaleConfig('ar')
    expect(arConfig?.rtl).toBe(true)
  })

  it('correctly determines RTL text direction for various languages', () => {
    expect(isRtlLocale('ar')).toBe(true)
    expect(isRtlLocale('ar-SA')).toBe(true)
    expect(isRtlLocale('fa')).toBe(true)
    expect(isRtlLocale('ur')).toBe(true)
    expect(isRtlLocale('he')).toBe(true)

    expect(isRtlLocale('en')).toBe(false)
    expect(isRtlLocale('en-US')).toBe(false)
    expect(isRtlLocale('fr')).toBe(false)
    expect(isRtlLocale('de')).toBe(false)
    expect(isRtlLocale('tr')).toBe(false)
  })

  it('allows registering custom and extended locales dynamically', () => {
    registerLocales([
      { code: 'fr', label: 'Français', rtl: false },
      { code: 'fa', label: 'Persian' }, // Should auto-detect RTL
      'de', // String input should auto-resolve label and LTR
    ])

    const frConfig = getLocaleConfig('fr')
    expect(frConfig).toBeDefined()
    expect(frConfig?.code).toBe('fr')
    expect(frConfig?.label).toBe('Français')
    expect(frConfig?.rtl).toBe(false)

    const faConfig = getLocaleConfig('fa')
    expect(faConfig).toBeDefined()
    expect(faConfig?.rtl).toBe(true) // Auto-detected RTL

    const deConfig = getLocaleConfig('de')
    expect(deConfig).toBeDefined()
    expect(deConfig?.label).toBe('Deutsch')
    expect(deConfig?.rtl).toBe(false)

    expect(getLocaleLabel('fr')).toBe('Français')
    expect(getLocaleLabel('de')).toBe('Deutsch')
  })

  it('generates options formatted for Payload select fields', () => {
    const selectOptions = getLanguageSelectOptions()
    const values = selectOptions.map((o) => o.value)

    expect(values).toContain('en')
    expect(values).toContain('ar')
    expect(values).toContain('fr')
  })

  it('merges Payload CMS localization configuration seamlessly', () => {
    const merged = mergePayloadLocalization(
      {
        locales: [{ code: 'es', label: 'Español' }],
        defaultLocale: 'es',
        fallback: true,
      },
      {
        locales: [{ code: 'it', label: 'Italiano', rtl: false }],
        defaultLocale: 'en',
      },
    )

    if (!merged) throw new Error('Expected LocalizationConfig object')
    expect(merged.defaultLocale).toBe('en')
    expect(merged.fallback).toBe(true)

    const codes = (merged.locales as any[]).map((l) => (typeof l === 'string' ? l : l.code))
    expect(codes).toContain('en')
    expect(codes).toContain('ar')
    expect(codes).toContain('es')
    expect(codes).toContain('it')
  })

  it('registers and retrieves custom frontend translations', () => {
    registerTranslations('fr', {
      common: {
        search: 'Rechercher',
        save: 'Enregistrer',
      },
      customBlock: {
        title: 'Titre du bloc',
      },
    })

    const frTranslations = getTranslations('fr')
    expect(frTranslations).toBeDefined()
    expect((frTranslations.common as any)?.search).toBe('Rechercher')
    expect((frTranslations.customBlock as any)?.title).toBe('Titre du bloc')

    // Access via global i18n map
    expect((i18n.fr?.common as any)?.search).toBe('Rechercher')
  })

  it('merges Payload CMS admin panel i18n languages', () => {
    const mergedI18n = mergePayloadI18n(
      {
        supportedLanguages: {
          customEn: {} as any,
        } as any,
      },
      {
        supportedLanguages: {
          fr: {} as any,
        } as any,
        fallbackLanguage: 'ar',
      },
    )

    if (!mergedI18n) throw new Error('Expected merged i18n object')
    expect(mergedI18n.supportedLanguages).toHaveProperty('en')
    expect(mergedI18n.supportedLanguages).toHaveProperty('ar')
    expect(mergedI18n.supportedLanguages).toHaveProperty('customEn')
    expect(mergedI18n.supportedLanguages).toHaveProperty('fr')
    expect(mergedI18n.fallbackLanguage).toBe('ar')
  })

  it('normalizes arbitrary locale names and codes to canonical ISO codes', async () => {
    const { normalizeToLocaleCode } = await import('./localeRegistry')
    expect(normalizeToLocaleCode('en')).toBe('en')
    expect(normalizeToLocaleCode('English')).toBe('en')
    expect(normalizeToLocaleCode('english')).toBe('en')
    expect(normalizeToLocaleCode('ar')).toBe('ar')
    expect(normalizeToLocaleCode('Arabic')).toBe('ar')
    expect(normalizeToLocaleCode('العربية')).toBe('ar')
    expect(normalizeToLocaleCode('ar-SA')).toBe('ar')
    expect(normalizeToLocaleCode('en-US')).toBe('en')
    expect(normalizeToLocaleCode('FR')).toBe('fr')
  })

  it('switches locale programmatically', async () => {
    const { switchLocale } = await import('./localeRegistry')
    const code = switchLocale('Arabic', { reload: false })
    expect(code).toBe('ar')
    const codeEn = switchLocale('English', { reload: false })
    expect(codeEn).toBe('en')
  })
})


