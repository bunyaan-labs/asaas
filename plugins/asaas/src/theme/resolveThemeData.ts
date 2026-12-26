import {
  deriveHeaderFooterPalette,
  normalizeHex,
  pickBestForeground,
  pickForeground,
  relativeLuminance,
} from '../core/utils/colors'
import {
  getThemeTemplate,
  palettes,
  type ThemeColorTuple,
} from './admin/preset-picker-field/palettes'
import type {
  ButtonThemeConfig,
  ResolvedThemeMode,
  ThemeGlobalData,
  ThemePalette,
  ThemeTypography,
} from './types'
import type { Theme as ThemeGlobal } from '../payload-types'

/**
 * Resolve an 8-color tuple from a CMS Theme document, preset key, or fallback.
 * Always returns [primary, secondary, accent, background, surface, textPrimary, textSecondary, border]
 * with normalized '#' hex codes.
 */
export function resolveThemeColors(
  theme?: ThemeGlobal | Partial<ThemeGlobal> | string | null,
  fallbackPreset = 'default_monochrome',
): ThemeColorTuple {
  // String preset shorthand support: resolveThemeColors('default_monochrome')
  if (typeof theme === 'string' && theme) {
    const entry =
      getThemeTemplate(theme) ||
      palettes[theme] ||
      getThemeTemplate(fallbackPreset) ||
      palettes[fallbackPreset] ||
      palettes['default_monochrome'] ||
      palettes['watermelon']
    return entry.colors.map(normalizeHex) as ThemeColorTuple
  }

  const mode = (theme as ThemeGlobal)?.colors?.mode || 'preset'

  if (mode === 'preset') {
    const key = (theme as ThemeGlobal)?.colors?.preset || fallbackPreset
    const entry =
      getThemeTemplate(key) ||
      palettes[key] ||
      getThemeTemplate(fallbackPreset) ||
      palettes[fallbackPreset] ||
      palettes['default_monochrome'] ||
      palettes['watermelon']

    return (
      entry
        ? entry.colors.map(normalizeHex)
        : (palettes['default_monochrome'] || palettes['watermelon']).colors.map(normalizeHex)
    ) as ThemeColorTuple
  }

  const custom = (theme as ThemeGlobal)?.colors?.custom as any
  if (custom) {
    const { primary, secondary, accent, background, surface, textPrimary, textSecondary, border } =
      custom

    if (
      primary &&
      secondary &&
      accent &&
      background &&
      surface &&
      textPrimary &&
      textSecondary &&
      border
    ) {
      return [
        primary,
        secondary,
        accent,
        background,
        surface,
        textPrimary,
        textSecondary,
        border,
      ].map(normalizeHex) as ThemeColorTuple
    }

    // If partial custom colors were provided (at least 5 core colors)
    if (primary && secondary && accent && background && surface) {
      const bg = normalizeHex(background)
      const isDarkBg = (relativeLuminance(bg) ?? 0) < 0.3 || pickForeground(bg) === '#ffffff'
      const textPri = textPrimary ? normalizeHex(textPrimary) : isDarkBg ? '#ffffff' : '#1a1a1a'
      const textSec = textSecondary ? normalizeHex(textSecondary) : isDarkBg ? '#a1a1aa' : '#666666'
      const bdr = border ? normalizeHex(border) : isDarkBg ? '#27272a' : '#e0e0e0'

      return [
        normalizeHex(primary),
        normalizeHex(secondary),
        normalizeHex(accent),
        bg,
        normalizeHex(surface),
        textPri,
        textSec,
        bdr,
      ]
    }
  }

  // Fallback to specified preset or default
  const fallbackEntry =
    getThemeTemplate(fallbackPreset) ||
    palettes[fallbackPreset] ||
    palettes['default_monochrome'] ||
    palettes['watermelon']
  return fallbackEntry.colors.map(normalizeHex) as ThemeColorTuple
}

import { getRegisteredLocaleFonts, deriveFamilyFromGoogleUrl } from './localeFontsRegistry'
import { getSupportedLocales } from '../core/utils/localeRegistry'

/**
 * Resolve typography settings from a CMS Theme global.
 */
export function resolveThemeTypography(
  theme?: ThemeGlobal | Partial<ThemeGlobal> | null,
): ThemeTypography {
  if (!theme || typeof theme !== 'object') {
    return {}
  }

  const fontSource = theme?.typography?.fontSource || 'preset'
  const googleFontUrl = theme?.typography?.googleFontUrl?.trim()

  const englishFontFamily =
    fontSource === 'google' && googleFontUrl
      ? deriveFamilyFromGoogleUrl(googleFontUrl)
      : theme?.typography?.englishFontFamily?.trim()

  const arabicFontFamily =
    fontSource === 'google' && googleFontUrl
      ? deriveFamilyFromGoogleUrl(googleFontUrl)
      : theme?.typography?.arabicFontFamily?.trim()

  const localeFontFamilies: Record<string, string> = {}
  const googleFontUrls: Record<string, string> = {}

  if (englishFontFamily) {
    localeFontFamilies['en'] = englishFontFamily
  }
  if (arabicFontFamily) {
    localeFontFamilies['ar'] = arabicFontFamily
  }

  // 1. Merge programmatic locale fonts from registry
  const registeredFonts = getRegisteredLocaleFonts()
  for (const [loc, conf] of Object.entries(registeredFonts)) {
    if (conf.fontFamily) {
      localeFontFamilies[loc] = conf.fontFamily
    }
    if (conf.googleFontUrl) {
      googleFontUrls[loc] = conf.googleFontUrl
      if (!localeFontFamilies[loc]) {
        const derived = deriveFamilyFromGoogleUrl(conf.googleFontUrl)
        if (derived) localeFontFamilies[loc] = derived
      }
    }
  }

  // 2. Scan theme.typography for dynamic `${code}FontFamily` fields (e.g. frFontFamily, faFontFamily)
  const typographyRecord = (theme?.typography || {}) as Record<string, unknown>
  for (const [key, val] of Object.entries(typographyRecord)) {
    if (typeof val === 'string' && val.trim()) {
      const match = key.match(/^([a-z0-9_-]+)FontFamily$/i)
      if (match && match[1]) {
        const loc = match[1].toLowerCase()
        if (loc !== 'english' && loc !== 'arabic') {
          localeFontFamilies[loc] = val.trim()
        }
      }
    }
  }

  // 3. Scan theme.typography.localeFonts array entries
  const localeFontsList =
    (typographyRecord.localeFonts as Array<{
      locale?: string
      fontSource?: 'preset' | 'google' | 'custom'
      presetFont?: string
      googleFontUrl?: string
      customFontFamily?: string
    }>) || []

  if (Array.isArray(localeFontsList)) {
    for (const item of localeFontsList) {
      if (!item || !item.locale) continue
      const loc = item.locale.trim().toLowerCase()
      if (item.fontSource === 'google' && item.googleFontUrl?.trim()) {
        const url = item.googleFontUrl.trim()
        googleFontUrls[loc] = url
        const derived = deriveFamilyFromGoogleUrl(url)
        if (derived) {
          localeFontFamilies[loc] = derived
        }
      } else if (item.fontSource === 'custom' && item.customFontFamily?.trim()) {
        localeFontFamilies[loc] = item.customFontFamily.trim()
      } else if (item.presetFont?.trim()) {
        localeFontFamilies[loc] = item.presetFont.trim()
      }
    }
  }

  // 4. Ensure all supported locales from the registry have an assigned font family
  const supportedLocales = getSupportedLocales()
  for (const loc of supportedLocales) {
    const code = loc.code.toLowerCase()
    if (!localeFontFamilies[code]) {
      localeFontFamilies[code] = loc.rtl
        ? arabicFontFamily || 'Arial, system-ui, sans-serif'
        : englishFontFamily || 'Arial, system-ui, sans-serif'
    }
  }

  return {
    englishFontFamily,
    arabicFontFamily,
    googleFontUrl,
    localeFontFamilies,
    googleFontUrls,
  }
}

export interface HeaderFooterRoles {
  headerBg?: string
  headerText?: string
  footerBg?: string
  footerText?: string
  /** Optional light text candidate from dark palette for light-mode brand header/footer contrast */
  lightTextCandidate?: string
}

/**
 * Build a ThemePalette for light or dark mode from an 8-color tuple.
 */
export function buildThemePalette(
  c: ThemeColorTuple,
  isDark = false,
  customDarkColors?: ThemeColorTuple,
  roles?: HeaderFooterRoles,
): ThemePalette {
  const colors = isDark && customDarkColors ? customDarkColors : c

  const primary = colors[0]
  const secondary = colors[1]
  const accent = colors[2]
  const background = colors[3]
  const surface = colors[4]
  const textPrimary = colors[5]
  const textSecondary = colors[6]
  const border = colors[7]

  const isDarkLightlessFallback = Boolean(isDark && !customDarkColors)
  const fallbackPrimary =
    relativeLuminance(c[0]) !== null && relativeLuminance(c[0])! < 0.15 ? '#ffffff' : c[0]

  const effectivePrimary = isDarkLightlessFallback ? fallbackPrimary : primary
  const effectiveBackground = isDarkLightlessFallback ? '#09090b' : background
  const effectiveSurface = isDarkLightlessFallback ? '#18181b' : surface
  const effectiveTextPrimary = isDarkLightlessFallback ? '#fafafa' : textPrimary
  const lightTextCandidate = roles?.lightTextCandidate
    ? normalizeHex(roles.lightTextCandidate)
    : !isDark && customDarkColors?.[5]
      ? normalizeHex(customDarkColors[5])
      : isDark
        ? effectiveTextPrimary
        : '#ffffff'

  const derivedChrome =
    !roles?.headerBg || !roles?.footerBg
      ? deriveHeaderFooterPalette({
          primary: effectivePrimary,
          background: effectiveBackground,
          surface: effectiveSurface,
          textPrimary: effectiveTextPrimary,
          lightBrandPrimary: c[0],
          lightTextCandidate,
          isDark,
        })
      : undefined

  // Header background & text (follows active theme primary / dark-mode brand chrome by default)
  const headerBg = roles?.headerBg ? normalizeHex(roles.headerBg) : derivedChrome!.headerBg
  const headerText = roles?.headerText
    ? normalizeHex(roles.headerText)
    : roles?.headerBg
      ? pickBestForeground(headerBg, lightTextCandidate, effectiveTextPrimary)
      : derivedChrome!.headerText

  // Footer background & text (matches Header chrome and adapts seamlessly to light/dark modes)
  const footerBg = roles?.footerBg ? normalizeHex(roles.footerBg) : derivedChrome!.footerBg
  const footerText = roles?.footerText
    ? normalizeHex(roles.footerText)
    : roles?.footerBg
      ? pickBestForeground(footerBg, lightTextCandidate, effectiveTextPrimary)
      : derivedChrome!.footerText

  if (isDark && !customDarkColors) {
    const isBlackPri = relativeLuminance(c[0]) !== null && relativeLuminance(c[0])! < 0.15
    return {
      primary: isBlackPri ? '#ffffff' : c[0],
      secondary: '#27272a',
      accent: c[2],
      background: '#121214',
      surface: '#18181b',
      textPrimary: '#f8fafc',
      textSecondary: '#a1a1aa',
      border: '#27272a',
      headerBg,
      headerText,
      footerBg,
      footerText,
    }
  }

  return {
    primary,
    secondary,
    accent,
    background,
    surface,
    textPrimary,
    textSecondary,
    border,
    headerBg,
    headerText,
    footerBg,
    footerText,
  }
}

/**
 * Build ButtonThemeConfig styling dictionary for all AsaasButton variants.
 */
export function buildThemeButtons(
  pri: string,
  priFg: string,
  sec: string,
  secFg: string,
  acc: string,
): ButtonThemeConfig {
  return {
    primary: { backgroundColor: pri, color: priFg },
    secondary: { backgroundColor: sec, color: secFg },
    outline: { backgroundColor: 'transparent', color: pri, borderColor: pri },
    ghost: { backgroundColor: 'transparent', color: pri, border: `solid 1px ${pri}` },
    destructive: { backgroundColor: 'var(--destructive, #dc2626)', color: '#ffffff' },
    link: { backgroundColor: 'transparent', color: acc || pri },
    custom: { backgroundColor: 'transparent', color: 'inherit' },
  }
}

/**
 * Resolve a single mode (light or dark) including its palette, buttons, and typography.
 */
export function resolveThemeMode(
  colors: ThemeColorTuple,
  isDark = false,
  typography?: ThemeTypography,
  customDarkColors?: ThemeColorTuple,
  roles?: HeaderFooterRoles,
): ResolvedThemeMode {
  const isBlackPri =
    isDark && relativeLuminance(colors[0]) !== null && relativeLuminance(colors[0])! < 0.15

  const pri = isDark
    ? customDarkColors
      ? customDarkColors[0]
      : isBlackPri
        ? '#ffffff'
        : colors[0]
    : colors[0]

  const sec = isDark ? (customDarkColors ? customDarkColors[1] : '#27272a') : colors[1]
  const acc = isDark ? (customDarkColors ? customDarkColors[2] : colors[2]) : colors[2]

  const priFg = isDark
    ? customDarkColors
      ? (pickForeground(pri) ?? '#ffffff')
      : isBlackPri
        ? '#121214'
        : (pickForeground(pri) ?? '#ffffff')
    : (pickForeground(pri) ?? '#ffffff')

  const secFg = isDark
    ? customDarkColors
      ? (pickForeground(sec) ?? '#ffffff')
      : '#ffffff'
    : (pickForeground(sec) ?? '#ffffff')

  const palette = buildThemePalette(colors, isDark, customDarkColors, roles)
  const buttons = buildThemeButtons(pri, priFg, sec, secFg, acc)

  return {
    palette,
    buttons,
    typography: typography ?? {},
  }
}

/**
 * Master pure isomorphic function to resolve complete ThemeGlobalData ({ light, dark }).
 * Safe to execute on server, client, edge, or in unit tests.
 *
 * @example
 * ```ts
 * const themeData = resolveThemeData(themeDoc)
 * // Or with a custom preset:
 * const themeData = resolveThemeData('default_monochrome')
 * ```
 */
function nonEmptyColorString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Resolves an optional custom Dark Mode 8-color tuple when `colors.mode === 'custom'`.
 * Returns `undefined` when no dark core colors are set (preserving default auto-dark derivation).
 * When one or more dark core colors are supplied, fills any remaining slots with smart dark defaults.
 */
function resolveCustomDarkColors(
  custom: Record<string, unknown> | undefined,
  lightColors: ThemeColorTuple,
): ThemeColorTuple | undefined {
  if (!custom) return undefined

  const dp = nonEmptyColorString(custom.darkPrimary)
  const ds = nonEmptyColorString(custom.darkSecondary)
  const da = nonEmptyColorString(custom.darkAccent)
  const db = nonEmptyColorString(custom.darkBackground)
  const dsurf = nonEmptyColorString(custom.darkSurface)
  const dtp = nonEmptyColorString(custom.darkTextPrimary)
  const dts = nonEmptyColorString(custom.darkTextSecondary)
  const dbdr = nonEmptyColorString(custom.darkBorder)

  if (!dp && !ds && !da && !db && !dsurf && !dtp && !dts && !dbdr) {
    return undefined
  }

  const isBlackPri = relativeLuminance(lightColors[0]) !== null && relativeLuminance(lightColors[0])! < 0.15
  const fallbackPrimary = isBlackPri ? '#ffffff' : lightColors[0]

  return [
    dp ? normalizeHex(dp) : fallbackPrimary,
    ds ? normalizeHex(ds) : '#27272a',
    da ? normalizeHex(da) : lightColors[2],
    db ? normalizeHex(db) : '#121214',
    dsurf ? normalizeHex(dsurf) : '#18181b',
    dtp ? normalizeHex(dtp) : '#f8fafc',
    dts ? normalizeHex(dts) : '#a1a1aa',
    dbdr ? normalizeHex(dbdr) : '#27272a',
  ]
}

export function resolveThemeData(
  theme?: ThemeGlobal | Partial<ThemeGlobal> | string | null,
  fallbackPreset = 'default_monochrome',
): ThemeGlobalData {
  const colors = resolveThemeColors(theme, fallbackPreset)

  const isCustomMode =
    typeof theme === 'object' &&
    theme !== null &&
    (theme as ThemeGlobal)?.colors?.mode === 'custom'

  const presetKey =
    typeof theme === 'string'
      ? theme
      : !isCustomMode
        ? (theme as ThemeGlobal)?.colors?.preset || fallbackPreset
        : undefined

  const entry = presetKey ? getThemeTemplate(presetKey) || palettes[presetKey] : undefined
  const custom = isCustomMode ? ((theme as ThemeGlobal)?.colors?.custom as any) : undefined

  // Resolve custom dark colors from preset template or explicit custom dark fields
  let customDarkColors: ThemeColorTuple | undefined
  if (isCustomMode && custom) {
    customDarkColors = resolveCustomDarkColors(custom, colors)
  } else if (entry?.darkColors) {
    customDarkColors = entry.darkColors.map(normalizeHex) as ThemeColorTuple
  }

  const customLightRoles: HeaderFooterRoles | undefined =
    isCustomMode && custom
      ? {
          headerBg: nonEmptyColorString(custom.headerBg),
          headerText: nonEmptyColorString(custom.headerText),
          footerBg: nonEmptyColorString(custom.footerBg),
          footerText: nonEmptyColorString(custom.footerText),
        }
      : entry
        ? {
            headerBg: entry.headerBg,
            headerText: entry.headerText,
            footerBg: entry.footerBg,
            footerText: entry.footerText,
          }
        : undefined

  const customDarkRoles: HeaderFooterRoles | undefined =
    isCustomMode && custom
      ? {
          headerBg: nonEmptyColorString(custom.darkHeaderBg),
          headerText: nonEmptyColorString(custom.darkHeaderText),
          footerBg: nonEmptyColorString(custom.darkFooterBg),
          footerText: nonEmptyColorString(custom.darkFooterText),
        }
      : entry
        ? {
            headerBg: entry.darkHeaderBg || entry.headerBg,
            headerText: entry.darkHeaderText || entry.headerText,
            footerBg: entry.darkFooterBg || entry.footerBg,
            footerText: entry.darkFooterText || entry.footerText,
          }
        : undefined

  const typography = resolveThemeTypography(
    typeof theme === 'object' && theme !== null ? (theme as ThemeGlobal) : null,
  )

  const resolvedLightRoles: HeaderFooterRoles | undefined = customDarkColors?.[5]
    ? { ...customLightRoles, lightTextCandidate: customDarkColors[5] }
    : customLightRoles

  const light = resolveThemeMode(colors, false, typography, undefined, resolvedLightRoles)
  const dark = resolveThemeMode(colors, true, typography, customDarkColors, customDarkRoles)

  return { light, dark }
}

/**
 * Generates CSS custom properties for Header and Footer surfaces, text, and adaptive logo state.
 * Shared by ThemeVariables (runtime SSR) and ThemeCustomizer (live preview overrides).
 */
export function buildHeaderFooterCssVars(palette: ThemePalette, important = false): string {
  const imp = important ? ' !important' : ''
  const headerIsLight = (relativeLuminance(palette.headerText) ?? 1) < 0.35
  const footerIsLight = (relativeLuminance(palette.footerText) ?? 1) < 0.35

  return (
    `${palette.headerBg ? `--header-bg:${palette.headerBg}${imp};--theme-header-bg:${palette.headerBg}${imp};` : ''}` +
    `${palette.headerText ? `--header-foreground:${palette.headerText}${imp};--theme-header-foreground:${palette.headerText}${imp};` : ''}` +
    `${palette.footerBg ? `--footer-bg:${palette.footerBg}${imp};--theme-footer-bg:${palette.footerBg}${imp};` : ''}` +
    `${palette.footerText ? `--footer-foreground:${palette.footerText}${imp};--theme-footer-foreground:${palette.footerText}${imp};` : ''}` +
    `--header-logo-filter:${headerIsLight ? 'invert(1)' : 'invert(0)'}${imp};` +
    `--header-logo-light-display:${headerIsLight ? 'block' : 'none'}${imp};` +
    `--header-logo-dark-display:${headerIsLight ? 'none' : 'block'}${imp};` +
    `--footer-logo-filter:${footerIsLight ? 'invert(1)' : 'invert(0)'}${imp};` +
    `--footer-logo-light-display:${footerIsLight ? 'block' : 'none'}${imp};` +
    `--footer-logo-dark-display:${footerIsLight ? 'none' : 'block'}${imp};`
  )
}
