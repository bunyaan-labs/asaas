import type { CollectionAfterChangeHook } from 'payload'

export const revalidateRedirects: CollectionAfterChangeHook = async ({ doc, req: { payload } }) => {
  payload.logger.info(`Revalidating redirects`)

  try {
    const { revalidateTag } = await import('next/cache')
    ;(revalidateTag as any)('redirects')
  } catch {
    // Non-request or build context fallback
  }

  return doc
}
