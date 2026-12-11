import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { RenderBlocks } from '@/essentials/RenderBlocks'
import { OfflineBlock } from '@/essentials/blocks/offline/Component'

export default async function AsaasOfflinePage() {
  try {
    const settings = await appSettingsCache()
    const offlineSlug = settings?.offlineSlug ?? 'offline'
    const locale = await getRequestLocale()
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
      return <RenderBlocks blocks={page.layout as any} pageId={String(page.id)} locale={locale} />
    }
  } catch {
    /* fall through */
  }
  return <OfflineBlock />
}
