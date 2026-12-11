import type { Metadata } from 'next'
import { mergeOpenGraph } from './mergeOpenGraph'
import { getServerSideURL } from './getURL'

interface MediaDoc {
  url?: string | null
}

const getImageURL = (image?: MediaDoc | string | number | null) => {
  const serverUrl = getServerSideURL()
  let url = serverUrl + '/website-template-OG.webp'
  if (image && typeof image === 'object' && 'url' in image) {
    const ogUrl = image?.url
    url = ogUrl ? serverUrl + ogUrl : serverUrl + '/website-template-OG.webp'
  }
  return url
}

export const generateMeta = async (args: {
  doc: { meta?: { title?: string | null; description?: string | null; image?: any }; slug?: string | string[] | null } | null
  appSettings?: { siteName?: string | null; ogImage?: any; ogTitle?: string | null; ogDescription?: string | null } | null
}): Promise<Metadata> => {
  const { doc, appSettings } = args
  const ogImage = getImageURL(doc?.meta?.image)
  const siteName = typeof appSettings?.siteName === 'string' ? appSettings.siteName : ''
  const title = doc?.meta?.title
    ? siteName
      ? doc.meta.title + ' | ' + siteName
      : doc.meta.title
    : siteName

  return {
    description: doc?.meta?.description,
    openGraph: await mergeOpenGraph(
      {
        description: doc?.meta?.description || '',
        images: ogImage ? [{ url: ogImage }] : undefined,
        title,
        url: Array.isArray(doc?.slug) ? doc?.slug.join('/') : '/',
      },
      appSettings,
    ),
    title,
  }
}
