/**
 * Single source of truth for theme color palettes.
 *
 * Each entry contains:
 *  - label  : human-readable name shown in the admin palette picker
 *  - colors : exactly 5 hex strings WITHOUT the leading '#' (legacy) -> updated to 8 strings
 *
 * ┌─────────┬────────────────────────────────────────────────────────────────┐
 * │ Index   │ Semantic Role                                                  │
 * ├─────────┼────────────────────────────────────────────────────────────────┤
 * │ color1  │ PRIMARY   — main brand color (buttons, links, key highlights)  │
 * │ color2  │ SECONDARY — supporting color (less emphasis than primary)      │
 * │ color3  │ ACCENT    — used sparingly for emphasis / interactive highlights│
 * │ color4  │ BACKGROUND — main surface color (page / app background)        │
 * │ color5  │ SURFACE   — cards, containers, UI surfaces (≠ background)      │
 * │ color6  │ TEXT PRIMARY                                                   │
 * │ color7  │ TEXT SECONDARY                                                 │
 * │ color8  │ BORDER                                                         │
 * └─────────┴────────────────────────────────────────────────────────────────┘
 */

import { pickForeground, relativeLuminance } from '../../../core/utils/colors'

export type ThemeColorTuple = [
  string, // primary
  string, // secondary
  string, // accent
  string, // background
  string, // surface
  string, // textPrimary
  string, // textSecondary
  string, // border
]

export type Theme5ColorTuple = [
  string, // primary
  string, // secondary
  string, // accent
  string, // background
  string, // surface
]

export interface ThemeSemanticColors {
  primary: string
  secondary: string
  accent: string
  background: string
  surface: string
  textPrimary?: string
  textSecondary?: string
  border?: string
  headerBg?: string
  headerText?: string
  footerBg?: string
  footerText?: string
}

export type ThemeColorInput = ThemeColorTuple | Theme5ColorTuple | ThemeSemanticColors

export interface ThemeTemplate {
  label: string
  colors: ThemeColorInput
  /** Optional explicit dark mode colors */
  darkColors?: ThemeColorInput
  headerBg?: string
  headerText?: string
  footerBg?: string
  footerText?: string
  darkHeaderBg?: string
  darkHeaderText?: string
  darkFooterBg?: string
  darkFooterText?: string
}

export type PaletteEntry = {
  label: string
  /**
   * Exactly 8 hex strings without the leading '#'.
   * [primary, secondary, accent, background, surface, textPrimary, textSecondary, border]
   */
  colors: [string, string, string, string, string, string, string, string]
  /**
   * Explicit dark mode colors (8 hex strings without leading '#').
   * [primary, secondary, accent, background, surface, textPrimary, textSecondary, border]
   */
  darkColors?: [string, string, string, string, string, string, string, string]
  headerBg?: string
  headerText?: string
  footerBg?: string
  footerText?: string
  darkHeaderBg?: string
  darkHeaderText?: string
  darkFooterBg?: string
  darkFooterText?: string
}

export type ThemeTemplateInput =
  | ThemeTemplate
  | PaletteEntry
  | {
      label: string
      colors: ThemeColorInput
      darkColors?: ThemeColorInput
      key?: string
      id?: string
    }

export function cleanHex(value?: string): string {
  if (!value) return ''
  return value.trim().replace(/^#/, '')
}

export function normalizeThemeColors(
  input: ThemeColorInput,
): [string, string, string, string, string, string, string, string] {
  if (Array.isArray(input)) {
    if (input.length >= 8) {
      return [
        cleanHex(input[0]),
        cleanHex(input[1]),
        cleanHex(input[2]),
        cleanHex(input[3]),
        cleanHex(input[4]),
        cleanHex(input[5]),
        cleanHex(input[6]),
        cleanHex(input[7]),
      ]
    }
    // 5-color array: derive textPrimary, textSecondary, border
    const pri = cleanHex(input[0])
    const sec = cleanHex(input[1])
    const acc = cleanHex(input[2])
    const bg = cleanHex(input[3])
    const surf = cleanHex(input[4])

    const isDarkBg =
      (relativeLuminance(`#${bg}`) ?? 0) < 0.3 || pickForeground(`#${bg}`) === '#ffffff'
    const textPri = isDarkBg ? 'ffffff' : '1a1a1a'
    const textSec = isDarkBg ? 'a1a1aa' : '666666'
    const border = isDarkBg ? '27272a' : 'e0e0e0'

    return [pri, sec, acc, bg, surf, textPri, textSec, border]
  }

  if (typeof input === 'object' && input !== null) {
    const pri = cleanHex(input.primary)
    const sec = cleanHex(input.secondary)
    const acc = cleanHex(input.accent)
    const bg = cleanHex(input.background)
    const surf = cleanHex(input.surface)

    const isDarkBg =
      (relativeLuminance(`#${bg}`) ?? 0) < 0.3 || pickForeground(`#${bg}`) === '#ffffff'
    const textPri = input.textPrimary ? cleanHex(input.textPrimary) : isDarkBg ? 'ffffff' : '1a1a1a'
    const textSec = input.textSecondary
      ? cleanHex(input.textSecondary)
      : isDarkBg
        ? 'a1a1aa'
        : '666666'
    const border = input.border ? cleanHex(input.border) : isDarkBg ? '27272a' : 'e0e0e0'

    return [pri, sec, acc, bg, surf, textPri, textSec, border]
  }

  // Fallback monochrome if input is malformed
  return ['000000', '737373', '404040', 'ffffff', 'f5f5f5', '1a1a1a', '808080', 'e0e0e0']
}

const BUILT_IN_PALETTES: Record<string, PaletteEntry> = {
  // ── 1. Default Monochrome (Default first) ──────────────────────────────────
  // Timeless minimalist palette: clean black/white brand, elevated zinc surfaces, crisp contrast
  default_monochrome: {
    label: 'Default',
    colors: [
      '000000', // primary   — pure black action (white text)
      '52525b', // secondary — zinc 600 supporting action
      '27272a', // accent    — dark zinc highlight
      'ffffff', // background — pure white canvas
      'f4f4f5', // surface   — clean zinc 100 container surface
      '09090b', // textPrimary — deep black text (18:1 contrast)
      '71717a', // textSecondary — zinc 500 muted text (4.8:1 contrast)
      'e4e4e7', // border    — zinc 200 border
    ],
    darkColors: [
      'ffffff', // primary   — crisp white action (black text)
      '3f3f46', // secondary — zinc 700 action
      'a1a1aa', // accent    — zinc 400 accent
      '09090b', // background — deep zinc 950 canvas
      '18181b', // surface   — elevated zinc 900 container
      'fafafa', // textPrimary — crisp white text (16:1 contrast)
      'a1a1aa', // textSecondary — zinc 400 text (6.2:1 contrast)
      '27272a', // border    — zinc 800 border
    ],
  },

  // ── 2. Watermelon (Second) ───────────────────────────────────────────────
  // Inspired by the Palestinian flag and watermelon (crimson, deep green, crisp white, seed black)
  watermelon: {
    label: 'Watermelon',
    colors: [
      'e11d48', // primary   — juicy watermelon crimson red
      '007a3d', // secondary — Palestinian flag deep green
      '059669', // accent    — fresh mint lime rind green
      'ffffff', // background — crisp white canvas
      'f8fafc', // surface   — soft clean slate 50 container surface
      '0f172a', // textPrimary — watermelon seed black (16:1 contrast)
      '475569', // textSecondary — slate 600 muted text (5.5:1 contrast)
      'e2e8f0', // border    — slate 200 subtle border
    ],
    darkColors: [
      'fb7185', // primary   — luminous watermelon crimson
      '10b981', // secondary — flag emerald green
      '34d399', // accent    — bright mint lime
      '090d16', // background — deep seed black canvas
      '131b2a', // surface   — dark slate container surface
      'f8fafc', // textPrimary — crisp white text (16:1 contrast)
      '94a3b8', // textSecondary — soft slate text (6:1 contrast)
      '1e293b', // border    — dark slate border
    ],
  },

  // ── 3. Crimson Ember ─────────────────────────────────────────────────────
  // Deep crimson red with warm amber accent on warm parchment canvas
  crimson_ember: {
    label: 'Crimson Ember',
    colors: [
      '9b1b30', // primary   — deep crimson red
      'b85c38', // secondary — burnt sienna
      'd97706', // accent    — warm amber
      'faf6f1', // background — warm parchment canvas
      'f0e8df', // surface   — warm sand card surface
      '261814', // textPrimary — deep warm espresso text (14:1 contrast)
      '6b564e', // textSecondary — warm muted text (5.2:1 contrast)
      'd6c6b4', // border    — warm stone border
    ],
    darkColors: [
      'f43f5e', // primary   — luminous crimson red
      'ea580c', // secondary — warm terracotta
      'f59e0b', // accent    — golden amber
      '150d0a', // background — deep warm charcoal canvas
      '241713', // surface   — warm elevated surface
      'fdf6f0', // textPrimary — warm white text (15:1 contrast)
      'bfa89e', // textSecondary — muted warm text (5.5:1 contrast)
      '3d2821', // border    — dark warm border
    ],
  },

  // ── 4. Forest Sage ───────────────────────────────────────────────────────
  // Deep forest green with sage supporting and golden ochre on warm linen
  forest_sage: {
    label: 'Forest Sage',
    colors: [
      '2d5032', // primary   — deep forest green
      '557b57', // secondary — sage green
      'b48628', // accent    — golden ochre
      'f7f5f0', // background — warm linen canvas
      'ede8de', // surface   — warm cream container surface
      '1c291d', // textPrimary — deep pine text (13:1 contrast)
      '536855', // textSecondary — muted moss text (4.8:1 contrast)
      'cfc7b6', // border    — cream stone border
    ],
    darkColors: [
      '4ade80', // primary   — vibrant sage green
      '22c55e', // secondary — emerald green
      'fbbf24', // accent    — golden amber
      '0c160e', // background — deep forest night canvas
      '162519', // surface   — dark moss container surface
      'f2f7f3', // textPrimary — crisp pine white (15:1 contrast)
      '9eb5a1', // textSecondary — muted sage text (5.6:1 contrast)
      '263d2b', // border    — deep moss border
    ],
  },

  // ── 5. Aqua Horizon ──────────────────────────────────────────────────────
  // Deep teal brand with electric cyan accent on ice mint and navy canvas
  aqua_horizon: {
    label: 'Aqua Horizon',
    colors: [
      '0b8f8a', // primary   — deep teal
      '0284c7', // secondary — ocean cyan
      '0d9488', // accent    — bright aqua
      'f0fdfa', // background — ice mint canvas
      'e0f2fe', // surface   — sky tinted container surface
      '0f2937', // textPrimary — deep navy-teal text (13:1 contrast)
      '335e72', // textSecondary — muted slate-teal (5.2:1 contrast)
      'bae6fd', // border    — sky border
    ],
    darkColors: [
      '2dd4bf', // primary   — luminous teal
      '38bdf8', // secondary — bright cyan
      '22d3ee', // accent    — electric aqua
      '051c2c', // background — deep oceanic navy canvas
      '0b293d', // surface   — elevated navy container surface
      'f0fdfa', // textPrimary — crisp icy white text (16:1 contrast)
      '8ec5d6', // textSecondary — soft ocean text (6:1 contrast)
      '14425e', // border    — navy border
    ],
  },

  // ── 6. Lavender Dusk ─────────────────────────────────────────────────────
  // Royal violet brand with soft lavender and rose accent on pale lilac
  lavender_dusk: {
    label: 'Lavender Dusk',
    colors: [
      '6d28d9', // primary   — medium violet
      '8b5cf6', // secondary — soft lavender
      'db2777', // accent    — rose magenta
      'faf7fd', // background — pale lilac canvas
      'f3e8ff', // surface   — soft lavender container surface
      '26123d', // textPrimary — deep violet-black text (14:1 contrast)
      '654d7e', // textSecondary — muted purple text (5.1:1 contrast)
      'e4d4f7', // border    — lavender border
    ],
    darkColors: [
      'c084fc', // primary   — luminous lavender
      'a855f7', // secondary — vivid purple
      'f472b6', // accent    — rose pink
      '0f0817', // background — deep night dusk canvas
      '1c102b', // surface   — dark plum container surface
      'f8f4ff', // textPrimary — crisp lilac white (15:1 contrast)
      'bfa8d6', // textSecondary — soft lavender text (5.8:1 contrast)
      '331e4d', // border    — dark violet border
    ],
  },

  // ── 7. Sunset Blaze ──────────────────────────────────────────────────────
  // Vivid sunset orange with golden amber and magenta on warm peach
  sunset_blaze: {
    label: 'Sunset Blaze',
    colors: [
      'ea580c', // primary   — vivid sunset orange
      'd97706', // secondary — amber secondary
      'db2777', // accent    — magenta accent
      'fffaf5', // background — warm peach canvas
      'fde8d9', // surface   — warm apricot container surface
      '2d160b', // textPrimary — deep amber-black text (13:1 contrast)
      '784c35', // textSecondary — muted bronze text (5:1 contrast)
      'fed7aa', // border    — peach border
    ],
    darkColors: [
      'fb923c', // primary   — bright sunset orange
      'f59e0b', // secondary — golden amber
      'f43f5e', // accent    — neon magenta
      '150b07', // background — near-black ember canvas
      '24140e', // surface   — dark charcoal-ember surface
      'fffaf5', // textPrimary — crisp warm white text (15:1 contrast)
      'cbb09f', // textSecondary — soft amber text (5.6:1 contrast)
      '3d2218', // border    — dark ember border
    ],
  },

  // ── 8. Ocean Breeze ──────────────────────────────────────────────────────
  // Deep royal blue brand with medium blue and sky cyan accent
  ocean_breeze: {
    label: 'Ocean Breeze',
    colors: [
      '0284c7', // primary   — deep royal blue
      '2563eb', // secondary — medium blue
      '06b6d4', // accent    — sky cyan
      'f8faff', // background — clean blue-white canvas
      'e8f1fc', // surface   — soft blue-grey container surface
      '0c213b', // textPrimary — deep navy text (13:1 contrast)
      '3d5a7d', // textSecondary — muted ocean text (5:1 contrast)
      'c8ddf2', // border    — light ocean border
    ],
    darkColors: [
      '38bdf8', // primary   — bright sky blue
      '60a5fa', // secondary — soft blue
      '22d3ee', // accent    — cyan
      '06111f', // background — deep abyss navy canvas
      '0d1f36', // surface   — dark nautical container surface
      'f0f7ff', // textPrimary — crisp ice white text (16:1 contrast)
      '92b2d6', // textSecondary — soft navy text (6:1 contrast)
      '183454', // border    — dark navy border
    ],
  },

  // ── 9. Pastel Studio ─────────────────────────────────────────────────────
  // Coral peach brand with salmon and violet accent on warm blush
  pastel_studio: {
    label: 'Pastel Studio',
    colors: [
      'e11d48', // primary   — coral rose brand
      'f97316', // secondary — salmon orange
      '9333ea', // accent    — violet accent
      'fffaf8', // background — warm blush canvas
      'fcefe8', // surface   — peach container surface
      '361912', // textPrimary — deep cocoa text (13:1 contrast)
      '784e44', // textSecondary — muted terracotta text (4.9:1 contrast)
      'f7d8cb', // border    — blush border
    ],
    darkColors: [
      'fb7185', // primary   — coral pink
      'fb923c', // secondary — salmon
      'c084fc', // accent    — bright lavender
      '160c09', // background — dark cocoa canvas
      '241511', // surface   — dark terracotta card surface
      'fff5f0', // textPrimary — crisp blush white (15:1 contrast)
      'c7a89e', // textSecondary — muted peach text (5.5:1 contrast)
      '3d241e', // border    — dark cocoa border
    ],
  },

  // ── 10. Midnight Gold ────────────────────────────────────────────────────
  // Rich warm gold brand with amber and teal accent on warm ivory and midnight
  midnight_gold: {
    label: 'Midnight Gold',
    colors: [
      'b45309', // primary   — rich warm gold / amber 700
      'd97706', // secondary — bright gold / amber 600
      '0d9488', // accent    — deep teal
      'fffdfa', // background — warm ivory canvas
      'fdf3df', // surface   — champagne container surface
      '261c07', // textPrimary — deep bronze-black text (14:1 contrast)
      '6d582e', // textSecondary — muted ochre text (5.2:1 contrast)
      'f5deae', // border    — champagne border
    ],
    darkColors: [
      'fbbf24', // primary   — luminous gold
      'f59e0b', // secondary — warm amber
      '2dd4bf', // accent    — bright teal
      '0c0a06', // background — deep midnight black canvas
      '17140e', // surface   — dark gold-tinted surface
      'fffbeb', // textPrimary — crisp ivory white text (16:1 contrast)
      'b8a989', // textSecondary — soft gold-gray text (5.8:1 contrast)
      '2e2617', // border    — dark bronze border
    ],
  },

  // ── 11. Monochrome Slate ─────────────────────────────────────────────────
  // Sleek minimalist scheme with dark slate and cool gray accents
  monochrome_slate: {
    label: 'Monochrome Slate',
    colors: [
      '1e293b', // primary   — deep slate 800
      '475569', // secondary — slate 600
      '0f172a', // accent    — slate 900
      'ffffff', // background — white canvas
      'f1f5f9', // surface   — slate 100 container surface
      '0f172a', // textPrimary — slate 900 text (16:1 contrast)
      '475569', // textSecondary — slate 600 text (5.5:1 contrast)
      'cbd5e1', // border    — slate 300 border
    ],
    darkColors: [
      'f8fafc', // primary   — crisp slate 50
      '94a3b8', // secondary — slate 400
      'e2e8f0', // accent    — slate 200
      '020617', // background — slate 950 deep canvas
      '0f172a', // surface   — slate 900 container surface
      'f8fafc', // textPrimary — crisp white text (16:1 contrast)
      '94a3b8', // textSecondary — slate 400 text (6:1 contrast)
      '1e293b', // border    — slate 800 border
    ],
  },

  // ── 12. Neon Cyberpunk ───────────────────────────────────────────────────
  // Vibrant neon magenta brand with cyan and purple on cyber canvas
  neon_cyberpunk: {
    label: 'Neon Cyberpunk',
    colors: [
      'd9004c', // primary   — deep neon magenta
      '0284c7', // secondary — cyber blue
      '7c3aed', // accent    — electric purple
      'fcfaff', // background — clean cyber canvas
      'f4eeff', // surface   — soft violet container surface
      '1e0c2b', // textPrimary — deep cyber black text (14:1 contrast)
      '5d4272', // textSecondary — muted cyber text (5.1:1 contrast)
      'e3d2fa', // border    — cyber violet border
    ],
    darkColors: [
      'ff0055', // primary   — neon pink
      '00ffff', // secondary — neon cyan
      'a855f7', // accent    — neon purple
      '050510', // background — deep cyber black canvas
      '101024', // surface   — dark neon container surface
      'ffffff', // textPrimary — crisp white text (17:1 contrast)
      '9d9db5', // textSecondary — soft cyber text (6.2:1 contrast)
      '282845', // border    — dark cyber border
    ],
  },

  // ── 13. Earthy Terracotta ────────────────────────────────────────────────
  // Warm terracotta brand with rust and forest sage accent on warm cream
  earthy_terracotta: {
    label: 'Earthy Terracotta',
    colors: [
      '9a3412', // primary   — deep terracotta
      'c2410c', // secondary — warm rust
      '166534', // accent    — deep forest sage
      'faf7f2', // background — warm cream canvas
      'f0e9df', // surface   — sand container surface
      '271913', // textPrimary — deep terracotta-black text (13:1 contrast)
      '695349', // textSecondary — muted clay text (5:1 contrast)
      'd6c8b8', // border    — terracotta border
    ],
    darkColors: [
      'f97316', // primary   — bright terracotta
      'fb923c', // secondary — rust
      '4ade80', // accent    — bright sage
      '140d0a', // background — deep clay black canvas
      '211612', // surface   — dark clay container surface
      'fbf7f4', // textPrimary — crisp cream text (15:1 contrast)
      'bca59a', // textSecondary — soft clay text (5.6:1 contrast)
      '38251e', // border    — dark clay border
    ],
  },

  // ── 14. Cherry Blossom ───────────────────────────────────────────────────
  // Delicate cherry rose brand with blossom pink and strong rose on lavender blush
  cherry_blossom: {
    label: 'Cherry Blossom',
    colors: [
      'be185d', // primary   — deep cherry rose
      'db2777', // secondary — blossom pink
      '9d174d', // accent    — strong rose
      'fff7fa', // background — lavender blush canvas
      'fce7f1', // surface   — blossom pink container surface
      '31101d', // textPrimary — deep cherry-black text (14:1 contrast)
      '78465a', // textSecondary — muted blossom text (5:1 contrast)
      'f7c6db', // border    — blossom border
    ],
    darkColors: [
      'f472b6', // primary   — bright cherry blossom
      'fb7185', // secondary — rose
      'f43f5e', // accent    — cherry
      '14070e', // background — deep cherry night canvas
      '210e19', // surface   — dark cherry container surface
      'fdf2f7', // textPrimary — crisp blossom white (15:1 contrast)
      'bfa3af', // textSecondary — soft blossom text (5.5:1 contrast)
      '3b1b2c', // border    — dark cherry border
    ],
  },
}

/**
 * Mutable active palettes map.
 * Pre-populated with built-in presets and dynamically extensible at runtime.
 */
export const palettes: Record<string, PaletteEntry> = { ...BUILT_IN_PALETTES }

/**
 * Register a single custom theme template or palette.
 * Automatically normalizes colors and makes the template available in both
 * the CMS admin palette picker and frontend theme resolution.
 *
 * @example
 * ```ts
 * registerThemeTemplate('brand_luxury', {
 *   label: 'Brand Luxury',
 *   colors: {
 *     primary: '#d4af37',
 *     secondary: '#1a1a1a',
 *     accent: '#f3e5ab',
 *     background: '#ffffff',
 *     surface: '#fafafa',
 *   }
 * })
 * ```
 */
export function registerThemeTemplate(key: string, template: ThemeTemplateInput): void {
  if (!key || !template) return
  const normalizedKey = key
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_')
  const colors = normalizeThemeColors(template.colors)
  const darkColors = template.darkColors ? normalizeThemeColors(template.darkColors) : undefined

  const entry: PaletteEntry = {
    label: template.label || key,
    colors,
    ...(darkColors ? { darkColors } : {}),
    headerBg: (template as any).headerBg ? cleanHex((template as any).headerBg) : undefined,
    headerText: (template as any).headerText ? cleanHex((template as any).headerText) : undefined,
    footerBg: (template as any).footerBg ? cleanHex((template as any).footerBg) : undefined,
    footerText: (template as any).footerText ? cleanHex((template as any).footerText) : undefined,
    darkHeaderBg: (template as any).darkHeaderBg
      ? cleanHex((template as any).darkHeaderBg)
      : undefined,
    darkHeaderText: (template as any).darkHeaderText
      ? cleanHex((template as any).darkHeaderText)
      : undefined,
    darkFooterBg: (template as any).darkFooterBg
      ? cleanHex((template as any).darkFooterBg)
      : undefined,
    darkFooterText: (template as any).darkFooterText
      ? cleanHex((template as any).darkFooterText)
      : undefined,
  }

  palettes[normalizedKey] = entry
}

/**
 * Register multiple custom theme templates at once.
 * Accepts either an object map or an array of templates.
 */
export function registerThemeTemplates(
  templates: Record<string, ThemeTemplateInput> | ThemeTemplateInput[],
): void {
  if (Array.isArray(templates)) {
    for (const t of templates) {
      const key = (t as any).key || (t as any).id || t.label.toLowerCase().replace(/[-\s]+/g, '_')
      registerThemeTemplate(key, t)
    }
  } else if (templates && typeof templates === 'object') {
    for (const [key, t] of Object.entries(templates)) {
      registerThemeTemplate(key, t)
    }
  }
}

/**
 * Retrieve a registered theme template by key.
 */
export function getThemeTemplate(key: string): PaletteEntry | undefined {
  if (!key) return undefined
  const normalizedKey = key
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_')
  return palettes[normalizedKey] || palettes[key]
}

/**
 * Get a copy of all registered theme templates / palettes.
 */
export function getThemeTemplates(): Record<string, PaletteEntry> {
  return { ...palettes }
}

/**
 * Check whether a theme template is registered.
 */
export function hasThemeTemplate(key: string): boolean {
  if (!key) return false
  const normalizedKey = key
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_')
  return Boolean(palettes[normalizedKey] || palettes[key])
}

/**
 * Reset theme templates back to the default built-in presets.
 * Useful for test suites and sandbox resets.
 */
export function resetThemeTemplates(): void {
  for (const key of Object.keys(palettes)) {
    delete palettes[key]
  }
  Object.assign(palettes, BUILT_IN_PALETTES)
}
