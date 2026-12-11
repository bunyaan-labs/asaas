'use client'

import React, { createContext, useContext, ReactNode } from 'react'
import type { PublicAppSettings } from '@/essentials/actions/getAppSettings'

export interface AppSettingsContextType {
  settings: PublicAppSettings | null | undefined
}

export const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined)

export const useAppSettings = () => {
  const context = useContext(AppSettingsContext)
  if (context === undefined) {
    throw new Error('useAppSettings must be used within an AppSettingsProvider')
  }
  return context
}

export const useOptionalAppSettings = (): PublicAppSettings | null | undefined => {
  return useContext(AppSettingsContext)?.settings
}

export const AppSettingsProvider: React.FC<{
  children: ReactNode
  settings: PublicAppSettings | null | undefined
}> = ({ children, settings }) => {
  return <AppSettingsContext.Provider value={{ settings }}>{children}</AppSettingsContext.Provider>
}
