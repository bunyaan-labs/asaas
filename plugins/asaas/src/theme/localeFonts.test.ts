import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerLocaleFonts,
  getRegisteredLocaleFonts,
  getLocaleFontFamily,
  resetLocaleFonts,
  deriveFamilyFromGoogleUrl,
} from './localeFontsRegistry'
import { resolveThemeTypography } from './resolveThemeData'
import {
  buildPresetFontFields,
  buildThemeGlobal,
  ARABIC_PRESET_FONTS,
  LATIN_PRESET_FONTS,
} from './globals/config'
import { registerLocales, resetLocales } from '../core/utils/localeRegistry'

describe('Multi-Locale Fonts & Typography Extension', () => {
  beforeEach(() => {
    resetLocaleFonts()
    resetLocales()
  })

  describe('deriveFamilyFromGoogleUrl', () => {
    it('extracts font-family from standard Google Fonts URL', () => {
      const family = deriveFamilyFromGoogleUrl(
        'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap',
      )
      expect(family).toBe('"Montserrat", system-ui, sans-serif')
    })

    it('replaces plus signs with spaces for multi-word font families', () => {
      const family = deriveFamilyFromGoogleUrl(
        'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;700&display=swap',
      )
      expect(family).toBe('"Noto Sans Arabic", system-ui, sans-serif')
    })

    it('returns undefined for invalid URLs', () => {
      expect(deriveFamilyFromGoogleUrl('not-a-url')).toBeUndefined()
      expect(deriveFamilyFromGoogleUrl('https://example.com/nocss')).toBeUndefined()
    })
  })

  describe('registerLocaleFonts & getRegisteredLocaleFonts', () => {
    it('registers single locale font by string', () => {
      registerLocaleFonts('fr', 'Montserrat, system-ui, sans-serif')
      const fonts = getRegisteredLocaleFonts()

      expect(fonts.fr).toBeDefined()
      expect(fonts.fr?.fontFamily).toBe('Montserrat, system-ui, sans-serif')
    })

    it('registers locale font with Google Font URL and auto-derives family', () => {
      registerLocaleFonts(
        'fa',
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
      )
      const fonts = getRegisteredLocaleFonts()

      expect(fonts.fa).toBeDefined()
      expect(fonts.fa?.googleFontUrl).toBe(
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
      )
      expect(fonts.fa?.fontFamily).toBe('"Vazirmatn", system-ui, sans-serif')
    })

    it('registers multiple locales via batch map', () => {
      registerLocaleFonts({
        es: 'Helvetica, Arial, sans-serif',
        de: {
          fontFamily: 'Roboto, sans-serif',
          googleFontUrl:
            'https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap',
        },
      })

      const fonts = getRegisteredLocaleFonts()
      expect(fonts.es?.fontFamily).toBe('Helvetica, Arial, sans-serif')
      expect(fonts.de?.fontFamily).toBe('Roboto, sans-serif')
      expect(fonts.de?.googleFontUrl).toBe(
        'https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap',
      )
    })
  })

  describe('getLocaleFontFamily helper', () => {
    it('retrieves font for English and Arabic defaults', () => {
      const typography = {
        englishFontFamily: 'Poppins, sans-serif',
        arabicFontFamily: 'Cairo, sans-serif',
      }

      expect(getLocaleFontFamily('en', typography)).toBe('Poppins, sans-serif')
      expect(getLocaleFontFamily('ar', typography)).toBe('Cairo, sans-serif')
    })

    it('retrieves custom font for extended locale from typography.localeFontFamilies', () => {
      const typography = {
        englishFontFamily: 'Arial, sans-serif',
        localeFontFamilies: {
          fr: 'Montserrat, sans-serif',
        },
      }

      expect(getLocaleFontFamily('fr', typography)).toBe('Montserrat, sans-serif')
    })

    it('falls back to RTL font for RTL locales without explicit font', () => {
      registerLocales([{ code: 'fa', label: 'فارسی' }])
      const typography = {
        arabicFontFamily: 'Cairo, sans-serif',
        englishFontFamily: 'Inter, sans-serif',
      }

      expect(getLocaleFontFamily('fa', typography)).toBe('Cairo, sans-serif')
    })
  })

  describe('resolveThemeTypography with CMS Theme Global data', () => {
    it('resolves dynamic locale fields (e.g. frFontFamily, faFontFamily) from theme global', () => {
      registerLocales([
        { code: 'fr', label: 'Français' },
        { code: 'fa', label: 'فارسی' },
      ])

      const theme = {
        typography: {
          fontSource: 'preset',
          englishFontFamily: 'Inter, sans-serif',
          arabicFontFamily: 'Cairo, sans-serif',
          frFontFamily: 'Montserrat, sans-serif',
          faFontFamily: 'Vazirmatn, Tahoma, sans-serif',
        },
      } as any

      const resolved = resolveThemeTypography(theme)
      expect(resolved.englishFontFamily).toBe('Inter, sans-serif')
      expect(resolved.arabicFontFamily).toBe('Cairo, sans-serif')
      expect(resolved.localeFontFamilies?.fr).toBe('Montserrat, sans-serif')
      expect(resolved.localeFontFamilies?.fa).toBe('Vazirmatn, Tahoma, sans-serif')
    })

    it('resolves localeFonts array overrides including custom Google Font URLs', () => {
      const theme = {
        typography: {
          fontSource: 'preset',
          englishFontFamily: 'Inter, sans-serif',
          arabicFontFamily: 'Cairo, sans-serif',
          localeFonts: [
            {
              locale: 'fa',
              fontSource: 'google',
              googleFontUrl:
                'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
            },
            {
              locale: 'ja',
              fontSource: 'custom',
              customFontFamily: '"Noto Sans JP", sans-serif',
            },
            {
              locale: 'es',
              fontSource: 'preset',
              presetFont: 'Helvetica, Arial, system-ui, sans-serif',
            },
          ],
        },
      } as any

      const resolved = resolveThemeTypography(theme)
      expect(resolved.googleFontUrls?.fa).toBe(
        'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap',
      )
      expect(resolved.localeFontFamilies?.fa).toBe('"Vazirmatn", system-ui, sans-serif')
      expect(resolved.localeFontFamilies?.ja).toBe('"Noto Sans JP", sans-serif')
      expect(resolved.localeFontFamilies?.es).toBe('Helvetica, Arial, system-ui, sans-serif')
    })
  })

  describe('buildPresetFontFields & buildThemeGlobal', () => {
    it('builds dynamic preset font fields when extra locales are registered', () => {
      const fields = buildPresetFontFields([
        { code: 'fr', label: 'Français', rtl: false },
        { code: 'fa', label: 'فارسی', rtl: true },
      ])

      const fieldNames = fields.map((f: any) => f.name)
      expect(fieldNames).toContain('arabicFontFamily')
      expect(fieldNames).toContain('englishFontFamily')
      expect(fieldNames).toContain('frFontFamily')
      expect(fieldNames).toContain('faFontFamily')

      const frField = fields.find((f: any) => f.name === 'frFontFamily') as any
      expect(frField?.options).toEqual(LATIN_PRESET_FONTS)

      const faField = fields.find((f: any) => f.name === 'faFontFamily') as any
      expect(faField?.options).toEqual(ARABIC_PRESET_FONTS)
    })

    it('builds Theme global with typography group and localeFonts array', () => {
      const themeConfig = buildThemeGlobal(['fr', 'fa'])
      expect(themeConfig.slug).toBe('theme')

      const typographyGroup = themeConfig.fields.find(
        (f: any) => f.type === 'group' && f.name === 'typography',
      ) as any

      expect(typographyGroup).toBeDefined()
      const subFieldNames = typographyGroup.fields.map((f: any) => f.name)
      expect(subFieldNames).toContain('fontSource')
      expect(subFieldNames).toContain('googleFontUrl')
      expect(subFieldNames).toContain('localeFonts')
    })
  })
})
