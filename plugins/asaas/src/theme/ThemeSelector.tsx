'use client'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui'
import React, { useState } from 'react'

import type { ThemeMode as Theme } from './types'

import { useTheme } from './providers/Theme.provider'
import { themeLocalStorageKey } from './types'

import { canUseDOM } from '@/core'

export const ThemeSelector: React.FC = () => {
  const { setThemeMode: setTheme, themeMode } = useTheme()
  const [value, setValue] = useState<string>('auto')
  const [mounted, setMounted] = useState(false)

  React.useEffect(() => {
    setMounted(true)
    if (canUseDOM) {
      const stored = window.localStorage.getItem(themeLocalStorageKey)
      setValue(stored ?? 'auto')
    }
  }, [])

  const onThemeChange = (themeToSet: Theme | 'auto') => {
    if (themeToSet === 'auto') {
      setTheme(null)
      setValue('auto')
    } else {
      setTheme(themeToSet)
      setValue(themeToSet)
    }
  }

  if (!mounted) {
    return <div className="w-24 h-9" aria-hidden="true" />
  }

  return (
    <Select onValueChange={onThemeChange} value={value}>
      <SelectTrigger
        aria-label="Select a theme"
        className="w-auto bg-transparent gap-2 pl-0 md:pl-3 border-none"
      >
        <SelectValue placeholder="Theme" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">Auto</SelectItem>
        <SelectItem value="light">Light</SelectItem>
        <SelectItem value="dark">Dark</SelectItem>
      </SelectContent>
    </Select>
  )
}
