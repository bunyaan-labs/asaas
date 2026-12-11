'use client'

import React, { createContext, useContext, ReactNode } from 'react'
import type { PublicAuthSettings } from '@/auth/getAuthSettings'

export interface AuthSettingsContextType {
  settings: PublicAuthSettings | null | undefined
}

const AuthSettingsContext = createContext<AuthSettingsContextType | undefined>(undefined)

export const useOptionalAuthSettings = (): PublicAuthSettings | null | undefined => {
  const context = useContext(AuthSettingsContext)
  return context?.settings
}

export const useAuthSettings = () => {
  const context = useContext(AuthSettingsContext)
  if (context === undefined) {
    throw new Error('useAuthSettings must be used within an AuthSettingsProvider')
  }
  return context
}

export const AuthSettingsProvider: React.FC<{
  children: ReactNode
  settings: PublicAuthSettings | null | undefined
}> = ({ children, settings }) => {
  return (
    <AuthSettingsContext.Provider value={{ settings }}>{children}</AuthSettingsContext.Provider>
  )
}
