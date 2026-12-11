import type { GlobalAfterChangeHook } from 'payload'

export const revalidateTheme: GlobalAfterChangeHook = async ({ doc, req: { payload } }) => {
  payload.logger.info(`Revalidating theme`)

  try {
    const { revalidateTag } = await import('next/cache')
    ;(revalidateTag as any)('global_theme')
  } catch {
    // Non-request or build context fallback
  }

  return doc
}
