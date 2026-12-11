/**
 * Asaas Theme Subsystem
 *
 * Exported via @bunyaan/asaas/theme or @bunyaan/asaas/export/theme
 */

// ── Providers & Hooks ────────────────────────────────────────────────────────
export { ThemeProvider, useTheme } from '../theme/providers/Theme.provider'
export { HeaderThemeProvider, useHeaderTheme } from '../theme/providers/HeaderTheme.provider'

// ── Components ──────────────────────────────────────────────────────────────
export { ThemeVariables, type ThemeVariablesProps } from '../theme/ThemeVariables'
export { ThemeToggle, type ThemeToggleProps } from '../theme/ThemeToggle'
export { ThemeSelector } from '../theme/ThemeSelector'
export { InitTheme } from '../theme/InitTheme'

// ── Data Helpers & Resolvers (Server & Client) ──────────────────────────────
export { getThemeData, type GetThemeDataOptions } from '../theme/getThemeData'
export {
  resolveThemeData,
  resolveThemeColors,
  buildThemePalette,
  buildThemeButtons,
  buildHeaderFooterCssVars,
  resolveThemeTypography,
  resolveThemeMode,
} from '../theme/resolveThemeData'

// ── Palettes, Templates & Registry ──────────────────────────────────────────
export {
  palettes,
  registerThemeTemplate,
  registerThemeTemplates,
  getThemeTemplate,
  getThemeTemplates,
  hasThemeTemplate,
  resetThemeTemplates,
  normalizeThemeColors,
  cleanHex,
  type PaletteEntry,
  type ThemeTemplate,
  type ThemeTemplateInput,
  type ThemeSemanticColors,
  type ThemeColorTuple,
  type Theme5ColorTuple,
  type ThemeColorInput,
} from '../theme/admin/preset-picker-field/palettes'
export { themeLocalStorageKey, defaultTheme, themeIsValid } from '../theme/types'

// ── Multi-Locale Fonts & Typography Extension ──────────────────────────────
export {
  buildThemeGlobal,
  buildPresetFontFields,
  ARABIC_PRESET_FONTS,
  LATIN_PRESET_FONTS,
  ALL_PRESET_FONTS,
} from '../theme/globals/config'
export {
  registerLocaleFonts,
  getRegisteredLocaleFonts,
  getLocaleFontFamily,
  resetLocaleFonts,
  deriveFamilyFromGoogleUrl,
  type LocaleFontConfig,
  type LocaleFontInput,
} from '../theme/localeFontsRegistry'

// ── Types ───────────────────────────────────────────────────────────────────
export type {
  ThemeMode,
  ThemePalette,
  ThemeContextType,
  ButtonVariantName,
  ButtonVariantStyle,
  ButtonThemeConfig,
  ThemeTypography,
  ResolvedThemeMode,
  ThemeGlobalData,
} from '../theme/types'

// ── Color Utilities ─────────────────────────────────────────────────────────
export { normalizeHex, pickForeground, relativeLuminance } from '../core/utils/colors'
