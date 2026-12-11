import React from 'react'
import { getPayload } from 'payload'
import { getRequestLocale } from '@/core'
import { FeaturedPostBlockClient, type FeaturedPostSummary } from './FeaturedPostBlockClient'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export interface FeaturedPostBlockProps {
  id?: string
  blockId?: string
  pageId?: string | number
  blockType?: 'featuredPost'
  alternateBgColor?: boolean | null
  badge?: string | null
  sectionTitle?: string | null
  image?: {
    image?: any
    fit?: 'cover' | 'contain' | 'fill' | null
  } | any
  post?: any
  ctaLabel?: string | null
  locale?: string
}

function isUnpopulatedMediaId(val: unknown): val is string | number {
  if (typeof val === 'number' && Number.isFinite(val)) return true
  if (typeof val !== 'string') return false
  const trimmed = val.trim()
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith('/') &&
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('data:')
  )
}

function extractLexicalText(node: any): string {
  if (!node || typeof node !== 'object') return ''
  if (typeof node.text === 'string') return node.text
  if (Array.isArray(node.children)) {
    return node.children.map(extractLexicalText).filter(Boolean).join(' ')
  }
  if (node.root) return extractLexicalText(node.root)
  return ''
}

function serializePost(doc: any): FeaturedPostSummary | null {
  if (!doc || typeof doc !== 'object' || !doc.slug) return null
  const excerpt =
    (typeof doc.meta?.description === 'string' && doc.meta.description.trim()) ||
    extractLexicalText(doc.content).slice(0, 220)

  return {
    id: String(doc.id || ''),
    slug: String(doc.slug),
    title: typeof doc.title === 'string' ? doc.title : '',
    excerpt: excerpt || null,
    heroImage: doc.heroImage && typeof doc.heroImage === 'object' ? doc.heroImage : null,
    publishedAt: typeof doc.publishedAt === 'string' ? doc.publishedAt : null,
    readingTime: typeof doc.readingTime === 'string' ? doc.readingTime : null,
    categories: Array.isArray(doc.categories)
      ? doc.categories
          .filter((c: any) => c && typeof c === 'object')
          .map((c: any) => ({ id: String(c.id || ''), title: c.title ?? null }))
      : null,
    authors: Array.isArray(doc.populatedAuthors)
      ? doc.populatedAuthors
          .filter((a: any) => a && typeof a === 'object')
          .map((a: any) => ({ name: a.name ?? null }))
      : null,
  }
}

export const FeaturedPostBlock: React.FC<FeaturedPostBlockProps> = async (props) => {
  const { post, image: propImage, locale: propLocale, ...rest } = props
  const locale = propLocale || (await getRequestLocale())

  let resolvedImage = propImage ?? null
  const isImageGroup = Boolean(
    resolvedImage &&
      typeof resolvedImage === 'object' &&
      'image' in resolvedImage &&
      !('url' in resolvedImage || 'filename' in resolvedImage || 'id' in resolvedImage),
  )
  const rawBlockMedia = isImageGroup ? resolvedImage.image : resolvedImage

  let payloadInstance: Awaited<ReturnType<typeof getResolvedPayload>> | null = null
  const getPayloadClient = async () => {
    if (!payloadInstance) {
      payloadInstance = await getResolvedPayload()
    }
    return payloadInstance
  }

  if (isUnpopulatedMediaId(rawBlockMedia)) {
    try {
      const payload = await getPayloadClient()
      const mediaDoc = await payload
        .findByID({
          collection: 'page-media' as any,
          id: String(rawBlockMedia).trim(),
          depth: 0,
          overrideAccess: false,
        })
        .catch(() => null)
      if (mediaDoc) {
        resolvedImage = isImageGroup ? { ...resolvedImage, image: mediaDoc } : mediaDoc
      }
    } catch {
      // Allow fallback to post heroImage if block media lookup fails
    }
  }

  let resolvedDoc: any = post && typeof post === 'object' && post.slug ? post : null

  if (!resolvedDoc) {
    try {
      const payload = await getPayloadClient()
      const explicitId =
        typeof post === 'string' || typeof post === 'number'
          ? String(post)
          : post && typeof post === 'object' && post.id
            ? String(post.id)
            : null

      if (explicitId) {
        resolvedDoc = await payload
          .findByID({
            collection: 'posts' as any,
            id: explicitId,
            depth: 1,
            locale: locale as any,
            overrideAccess: false,
          })
          .catch(() => null)
      }

      if (!resolvedDoc) {
        const res = await payload.find({
          collection: 'posts' as any,
          where: { _status: { equals: 'published' } },
          sort: '-publishedAt',
          limit: 1,
          depth: 1,
          locale: locale as any,
          overrideAccess: false,
        })
        resolvedDoc = res.docs?.[0] || null
      }
    } catch {
      resolvedDoc = null
    }
  }

  return (
    <FeaturedPostBlockClient
      {...rest}
      image={resolvedImage}
      locale={locale}
      post={serializePost(resolvedDoc)}
    />
  )
}

export default FeaturedPostBlock
