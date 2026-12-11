import React from 'react'
import { getPageUrls } from '../services/pageUrls.service'
import { PageUrlsClientProvider } from './PageUrlsClientProvider'

interface PageUrlsProviderProps {
  children: React.ReactNode
}

/**
 * Server component that pre-fetches all page URLs from the settings global
 * and injects them into the React context tree via PageUrlsClientProvider.
 *
 * Usage: Wrap your root layout providers with this component.
 */
export async function PageUrlsProvider({ children }: PageUrlsProviderProps) {
  const urls = await getPageUrls()
  return <PageUrlsClientProvider urls={urls}>{children}</PageUrlsClientProvider>
}
