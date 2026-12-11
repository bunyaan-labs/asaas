import type { CollectionAfterDeleteHook, Config, Plugin } from 'payload'
import { DeletionLogs } from '@/analytics/collections/DeletionLogs'

const SYSTEM_COLLECTION_SLUGS = new Set([
  'deletion-logs',
  'payload-preferences',
  'payload-migrations',
  'payload-locked-documents',
  'user-activity-logs',
  'homepage-analytics',
])

export interface CollectionActivityPluginOptions {
  /**
   * Toggle the collection activity deletion logger.
   * @default true
   */
  enabled?: boolean

  /**
   * Explicit list of collection slugs to monitor. If omitted, all non-system collections are monitored.
   */
  includeCollections?: string[]

  /**
   * Collection slugs to exclude from deletion tracking.
   */
  excludeCollections?: string[]

  /**
   * Custom title extractor for deleted documents.
   */
  customTitle?: (doc: any, id: string | number, collectionSlug: string) => string | null | undefined
}

export const createTrackDeletionHook = (
  options: CollectionActivityPluginOptions = {},
): CollectionAfterDeleteHook => {
  const excludedSlugs = new Set([
    ...Array.from(SYSTEM_COLLECTION_SLUGS),
    ...(options.excludeCollections || []),
  ])

  return async ({ collection, doc, id, req }) => {
    try {
      if (excludedSlugs.has(collection.slug)) {
        return
      }

      if (
        options.includeCollections &&
        options.includeCollections.length > 0 &&
        !options.includeCollections.includes(collection.slug)
      ) {
        return
      }

      let title: string | null | undefined
      if (options.customTitle) {
        title = options.customTitle(doc, id, collection.slug)
      }

      if (!title) {
        title =
          (doc && typeof doc === 'object' && ('title' in doc || 'name' in doc || 'email' in doc)
            ? (doc as any).title || (doc as any).name || (doc as any).email
            : null) || String(id)
      }

      await req.payload.create({
        collection: 'deletion-logs' as any,
        data: {
          collectionSlug: collection.slug,
          documentId: String(id),
          documentTitle: typeof title === 'string' ? title : String(id),
          deletedAt: new Date().toISOString(),
          deletedBy: req.user?.id || null,
        } as any,
        depth: 0,
        overrideAccess: true,
        req,
      })
    } catch (err) {
      req.payload.logger.warn(`Failed to log deletion for ${collection.slug} (${id}): ${err}`)
    }
  }
}

export const trackDeletionHook: CollectionAfterDeleteHook = createTrackDeletionHook()

/**
 * Factory to create collection activity deletion audit plugin with custom options.
 */
export const createCollectionActivityPlugin = (
  options: CollectionActivityPluginOptions = {},
): Plugin => {
  return (incomingConfig: Config): Config => {
    if (options.enabled === false) return incomingConfig

    const hook = createTrackDeletionHook(options)
    const excludedSlugs = new Set([
      ...Array.from(SYSTEM_COLLECTION_SLUGS),
      ...(options.excludeCollections || []),
    ])

    const collections = (incomingConfig.collections || []).map((col) => {
      if (excludedSlugs.has(col.slug)) {
        return col
      }

      if (
        options.includeCollections &&
        options.includeCollections.length > 0 &&
        !options.includeCollections.includes(col.slug)
      ) {
        return col
      }

      const existingAfterDelete = col.hooks?.afterDelete || []

      return {
        ...col,
        hooks: {
          ...col.hooks,
          afterDelete: [...existingAfterDelete, hook],
        },
      }
    })

    const hasDeletionLogs = collections.some((c) => c.slug === DeletionLogs.slug)

    return {
      ...incomingConfig,
      collections: hasDeletionLogs ? collections : [...collections, DeletionLogs],
    }
  }
}

/**
 * Polymorphic collectionActivityPlugin.
 * Can be called with options: `collectionActivityPlugin(options)`
 * or directly with a Payload config: `collectionActivityPlugin(config)`.
 */
export const collectionActivityPlugin: {
  (options?: CollectionActivityPluginOptions): Plugin
  (incomingConfig: Config): Config
} = ((arg?: any) => {
  if (arg && (arg.collections || arg.admin || arg.db || arg.serverURL)) {
    return createCollectionActivityPlugin()(arg)
  }
  return createCollectionActivityPlugin(arg)
}) as any

export default collectionActivityPlugin
