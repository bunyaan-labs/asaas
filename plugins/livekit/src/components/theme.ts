/**
 * Semantic theme tokens for `@bunyaan/payload-livekit` UI components.
 *
 * Inherits Asaas CSS variables (`--background`, `--foreground`, `--card`,
 * `--card-foreground`, `--popover`, `--popover-foreground`, `--muted`,
 * `--muted-foreground`, `--primary`, `--primary-foreground`, `--secondary`,
 * `--secondary-foreground`, `--accent`, `--accent-foreground`, `--border`,
 * `--input`, `--radius`, `--font-sans`, `--destructive`,
 * `--destructive-foreground`) when available, with a dark WebRTC fallback
 * palette when used standalone. Consumers can override any token via `--lk-*`.
 */
export const lkTheme = {
  bg: 'var(--lk-bg, var(--background, #020617))',
  surface: 'var(--lk-surface, var(--card, #0f172a))',
  surfaceText: 'var(--lk-surface-fg, var(--card-foreground, var(--foreground, #ffffff)))',
  surfaceElevated: 'var(--lk-surface-elevated, var(--popover, #1e293b))',
  surfaceElevatedText:
    'var(--lk-surface-elevated-fg, var(--popover-foreground, var(--foreground, #ffffff)))',
  surfaceSubtle: 'var(--lk-surface-subtle, var(--muted, rgba(148, 163, 184, 0.16)))',
  text: 'var(--lk-text, var(--foreground, #ffffff))',
  textMuted: 'var(--lk-text-muted, var(--muted-foreground, #94a3b8))',
  primary: 'var(--lk-primary, var(--primary, #4f46e5))',
  primaryText: 'var(--lk-primary-fg, var(--primary-foreground, #ffffff))',
  secondary: 'var(--lk-secondary, var(--secondary, rgba(148, 163, 184, 0.22)))',
  secondaryText: 'var(--lk-secondary-fg, var(--secondary-foreground, #ffffff))',
  accent: 'var(--lk-accent, var(--accent, #f59e0b))',
  accentText: 'var(--lk-accent-fg, var(--accent-foreground, #ffffff))',
  border: 'var(--lk-border, var(--border, rgba(148, 163, 184, 0.2)))',
  input: 'var(--lk-input, var(--input, var(--border, rgba(148, 163, 184, 0.2))))',
  radius: 'var(--lk-radius, var(--radius, 0.625rem))',
  fontSans: 'var(--lk-font-sans, var(--font-sans, system-ui, -apple-system, sans-serif))',
  danger: 'var(--lk-danger, var(--destructive, #ef4444))',
  dangerText: 'var(--lk-danger-fg, var(--destructive-foreground, #ffffff))',
  // Keep success high-contrast green rather than Asaas pastel light-mode --success
  success: 'var(--lk-success, #16a34a)',
  successText: 'var(--lk-success-fg, #ffffff)',
  warning: 'var(--lk-warning, #f59e0b)',
  warningText: 'var(--lk-warning-fg, #0f172a)',
  overlay: 'var(--lk-overlay, rgba(15, 23, 42, 0.78))',
  overlayText: 'var(--lk-overlay-fg, #ffffff)',
  overlayTextMuted: 'var(--lk-overlay-muted, rgba(255, 255, 255, 0.8))',
} as const

export type LiveKitTheme = typeof lkTheme

export type LiveKitThemeOverrides = Partial<Record<keyof LiveKitTheme, string>>

export const LK_THEME_CSS_VAR_MAP: Record<keyof LiveKitTheme, `--lk-${string}`> = {
  bg: '--lk-bg',
  surface: '--lk-surface',
  surfaceText: '--lk-surface-fg',
  surfaceElevated: '--lk-surface-elevated',
  surfaceElevatedText: '--lk-surface-elevated-fg',
  surfaceSubtle: '--lk-surface-subtle',
  text: '--lk-text',
  textMuted: '--lk-text-muted',
  primary: '--lk-primary',
  primaryText: '--lk-primary-fg',
  secondary: '--lk-secondary',
  secondaryText: '--lk-secondary-fg',
  accent: '--lk-accent',
  accentText: '--lk-accent-fg',
  border: '--lk-border',
  input: '--lk-input',
  radius: '--lk-radius',
  fontSans: '--lk-font-sans',
  danger: '--lk-danger',
  dangerText: '--lk-danger-fg',
  success: '--lk-success',
  successText: '--lk-success-fg',
  warning: '--lk-warning',
  warningText: '--lk-warning-fg',
  overlay: '--lk-overlay',
  overlayText: '--lk-overlay-fg',
  overlayTextMuted: '--lk-overlay-muted',
}

/**
 * Converts camelCase theme token overrides into `--lk-*` inline CSS custom properties.
 * Safe to spread onto any React element `style` prop (including during SSR).
 */
export function themeToCssVars(
  overrides?: LiveKitThemeOverrides,
): Record<string, string> {
  if (!overrides) return {}
  const vars: Record<string, string> = {}
  for (const key of Object.keys(overrides) as Array<keyof LiveKitTheme>) {
    const cssVar = LK_THEME_CSS_VAR_MAP[key]
    const value = overrides[key]
    if (cssVar && typeof value === 'string' && value.trim().length > 0) {
      vars[cssVar] = value
    }
  }
  return vars
}
