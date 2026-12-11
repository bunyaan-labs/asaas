import 'only-server'
import { getPayload, type SanitizedConfig } from 'payload'
import { unstable_cache } from 'next/cache'

export const getDocument = async (
  configPromise: Promise<SanitizedConfig>,
  collection: string,
  slug: string,
  depth = 0,
) => {
  const payload = await getPayload({ config: configPromise })
  const page = await payload.find({
    collection: collection as any,
    depth,
    where: { slug: { equals: slug } },
  })
  return page.docs[0]
}

export const getCachedDocument = (
  configPromise: Promise<SanitizedConfig>,
  collection: string,
  slug: string,
  depth = 0,
) =>
  unstable_cache(
    async () => {
      const payload = await getPayload({ config: configPromise })
      const page = await payload.find({
        collection: collection as any,
        depth,
        where: { slug: { equals: slug } },
      })
      return page.docs[0]
    },
    [collection, slug],
    { tags: [`${collection}_${slug}`] },
  )
