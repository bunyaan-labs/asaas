'use client'

import React, { useEffect } from 'react'
import { PageUrlsContext } from '../hooks/usePageUrls'
import type { PageUrls } from '../services/pageUrls.service'

interface PageUrlsClientProviderProps {
  urls: PageUrls
  children: React.ReactNode
}

/**
 * Internal client bridge — provides PageUrls via React context.
 * Used exclusively by PageUrlsProvider (server component).
 */
export function PageUrlsClientProvider({ urls, children }: PageUrlsClientProviderProps) {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (urls?.twoFactor) {
        ;(window as any).__ASAAS_TWO_FACTOR_PATH__ = urls.twoFactor
      }
      if (urls?.account) {
        ;(window as any).__ASAAS_ACCOUNT_PATH__ = urls.account
      }
    }
  }, [urls?.account, urls?.twoFactor])

  return <PageUrlsContext.Provider value={urls}>{children}</PageUrlsContext.Provider>
}
