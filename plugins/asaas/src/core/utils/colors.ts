export const normalizeHex = (value: string): string => {
  const trimmed = value.trim()
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`
}

export const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const normalized = hex.replace('#', '').trim()
  if (normalized.length !== 6) return null

  const r = Number.parseInt(normalized.slice(0, 2), 16)
  const g = Number.parseInt(normalized.slice(2, 4), 16)
  const b = Number.parseInt(normalized.slice(4, 6), 16)

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
  return { r, g, b }
}

export const relativeLuminance = (hex: string): number | null => {
  const rgb = hexToRgb(hex)
  if (!rgb) return null

  const toLinear = (channel: number): number => {
    const srgb = channel / 255
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4)
  }

  const r = toLinear(rgb.r)
  const g = toLinear(rgb.g)
  const b = toLinear(rgb.b)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const pickForeground = (bgHex?: string): string | undefined => {
  if (!bgHex) return undefined
  const lum = relativeLuminance(bgHex)
  if (lum === null) return undefined
  return lum > 0.6 ? '#000000' : '#ffffff'
}

/**
 * Blend two hex colors in sRGB space (`weightA` of `hexA` + `1 - weightA` of `hexB`).
 * Falls back to normalized `hexA` if either color cannot be parsed.
 */
export const mixHex = (hexA: string, hexB: string, weightA: number): string => {
  const rgbA = hexToRgb(hexA)
  const rgbB = hexToRgb(hexB)
  if (!rgbA) return normalizeHex(hexA)
  if (!rgbB) return normalizeHex(hexA)

  const wA = Math.min(1, Math.max(0, weightA))
  const wB = 1 - wA
  const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)))

  const r = clamp(rgbA.r * wA + rgbB.r * wB)
  const g = clamp(rgbA.g * wA + rgbB.g * wB)
  const b = clamp(rgbA.b * wA + rgbB.b * wB)

  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Compute WCAG 2.1 contrast ratio between two hex colors (range 1..21).
 */
export const contrastRatio = (hexA: string, hexB: string): number => {
  const lumA = relativeLuminance(hexA)
  const lumB = relativeLuminance(hexB)
  if (lumA === null || lumB === null) return 1
  const lighter = Math.max(lumA, lumB)
  const darker = Math.min(lumA, lumB)
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Compute approximate HSL saturation (0..1) of a hex color.
 */
export const hexSaturation = (hex: string): number => {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta === 0) return 0
  const l = (max + min) / 2
  return delta / (1 - Math.abs(2 * l - 1))
}

/**
 * Pick the highest-contrast readable foreground color for `bgHex`,
 * preferring the palette's `lightCandidate` / `darkCandidate` when they pass
 * WCAG AA (>= 4.5:1) contrast, or falling back to pure white/black.
 */
export const pickBestForeground = (
  bgHex: string,
  lightCandidate = '#ffffff',
  darkCandidate = '#000000',
): string => {
  const normLight = normalizeHex(lightCandidate)
  const normDark = normalizeHex(darkCandidate)
  const lightLum = relativeLuminance(normLight) ?? 1
  const darkLum = relativeLuminance(normDark) ?? 0

  const effectiveLight = lightLum >= 0.75 ? normLight : '#ffffff'
  const effectiveDark = darkLum <= 0.15 ? normDark : '#000000'

  const lightContrast = contrastRatio(bgHex, effectiveLight)
  const darkContrast = contrastRatio(bgHex, effectiveDark)

  if (lightContrast >= 4.5 && lightContrast >= darkContrast) return effectiveLight
  if (darkContrast >= 4.5 && darkContrast >= lightContrast) return effectiveDark

  // If neither candidate reaches 4.5:1 directly, test pure #ffffff vs #000000
  const whiteContrast = contrastRatio(bgHex, '#ffffff')
  const blackContrast = contrastRatio(bgHex, '#000000')
  return whiteContrast >= blackContrast
    ? lightContrast >= 4.5
      ? effectiveLight
      : '#ffffff'
    : darkContrast >= 4.5
      ? effectiveDark
      : '#000000'
}

export interface DeriveHeaderFooterInput {
  primary: string
  background: string
  surface: string
  textPrimary: string
  /** Optional light-mode primary color, used in dark mode when dark primary is achromatic (e.g. white). */
  lightBrandPrimary?: string
  /** Optional light foreground color from palette (e.g. darkTextPrimary) to use on dark/primary header & footer. */
  lightTextCandidate?: string
  isDark?: boolean
}

export interface DerivedHeaderFooterColors {
  headerBg: string
  headerText: string
  footerBg: string
  footerText: string
}

const rgbDistance = (hexA: string, hexB: string): number => {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  if (!a || !b) return 255
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)
}

/**
 * Derive cohesive, matching Header and Footer background & foreground colors from a theme palette.
 *
 * - Light mode: uses the theme's `primary` brand color (gently deepened toward `textPrimary` only if
 *   needed to clear WCAG 4.5:1 contrast with white/light palette text; or uses dark `textPrimary`
 *   when primary itself is intentionally very light pastel/yellow).
 * - Dark mode: derives a deep, brand-tinted chrome tone by blending the chromatic brand color
 *   with `background` so Header and Footer match each other, follow the dark palette cleanly,
 *   remain visually distinct from page blocks (`background` and `surface`), and avoid neon glare.
 */
export const deriveHeaderFooterPalette = ({
  primary,
  background,
  surface,
  textPrimary,
  lightBrandPrimary,
  lightTextCandidate = '#ffffff',
  isDark = false,
}: DeriveHeaderFooterInput): DerivedHeaderFooterColors => {
  const normPrimary = normalizeHex(primary)
  const normBg = normalizeHex(background)
  const normSurface = normalizeHex(surface)
  const normText = normalizeHex(textPrimary)
  const normLight = normalizeHex(lightTextCandidate)

  let chromeBg: string

  if (!isDark) {
    const priLum = relativeLuminance(normPrimary) ?? 0
    const deepAnchor = (relativeLuminance(normText) ?? 1) < 0.15 ? normText : '#0f172a'

    if (priLum <= 0.28) {
      // Rich brand color: start from primary and deepen minimally ONLY if < 4.5:1 against light text
      chromeBg = normPrimary
      const targetLight =
        (relativeLuminance(normLight) ?? 0) >= 0.85 ? normLight : '#ffffff'

      if (contrastRatio(chromeBg, targetLight) < 4.5) {
        for (let step = 0.04; step <= 0.28; step += 0.04) {
          const candidate = mixHex(normPrimary, deepAnchor, 1 - step)
          if (contrastRatio(candidate, targetLight) >= 4.5) {
            chromeBg = candidate
            break
          }
          chromeBg = candidate
        }
      }
    } else if (contrastRatio(normPrimary, normBg) >= 1.35) {
      // Intentionally bright/pastel primary (e.g. yellow/sky/mint) clearly distinct from canvas
      chromeBg = normPrimary
    } else {
      // Ultra-light neutral primary (e.g. near-white primary on white background): anchor toward dark ink
      chromeBg = mixHex(deepAnchor, normPrimary, 0.85)
    }
  } else {
    // Dark mode: derive deep brand chrome so Header & Footer stay cozy, distinct from cards/canvas, and matching
    const priSat = hexSaturation(normPrimary)
    const priLum = relativeLuminance(normPrimary) ?? 0
    const lightPri = lightBrandPrimary ? normalizeHex(lightBrandPrimary) : undefined
    const lightPriSat = lightPri ? hexSaturation(lightPri) : 0
    const lightPriLum = lightPri ? (relativeLuminance(lightPri) ?? 1) : 1

    if (priSat >= 0.12) {
      if (
        priLum <= 0.14 &&
        rgbDistance(normPrimary, normSurface) >= 18 &&
        rgbDistance(normPrimary, normBg) >= 20
      ) {
        chromeBg = normPrimary
      } else {
        // Blend luminous dark primary with dark canvas for a rich deep brand bar
        chromeBg = mixHex(normPrimary, normBg, 0.28)
      }
    } else if (lightPri && lightPriSat >= 0.12) {
      chromeBg = mixHex(lightPri, normBg, 0.32)
    } else if (
      lightPri &&
      lightPriLum <= 0.15 &&
      rgbDistance(lightPri, normBg) >= 22 &&
      rgbDistance(lightPri, normSurface) >= 18
    ) {
      // Monochrome dark-brand slate in light mode (e.g. #1e293b) cleanly separates from dark canvas & cards
      chromeBg = lightPri
    } else {
      // Neutral dark chrome clearly elevated above both background and surface
      chromeBg = mixHex('#ffffff', normSurface, 0.08)
    }

    // Ensure dark Header/Footer remain visually separated from card surface
    if (rgbDistance(chromeBg, normSurface) < 16) {
      const accentSource = priSat >= 0.12 ? normPrimary : '#ffffff'
      chromeBg = mixHex(accentSource, chromeBg, 0.18)
    }
  }

  const lightChoice = isDark ? normText : normLight
  const darkChoice = isDark ? '#09090b' : normText
  const chromeFg = pickBestForeground(chromeBg, lightChoice, darkChoice)

  return {
    headerBg: chromeBg,
    headerText: chromeFg,
    footerBg: chromeBg,
    footerText: chromeFg,
  }
}
