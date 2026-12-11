import type { GlobalAfterChangeHook } from 'payload'

export const revalidateSettings: GlobalAfterChangeHook = async ({
  context,
  doc,
  req: { payload },
}) => {
  payload.logger.info(`Revalidating settings`)

  if (!context?.skipFxCacheInvalidation) {
    try {
      const { clearFxRateCache } = await import('../../../../payments/currency/fxSync.service')
      clearFxRateCache(payload)
    } catch {
      // Non-server or isolated hook fallback
    }
  }

  try {
    const { revalidateTag } = await import('next/cache')
    ;(revalidateTag as any)('global_settings')
  } catch {
    // Non-request or build context fallback
  }

  try {
    const { invalidatePageUrlsCache } = await import('../../../../core/services/pageUrls.service')
    invalidatePageUrlsCache()
  } catch {
    // Non-server or isolated hook fallback
  }

  return doc
}
