import React from 'react'
import type { Post } from '@/payload-types'
import { SinglePost } from '@/content/components/posts/SinglePost'
import RelatedPosts from '@/content/components/RelatedPosts'
import { isDraftDocument } from '@/content/utils/drafts'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface SinglePostBlockProps {
  id?: string
  blockType?: 'singlePost'
  post?: Post | string | number | any
  document?: any
  url?: string
  draft?: boolean
  reviewsEnabled?: boolean
  showReviews?: boolean
  showRelatedPosts?: boolean
  relatedPostsNode?: React.ReactNode
  pageId?: string | number
  blockId?: string
  locale?: string
  disableInnerContainer?: boolean
}

export const SinglePostBlock: React.FC<SinglePostBlockProps> = async (props) => {
  const {
    post: propPost,
    document,
    url,
    draft = false,
    reviewsEnabled = true,
    showReviews = true,
    showRelatedPosts = true,
    relatedPostsNode,
    locale: propLocale,
  } = props

  const post = document || propPost

  const locale = propLocale || (await getRequestLocale().catch(() => 'en'))

  // Note: Posts collection defines `defaultPopulate` with only title/slug/categories/meta,
  // which omits `content`, `heroImage`, and `populatedAuthors` when populated via Page relationship.
  // Only treat `post` as fully resolved if `content` is already present on the object.
  let resolvedPost: any =
    post && typeof post === 'object' && post.title && post.content ? post : null

  if (!resolvedPost) {
    try {
      const payload = await getResolvedPayload()
      const explicitId =
        typeof post === 'string' || typeof post === 'number'
          ? String(post)
          : post && typeof post === 'object' && post.id
            ? String(post.id)
            : null

      if (explicitId) {
        const fetched = await payload
          .findByID({
            collection: 'posts' as any,
            id: explicitId,
            depth: 2,
            draft,
            locale: locale as any,
            overrideAccess: true,
          })
          .catch(() => null)
        resolvedPost = fetched && (draft || !isDraftDocument(fetched)) ? fetched : null
      }

      if (!resolvedPost) {
        const publishedRes = await payload.find({
          collection: 'posts' as any,
          where: { _status: { equals: 'published' } },
          sort: '-publishedAt',
          limit: 1,
          depth: 2,
          locale: locale as any,
          overrideAccess: true,
        })
        resolvedPost = publishedRes.docs?.[0] || null
      }

      if (!resolvedPost && draft) {
        const anyRes = await payload.find({
          collection: 'posts' as any,
          sort: '-createdAt',
          limit: 1,
          depth: 2,
          draft: true,
          locale: locale as any,
          overrideAccess: true,
        })
        resolvedPost = anyRes.docs?.[0] || null
      }
    } catch {
      resolvedPost = post && typeof post === 'object' ? post : null
    }
  }

  if (!resolvedPost) {
    return (
      <div className="container py-12 text-center text-muted-foreground border border-dashed rounded-xl my-4">
        No post found to display.
      </div>
    )
  }

  return (
    <article className="w-full">
      <SinglePost
        post={resolvedPost}
        url={url}
        draft={Boolean(draft)}
        reviewsEnabled={showReviews !== false && reviewsEnabled !== false}
      />
      {showRelatedPosts !== false && (relatedPostsNode || <RelatedPosts docId={resolvedPost.id} />)}
    </article>
  )
}

export default SinglePostBlock
