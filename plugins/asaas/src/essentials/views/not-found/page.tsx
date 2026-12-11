import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import { RenderBlocks } from '@/essentials/RenderBlocks'
import { NotFoundBlock } from '@/essentials/blocks/not-found/Component'

export default async function AsaasNotFound() {
  try {
    const settings = await appSettingsCache()
    const notFoundSlug = settings?.notFoundSlug ?? '404'
    const locale = await getRequestLocale()
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'pages',
      where: { slug: { equals: notFoundSlug } },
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
  return <NotFoundBlock />
}
