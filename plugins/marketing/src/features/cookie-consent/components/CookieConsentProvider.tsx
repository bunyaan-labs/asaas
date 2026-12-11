'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { ConsentState, ConsentRegion, CookieCategory } from '../types'
import {
  getStoredConsent,
  storeConsent,
  clearNonEssentialCookies,
} from '../utils/cookieManager'
import { detectRegion } from '../utils/regionDetection'

interface CookieConsentContextValue {
  showBanner: boolean
  isPreferencesOpen: boolean
  consentState: ConsentState | null
  currentRegion: ConsentRegion
  acceptAll: () => void
  rejectAll: () => void
  acceptCategories: (categories: CookieCategory[]) => void
  openPreferences: () => void
  closePreferences: () => void
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null)

export interface CookieConsentProviderProps {
  children: ReactNode
  autoDetectRegion?: boolean
  defaultRegion?: ConsentRegion
  consentDuration?: number
}

export function CookieConsentProvider({
  children,
  autoDetectRegion = true,
  defaultRegion = 'other',
  consentDuration = 365,
}: CookieConsentProviderProps) {
  const [showBanner, setShowBanner] = useState(false)
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false)
  const [consentState, setConsentState] = useState<ConsentState | null>(null)
  const [currentRegion, setCurrentRegion] = useState<ConsentRegion>(defaultRegion)

  useEffect(() => {
    const stored = getStoredConsent()
    if (stored) {
      setConsentState(stored)
      setCurrentRegion(stored.region)
      setShowBanner(false)
      return
    }

    if (autoDetectRegion) {
      detectRegion().then((region) => {
        setCurrentRegion(region)
        setShowBanner(true)
      })
    } else {
      setCurrentRegion(defaultRegion)
      setShowBanner(true)
    }
  }, [autoDetectRegion, defaultRegion])

  const updateConsent = useCallback(
    (categories: Record<CookieCategory, boolean>) => {
      const newConsent: ConsentState = {
        hasConsented: true,
        categories,
        region: currentRegion,
        timestamp: Date.now(),
      }
      storeConsent(newConsent, consentDuration)
      const allowedCategories = (Object.keys(categories) as CookieCategory[]).filter(
        (cat) => categories[cat],
      )
      clearNonEssentialCookies(allowedCategories)
      setConsentState(newConsent)
      setShowBanner(false)
      setIsPreferencesOpen(false)
    },
    [currentRegion, consentDuration],
  )

  const acceptAll = useCallback(() => {
    updateConsent({
      necessary: true,
      analytics: true,
      marketing: true,
      preferences: true,
    })
  }, [updateConsent])

  const rejectAll = useCallback(() => {
    updateConsent({
      necessary: true,
      analytics: false,
      marketing: false,
      preferences: false,
    })
  }, [updateConsent])

  const acceptCategories = useCallback(
    (categories: CookieCategory[]) => {
      updateConsent({
        necessary: true,
        analytics: categories.includes('analytics'),
        marketing: categories.includes('marketing'),
        preferences: categories.includes('preferences'),
      })
    },
    [updateConsent],
  )

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true)
  }, [])

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false)
  }, [])

  return (
    <CookieConsentContext.Provider
      value={{
        showBanner,
        isPreferencesOpen,
        consentState,
        currentRegion,
        acceptAll,
        rejectAll,
        acceptCategories,
        openPreferences,
        closePreferences,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  )
}

export function useCookieConsent(): CookieConsentContextValue {
  const context = useContext(CookieConsentContext)
  if (!context) {
    throw new Error('useCookieConsent must be used within a CookieConsentProvider')
  }
  return context
}
