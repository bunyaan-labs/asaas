/**
 * Semantic theme tokens for `@bunyaan/payload-livekit` UI components.
 *
 * Inherits Asaas CSS variables (`--background`, `--card`, `--foreground`,
 * `--muted-foreground`, `--primary`, `--primary-foreground`, `--border`,
 * `--destructive`) when available, with a dark WebRTC fallback palette when
 * used standalone. Consumers can override any token via `--lk-*`.
 */
export const lkTheme = {
  bg: 'var(--lk-bg, var(--background, #020617))',
  surface: 'var(--lk-surface, var(--card, #0f172a))',
  surfaceElevated: 'var(--lk-surface-elevated, var(--popover, #1e293b))',
  surfaceSubtle: 'var(--lk-surface-subtle, rgba(148, 163, 184, 0.12))',
  text: 'var(--lk-text, var(--foreground, #ffffff))',
  textMuted: 'var(--lk-text-muted, var(--muted-foreground, #94a3b8))',
  primary: 'var(--lk-primary, var(--primary, #4f46e5))',
  primaryText: 'var(--lk-primary-fg, var(--primary-foreground, #ffffff))',
  border: 'var(--lk-border, var(--border, rgba(148, 163, 184, 0.2)))',
  danger: 'var(--lk-danger, var(--destructive, #ef4444))',
  success: 'var(--lk-success, #22c55e)',
  overlay: 'var(--lk-overlay, rgba(0, 0, 0, 0.65))',
} as const

export type LiveKitTheme = typeof lkTheme
