import React from 'react'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import {
  UserReviewsClient,
  type UserReviewItem,
} from '@/accounts/components/account/UserReviews.client'
import { getPageUrls } from '@/core/services/pageUrls.service'
import { getRequestLocale } from '@/core'
import { accountBlockLocales } from '../locales'

export interface ReviewsListBlockProps {
  id?: string
  blockType?: 'reviewsList'
  title?: string | null
  subtitle?: string | null
  showStats?: boolean | null
  showTargetLinks?: boolean | null
  allowDelete?: boolean | null
}

function getLocalizedTitle(titleField: unknown, locale: string): string | null {
  if (typeof titleField === 'string' && titleField.trim()) return titleField.trim()
  if (titleField && typeof titleField === 'object') {
    const record = titleField as Record<string, unknown>
    const candidate = record[locale] ?? record.en ?? record.ar ?? Object.values(record)[0]
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
  }
  return null
}

export const ReviewsListBlock: React.FC<ReviewsListBlockProps> = async (props) => {
  const {
    title,
    subtitle,
    showStats = true,
    showTargetLinks = true,
    allowDelete = true,
  } = props

  const payload = await getPayload({ config })
  const headersList = await headers()
  const session = await getServerSession(payload, headersList)
  const pageUrls = await getPageUrls()
  const signInUrl = pageUrls.signIn
  const locale = await getRequestLocale()
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'

  if (!session?.user) {
    return (
      <div className="container py-16 text-center">
        <p>
          {accountBlockLocales.signInRequired[loc]}{' '}
          <a href={signInUrl} className="text-primary underline">
            {accountBlockLocales.signInLink[loc]}
          </a>{' '}
          {accountBlockLocales.toViewReviews[loc]}
        </p>
      </div>
    )
  }

  const reviewsSlug =
    ((payload.config as any)?.custom?.socialPlugin?.collectionSlugs?.reviews as string | undefined) ||
    'social-reviews'

  let rawReviews: any[] = []
  try {
    const res = await payload.find({
      collection: reviewsSlug as any,
      where: {
        user: { equals: session.user.id },
      },
      sort: '-createdAt',
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    rawReviews = Array.isArray(res.docs) ? res.docs : []
  } catch {
    rawReviews = []
  }

  const basePathsByCollection: Record<string, string> = {
    posts: pageUrls.posts,
    products: pageUrls.products,
    services: pageUrls.services,
  }

  const items: UserReviewItem[] = await Promise.all(
    rawReviews.map(async (doc) => {
      const targetCollection = String(doc.targetCollection || '')
      const targetDocId = String(doc.targetDoc || '')
      let targetTitle: string | null = null
      let targetUrl: string | null = null

      if (showTargetLinks !== false && targetCollection && targetDocId) {
        try {
          const targetDoc = await payload.findByID({
            collection: targetCollection as any,
            id: targetDocId,
            depth: 0,
            locale: loc as any,
            overrideAccess: true,
          })
          if (targetDoc) {
            targetTitle =
              getLocalizedTitle((targetDoc as any).title, loc) ||
              getLocalizedTitle((targetDoc as any).name, loc) ||
              targetDocId
            const targetSlug = (targetDoc as any).slug
              ? String((targetDoc as any).slug)
              : targetDocId
            const base = basePathsByCollection[targetCollection] || `/${targetCollection}`
            targetUrl = `${base}/${encodeURIComponent(targetSlug)}`
          }
        } catch {
          // Target document may have been removed or belongs to a non-public collection
        }
      }

      return {
        id: String(doc.id),
        title: doc.title ?? null,
        body: doc.body ?? null,
        score: typeof doc.score === 'number' ? doc.score : null,
        status: doc.status ?? null,
        repliesCount: typeof doc.repliesCount === 'number' ? doc.repliesCount : 0,
        targetCollection,
        targetDoc: targetDocId,
        targetTitle,
        targetUrl,
        createdAt: doc.createdAt ?? null,
      }
    }),
  )

  return (
    <UserReviewsClient
      initialReviews={items}
      title={title}
      subtitle={subtitle}
      showStats={showStats !== false}
      showTargetLinks={showTargetLinks !== false}
      allowDelete={allowDelete !== false}
    />
  )
}

export default ReviewsListBlock
