import type { Payload } from 'payload'
import { isDraftDocument, withPublishedWhereIfDrafts } from '../utils/drafts'
import { isProductSellable } from '../../ecommerce/utils/sellable'

export interface ResolvePageTemplateOptions {
  payload: Payload
  collectionSlug: string
  slugValue: string
  locale?: string
  draft?: boolean
  reqUser?: any
}

export interface ResolvedPageTemplateResult {
  template: any
  document: any
}

const isDev = process.env.NODE_ENV === 'development'

/**
 * Resolves a page-template and corresponding source document for dynamic catch-all routing.
 *
 * Architecture:
 * 1. Checks `page-templates` collection for templates matching `collectionSlug`.
 * 2. Templates are evaluated with `isDefault: true` prioritized first.
 * 3. Uses `template.onSlug` (e.g. 'slug', 'title') or falls back to 'id'.
 * 4. Batch-queries the target collection to avoid N+1 queries.
 * 5. Returns `{ template, document }` ready for `RenderBlocks` injection.
 *
 * Performance: Templates are grouped by onSlug field, and a single query is made
 * per unique field to avoid N+1 database queries.
 */
export async function resolvePageTemplate({
  payload,
  collectionSlug,
  slugValue,
  locale,
  draft = false,
  reqUser,
}: ResolvePageTemplateOptions): Promise<ResolvedPageTemplateResult | null> {
  if (!collectionSlug || !slugValue) return null

  const normalizedCollection = collectionSlug.trim().toLowerCase()
  const decodedValue = decodeURIComponent(slugValue).trim()

  try {
    // 1. Find all templates for this collectionSlug in page-templates
    let templates: any[] = []
    try {
      const templatesRes = await payload.find({
        collection: 'page-templates' as any,
        where: withPublishedWhereIfDrafts(
          payload,
          'page-templates',
          {
            collectionSlug: {
              equals: normalizedCollection,
            },
          },
          draft,
        ),
        depth: 3, // Populate upload/relationship fields within Lexical blocks (e.g. fileAttachment.file)
        draft,
        overrideAccess: true,
        limit: 50,
        sort: '-isDefault', // Default template first
        ...(locale ? { locale: locale as any } : {}),
      })
      // Ensure the single default template is strictly first, followed by non-default templates sorted by creation date
      templates = (templatesRes.docs || [])
        .filter((template: any) => draft || !isDraftDocument(template))
        .sort((a: any, b: any) => {
          if (a.isDefault && !b.isDefault) return -1
          if (!a.isDefault && b.isDefault) return 1
          const dateA = new Date(a.createdAt || 0).getTime()
          const dateB = new Date(b.createdAt || 0).getTime()
          return dateA - dateB
        })
    } catch (err) {
      if (isDev) {
        console.warn(
          `[resolvePageTemplate] Failed to fetch templates for collection "${normalizedCollection}":`,
          err,
        )
      }
      templates = []
    }

    if (templates.length === 0) {
      if (isDev) {
        console.debug(
          `[resolvePageTemplate] No templates found for collection "${normalizedCollection}"`,
        )
      }
      return null
    }

    // 2. Collect unique onSlug fields from all templates
    const uniqueFields = new Set<string>()
    for (const template of templates) {
      const field =
        template.onSlug && String(template.onSlug).trim() ? String(template.onSlug).trim() : 'id'
      uniqueFields.add(field)
    }

    // 3. Batch query: fetch the document once per unique field (typically just 1-2 queries total)
    const documentsByField = new Map<string, any>()

    await Promise.all(
      Array.from(uniqueFields).map(async (field) => {
        try {
          const itemRes = await payload.find({
            collection: normalizedCollection as any,
            where: withPublishedWhereIfDrafts(
              payload,
              normalizedCollection,
              {
                [field]: {
                  equals: decodedValue,
                },
              },
              draft,
            ),
            limit: 1,
            depth: 3, // Fully populate variantTypes with their options
            draft,
            // Users collection restricts direct reads to owner/admin; allow template lookup for public /u/[id] routes
            // while selecting only non-PII routing fields.
            overrideAccess: draft || normalizedCollection === 'users',
            ...(normalizedCollection === 'users'
              ? {
                  select: {
                    id: true,
                    username: true,
                    name: true,
                    pageTemplate: true,
                  } as any,
                }
              : {}),
            ...(reqUser ? { user: reqUser } : {}),
            ...(locale ? { locale: locale as any } : {}),
          })

          const doc = itemRes.docs?.[0]
          const isUnpublishedDraft = !draft && isDraftDocument(doc)
          const isDisabledLiveProduct =
            normalizedCollection === 'products' && !draft && doc && !isProductSellable(doc)
          if (doc && !isUnpublishedDraft && !isDisabledLiveProduct) {
            documentsByField.set(field, doc)
          }
        } catch (err) {
          if (isDev) {
            console.warn(
              `[resolvePageTemplate] Query failed for ${normalizedCollection}.${field}="${decodedValue}":`,
              err,
            )
          }
          // Continue - this field simply won't match
        }
      }),
    )

    // 4. Match templates against fetched documents in priority order (default first)
    for (const template of templates) {
      const field =
        template.onSlug && String(template.onSlug).trim() ? String(template.onSlug).trim() : 'id'

      const doc = documentsByField.get(field)
      if (!doc) {
        // No document matched this template's field
        continue
      }

      // Document matched this template's field - verify template ownership
      const assignedRaw = (doc as any).pageTemplate || (doc as any).template
      const assignedTemplateId =
        assignedRaw && typeof assignedRaw === 'object'
          ? String(assignedRaw.id)
          : assignedRaw
            ? String(assignedRaw)
            : null

      if (template.isDefault) {
        // Default template: document must have no custom template OR explicitly use this one
        if (!assignedTemplateId || assignedTemplateId === String(template.id)) {
          return { template, document: doc }
        }
        // Document is assigned to a different custom template - skip
        continue
      } else {
        // Custom template: document MUST explicitly match this template's ID
        if (assignedTemplateId && assignedTemplateId === String(template.id)) {
          return { template, document: doc }
        }
        // Document does not use this custom template - skip
        continue
      }
    }

    if (isDev) {
      console.debug(
        `[resolvePageTemplate] No matching template found for ${normalizedCollection}/${slugValue}`,
      )
    }
    return null
  } catch (error) {
    console.error(
      `[resolvePageTemplate] Error resolving template for ${normalizedCollection}/${slugValue}:`,
      error,
    )
    return null
  }
}
