'use client'

import React, { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/theme/providers/Theme.provider'

export const DefaultThemeSwitcher: React.FC = () => {
  const { themeMode, setThemeMode } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch by waiting for mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])

  if (!mounted) {
    return <div className="w-8 h-8 md:w-9 md:h-9" /> // Placeholder to maintain layout
  }

  // Determine current effective theme
  // Default to light if themeMode is undefined/auto
  const currentTheme = themeMode || 'light'

  const toggleTheme = () => {
    if (currentTheme === 'dark') {
      setThemeMode('light')
    } else {
      setThemeMode('dark')
    }
  }

  return (
    <button
      onClick={toggleTheme}
      className="p-1.5 md:p-2 flex items-center justify-center rounded-full text-current bg-transparent opacity-85 hover:opacity-100 hover:bg-current/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50"
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      {currentTheme === 'dark' ? (
        <Sun className="w-4 h-4 md:w-5 md:h-5" />
      ) : (
        <Moon className="w-4 h-4 md:w-5 md:h-5" />
      )}
    </button>
  )
}

/**
 * ThemeSwitcher
 *
 * To use a custom theme switcher component, simply replace `<DefaultThemeSwitcher />`
 * with your own component below.
 * Your custom component can use the `useTheme()` hook from `@/providers/theme/ThemeProvider`
 * to access `themeMode` and `setThemeMode`.
 */
export const ThemeSwitcher: React.FC = () => {
  return <DefaultThemeSwitcher />
}
