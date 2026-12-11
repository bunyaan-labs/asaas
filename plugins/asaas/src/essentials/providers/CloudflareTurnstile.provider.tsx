'use client'

import React, { createContext, useContext, useCallback, ReactNode } from 'react'
import Script from 'next/script'
import { useAppSettings } from './AppSettings.provider'

interface TurnstileContextType {
  /**
   * Execute a Turnstile challenge and return the token.
   * Returns null if Turnstile is not configured/enabled, or if execution fails.
   * Pass the returned token in the `X-Turnstile-Token` request header.
   */
  executeTurnstile: () => Promise<string | null>
  /** Whether Turnstile is currently enabled and configured */
  isTurnstileEnabled: boolean
}

const TurnstileContext = createContext<TurnstileContextType | undefined>(undefined)

export const useTurnstile = () => {
  const context = useContext(TurnstileContext)
  if (!context) {
    throw new Error('useTurnstile must be used within a CloudflareTurnstileProvider')
  }
  return context
}

export const CloudflareTurnstileProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { settings } = useAppSettings()
  const siteKey = settings?.cloudflareTurnstile?.siteKey
  const turnstileEnabled = settings?.cloudflareTurnstile?.enabled

  const isTurnstileEnabled = !!(turnstileEnabled && siteKey)

  /**
   * Renders a hidden Turnstile widget programmatically, resolves with the token,
   * and cleans up the container. This avoids polluting the DOM with visible widgets.
   */
  const executeTurnstile = useCallback(async (): Promise<string | null> => {
    if (!isTurnstileEnabled || !siteKey) {
      console.warn('Cloudflare Turnstile is not configured or enabled.')
      return null
    }

    if (typeof window === 'undefined' || !(window as any).turnstile) {
      console.warn('Cloudflare Turnstile script is not loaded yet.')
      return null
    }

    return new Promise<string | null>((resolve) => {
      // Create a temporary, hidden container for the widget
      const container = document.createElement('div')
      container.style.display = 'none'
      document.body.appendChild(container)

      try {
        ;(window as any).turnstile.render(container, {
          sitekey: siteKey,
          callback: (token: string) => {
            resolve(token)
            // Clean up the widget and container after we get the token
            try {
              ;(window as any).turnstile.remove(container)
            } catch {}
            document.body.removeChild(container)
          },
          'error-callback': () => {
            console.warn('Cloudflare Turnstile challenge failed.')
            resolve(null)
            try {
              ;(window as any).turnstile.remove(container)
            } catch {}
            document.body.removeChild(container)
          },
          'expired-callback': () => {
            console.warn('Cloudflare Turnstile token expired.')
            resolve(null)
            try {
              ;(window as any).turnstile.remove(container)
            } catch {}
            document.body.removeChild(container)
          },
        })
      } catch (error) {
        console.warn('Cloudflare Turnstile render failed:', error)
        resolve(null)
        if (document.body.contains(container)) {
          document.body.removeChild(container)
        }
      }
    })
  }, [siteKey, isTurnstileEnabled])

  return (
    <TurnstileContext.Provider value={{ executeTurnstile, isTurnstileEnabled }}>
      {isTurnstileEnabled && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
        />
      )}
      {children}
    </TurnstileContext.Provider>
  )
}
