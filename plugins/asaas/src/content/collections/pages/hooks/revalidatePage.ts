import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import type { Page } from '@/payload-types'

export const revalidatePage: CollectionAfterChangeHook<Page> = async ({
  doc,
  previousDoc,
  req: { payload, context, query },
}) => {
  if (!context.disableRevalidate) {
    try {
      const isDraftOrAutosave = Boolean(query?.draft) || Boolean(query?.autosave)
      const { revalidatePath, revalidateTag } = await import('next/cache')
      if (doc._status === 'published') {
        const path = doc.slug === 'home' ? '/' : `/${doc.slug}`
        payload.logger.info(`Revalidating page at path: ${path}`)
        revalidatePath(path)
        ;(revalidateTag as any)('pages-sitemap')
      }

      if (previousDoc?._status === 'published' && doc._status !== 'published' && !isDraftOrAutosave) {
        const oldPath = previousDoc.slug === 'home' ? '/' : `/${previousDoc.slug}`
        payload.logger.info(`Revalidating old page at path: ${oldPath}`)
        revalidatePath(oldPath)
        ;(revalidateTag as any)('pages-sitemap')
      }
    } catch {
      // Non-request or build context fallback
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = async ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    try {
      const { revalidatePath, revalidateTag } = await import('next/cache')
      const path = doc?.slug === 'home' ? '/' : `/${doc?.slug}`
      revalidatePath(path)
      ;(revalidateTag as any)('pages-sitemap')
    } catch {
      // Non-request or build context fallback
    }
  }

  return doc
}
