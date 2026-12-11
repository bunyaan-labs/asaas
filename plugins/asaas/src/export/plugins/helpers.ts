import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import type { SocialCollectionOptions } from '@bunyaan/payload-social'
import type { BeforeSync } from '@payloadcms/plugin-search/types'
import { extractKeywords } from 'payload-plugin-related-items'
import { asaasBeforeSyncWithSearch } from '@/search/asaas-beforeSync'
import { dispatchEvent } from '@bunyaan/payload-realtime'
import { GamificationEngine } from '@bunyaan/payload-gamifications'

// ── S3 Storage Helpers ──────────────────────────────────────────────────────

const s3PublicUrl = (process.env.NEXT_PUBLIC_S3_URL || process.env.S3_PUBLIC_URL || '')
  .trim()
  .replace(/\/$/, '')

/**
 * Resolves the public URL for an S3-stored media file.
 */
export const getS3FileURL = (
  collectionSlug: string,
  args: { filename: string; prefix?: string },
): string => {
  if (s3PublicUrl) {
    const cleanPrefix = args.prefix ? args.prefix.replace(/^\//, '').replace(/\/$/, '') + '/' : ''
    return `${s3PublicUrl}/${cleanPrefix}${args.filename}`
  }
  return `/api/${collectionSlug}/file/${args.filename}`
}

export interface S3CollectionOptions {
  prefix?: string
  disableLocalStorage?: boolean
  generateFileURL?: (args: { filename: string; prefix?: string }) => string
}

/**
 * Generates standard S3 storage settings for a Payload upload collection.
 */
export const createS3CollectionConfig = (
  collectionSlug: string,
  options: S3CollectionOptions = {},
) => ({
  prefix:
    options.prefix ??
    (process.env.NODE_ENV === 'development' ? `dev/${collectionSlug}/` : `${collectionSlug}/`),
  disableLocalStorage: options.disableLocalStorage ?? true,
  generateFileURL: options.generateFileURL ?? ((args: any) => getS3FileURL(collectionSlug, args)),
})

// ── Social Engine Helpers ───────────────────────────────────────────────────

/**
 * Type-safe builder for configuring Asaas Social features on a collection.
 * Supports likes, dislikes, favourites, ratings, reviews, replies, and shares.
 *
 * Example:
 * ```ts
 * defineSocialCollection({
 *   likes: true,
 *   ratings: true,
 *   reviews: true,
 *   replies: ['admin', 'editor'],
 *   shares: 'public',
 * })
 * ```
 */
export function defineSocialCollection(options: SocialCollectionOptions): SocialCollectionOptions {
  return {
    likes: true,
    dislikes: false,
    favourites: true,
    ratings: true,
    reviews: true,
    replies: ['admin', 'editor'],
    readReviews: 'public',
    allowMultipleReviews: false,
    shares: 'public',
    ...options,
  }
}

// ── Related Items Helpers ───────────────────────────────────────────────────

export interface RelatedItemsCollectionConfig {
  fields: { name: string; weight: number }[]
  recency?: { field: string; halfLifeDays: number }
}

/**
 * Type-safe builder for configuring related items on a collection.
 *
 * Example:
 * ```ts
 * defineRelatedItemsCollection({
 *   fields: [
 *     { name: 'title', weight: 2 },
 *     { name: 'description', weight: 1 },
 *   ],
 *   recency: { field: 'createdAt', halfLifeDays: 60 },
 * })
 * ```
 */
export function defineRelatedItemsCollection(
  config: RelatedItemsCollectionConfig,
): RelatedItemsCollectionConfig {
  return config
}

// ── Search Sync Helpers ─────────────────────────────────────────────────────

function extractLexicalText(node: any): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (node.text) return node.text
  if (Array.isArray(node.children)) {
    return node.children.map(extractLexicalText).join(' ')
  }
  if (node.root) {
    return extractLexicalText(node.root)
  }
  return ''
}

export interface SearchSyncOptions {
  /**
   * Additional field names on the document to include in search keyword indexing.
   */
  extraFields?: string[]

  /**
   * Custom function to extract searchable content string.
   */
  getContent?: (doc: any) => string
}

/**
 * Creates a standard `beforeSync` search indexer for custom collections.
 * Automatically extracts document title, description, rich text content, category titles,
 * and optional extra fields into searchable keywords.
 */
export function createSearchBeforeSync(options: SearchSyncOptions = {}): BeforeSync {
  return async (args) => {
    const doc = await asaasBeforeSyncWithSearch(args)
    const originalDoc = args.originalDoc || {}

    const contentText = options.getContent
      ? options.getContent(originalDoc)
      : extractLexicalText(originalDoc.content)

    const extractLayoutText = (val: any): string => {
      if (!val) return ''
      if (typeof val === 'string') return val
      if (typeof val === 'number') return String(val)
      if (Array.isArray(val)) return val.map(extractLayoutText).filter(Boolean).join(' ')
      if (typeof val === 'object') {
        if (val.text && typeof val.text === 'string') return val.text
        if (val.children && Array.isArray(val.children)) return val.children.map(extractLayoutText).filter(Boolean).join(' ')
        if (val.root) return extractLayoutText(val.root)
        const ignoredKeys = new Set([
          'id', '_id', 'blockType', 'blockName', '_status', 'createdAt', 'updatedAt',
          'relationTo', 'format', 'version', 'mode', 'direction', 'type', 'style',
        ])
        return Object.entries(val)
          .filter(([k]) => !ignoredKeys.has(k))
          .map(([, v]) => extractLayoutText(v))
          .filter(Boolean)
          .join(' ')
      }
      return ''
    }

    const layoutText = extractLayoutText(originalDoc.layout)
    const layoutArText = extractLayoutText(originalDoc.layoutAr)

    const categoryTitles = Array.isArray(originalDoc.categories)
      ? originalDoc.categories
          .map((cat: any) => (typeof cat === 'object' ? cat.title : ''))
          .filter(Boolean)
          .join(' ')
      : ''

    const extraFieldValues = (options.extraFields || [])
      .map((field) => {
        const val = originalDoc[field]
        return typeof val === 'string' ? val : ''
      })
      .filter(Boolean)
      .join(' ')

    const fullText = [
      extractLayoutText(originalDoc.title),
      originalDoc.name,
      extractLayoutText(originalDoc.meta?.description),
      originalDoc.shortDescription,
      contentText,
      layoutText,
      layoutArText,
      categoryTitles,
      extraFieldValues,
    ]
      .filter(Boolean)
      .join(' ')

    return {
      ...doc,
      content: fullText,
      keywords: extractKeywords(fullText),
    }
  }
}

// ── Realtime Notification Hook Helper ───────────────────────────────────────

export interface NotificationHookOptions {
  event: string
  getRecipient?: (doc: any, req: any) => string | string[] | undefined
  getData?: (doc: any, req: any) => Record<string, any>
  filter?: (args: { doc: any; previousDoc?: any; operation: string; req: any }) => boolean
}

/**
 * Creates a collection afterChange hook that dispatches notifications through
 * the Asaas realtime notifications engine.
 */
export function createNotificationHook(
  options: NotificationHookOptions,
): CollectionAfterChangeHook {
  return async ({ doc, previousDoc, operation, req }) => {
    try {
      if (options.filter && !options.filter({ doc, previousDoc, operation, req })) {
        return doc
      }

      const data = options.getData ? options.getData(doc, req) : doc
      const recipient = options.getRecipient ? options.getRecipient(doc, req) : undefined

      dispatchEvent(req.payload, {
        event: options.event,
        data,
        recipient: recipient ? (Array.isArray(recipient) ? recipient : [recipient]) : undefined,
      } as any)
    } catch (err) {
      req.payload.logger.warn(`Failed to dispatch notification for event ${options.event}: ${err}`)
    }
    return doc
  }
}

// ── Gamification Hook Helper ────────────────────────────────────────────────

export interface GamificationHookOptions {
  activityKey: string
  getUserId: (doc: any, req: any) => string | undefined
  getData?: (doc: any, req: any) => Record<string, any>
  filter?: (args: { doc: any; previousDoc?: any; operation: string; req: any }) => boolean
}

/**
 * Creates a collection afterChange hook that registers user gamification activity.
 */
export function createGamificationHook(
  options: GamificationHookOptions,
): CollectionAfterChangeHook {
  return async ({ doc, previousDoc, operation, req }) => {
    try {
      if (options.filter && !options.filter({ doc, previousDoc, operation, req })) {
        return doc
      }

      const userId = options.getUserId(doc, req)
      if (!userId) return doc

      const payload = options.getData ? options.getData(doc, req) : {}

      await GamificationEngine.registerEvent({
        userId,
        activityKey: options.activityKey as any,
        value: 1,
        metadata: payload,
        payload: req.payload,
      })
    } catch (err) {
      req.payload.logger.warn(
        `Failed to dispatch gamification activity ${options.activityKey}: ${err}`,
      )
    }
    return doc
  }
}
