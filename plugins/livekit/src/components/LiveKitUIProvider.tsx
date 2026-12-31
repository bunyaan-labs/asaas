'use client'
import React, { useContext, useMemo } from 'react'
import {
  themeToCssVars,
  type LiveKitThemeOverrides,
} from './theme'
import {
  defaultLiveKitIcons,
  type LiveKitIconOverrides,
  type LiveKitIconSet,
} from './icons'
import {
  LiveKitUIContext,
  type LiveKitComponentOverrides,
  type LiveKitUIContextValue,
} from './uiContext'
import type { LiveKitLocale, LiveKitStrings } from './i18n'

export interface LiveKitUICustomizationProps {
  theme?: LiveKitThemeOverrides
  icons?: LiveKitIconOverrides
  strings?: Partial<LiveKitStrings>
  components?: LiveKitComponentOverrides
  className?: string
  style?: React.CSSProperties
}

export interface LiveKitUIProviderProps extends LiveKitUICustomizationProps {
  locale?: LiveKitLocale
  dir?: 'ltr' | 'rtl'
  children: React.ReactNode
}

/**
 * Provides theme tokens (`--lk-*`), icon overrides, localized strings, and
 * replaceable UI component slots to all descendant `@bunyaan/payload-livekit`
 * primitives and composite components. Nested providers merge cleanly.
 */
export function LiveKitUIProvider({
  theme,
  icons,
  strings,
  components,
  locale,
  dir,
  className,
  style,
  children,
}: LiveKitUIProviderProps) {
  const parent = useContext(LiveKitUIContext)

  const value = useMemo<LiveKitUIContextValue>(
    () => ({
      theme: theme || parent.theme ? { ...parent.theme, ...theme } : undefined,
      icons: icons || parent.icons ? { ...parent.icons, ...icons } : undefined,
      strings:
        strings || parent.strings
          ? { ...parent.strings, ...(strings as Record<string, string>) }
          : undefined,
      components:
        components || parent.components
          ? { ...parent.components, ...components }
          : undefined,
      locale: locale ?? parent.locale,
      dir: dir ?? parent.dir,
    }),
    [parent, theme, icons, strings, components, locale, dir],
  )

  const hasWrapper = Boolean(theme || className || style)
  const wrapperStyle: React.CSSProperties | undefined = hasWrapper
    ? {
        display: 'contents',
        ...themeToCssVars(theme),
        ...style,
      }
    : undefined

  return (
    <LiveKitUIContext.Provider value={value}>
      {hasWrapper ? (
        <div data-lk-theme-scope="" className={className} style={wrapperStyle}>
          {children}
        </div>
      ) : (
        children
      )}
    </LiveKitUIContext.Provider>
  )
}

export function useLiveKitUI(): LiveKitUIContextValue {
  return useContext(LiveKitUIContext)
}

export function useLiveKitIcons(overrides?: LiveKitIconOverrides): LiveKitIconSet {
  const ctx = useContext(LiveKitUIContext)
  return useMemo(
    () => ({
      ...defaultLiveKitIcons,
      ...ctx.icons,
      ...overrides,
    }),
    [ctx.icons, overrides],
  )
}

export function useLiveKitComponents(
  overrides?: LiveKitComponentOverrides,
): LiveKitComponentOverrides {
  const ctx = useContext(LiveKitUIContext)
  return useMemo(
    () => ({
      ...ctx.components,
      ...overrides,
    }),
    [ctx.components, overrides],
  )
}
