// ---------------------------------------------------------------------------
// Mode
// ---------------------------------------------------------------------------

export type ThemeMode = 'dark' | 'light'

export const themeLocalStorageKey = 'payload-theme'
export const defaultTheme: ThemeMode = 'light'

export function themeIsValid(string: null | string): string is ThemeMode {
  return string ? ['dark', 'light'].includes(string) : false
}

// ---------------------------------------------------------------------------
// Palette — the 5-colour semantic palette resolved to hex for one mode
//
// Slot semantics (matches palettes.ts order):
//   color1  → PRIMARY    main brand colour (buttons, links, key highlights)
//   color2  → SECONDARY  supporting colour (less emphasis than primary)
//   color3  → ACCENT     sparingly for emphasis / interactive highlights
//   color4  → BACKGROUND main surface colour (page / app background)
//   color5  → SURFACE    cards, containers, UI surfaces (≠ background)
//   color6  → TEXT-PRIMARY   main readable text color (hex). Maps to --text-primary CSS var.
//   color7  → TEXT-SECONDARY   muted/supporting text color (hex). Maps to --text-secondary CSS var.
//   color8  → BORDER     borders, dividers, outlines (hex). Maps to --border CSS var.
// ---------------------------------------------------------------------------

export interface ThemePalette {
  /** Primary brand colour (hex). Maps to --primary CSS var. */
  primary: string
  /** Secondary colour (hex). Maps to --secondary CSS var. */
  secondary: string
  /** Accent colour (hex). Maps to --accent CSS var. */
  accent: string
  /** Background colour (hex). Maps to --background CSS var. */
  background: string
  /** Surface / neutral colour (hex). Maps to --card / --surface CSS var. */
  surface: string
  /** Main readable text color (hex). Maps to --text-primary CSS var. */
  textPrimary: string
  /** Muted/supporting text color (hex). Maps to --text-secondary CSS var. */
  textSecondary: string
  /** Borders, dividers, outlines (hex). Maps to --border CSS var. */
  border: string
  /** Header background color (hex). Maps to --header-bg CSS var. */
  headerBg: string
  /** Header text / link color (hex). Maps to --header-foreground CSS var. */
  headerText: string
  /** Footer background color (hex). Maps to --footer-bg CSS var. */
  footerBg: string
  /** Footer text color (hex). Maps to --footer-foreground CSS var. */
  footerText: string
}

// ---------------------------------------------------------------------------
// Button variants — resolved colours per variant for one mode
// ---------------------------------------------------------------------------

export type ButtonVariantName =
  'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link' | 'custom'

export interface ButtonVariantStyle {
  backgroundColor: string
  color: string
  /** Full border shorthand, e.g. 'solid 1px #hex'. Takes precedence over borderColor when both are set. */
  border?: string
  /** Convenience: sets only the border-color (border style/width come from CSS). */
  borderColor?: string
}

export type ButtonThemeConfig = Record<ButtonVariantName, ButtonVariantStyle>

// ---------------------------------------------------------------------------
// Typography
// ---------------------------------------------------------------------------

export interface ThemeTypography {
  /** CSS font-family string for English content. */
  englishFontFamily?: string
  /** CSS font-family string for Arabic content. */
  arabicFontFamily?: string
  /** CSS font-family strings mapped per locale code (e.g. { fr: '...', fa: '...' }). */
  localeFontFamilies?: Record<string, string>
  /** Google Fonts stylesheet URLs mapped per locale code (e.g. { fa: 'https://...' }). */
  googleFontUrls?: Record<string, string>
  /** Base font-size in px (e.g. 16). */
  baseFontSize?: number
  /** Google Fonts stylesheet URL — already injected via <link> in <head>. */
  googleFontUrl?: string
}

// ---------------------------------------------------------------------------
// Per-mode resolved data (palette + button config + typography)
// ---------------------------------------------------------------------------

export interface ResolvedThemeMode {
  palette: ThemePalette
  buttons: ButtonThemeConfig
  typography: ThemeTypography
}

// ---------------------------------------------------------------------------
// ThemeGlobalData — what the server passes down to ThemeProvider
// ---------------------------------------------------------------------------

export interface ThemeGlobalData {
  light: ResolvedThemeMode
  dark: ResolvedThemeMode
}

// ---------------------------------------------------------------------------
// Context type
// ---------------------------------------------------------------------------

export interface ThemeContextType {
  /** Current active mode. Undefined only during the SSR first render. */
  themeMode: ThemeMode | undefined
  /** Toggle or set the active colour mode. Pass null to reset to system preference. */
  setThemeMode: (mode: ThemeMode | null) => void
  /** Convenience boolean indicating if active mode is 'dark'. False during SSR or light mode. */
  isDark: boolean
  /** Convenience toggle function between 'light' and 'dark'. */
  toggleTheme: () => void

  // Active-mode resolved values (switch automatically with themeMode)
  /** Full 5-colour semantic palette for the active mode. */
  palette: ThemePalette | undefined
  /** Pre-built button variant styles for the active mode. */
  buttons: ButtonThemeConfig | undefined
  /** Typography settings (same for both modes in most setups). */
  typography: ThemeTypography | undefined

  // Both modes available for components that need to compare
  light: ResolvedThemeMode | undefined
  dark: ResolvedThemeMode | undefined
}
