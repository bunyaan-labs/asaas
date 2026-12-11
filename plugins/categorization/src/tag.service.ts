import type { Payload } from 'payload'
import type { TagData, CreateTagInput } from './types'
import { sanitizeTag, tagToSlug } from './utils/tagSanitizer'

function requirePayload(payload: Payload | undefined, functionName: string): Payload {
  if (!payload) {
    throw new Error(
      `[payload-categorization] ${functionName}: A Payload instance is required. ` +
        `Pass your Payload instance as a parameter.`,
    )
  }
  return payload
}

export interface SearchTagsOptions {
  query?: string
  limit?: number
  payload: Payload
}

/**
 * Searches tags by query (matching tag, label, or slug) or returns recent tags if query is empty.
 */
export async function searchTags({
  query,
  limit = 10,
  payload,
}: SearchTagsOptions): Promise<TagData[]> {
  requirePayload(payload, 'searchTags')

  const sanitized = query ? sanitizeTag(query) : ''

  if (!sanitized) {
    const res = await payload.find({
      collection: 'tags' as any,
      limit,
      sort: '-updatedAt',
    })
    return (res.docs || []) as unknown as TagData[]
  }

  const querySlug = tagToSlug(sanitized)

  const res = await payload.find({
    collection: 'tags' as any,
    where: {
      or: [
        {
          tag: {
            like: sanitized,
          },
        },
        {
          label: {
            like: sanitized,
          },
        },
        {
          slug: {
            like: querySlug,
          },
        },
      ],
    },
    limit,
    sort: '-usageCount',
  })

  return (res.docs || []) as unknown as TagData[]
}

/**
 * Creates a new tag or returns the existing matching tag (case-insensitive deduplication).
 */
export async function createTag(
  input: CreateTagInput,
  payload: Payload,
): Promise<TagData> {
  requirePayload(payload, 'createTag')

  const sanitized = sanitizeTag(input.tag)
  if (!sanitized) {
    throw new Error('Tag text cannot be empty after sanitization.')
  }

  const slug = tagToSlug(sanitized)

  // Deduplicate: check if a tag with this exact slug or tag already exists
  const existing = await payload.find({
    collection: 'tags' as any,
    where: {
      or: [
        { slug: { equals: slug } },
        { tag: { equals: sanitized } },
      ],
    },
    limit: 1,
  })

  if (existing.docs && existing.docs.length > 0) {
    return existing.docs[0] as unknown as TagData
  }

  const newDoc = await payload.create({
    collection: 'tags' as any,
    data: {
      tag: sanitized,
      label: input.label ? sanitizeTag(input.label) : sanitized,
      slug,
      color: input.color || null,
      description: input.description || null,
      usageCount: 1,
    },
  })

  return newDoc as unknown as TagData
}

/**
 * Retrieves a tag by ID.
 */
export async function getTagById(
  id: string,
  payload: Payload,
): Promise<TagData | null> {
  requirePayload(payload, 'getTagById')

  try {
    const doc = await payload.findByID({
      collection: 'tags' as any,
      id,
    })
    return (doc as unknown as TagData) || null
  } catch {
    return null
  }
}

/**
 * Retrieves a tag by slug.
 */
export async function getTagBySlug(
  slug: string,
  payload: Payload,
): Promise<TagData | null> {
  requirePayload(payload, 'getTagBySlug')

  const res = await payload.find({
    collection: 'tags' as any,
    where: {
      slug: { equals: slug.toLowerCase().trim() },
    },
    limit: 1,
  })

  return (res.docs[0] as unknown as TagData) || null
}
