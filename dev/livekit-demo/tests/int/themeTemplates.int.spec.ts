import { describe, it, expect, beforeEach } from 'vitest'
import type { Config } from 'payload'
import {
  palettes,
  registerThemeTemplate,
  registerThemeTemplates,
  getThemeTemplate,
  getThemeTemplates,
  hasThemeTemplate,
  resetThemeTemplates,
  normalizeThemeColors,
  resolveThemeColors,
  buildThemePalette,
  buildThemeButtons,
  resolveThemeTypography,
  resolveThemeMode,
  resolveThemeData,
} from '../../../../plugins/asaas/src/export/theme'

describe('Asaas Developer Theming System & Custom Theme Templates', () => {
  beforeEach(() => {
    resetThemeTemplates()
  })

  describe('Theme Color Normalization', () => {
    it('normalizes 8-color tuples with or without leading hash', () => {
      const colorsWithHash: [string, string, string, string, string, string, string, string] = [
        '#101010',
        '#202020',
        '#303030',
        '#ffffff',
        '#f0f0f0',
        '#111111',
        '#666666',
        '#e5e5e5',
      ]
      const normalized = normalizeThemeColors(colorsWithHash)

      expect(normalized).toEqual([
        '101010',
        '202020',
        '303030',
        'ffffff',
        'f0f0f0',
        '111111',
        '666666',
        'e5e5e5',
      ])
    })

    it('derives textPrimary, textSecondary, and border for 5-color tuples with light background', () => {
      const fiveColors: [string, string, string, string, string] = [
        '#4f46e5',
        '#e0e9ff',
        '#6366f1',
        '#ffffff', // light background
        '#f8f9fc',
      ]
      const normalized = normalizeThemeColors(fiveColors)

      expect(normalized[0]).toBe('4f46e5') // primary
      expect(normalized[1]).toBe('e0e9ff') // secondary
      expect(normalized[2]).toBe('6366f1') // accent
      expect(normalized[3]).toBe('ffffff') // background
      expect(normalized[4]).toBe('f8f9fc') // surface
      expect(normalized[5]).toBe('1a1a1a') // textPrimary (dark for light bg)
      expect(normalized[6]).toBe('666666') // textSecondary
      expect(normalized[7]).toBe('e0e0e0') // border
    })

    it('derives textPrimary, textSecondary, and border for 5-color tuples with dark background', () => {
      const darkFiveColors: [string, string, string, string, string] = [
        '#ff0055',
        '#b3003c',
        '#00ffff',
        '#050510', // dark background
        '#101020',
      ]
      const normalized = normalizeThemeColors(darkFiveColors)

      expect(normalized[0]).toBe('ff0055')
      expect(normalized[3]).toBe('050510')
      expect(normalized[5]).toBe('ffffff') // textPrimary (white for dark bg)
      expect(normalized[6]).toBe('a1a1aa') // textSecondary (muted light)
      expect(normalized[7]).toBe('27272a') // border (dark border)
    })

    it('normalizes semantic colors dictionary objects', () => {
      const semanticObj = {
        primary: '#2563eb',
        secondary: '#64748b',
        accent: '#f59e0b',
        background: '#ffffff',
        surface: '#f1f5f9',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        border: '#cbd5e1',
      }
      const normalized = normalizeThemeColors(semanticObj)

      expect(normalized).toEqual([
        '2563eb',
        '64748b',
        'f59e0b',
        'ffffff',
        'f1f5f9',
        '0f172a',
        '475569',
        'cbd5e1',
      ])
    })
  })

  describe('Theme Template Registration API', () => {
    it('allows registering a custom template via registerThemeTemplate()', () => {
      expect(hasThemeTemplate('nordic_frost')).toBe(false)

      registerThemeTemplate('nordic_frost', {
        label: 'Nordic Frost',
        colors: {
          primary: '#5e81ac',
          secondary: '#81a1c1',
          accent: '#88c0d0',
          background: '#eceff4',
          surface: '#e5e9f0',
        },
      })

      expect(hasThemeTemplate('nordic_frost')).toBe(true)
      const template = getThemeTemplate('nordic_frost')
      expect(template).toBeDefined()
      expect(template?.label).toBe('Nordic Frost')
      expect(template?.colors[0]).toBe('5e81ac')
      expect(template?.colors[3]).toBe('eceff4')
      expect(palettes.nordic_frost).toBeDefined()
    })

    it('supports registering with custom dark mode overrides', () => {
      registerThemeTemplate('cyber_neon', {
        label: 'Cyber Neon',
        colors: {
          primary: '#00f0ff',
          secondary: '#7000ff',
          accent: '#ff003c',
          background: '#f0f0f5',
          surface: '#ffffff',
        },
        darkColors: {
          primary: '#00f0ff',
          secondary: '#1a0033',
          accent: '#ff003c',
          background: '#0a0a12',
          surface: '#121220',
          textPrimary: '#f8fafc',
          textSecondary: '#94a3b8',
          border: '#2a2a40',
        },
      })

      const template = getThemeTemplate('cyber_neon')
      expect(template).toBeDefined()
      expect(template?.darkColors).toBeDefined()
      expect(template?.darkColors?.[3]).toBe('0a0a12')
      expect(template?.darkColors?.[4]).toBe('121220')
    })

    it('supports registering multiple templates at once via registerThemeTemplates()', () => {
      registerThemeTemplates({
        emerald_isle: {
          label: 'Emerald Isle',
          colors: [
            '#059669',
            '#10b981',
            '#f59e0b',
            '#f0fdf4',
            '#dcfce7',
            '#064e3b',
            '#047857',
            '#a7f3d0',
          ],
        },
        royal_velvet: {
          label: 'Royal Velvet',
          colors: [
            '#7c3aed',
            '#8b5cf6',
            '#ec4899',
            '#faf5ff',
            '#f3e8ff',
            '#581c87',
            '#7e22ce',
            '#e9d5ff',
          ],
        },
      })

      expect(hasThemeTemplate('emerald_isle')).toBe(true)
      expect(hasThemeTemplate('royal_velvet')).toBe(true)

      const all = getThemeTemplates()
      expect(all.emerald_isle).toBeDefined()
      expect(all.royal_velvet).toBeDefined()
    })

    it('supports array registration format with key or label', () => {
      registerThemeTemplates([
        {
          key: 'sunset_orange',
          label: 'Sunset Orange',
          colors: {
            primary: '#ea580c',
            secondary: '#f97316',
            accent: '#fbbf24',
            background: '#fff7ed',
            surface: '#ffedd5',
          },
        },
      ])

      expect(hasThemeTemplate('sunset_orange')).toBe(true)
    })

    it('resets custom templates back to built-ins using resetThemeTemplates()', () => {
      registerThemeTemplate('temp_theme', {
        label: 'Temp Theme',
        colors: ['#111111', '#222222', '#333333', '#ffffff', '#f5f5f5'],
      })
      expect(hasThemeTemplate('temp_theme')).toBe(true)

      resetThemeTemplates()
      expect(hasThemeTemplate('temp_theme')).toBe(false)
      expect(hasThemeTemplate('watermelon')).toBe(true)
      expect(hasThemeTemplate('crimson_ember')).toBe(true)
      expect(hasThemeTemplate('default_monochrome')).toBe(true)
    })
  })

  describe('Theme Color & Typography Resolution', () => {
    it('resolves colors from a built-in preset', () => {
      const colors = resolveThemeColors('aqua_horizon')
      expect(colors[0]).toBe('#0b8f8a') // normalized with #
      expect(colors[3]).toBe('#f0fdfa') // ice mint light background
    })

    it('resolves colors from a custom registered template', () => {
      registerThemeTemplate('minimal_mono', {
        label: 'Minimal Mono',
        colors: {
          primary: '#18181b',
          secondary: '#71717a',
          accent: '#a1a1aa',
          background: '#ffffff',
          surface: '#f4f4f5',
        },
      })

      const colors = resolveThemeColors('minimal_mono')
      expect(colors[0]).toBe('#18181b')
      expect(colors[3]).toBe('#ffffff')
      expect(colors[4]).toBe('#f4f4f5')
    })

    it('resolves colors from a CMS custom Theme document', () => {
      const customThemeDoc: any = {
        colors: {
          mode: 'custom',
          custom: {
            primary: '#2563eb',
            secondary: '#64748b',
            accent: '#f59e0b',
            background: '#ffffff',
            surface: '#f8fafc',
            textPrimary: '#0f172a',
            textSecondary: '#475569',
            border: '#e2e8f0',
          },
        },
      }

      const colors = resolveThemeColors(customThemeDoc)
      expect(colors[0]).toBe('#2563eb')
      expect(colors[1]).toBe('#64748b')
      expect(colors[3]).toBe('#ffffff')
      expect(colors[5]).toBe('#0f172a')
    })

    it('falls back to default preset (default_monochrome) when theme doc is empty or invalid', () => {
      const colors = resolveThemeColors(null)
      expect(colors[0]).toBe('#000000') // default_monochrome primary
      expect(colors[1]).toBe('#52525b') // default_monochrome secondary
      expect(colors[3]).toBe('#ffffff') // default_monochrome background
    })

    it('falls back to specified preset when provided', () => {
      const colors = resolveThemeColors(null, 'watermelon')
      expect(colors[0]).toBe('#e11d48') // watermelon primary
      expect(colors[1]).toBe('#007a3d') // watermelon secondary
      expect(colors[3]).toBe('#ffffff') // watermelon background
    })

    it('resolves typography with preset or Google fonts', () => {
      const typography = resolveThemeTypography({
        typography: {
          fontSource: 'google',
          googleFontUrl:
            'https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap',
        },
      } as any)

      expect(typography.googleFontUrl).toContain('Outfit')
      expect(typography.englishFontFamily).toBe('"Outfit", system-ui, sans-serif')
      expect(typography.arabicFontFamily).toBe('"Outfit", system-ui, sans-serif')
    })
  })

  describe('resolveThemeData() Pure Isomorphic Resolver', () => {
    it('produces complete ThemeGlobalData with light and dark mode configurations', () => {
      const themeData = resolveThemeData('forest_sage')

      expect(themeData.light).toBeDefined()
      expect(themeData.dark).toBeDefined()

      // Light mode palette
      expect(themeData.light.palette.primary).toBe('#2d5032')
      expect(themeData.light.palette.secondary).toBe('#557b57')
      expect(themeData.light.palette.background).toBe('#f7f5f0')

      // Buttons config
      expect(themeData.light.buttons.primary.backgroundColor).toBe('#2d5032')
      expect(themeData.light.buttons.secondary.backgroundColor).toBe('#557b57')
      expect(themeData.light.buttons.outline.color).toBe('#2d5032')
      expect(themeData.light.buttons.ghost.border).toBe('solid 1px #2d5032')

      // Dark mode palette
      expect(themeData.dark.palette.background).toBe('#0c160e')
      expect(themeData.dark.palette.surface).toBe('#162519')
      expect(themeData.dark.palette.textPrimary).toBe('#f2f7f3')

      // Header & footer roles (default derived chrome follows primary brand color)
      expect(themeData.light.palette.headerBg).toBe('#2d5032')
      expect(themeData.light.palette.headerText).toBe('#f2f7f3')
      expect(themeData.light.palette.footerBg).toBe('#2d5032')
      expect(themeData.light.palette.footerText).toBe('#f2f7f3')
    })

    it('applies custom darkColors when registered in template', () => {
      registerThemeTemplate('contrast_duo', {
        label: 'Contrast Duo',
        colors: {
          primary: '#4338ca',
          secondary: '#6366f1',
          accent: '#a5b4fc',
          background: '#eef2ff',
          surface: '#e0e7ff',
        },
        darkColors: {
          primary: '#818cf8',
          secondary: '#4f46e5',
          accent: '#c7d2fe',
          background: '#0f172a',
          surface: '#1e293b',
          textPrimary: '#f8fafc',
          textSecondary: '#94a3b8',
          border: '#334155',
        },
      })

      const themeData = resolveThemeData('contrast_duo')

      // Light uses light colors
      expect(themeData.light.palette.primary).toBe('#4338ca')
      expect(themeData.light.palette.background).toBe('#eef2ff')

      // Dark uses custom darkColors
      expect(themeData.dark.palette.primary).toBe('#818cf8')
      expect(themeData.dark.palette.secondary).toBe('#4f46e5')
      expect(themeData.dark.palette.background).toBe('#0f172a')
      expect(themeData.dark.palette.surface).toBe('#1e293b')
      expect(themeData.dark.palette.border).toBe('#334155')
    })
  })

  describe('Theme Templates Registration Integration', () => {
    it('registers custom theme templates and allows immediate resolution', () => {
      registerThemeTemplates({
        autumn_breeze: {
          label: 'Autumn Breeze',
          colors: {
            primary: '#c2410c',
            secondary: '#ea580c',
            accent: '#f59e0b',
            background: '#fffbeb',
            surface: '#fef3c7',
          },
        },
      })

      expect(hasThemeTemplate('autumn_breeze')).toBe(true)
      const template = getThemeTemplate('autumn_breeze')
      expect(template?.label).toBe('Autumn Breeze')
      expect(template?.colors[0]).toBe('c2410c')

      // Can be resolved into ThemeGlobalData immediately
      const themeData = resolveThemeData('autumn_breeze')
      expect(themeData.light.palette.primary).toBe('#c2410c')
    })
  })
})
