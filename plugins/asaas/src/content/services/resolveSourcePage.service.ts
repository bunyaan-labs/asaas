import type { Payload } from 'payload'
import { isDraftDocument, withPublishedWhereIfDrafts } from '../utils/drafts'

export interface ResolveSourcePageOptions {
  payload: Payload
  collection: string
  assignedPage?: any
  locale?: string
  draft?: boolean
}

/**
 * Resolves the Page layout template for a given collection document.
 * Checks page-templates first, then legacy pages collection for backwards compatibility.
 */
export async function resolveSourcePage({
  payload,
  collection,
  assignedPage,
  locale,
  draft = false,
}: ResolveSourcePageOptions): Promise<any | null> {
  try {
    const normalizedCollection = collection.toLowerCase()

    // 1. If document has an explicitly assigned page-template or legacy page
    if (assignedPage) {
      if (
        typeof assignedPage === 'object' &&
        assignedPage.layout &&
        (draft || !isDraftDocument(assignedPage))
      ) {
        return assignedPage
      }
      const pageId =
        typeof assignedPage === 'string' || typeof assignedPage === 'number'
          ? String(assignedPage)
          : assignedPage && typeof assignedPage === 'object' && assignedPage.id
            ? String(assignedPage.id)
            : null

      if (pageId) {
        // Check page-templates first
        try {
          const foundTemplate = await payload.findByID({
            collection: 'page-templates' as any,
            id: pageId,
            depth: 3,
            draft,
            overrideAccess: true,
            ...(locale ? { locale: locale as any } : {}),
          })
          if (foundTemplate && (draft || !isDraftDocument(foundTemplate))) {
            return foundTemplate
          }
        } catch {
          // ignore lookup error
        }

        // Fallback to legacy pages collection
        try {
          const found = await payload.findByID({
            collection: 'pages',
            id: pageId,
            depth: 3,
            draft,
            overrideAccess: true,
            ...(locale ? { locale: locale as any } : {}),
          })
          if (found && (draft || !isDraftDocument(found))) {
            return found
          }
        } catch {
          // ignore lookup error
        }
      }
    }

    // 2. Fallback to default page-template for this collection (Modern Page Templates Architecture)
    try {
      const templateRes = await payload.find({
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
        limit: 1,
        sort: '-isDefault',
        depth: 3, // Populate upload/relationship fields within Lexical blocks (e.g. fileAttachment.file)
        draft,
        overrideAccess: true,
        ...(locale ? { locale: locale as any } : {}),
      })

      const matchedTemplate = templateRes.docs?.[0]
      if (matchedTemplate && (draft || !isDraftDocument(matchedTemplate))) {
        return matchedTemplate
      }
    } catch {
      // page-templates might not exist yet
    }

    return null
  } catch (error) {
    console.error('Error in resolveSourcePage:', error)
    return null
  }
}
