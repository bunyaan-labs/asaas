import React from 'react'
import type { Theme as ThemeGlobal } from '../../payload-types'
import { getCachedGlobal } from '../../export/payload'
import { pickForeground } from '../../core/utils/colors'
import { resolveThemeColors } from '../resolveThemeData'

/**
 * AdminThemeVariables — server component.
 *
 * Fetches the CMS Theme global and injects a <style> block that maps the
 * user-configured palette onto the Payload admin CSS variable
 * namespace (--theme-bg, --theme-text, --brand-*, etc.).
 *
 * Note: Theme typography settings apply strictly to the frontend and are NOT
 * applied to the Payload admin panel.
 *
 * Usage:  <AdminThemeVariables /> inside any server component (e.g. LoginView)
 */
export async function AdminThemeVariables() {
  const themeData: ThemeGlobal = await getCachedGlobal('theme', 1)()
  const colors = resolveThemeColors(themeData)

  // ── Default palette ────────────────────────────────────────────────────
  // These match the hardcoded values in custom.scss so the login page is
  // always styled — even on a fresh install with no theme configured yet.
  const DEFAULT: [string, string, string, string, string, string, string, string] = [
    '#4f46e5', // primary  (brand-600)
    '#e0e9ff', // secondary (brand-100)
    '#6366f1', // accent   (brand-500)
    '#f8f9fc', // background
    '#ffffff', // surface
    '#1e2440', // textPrimary
    '#8892aa', // textSecondary
    '#dde2ee', // border
  ]

  const [primary, secondary, accent, background, surface, textPrimary, textSecondary, border] =
    colors ?? DEFAULT

  // ── Foregrounds ────────────────────────────────────────────────────────
  const primaryFg = pickForeground(primary) ?? '#ffffff'

  // ── Slight surface variants for elevation system ───────────────────────
  // Payload admin uses --theme-elevation-0…1000 for a layered UI.
  // We derive them by lightening/darkening the surface color.
  const hex2rgb = (hex: string): [number, number, number] => {
    const h = hex.replace('#', '')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  const shift = (hex: string, amount: number): string => {
    if (!hex?.startsWith('#')) return hex
    const [r, g, b] = hex2rgb(hex)
    const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)))
    return `#${[r + amount, g + amount, b + amount]
      .map(clamp)
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`
  }

  // ── Elevation system — always light mode ──────────────────────────────
  // The admin panel always uses a light chrome regardless of the CMS palette.
  // These values match the custom.scss :root defaults exactly.
  const elevation0 = '#ffffff' // cards, inputs, popups
  const elevation50 = '#f8f9fc' // page / sidebar bg
  const elevation100 = '#f1f3f9'
  const elevation150 = '#e8ecf4'
  const elevation200 = '#dde2ee'
  const elevation500 = '#8892aa' // muted icons / secondary text
  const elevation800 = '#3a4361' // strong text
  const elevation900 = '#1e2440' // near-black text
  const elevation1000 = '#0f1629' // absolute darkest

  // ── Brand palette derivation ────────────────────────────────────────────
  // Primary/secondary/accent follow the CMS theme. Shifts use light-mode
  // direction (negative = darker) so the admin always looks light-chrome.
  const brand600 = primary
  const brand700 = primary // active/hover text = primary itself
  const brand500 = shift(primary, -10)
  const brand400 = shift(primary, -20)
  const brand200 = shift(primary, -50)
  const brand100 = shift(primary, -70)
  const brand900 = shift(primary, 40)
  // Hover/active background: rgba tint of primary — always subtle on white
  const [pr, pg, pb] = hex2rgb(primary)
  const brand50 = `rgba(${pr},${pg},${pb},0.08)`

  // ── Secondary foreground (readable text on secondary bg) ─────────────────
  const secondaryFg = pickForeground(secondary) ?? '#1e2440'

  // ── Fixed light-mode admin semantics ──────────────────────────────────────
  const adminBg = '#f8f9fc'
  const adminTextPrimary = '#1e2440'
  const adminTextSecondary = '#8892aa'
  const adminBorder = '#dde2ee'
  const shadowCard = '0 1px 3px rgba(15,22,41,0.06),0 4px 12px rgba(15,22,41,0.04)'
  const shadowRaised = '0 4px 16px rgba(15,22,41,0.1),0 1px 4px rgba(15,22,41,0.06)'

  // ── Build the CSS string ────────────────────────────────────────────────
  const vars = [
    // Elevation scale
    `--theme-elevation-0:${elevation0}`,
    `--theme-elevation-50:${elevation50}`,
    `--theme-elevation-100:${elevation100}`,
    `--theme-elevation-150:${elevation150}`,
    `--theme-elevation-200:${elevation200}`,
    `--theme-elevation-500:${elevation500}`,
    `--theme-elevation-800:${elevation800}`,
    `--theme-elevation-900:${elevation900}`,
    `--theme-elevation-1000:${elevation1000}`,
    // Semantic — always light-mode fixed values
    `--theme-text:${adminTextPrimary}`,
    `--theme-bg:${adminBg}`,
    `--theme-input-bg:${elevation0}`,
    `--theme-border-color:${adminBorder}`,
    // Secondary — used by the admin header background
    `--theme-secondary:${secondary}`,
    `--theme-secondary-fg:${secondaryFg}`,
    // Brand
    `--brand-50:${brand50}`,
    `--brand-100:${brand100}`,
    `--brand-200:${brand200}`,
    `--brand-400:${brand400}`,
    `--brand-500:${brand500}`,
    `--brand-600:${brand600}`,
    `--brand-700:${brand700}`,
    `--brand-900:${brand900}`,
    // Shadows — light mode fixed
    `--shadow-card:${shadowCard}`,
    `--shadow-raised:${shadowRaised}`,
  ].join(';')

  // ── Additional targeted rule overrides ───────────────────────────────────
  const overrides = [
    // Admin header → match theme background
    `.app-header,.template-default__header,.admin-bar{background:var(--theme-secondary) !important;color:var(--theme-secondary-fg) !important;}`,
    // Ensure header text/icons pick up the secondary foreground
    `.app-header *:not(button):not(a){color:var(--theme-secondary-fg, ${adminTextPrimary});}`,
    // Nav active + hover: guaranteed-readable tint bg + primary text
    `.nav__link.active,.nav__link[aria-current='page']{background:var(--brand-50) !important;color:var(--brand-600) !important;}`,
    `.nav__link:hover{background:var(--brand-50) !important;color:var(--brand-600) !important;}`,
    `.localizer-button__label{color:darkgray !important;}`,
    `.localizer-button__current-label{color:var(--theme-secondary) !important;}`,
    `svg.icon--chevron path{color:var(--theme-secondary) !important;}`,
    `header.app-header button.popup-button:hover,header.app-header button.popup-button:active,header.app-header button.popup-button:focus{background:initial !important}`,
    `.localizer-button:hover{background:transparent}`,
  ].join('')

  const css = `:root{${vars}}${overrides}`

  return <style id="admin-theme-variables" dangerouslySetInnerHTML={{ __html: css }} />
}
