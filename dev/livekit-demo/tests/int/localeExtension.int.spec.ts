import { describe, it, expect } from 'vitest'
import type { Config, GroupField } from 'payload'
import {
  registerLocales,
  getSupportedLocales,
  getLocaleConfig,
  getLocaleLabel,
  isRtlLocale,
  getLanguageSelectOptions,
  registerTranslations,
  getTranslations,
  DEFAULT_LOCALES,
  mergePayloadLocalization,
  mergePayloadI18n,
  registerLocaleFonts,
  getLocaleFontFamily,
  resolveThemeTypography,
  buildThemeGlobal,
} from '@bunyaan/asaas'

describe('Multi-Language & Locale Extension Architecture', () => {
  it('exposes core default locales English and Arabic', () => {
    expect(DEFAULT_LOCALES.length).toBeGreaterThanOrEqual(2)
    const defaultCodes = DEFAULT_LOCALES.map((l) => l.code)
    expect(defaultCodes).toContain('en')
    expect(defaultCodes).toContain('ar')

    const locales = getSupportedLocales()
    const codes = locales.map((l) => l.code)

    expect(codes).toContain('en')
    expect(codes).toContain('ar')

    expect(isRtlLocale('en')).toBe(false)
    expect(isRtlLocale('ar')).toBe(true)
  })

  it('allows developers to extend with custom locales programmatically', () => {
    registerLocales([
      { code: 'fr', label: 'Français', rtl: false },
      { code: 'fa', label: 'فارسی' }, // Auto-deduces RTL: true
      'es', // String shorthand
    ])

    expect(getLocaleLabel('fr')).toBe('Français')
    expect(getLocaleLabel('fa')).toBe('فارسی')
    expect(getLocaleLabel('es')).toBe('Español')
    expect(getLocaleLabel('unknown', 'Fallback Label')).toBe('Fallback Label')

    const fr = getLocaleConfig('fr')
    expect(fr).toBeDefined()
    expect(fr?.label).toBe('Français')
    expect(fr?.rtl).toBe(false)

    const fa = getLocaleConfig('fa')
    expect(fa).toBeDefined()
    expect(fa?.rtl).toBe(true)

    const es = getLocaleConfig('es')
    expect(es).toBeDefined()
    expect(es?.label).toBe('Español')
    expect(es?.rtl).toBe(false)

    expect(isRtlLocale('fa')).toBe(true)
    expect(isRtlLocale('fr')).toBe(false)
    expect(isRtlLocale('es')).toBe(false)
  })

  it('dynamically populates select options for Website Settings global', () => {
    const options = getLanguageSelectOptions()
    const values = options.map((o) => o.value)

    expect(values).toContain('en')
    expect(values).toContain('ar')
    expect(values).toContain('fr')
    expect(values).toContain('fa')
    expect(values).toContain('es')
  })

  it('supports registering and resolving frontend translation dictionaries', () => {
    registerTranslations('fr', {
      common: {
        search: 'Rechercher',
        home: 'Accueil',
      },
      hero: {
        title: 'Bienvenue sur notre site',
      },
    })

    const dict = getTranslations('fr')
    expect(dict).toBeDefined()
    const common = typeof dict.common === 'object' ? dict.common : undefined
    expect(common?.search).toBe('Rechercher')
    expect(common?.home).toBe('Accueil')

    const hero = typeof dict.hero === 'object' ? dict.hero : undefined
    expect(hero?.title).toBe('Bienvenue sur notre site')

    // Missing locale falls back to English
    const fallbackDict = getTranslations('nonexistent')
    expect(fallbackDict).toBeDefined()
    const fallbackCommon = typeof fallbackDict.common === 'object' ? fallbackDict.common : undefined
    expect(fallbackCommon?.search).toBe('Search')
  })

  it('merges Payload CMS localization configuration seamlessly', () => {
    const result = mergePayloadLocalization(
      {
        locales: [{ code: 'it', label: 'Italiano' }],
        defaultLocale: 'it',
        fallback: true,
      },
      {
        locales: [{ code: 'tr', label: 'Türkçe' }],
        defaultLocale: 'en',
      },
    )

    expect(result).toBeDefined()
    if (!result || typeof result === 'boolean') {
      throw new Error('Localization config was not generated as an object')
    }

    expect(result.defaultLocale).toBe('en')
    expect(result.fallback).toBe(true)

    const codes = result.locales.map((l) => (typeof l === 'string' ? l : l.code))
    expect(codes).toContain('en')
    expect(codes).toContain('ar')
    expect(codes).toContain('it')
    expect(codes).toContain('tr')
  })

  it('merges Payload CMS admin panel i18n languages', () => {
    type SupportedLanguagesMap = NonNullable<NonNullable<Config['i18n']>['supportedLanguages']>
    type SupportedLanguageItem = SupportedLanguagesMap[keyof SupportedLanguagesMap]

    const mockDeLanguage = { title: 'Deutsch' } as unknown as SupportedLanguageItem
    const mockFrLanguage = { title: 'Français' } as unknown as SupportedLanguageItem

    const i18nConfig = mergePayloadI18n(
      {
        supportedLanguages: {
          de: mockDeLanguage,
        },
      },
      {
        supportedLanguages: {
          fr: mockFrLanguage,
        },
        fallbackLanguage: 'ar',
      },
    )

    expect(i18nConfig).toBeDefined()
    if (!i18nConfig) {
      throw new Error('i18n config was not generated')
    }

    expect(i18nConfig.supportedLanguages).toHaveProperty('en')
    expect(i18nConfig.supportedLanguages).toHaveProperty('ar')
    expect(i18nConfig.supportedLanguages).toHaveProperty('de')
    expect(i18nConfig.supportedLanguages).toHaveProperty('fr')
    expect(i18nConfig.fallbackLanguage).toBe('ar')
  })

  it('supports configuring and resolving custom fonts for extended frontend locales in Theme settings', () => {
    registerLocales([
      { code: 'fr', label: 'Français', rtl: false },
      { code: 'fa', label: 'فارسی', rtl: true },
    ])

    // 1. Programmatic font registration
    registerLocaleFonts('fr', 'Montserrat, system-ui, sans-serif')
    registerLocaleFonts('fa', {
      googleFontUrl: 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
    })

    expect(getLocaleFontFamily('fr')).toBe('Montserrat, system-ui, sans-serif')
    expect(getLocaleFontFamily('fa')).toBe('"Vazirmatn", system-ui, sans-serif')

    // 2. CMS Theme Global typography resolution
    const mockTheme = {
      typography: {
        fontSource: 'preset',
        englishFontFamily: 'Inter, system-ui, sans-serif',
        arabicFontFamily: 'Cairo, sans-serif',
        frFontFamily: 'Montserrat, sans-serif',
        localeFonts: [
          {
            locale: 'fa',
            fontSource: 'google',
            googleFontUrl:
              'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
          },
          {
            locale: 'es',
            fontSource: 'preset',
            presetFont: 'Helvetica, Arial, system-ui, sans-serif',
          },
        ],
      },
    }

    const resolved = resolveThemeTypography(mockTheme as any)
    expect(resolved.englishFontFamily).toBe('Inter, system-ui, sans-serif')
    expect(resolved.arabicFontFamily).toBe('Cairo, sans-serif')
    expect(resolved.localeFontFamilies?.fr).toBe('Montserrat, sans-serif')
    expect(resolved.localeFontFamilies?.fa).toBe('"Vazirmatn", system-ui, sans-serif')
    expect(resolved.localeFontFamilies?.es).toBe('Helvetica, Arial, system-ui, sans-serif')
    expect(resolved.googleFontUrls?.fa).toBe(
      'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
    )

    // 3. Theme Global schema dynamically generates preset font fields for all registered locales
    const themeGlobal = buildThemeGlobal(['fr', 'fa'])
    const typography = themeGlobal.fields.find(
      (f): f is GroupField => f.type === 'group' && 'name' in f && f.name === 'typography',
    )
    expect(typography).toBeDefined()

    const subFieldNames = typography?.fields.map((f) => ('name' in f ? f.name : ''))
    expect(subFieldNames).toContain('localeFonts')
  })
})
