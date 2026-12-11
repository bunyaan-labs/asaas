import React from 'react'

import type { Theme as ThemeGlobal } from '../payload-types'
import { getCachedGlobal } from '../export/payload'
import { pickForeground } from '../core/utils/colors'
import { buildHeaderFooterCssVars, resolveThemeData } from './resolveThemeData'
import type { ThemeGlobalData } from './types'

export interface ThemeVariablesProps {
  /**
   * Optional pre-resolved ThemeGlobalData or raw ThemeGlobal document.
   * If omitted, fetched automatically via getCachedGlobal('theme', 1)().
   */
  themeData?: ThemeGlobal | ThemeGlobalData
}

export async function ThemeVariables(props: ThemeVariablesProps = {}) {
  let resolved: ThemeGlobalData

  if (props.themeData && 'light' in props.themeData && 'dark' in props.themeData) {
    resolved = props.themeData as ThemeGlobalData
  } else if (props.themeData) {
    resolved = resolveThemeData(props.themeData as ThemeGlobal)
  } else {
    try {
      const rawTheme: ThemeGlobal = await getCachedGlobal('theme', 1)()
      resolved = resolveThemeData(rawTheme)
    } catch {
      resolved = resolveThemeData(null)
    }
  }

  const { light, dark } = resolved

  // ── Light Palette ────────────────────────────────────────────────────────
  const primary = light.palette.primary
  const secondary = light.palette.secondary
  const accent = light.palette.accent
  const background = light.palette.background
  const surface = light.palette.surface
  const textPrimary = light.palette.textPrimary
  const textSecondary = light.palette.textSecondary
  const border = light.palette.border

  // ── Dark Palette ─────────────────────────────────────────────────────────
  const darkPrimary = dark.palette.primary
  const darkSecondary = dark.palette.secondary
  const darkAccent = dark.palette.accent
  const darkBackground = dark.palette.background
  const darkSurface = dark.palette.surface
  const darkTextPrimary = dark.palette.textPrimary
  const darkTextSecondary = dark.palette.textSecondary
  const darkBorder = dark.palette.border

  // ── Typography ──────────────────────────────────────────────────────────
  const typography = light.typography
  const arabicFontFamily = typography.arabicFontFamily
  const englishFontFamily = typography.englishFontFamily
  const googleFontUrl = typography.googleFontUrl
  const localeFontFamilies = typography.localeFontFamilies || {}
  const googleFontUrls = typography.googleFontUrls || {}

  // ── Foregrounds ─────────────────────────────────────────────────────────
  const primaryFg = pickForeground(primary)
  const secondaryFg = pickForeground(secondary)
  const accentFg = pickForeground(accent)
  const surfaceFg = textPrimary || pickForeground(surface)
  const backgroundFg = textPrimary || pickForeground(background)

  const darkPrimaryFg = pickForeground(darkPrimary) ?? '#ffffff'
  const darkSecondaryFg = pickForeground(darkSecondary) ?? '#ffffff'
  const darkAccentFg = pickForeground(darkAccent) ?? '#ffffff'

  // ── Typography font vars ────────────────────────────────────────────────
  let fontVars =
    `${arabicFontFamily ? `--font-sans-ar:${arabicFontFamily} !important;` : ''}` +
    `${englishFontFamily ? `--font-sans-en:${englishFontFamily} !important;` : ''}`

  let langFontRules =
    `html[lang='ar']{--font-sans:var(--font-sans-ar) !important;}` +
    `html[lang='en']{--font-sans:var(--font-sans-en) !important;}`

  for (const [loc, font] of Object.entries(localeFontFamilies)) {
    const cleanLoc = loc.toLowerCase().trim()
    if (cleanLoc === 'ar' || cleanLoc === 'en' || !font) continue
    fontVars += `--font-sans-${cleanLoc}:${font} !important;`
    langFontRules += `html[lang='${cleanLoc}']{--font-sans:var(--font-sans-${cleanLoc}) !important;}`
  }

  // ── Light mode raw theme color exports ───────────────────────────────────
  const rawColorVarsLight =
    `${primary ? `--theme-primary:${primary} !important;` : ''}` +
    `${secondary ? `--theme-secondary:${secondary} !important;` : ''}` +
    `${accent ? `--theme-accent:${accent} !important;` : ''}` +
    `${background ? `--theme-background:${background} !important;` : ''}` +
    `${surface ? `--theme-surface:${surface} !important;` : ''}` +
    `${textPrimary ? `--theme-text-primary:${textPrimary} !important;` : ''}` +
    `${textSecondary ? `--theme-text-secondary:${textSecondary} !important;` : ''}` +
    `${border ? `--theme-border:${border} !important;` : ''}`

  // ── Dark mode raw theme color exports ────────────────────────────────────
  const rawColorVarsDark =
    `${darkPrimary ? `--theme-primary:${darkPrimary} !important;` : ''}` +
    `${darkSecondary ? `--theme-secondary:${darkSecondary} !important;` : ''}` +
    `${darkAccent ? `--theme-accent:${darkAccent} !important;` : ''}` +
    `${darkBackground ? `--theme-background:${darkBackground} !important;` : ''}` +
    `${darkSurface ? `--theme-surface:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--theme-text-primary:${darkTextPrimary} !important;` : ''}` +
    `${darkTextSecondary ? `--theme-text-secondary:${darkTextSecondary} !important;` : ''}` +
    `${darkBorder ? `--theme-border:${darkBorder} !important;` : ''}`

  // ── Light mode CSS variables ─────────────────────────────────────────────
  const lightVars =
    rawColorVarsLight +
    fontVars +
    // Core semantic tokens
    `${primary ? `--primary:${primary} !important;` : ''}` +
    `${primaryFg ? `--primary-foreground:${primaryFg} !important;` : ''}` +
    `${secondary ? `--secondary:${secondary} !important;` : ''}` +
    `${secondaryFg ? `--secondary-foreground:${secondaryFg} !important;` : ''}` +
    `${accent ? `--accent:${accent} !important;` : ''}` +
    `${accentFg ? `--accent-foreground:${accentFg} !important;` : ''}` +
    // Page background
    `${background ? `--background:${background} !important;` : ''}` +
    `${textPrimary ? `--foreground:${textPrimary} !important;` : backgroundFg ? `--foreground:${backgroundFg} !important;` : ''}` +
    // Surface / card
    `${surface ? `--surface:${surface} !important;` : ''}` +
    `${surface ? `--card:${surface} !important;` : ''}` +
    `${textPrimary ? `--card-foreground:${textPrimary} !important;` : surfaceFg ? `--card-foreground:${surfaceFg} !important;` : ''}` +
    `${surface ? `--popover:${surface} !important;` : ''}` +
    `${textPrimary ? `--popover-foreground:${textPrimary} !important;` : surfaceFg ? `--popover-foreground:${surfaceFg} !important;` : ''}` +
    // Muted / border
    `${surface ? `--muted:${surface} !important;` : ''}` +
    `${textSecondary ? `--muted-foreground:${textSecondary} !important;` : ''}` +
    `${border ? `--border:${border} !important;` : ''}` +
    `${border ? `--input:${border} !important;` : ''}` +
    // Header & Footer
    buildHeaderFooterCssVars(light.palette, true) +
    // Ring
    `${primary ? `--ring:${primary} !important;` : ''}` +
    // Sidebar
    `${surface ? `--sidebar:${surface} !important;` : ''}` +
    `${textPrimary ? `--sidebar-foreground:${textPrimary} !important;` : surfaceFg ? `--sidebar-foreground:${surfaceFg} !important;` : ''}` +
    `${primary ? `--sidebar-primary:${primary} !important;` : ''}` +
    `${primaryFg ? `--sidebar-primary-foreground:${primaryFg} !important;` : ''}` +
    `${accent ? `--sidebar-accent:${accent} !important;` : ''}` +
    `${accentFg ? `--sidebar-accent-foreground:${accentFg} !important;` : ''}`

  // ── Dark mode CSS variables ──────────────────────────────────────────────
  const darkVars =
    rawColorVarsDark +
    fontVars +
    `${darkPrimary ? `--primary:${darkPrimary} !important;` : ''}` +
    `${darkPrimaryFg ? `--primary-foreground:${darkPrimaryFg} !important;` : ''}` +
    `${darkSecondary ? `--secondary:${darkSecondary} !important;` : ''}` +
    `${darkSecondaryFg ? `--secondary-foreground:${darkSecondaryFg} !important;` : ''}` +
    `${darkAccent ? `--accent:${darkAccent} !important;` : ''}` +
    `${darkAccentFg ? `--accent-foreground:${darkAccentFg} !important;` : ''}` +
    `${darkBackground ? `--background:${darkBackground} !important;` : ''}` +
    `${darkTextPrimary ? `--foreground:${darkTextPrimary} !important;` : ''}` +
    `${darkSurface ? `--surface:${darkSurface} !important;` : ''}` +
    `${darkSurface ? `--card:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--card-foreground:${darkTextPrimary} !important;` : ''}` +
    `${darkSurface ? `--popover:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--popover-foreground:${darkTextPrimary} !important;` : ''}` +
    `${darkSurface ? `--muted:${darkSurface} !important;` : darkBorder ? `--muted:${darkBorder} !important;` : ''}` +
    `${darkTextSecondary ? `--muted-foreground:${darkTextSecondary} !important;` : ''}` +
    `${darkBorder ? `--border:${darkBorder} !important;` : ''}` +
    `${darkBorder ? `--input:${darkBorder} !important;` : ''}` +
    // Header & Footer
    buildHeaderFooterCssVars(dark.palette, true) +
    `${darkAccent ? `--ring:${darkAccent} !important;` : darkPrimary ? `--ring:${darkPrimary} !important;` : ''}` +
    `${darkSurface ? `--sidebar:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--sidebar-foreground:${darkTextPrimary} !important;` : ''}` +
    `${darkPrimary ? `--sidebar-primary:${darkPrimary} !important;` : ''}` +
    `${darkPrimaryFg ? `--sidebar-primary-foreground:${darkPrimaryFg} !important;` : ''}` +
    `${darkAccent ? `--sidebar-accent:${darkAccent} !important;` : ''}` +
    `${darkAccentFg ? `--sidebar-accent-foreground:${darkAccentFg} !important;` : ''}` +
    `${darkBorder ? `--sidebar-border:${darkBorder} !important;` : ''}`

  const css =
    `:root, html[data-theme='light']{${lightVars}}` +
    `html[data-theme='dark']{${darkVars}}` +
    langFontRules

  const allGoogleUrls = new Set<string>()
  if (googleFontUrl?.trim()) allGoogleUrls.add(googleFontUrl.trim())
  for (const url of Object.values(googleFontUrls)) {
    if (url?.trim()) allGoogleUrls.add(url.trim())
  }

  return (
    <>
      {Array.from(allGoogleUrls).map((url) => (
        <link key={url} rel="stylesheet" href={url} />
      ))}
      <style id="theme-variables" dangerouslySetInnerHTML={{ __html: css }} />
    </>
  )
}
