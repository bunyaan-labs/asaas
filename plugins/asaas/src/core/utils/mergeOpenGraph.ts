import type { Metadata } from 'next'
import { getServerSideURL } from './getURL'

export interface AppSettings {
  ogImage?: { url?: string | null } | string | number | null
  siteName?: string | null
  ogTitle?: string | null
  ogDescription?: string | null
}

export const mergeOpenGraph = async (
  og?: Metadata['openGraph'],
  appSettings?: AppSettings | null,
): Promise<Metadata['openGraph']> => {
  const ogImageFromSettings = appSettings?.ogImage
  const ogImageURL =
    ogImageFromSettings && typeof ogImageFromSettings === 'object' && 'url' in ogImageFromSettings
      ? ogImageFromSettings.url
      : null

  const siteName = appSettings?.siteName || ''
  const title = appSettings?.ogTitle || siteName
  const description = appSettings?.ogDescription || ''

  const defaultOpenGraph: Metadata['openGraph'] = {
    type: 'website',
    description,
    images: ogImageURL
      ? [{ url: `${getServerSideURL()}${ogImageURL}` }]
      : [{ url: `${getServerSideURL()}/website-template-OG.webp` }],
    siteName,
    title,
  }

  return {
    ...defaultOpenGraph,
    ...og,
    images: og?.images ? og.images : defaultOpenGraph.images,
  }
}
