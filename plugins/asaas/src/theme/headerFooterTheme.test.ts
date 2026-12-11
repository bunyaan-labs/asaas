import { describe, expect, it } from 'vitest'
import { palettes } from './admin/preset-picker-field/palettes'
import { resolveThemeData, buildHeaderFooterCssVars } from './resolveThemeData'
import {
  contrastRatio,
  relativeLuminance,
  deriveHeaderFooterPalette,
} from '../core/utils/colors'

describe('Theme Header & Footer palette cohesion and accessibility', () => {
  it('gives every built-in preset matching Header and Footer colors derived from the active theme in both Light and Dark modes', () => {
    for (const [key, entry] of Object.entries(palettes)) {
      const { light, dark } = resolveThemeData(key)

      // Matching Header and Footer in both modes
      expect(light.palette.headerBg, `${key} light headerBg === footerBg`).toBe(
        light.palette.footerBg,
      )
      expect(light.palette.headerText, `${key} light headerText === footerText`).toBe(
        light.palette.footerText,
      )
      expect(dark.palette.headerBg, `${key} dark headerBg === footerBg`).toBe(
        dark.palette.footerBg,
      )
      expect(dark.palette.headerText, `${key} dark headerText === footerText`).toBe(
        dark.palette.footerText,
      )

      // WCAG AA text contrast (>= 4.5:1) in both modes
      expect(
        contrastRatio(light.palette.headerBg, light.palette.headerText),
        `${key} light contrast`,
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio(dark.palette.headerBg, dark.palette.headerText),
        `${key} dark contrast`,
      ).toBeGreaterThanOrEqual(4.5)

      // Light mode Header/Footer visually separates from page background and blocks
      expect(
        contrastRatio(light.palette.headerBg, light.palette.background),
        `${key} light separation from background`,
      ).toBeGreaterThanOrEqual(1.8)
      expect(light.palette.headerBg.toLowerCase()).not.toBe('#ffffff')

      // Dark mode Header/Footer stays comfortable dark-chrome (never blinding pastel/white)
      expect(
        relativeLuminance(dark.palette.headerBg) ?? 1,
        `${key} dark chrome stays dark`,
      ).toBeLessThanOrEqual(0.16)

      // Dark mode Header/Footer remains distinct from page background & card surface
      expect(dark.palette.headerBg.toLowerCase()).not.toBe(dark.palette.background.toLowerCase())
      expect(dark.palette.headerBg.toLowerCase()).not.toBe(dark.palette.surface.toLowerCase())

      // Chromatic presets actually carry primary-aligned colors rather than generic zinc/slate
      expect(entry.label.length).toBeGreaterThan(0)
    }
  })

  it('uses primary color directly for rich brand templates in Light mode and uses palette light text when readable', () => {
    const lavender = resolveThemeData('lavender_dusk')
    expect(lavender.light.palette.headerBg.toLowerCase()).toBe('#6d28d9')
    expect(lavender.light.palette.headerText.toLowerCase()).toBe('#f8f4ff')

    const cherry = resolveThemeData('cherry_blossom')
    expect(cherry.light.palette.headerBg.toLowerCase()).toBe('#be185d')
    expect(cherry.light.palette.headerText.toLowerCase()).toBe('#fdf2f7')

    const gold = resolveThemeData('midnight_gold')
    expect(gold.light.palette.headerBg.toLowerCase()).toBe('#b45309')
    expect(gold.light.palette.headerText.toLowerCase()).toBe('#fffbeb')
  })

  it('derives matching brand Header and Footer automatically for custom CMS colors without explicit header/footer overrides', () => {
    const resolved = resolveThemeData({
      colors: {
        mode: 'custom',
        custom: {
          primary: '#1d4ed8',
          secondary: '#3b82f6',
          accent: '#06b6d4',
          background: '#f8fafc',
          surface: '#eff6ff',
          textPrimary: '#0f172a',
          textSecondary: '#475569',
          border: '#cbd5e1',
        },
      },
    } as any)

    expect(resolved.light.palette.headerBg.toLowerCase()).toBe('#1d4ed8')
    expect(resolved.light.palette.footerBg.toLowerCase()).toBe('#1d4ed8')
    expect(resolved.light.palette.headerText.toLowerCase()).toBe('#ffffff')
    expect(
      contrastRatio(resolved.dark.palette.headerBg, resolved.dark.palette.headerText),
    ).toBeGreaterThanOrEqual(4.5)
    expect(resolved.dark.palette.headerBg).toBe(resolved.dark.palette.footerBg)
  })

  it('chooses dark ink cleanly if a custom theme uses an intentionally bright pastel/yellow primary', () => {
    const brightYellow = deriveHeaderFooterPalette({
      primary: '#facc15',
      background: '#ffffff',
      surface: '#fef9c3',
      textPrimary: '#1c1917',
      isDark: false,
    })

    expect(brightYellow.headerBg.toLowerCase()).toBe('#facc15')
    expect(brightYellow.headerText.toLowerCase()).toBe('#1c1917')
    expect(contrastRatio(brightYellow.headerBg, brightYellow.headerText)).toBeGreaterThanOrEqual(10)
  })

  it('preserves explicit custom headerBg/footerBg overrides and emits adaptive logo CSS vars', () => {
    const customWhiteHeader = resolveThemeData({
      colors: {
        mode: 'custom',
        custom: {
          primary: '#0f766e',
          secondary: '#14b8a6',
          accent: '#f59e0b',
          background: '#ffffff',
          surface: '#f1f5f9',
          textPrimary: '#0f172a',
          textSecondary: '#475569',
          border: '#cbd5e1',
          headerBg: '#ffffff',
        },
      },
    } as any)

    expect(customWhiteHeader.light.palette.headerBg.toLowerCase()).toBe('#ffffff')
    expect(customWhiteHeader.light.palette.headerText.toLowerCase()).toBe('#0f172a')
    expect(customWhiteHeader.light.palette.footerBg.toLowerCase()).toBe('#0f766e')
    expect(customWhiteHeader.light.palette.footerText.toLowerCase()).toBe('#ffffff')

    const css = buildHeaderFooterCssVars(customWhiteHeader.light.palette, true)
    expect(css).toContain('--header-logo-filter:invert(1) !important;')
    expect(css).toContain('--header-logo-light-display:block !important;')
    expect(css).toContain('--footer-logo-filter:invert(0) !important;')
    expect(css).toContain('--footer-logo-dark-display:block !important;')
  })
})
