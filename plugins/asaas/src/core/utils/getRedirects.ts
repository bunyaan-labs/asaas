import 'only-server'
import { getPayload, type SanitizedConfig } from 'payload'
import { unstable_cache } from 'next/cache'

export async function getRedirects(configPromise: Promise<SanitizedConfig>, depth = 1) {
  const payload = await getPayload({ config: configPromise })
  const { docs: redirects } = await payload.find({
    collection: 'redirects' as any,
    depth,
    limit: 0,
    pagination: false,
  })
  return redirects
}

export const getCachedRedirects = (configPromise: Promise<SanitizedConfig>) =>
  unstable_cache(async () => getRedirects(configPromise), ['redirects'], {
    tags: ['redirects'],
  })
