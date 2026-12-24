import {
  buildHeaderFooterCssVars,
  getThemeTemplates,
  palettes,
  pickForeground,
  resolveThemeData,
  type PaletteEntry,
} from '@bunyaan/asaas/theme'
import type { DemoThemePreset } from './constants'

/**
 * Generates CSS variable override rules matching ThemeVariables.tsx for a given preset key.
 * Server-only: uses @bunyaan/asaas/theme which must not be imported in client components.
 */
export function buildThemeOverrideCss(presetKey: string): string {
  const { light, dark } = resolveThemeData(presetKey)

  const primary = light.palette.primary
  const secondary = light.palette.secondary
  const accent = light.palette.accent
  const background = light.palette.background
  const surface = light.palette.surface
  const textPrimary = light.palette.textPrimary
  const textSecondary = light.palette.textSecondary
  const border = light.palette.border

  const darkPrimary = dark.palette.primary
  const darkSecondary = dark.palette.secondary
  const darkAccent = dark.palette.accent
  const darkBackground = dark.palette.background
  const darkSurface = dark.palette.surface
  const darkTextPrimary = dark.palette.textPrimary
  const darkTextSecondary = dark.palette.textSecondary
  const darkBorder = dark.palette.border

  const primaryFg = pickForeground(primary)
  const secondaryFg = pickForeground(secondary)
  const accentFg = pickForeground(accent)
  const surfaceFg = textPrimary || pickForeground(surface)
  const backgroundFg = textPrimary || pickForeground(background)

  const darkPrimaryFg = pickForeground(darkPrimary) ?? '#ffffff'
  const darkSecondaryFg = pickForeground(darkSecondary) ?? '#ffffff'
  const darkAccentFg = pickForeground(darkAccent) ?? '#ffffff'

  const lightVars =
    `${primary ? `--theme-primary:${primary} !important;` : ''}` +
    `${secondary ? `--theme-secondary:${secondary} !important;` : ''}` +
    `${accent ? `--theme-accent:${accent} !important;` : ''}` +
    `${background ? `--theme-background:${background} !important;` : ''}` +
    `${surface ? `--theme-surface:${surface} !important;` : ''}` +
    `${textPrimary ? `--theme-text-primary:${textPrimary} !important;` : ''}` +
    `${textSecondary ? `--theme-text-secondary:${textSecondary} !important;` : ''}` +
    `${border ? `--theme-border:${border} !important;` : ''}` +
    `${primary ? `--primary:${primary} !important;` : ''}` +
    `${primaryFg ? `--primary-foreground:${primaryFg} !important;` : ''}` +
    `${secondary ? `--secondary:${secondary} !important;` : ''}` +
    `${secondaryFg ? `--secondary-foreground:${secondaryFg} !important;` : ''}` +
    `${accent ? `--accent:${accent} !important;` : ''}` +
    `${accentFg ? `--accent-foreground:${accentFg} !important;` : ''}` +
    `${background ? `--background:${background} !important;` : ''}` +
    `${textPrimary ? `--foreground:${textPrimary} !important;` : backgroundFg ? `--foreground:${backgroundFg} !important;` : ''}` +
    `${surface ? `--surface:${surface} !important;` : ''}` +
    `${surface ? `--card:${surface} !important;` : ''}` +
    `${textPrimary ? `--card-foreground:${textPrimary} !important;` : surfaceFg ? `--card-foreground:${surfaceFg} !important;` : ''}` +
    `${surface ? `--popover:${surface} !important;` : ''}` +
    `${textPrimary ? `--popover-foreground:${textPrimary} !important;` : surfaceFg ? `--popover-foreground:${surfaceFg} !important;` : ''}` +
    `${surface ? `--muted:${surface} !important;` : ''}` +
    `${textSecondary ? `--muted-foreground:${textSecondary} !important;` : ''}` +
    `${border ? `--border:${border} !important;` : ''}` +
    `${border ? `--input:${border} !important;` : ''}` +
    buildHeaderFooterCssVars(light.palette, true) +
    `${primary ? `--ring:${primary} !important;` : ''}` +
    `${surface ? `--sidebar:${surface} !important;` : ''}` +
    `${textPrimary ? `--sidebar-foreground:${textPrimary} !important;` : surfaceFg ? `--sidebar-foreground:${surfaceFg} !important;` : ''}` +
    `${primary ? `--sidebar-primary:${primary} !important;` : ''}` +
    `${primaryFg ? `--sidebar-primary-foreground:${primaryFg} !important;` : ''}` +
    `${accent ? `--sidebar-accent:${accent} !important;` : ''}` +
    `${accentFg ? `--sidebar-accent-foreground:${accentFg} !important;` : ''}`

  const darkVars =
    `${darkPrimary ? `--theme-primary:${darkPrimary} !important;` : ''}` +
    `${darkSecondary ? `--theme-secondary:${darkSecondary} !important;` : ''}` +
    `${darkAccent ? `--theme-accent:${darkAccent} !important;` : ''}` +
    `${darkBackground ? `--theme-background:${darkBackground} !important;` : ''}` +
    `${darkSurface ? `--theme-surface:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--theme-text-primary:${darkTextPrimary} !important;` : ''}` +
    `${darkTextSecondary ? `--theme-text-secondary:${darkTextSecondary} !important;` : ''}` +
    `${darkBorder ? `--theme-border:${darkBorder} !important;` : ''}` +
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
    buildHeaderFooterCssVars(dark.palette, true) +
    `${darkAccent ? `--ring:${darkAccent} !important;` : darkPrimary ? `--ring:${darkPrimary} !important;` : ''}` +
    `${darkSurface ? `--sidebar:${darkSurface} !important;` : ''}` +
    `${darkTextPrimary ? `--sidebar-foreground:${darkTextPrimary} !important;` : ''}` +
    `${darkPrimary ? `--sidebar-primary:${darkPrimary} !important;` : ''}` +
    `${darkPrimaryFg ? `--sidebar-primary-foreground:${darkPrimaryFg} !important;` : ''}` +
    `${darkAccent ? `--sidebar-accent:${darkAccent} !important;` : ''}` +
    `${darkAccentFg ? `--sidebar-accent-foreground:${darkAccentFg} !important;` : ''}` +
    `${darkBorder ? `--sidebar-border:${darkBorder} !important;` : ''}`

  return `html:root, html[data-theme='light']:root{${lightVars}}html[data-theme='dark']:root{${darkVars}}`
}

/**
 * Resolves all available theme presets on the server so the client customizer
 * does not pull server-only @bunyaan/asaas/theme dependencies into the browser bundle.
 */
export function getDemoThemePresets(): DemoThemePreset[] {
  const merged: Record<string, PaletteEntry> = {
    ...palettes,
    ...getThemeTemplates(),
  }

  return Object.entries(merged).map(([key, entry]) => {
    const lightColors: [string, string, string, string, string] = [
      `#${entry.colors[0]}`,
      `#${entry.colors[1]}`,
      `#${entry.colors[2]}`,
      `#${entry.colors[3]}`,
      `#${entry.colors[4]}`,
    ]
    const darkSource = entry.darkColors ?? entry.colors
    const darkColors: [string, string, string, string, string] = [
      `#${darkSource[0]}`,
      `#${darkSource[1]}`,
      `#${darkSource[2]}`,
      `#${darkSource[3]}`,
      `#${darkSource[4]}`,
    ]

    return {
      key,
      label: entry.label,
      lightColors,
      darkColors,
      css: buildThemeOverrideCss(key),
    }
  })
}
