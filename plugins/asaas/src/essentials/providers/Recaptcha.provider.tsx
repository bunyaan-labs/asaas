'use client'

import React, { createContext, useContext, useCallback, ReactNode } from 'react'
import Script from 'next/script'
import { useAppSettings } from './AppSettings.provider'

interface ReCaptchaContextType {
  executeRecaptcha: (action: string) => Promise<string | null>
}

const ReCaptchaContext = createContext<ReCaptchaContextType | undefined>(undefined)

export const useReCaptcha = () => {
  const context = useContext(ReCaptchaContext)
  if (!context) {
    throw new Error('useReCaptcha must be used within a ReCaptchaProvider')
  }
  return context
}

export const ReCaptchaProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { settings } = useAppSettings()
  const siteKey = settings?.recaptcha?.siteKey
  const projectId = settings?.recaptcha?.projectId
  const recaptchaEnabled = settings?.recaptcha?.enabled

  const isEnabled = !!(recaptchaEnabled && siteKey && projectId)

  const executeRecaptcha = useCallback(
    async (action: string): Promise<string | null> => {
      if (
        typeof window === 'undefined' ||
        !(window as any).grecaptcha?.enterprise ||
        !isEnabled ||
        !siteKey
      ) {
        console.warn('reCAPTCHA enterprise is not fully configured or loaded.')
        return null
      }

      try {
        return await (window as any).grecaptcha.enterprise.execute(siteKey, { action })
      } catch (error) {
        // We log a generic warning instead of the full error to keep the console clean
        console.warn('reCAPTCHA execution skipped or failed.')
        return null
      }
    },
    [siteKey, isEnabled],
  )

  return (
    <ReCaptchaContext.Provider value={{ executeRecaptcha }}>
      {isEnabled && (
        <Script
          src={`https://www.google.com/recaptcha/enterprise.js?render=${siteKey}`}
          strategy="afterInteractive"
        />
      )}
      {children}
    </ReCaptchaContext.Provider>
  )
}
