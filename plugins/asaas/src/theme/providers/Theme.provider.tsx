'use client'

/**
 * ThemeProvider — unified theme context for the frontend.
 *
 * What it provides:
 *  - themeMode      active 'light' | 'dark' mode (persisted in localStorage)
 *  - setThemeMode   toggle / set / reset the mode
 *  - palette        resolved 5-colour palette for the active mode
 *  - buttons        per-variant button styles for the active mode
 *  - typography     font family + size settings
 *  - light / dark   both resolved modes for components that need to compare
 *
 * ThemeGlobalData comes from the server (layout.tsx → Providers) and is
 * derived from the CMS Theme Global.  All values are plain strings / numbers
 * so they serialise safely across the server → client boundary.
 */

import React, { createContext, useCallback, use, useEffect, useState, useMemo } from 'react'

import type {
  ThemeMode,
  ThemeContextType,
  ThemeGlobalData,
  ResolvedThemeMode,
  ThemePalette,
  ButtonThemeConfig,
  ThemeTypography,
} from '../types'

import { canUseDOM } from '../../core/utils/canUseDOM'
import { defaultTheme, getImplicitPreference, themeLocalStorageKey } from '../shared'
import { themeIsValid } from '../types'

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const initialContext: ThemeContextType = {
  themeMode: undefined,
  setThemeMode: () => null,
  isDark: false,
  toggleTheme: () => null,
  palette: undefined,
  buttons: undefined,
  typography: undefined,
  light: undefined,
  dark: undefined,
}

const ThemeContext = createContext<ThemeContextType>(initialContext)

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export const ThemeProvider = ({
  children,
  themeData,
}: {
  children: React.ReactNode
  /**
   * Server-resolved theme settings from the CMS Theme Global.
   * Pass via layout.tsx → Providers → ThemeProvider.
   * If omitted the provider still works — components fall back to CSS variables.
   */
  themeData?: ThemeGlobalData
}) => {
  // ── Mode (light / dark) ────────────────────────────────────────────────
  // Lazy initialiser: runs once synchronously on the client only (canUseDOM
  // guard). Reads localStorage / implicit preference, applies data-theme.
  const [themeMode, setThemeModeState] = useState<ThemeMode | undefined>(() => {
    if (!canUseDOM) return undefined

    const preference = window.localStorage.getItem(themeLocalStorageKey)
    const resolved: ThemeMode = themeIsValid(preference)
      ? preference
      : (getImplicitPreference() ?? defaultTheme)

    document.documentElement.setAttribute('data-theme', resolved)
    return resolved
  })

  useEffect(() => {
    if (themeMode && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', themeMode)
    }
  }, [themeMode])

  const setThemeMode = useCallback((mode: ThemeMode | null) => {
    if (mode === null) {
      window.localStorage.removeItem(themeLocalStorageKey)
      const implicit = getImplicitPreference()
      document.documentElement.setAttribute('data-theme', implicit || '')
      if (implicit) setThemeModeState(implicit)
    } else {
      window.localStorage.setItem(themeLocalStorageKey, mode)
      document.documentElement.setAttribute('data-theme', mode)
      setThemeModeState(mode)
    }
  }, [])

  const isDark = themeMode === 'dark'

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark'
      window.localStorage.setItem(themeLocalStorageKey, next)
      document.documentElement.setAttribute('data-theme', next)
      return next
    })
  }, [])

  // ── Active palette + buttons + typography ──────────────────────────────
  // Switch automatically whenever themeMode or themeData changes.
  const activeMode: ResolvedThemeMode | undefined = useMemo(() => {
    if (!themeData) return undefined
    return themeMode === 'dark' ? themeData.dark : themeData.light
  }, [themeMode, themeData])

  const palette: ThemePalette | undefined = activeMode?.palette
  const buttons: ButtonThemeConfig | undefined = activeMode?.buttons
  const typography: ThemeTypography | undefined = activeMode?.typography

  // ── Context value ──────────────────────────────────────────────────────
  const value: ThemeContextType = useMemo(
    () => ({
      themeMode,
      setThemeMode,
      isDark,
      toggleTheme,
      palette,
      buttons,
      typography,
      light: themeData?.light,
      dark: themeData?.dark,
    }),
    [themeMode, setThemeMode, isDark, toggleTheme, palette, buttons, typography, themeData],
  )

  return <ThemeContext value={value}>{children}</ThemeContext>
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export const useTheme = (): ThemeContextType => use(ThemeContext)
