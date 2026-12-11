'use client'

import { createContext, useContext } from 'react'
import type { PageUrls } from '../services/pageUrls.service'

export type { PageUrls }

export const PageUrlsContext = createContext<PageUrls | null>(null)

export function useOptionalPageUrls(): PageUrls | null {
  return useContext(PageUrlsContext)
}

export function usePageUrls(): PageUrls {
  const urls = useContext(PageUrlsContext)
  if (!urls) {
    throw new Error(
      'usePageUrls must be used within a PageUrlsProvider. ' +
        'Ensure PageUrlsProvider wraps your component tree (e.g. in the root layout providers).',
    )
  }
  return urls
}

export function usePageUrl(
  page: keyof PageUrls,
  params?: Record<string, string>,
): string {
  const urls = usePageUrls()
  let url = urls[page]
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`:${key}`, encodeURIComponent(value))
    })
  }
  return url
}
