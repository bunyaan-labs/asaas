import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import type { Post } from '@/payload-types'

export const revalidatePost: CollectionAfterChangeHook<Post> = async ({
  doc,
  previousDoc,
  req: { payload, context, query },
}) => {
  if (!context.disableRevalidate) {
    try {
      const isDraftOrAutosave = Boolean(query?.draft) || Boolean(query?.autosave)
      const { revalidatePath, revalidateTag } = await import('next/cache')
      if (doc._status === 'published') {
        const path = `/posts/${doc.slug}`
        payload.logger.info(`Revalidating post at path: ${path}`)
        revalidatePath(path)
        ;(revalidateTag as any)('posts-sitemap')
      }

      if (previousDoc?._status === 'published' && doc._status !== 'published' && !isDraftOrAutosave) {
        const oldPath = `/posts/${previousDoc.slug}`
        payload.logger.info(`Revalidating old post at path: ${oldPath}`)
        revalidatePath(oldPath)
        ;(revalidateTag as any)('posts-sitemap')
      }
    } catch {
      // Non-request or build context fallback
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Post> = async ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    try {
      const { revalidatePath, revalidateTag } = await import('next/cache')
      const path = `/posts/${doc?.slug}`
      revalidatePath(path)
      ;(revalidateTag as any)('posts-sitemap')
    } catch {
      // Non-request or build context fallback
    }
  }

  return doc
}
