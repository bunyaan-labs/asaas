import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getRelated } from 'payload-plugin-related-items'
import { CollectionArchive } from '@/content/components/CollectionArchive'
import { PostCardData } from '@/content/components/PostCard'

type Props = {
  docId: string | number
  collection?: string
  limit?: number
}

export default async function RelatedPosts({ docId, collection = 'posts', limit = 3 }: Props) {
  const payload = await getPayload({ config })

  let posts: PostCardData[] = []

  try {
    const items = await getRelated({ payload, collection, id: docId, limit, populate: true })
    if (items?.length) {
      posts = items
        .map((item: any) => (item.doc ? item.doc : item))
        .filter((p: any) => p && String(p.id) !== String(docId)) as PostCardData[]
    }
  } catch (error) {
    // If search index is not populated yet or getRelated throws, proceed to fallback
  }

  // Fallback: Fill remaining slots with recent posts if needed
  if (posts.length < limit) {
    const excludeIds = [String(docId), ...posts.map((p) => String(p.id))]

    const fallbackResult = await payload.find({
      collection: 'posts',
      where: {
        id: {
          not_in: excludeIds,
        },
      },
      sort: '-publishedAt',
      limit: limit - posts.length,
    })

    if (fallbackResult.docs?.length) {
      posts = [...posts, ...(fallbackResult.docs as unknown as PostCardData[])]
    }
  }

  if (!posts.length) return null

  return (
    <section className="py-16 mt-12 border-t">
      <div className="container mb-10">
        <h2 className="text-3xl font-bold">Related Posts</h2>
      </div>
      <CollectionArchive posts={posts} />
    </section>
  )
}
