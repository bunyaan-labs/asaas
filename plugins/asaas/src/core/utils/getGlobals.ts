import 'only-server'
import { getPayload, type SanitizedConfig } from 'payload'
import { unstable_cache } from 'next/cache'

export const getCachedGlobal =
  (configPromise: Promise<SanitizedConfig>, slug: string, depth = 0) =>
  async (locale?: string) => {
    return unstable_cache(
      async () => {
        const payload = await getPayload({ config: configPromise })
        return payload.findGlobal({ slug: slug as any, depth, locale: locale as any })
      },
      [slug, locale ?? 'all'],
      { tags: [`global_${slug}`] },
    )()
  }
