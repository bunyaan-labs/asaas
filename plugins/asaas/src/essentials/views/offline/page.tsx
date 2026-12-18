import React from 'react'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { RenderBlocks } from '@/essentials/RenderBlocks'

export interface AsaasOfflinePageProps {
  components?: Record<string, React.ComponentType<any>>
  fallback?: React.ComponentType<{ block: any; index: number; pageId: string }>
}

export default async function AsaasOfflinePage(props?: AsaasOfflinePageProps) {
  let locale: string = 'en'
  try {
    const settings = await appSettingsCache()
    const offlineSlug = settings?.offlineSlug ?? 'offline'
    locale = await getRequestLocale()
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'pages',
      where: { slug: { equals: offlineSlug } },
      limit: 1,
      locale: locale as any,
      overrideAccess: true,
    })
    const page = res.docs?.[0]
    if (page?.layout?.length) {
      return (
        <RenderBlocks
          blocks={page.layout as any}
          pageId={String(page.id)}
          locale={locale}
          components={props?.components}
          fallback={props?.fallback}
        />
      )
    }
  } catch {
    /* fall through */
  }
  return (
    <RenderBlocks
      blocks={[{ blockType: 'offline' } as any]}
      pageId=""
      locale={locale}
      components={props?.components}
      fallback={props?.fallback}
    />
  )
}
