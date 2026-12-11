import type { GlobalAfterChangeHook } from 'payload'

const revalidateHookRegistry = new Map<string, GlobalAfterChangeHook>()

/**
 * Factory creating a memoized Payload `afterChange` hook that invalidates Next.js
 * cache tag `global_<slug>` whenever a global document is saved.
 * Memoized by `slug` so repeated calls return the same function reference and deduplicate cleanly.
 */
export function createRevalidateGlobalHook(slug: string): GlobalAfterChangeHook {
  const existing = revalidateHookRegistry.get(slug)
  if (existing) return existing

  const hook: GlobalAfterChangeHook = async ({ doc, req: { payload } }) => {
    payload.logger.info(`Revalidating global "${slug}"`)

    try {
      const { revalidateTag } = await import('next/cache')
      ;(revalidateTag as any)(`global_${slug}`)
    } catch {
      // Non-request or build context fallback
    }

    return doc
  }

  revalidateHookRegistry.set(slug, hook)
  return hook
}

export const revalidateHeader: GlobalAfterChangeHook = createRevalidateGlobalHook('header')
