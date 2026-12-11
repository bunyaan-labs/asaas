import crypto from 'crypto'
import type { Payload } from 'payload'
import { getCategoriesByRootSlug } from '@bunyaan/payload-categorization'
import { getMarketingConfig } from './config'
import type { NewsletterCategoryOption } from '../types'

export const NEWSLETTER_ROOT_SLUG = 'newsletter'

function getUnsubscribeSecret(): string {
  return process.env.NEWSLETTER_SECRET || process.env.PAYLOAD_SECRET || 'newsletter_secret'
}

/**
 * Normalizes a relationship array or scalar of IDs/populated docs into unique string IDs.
 */
export function extractCategoryIds(raw: unknown): string[] {
  if (!raw) return []
  const list = Array.isArray(raw) ? raw : [raw]
  const seen = new Set<string>()
  const ids: string[] = []

  for (const item of list) {
    let idStr = ''
    if (typeof item === 'string' || typeof item === 'number') {
      idStr = String(item).trim()
    } else if (item && typeof item === 'object' && 'id' in item && (item as any).id != null) {
      idStr = String((item as any).id).trim()
    }
    if (idStr && !seen.has(idStr)) {
      seen.add(idStr)
      ids.push(idStr)
    }
  }

  return ids
}

export function generateUnsubscribeToken(
  subscriberId: string | number,
  email: string,
  newsletterId: string | number,
): string {
  return crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(`${String(subscriberId)}:${email}:${String(newsletterId)}`)
    .digest('hex')
}

export function verifyUnsubscribeToken(
  token: string,
  subscriberId: string | number,
  email: string,
  newsletterId: string | number,
): boolean {
  if (!token) return false
  const expected = generateUnsubscribeToken(subscriberId, email, newsletterId)
  const bufExpected = Buffer.from(expected)
  const bufToken = Buffer.from(token)
  return bufExpected.length === bufToken.length && crypto.timingSafeEqual(bufExpected, bufToken)
}

function resolveCategoryTitle(cat: any): string {
  if (typeof cat?.title === 'string' && cat.title.trim()) return cat.title.trim()
  if (cat?.title && typeof cat.title === 'object') {
    const first =
      cat.title.en ||
      cat.title.ar ||
      Object.values(cat.title).find((v): v is string => typeof v === 'string' && v.trim().length > 0)
    if (first) return first.trim()
  }
  return String(cat?.slug || cat?.id || '')
}

/**
 * Fetches all currently existing child categories under the `newsletter` root category.
 * Returns an empty array when categorization is disabled or no newsletter categories exist.
 */
export async function fetchNewsletterCategories(
  payload: Payload,
): Promise<NewsletterCategoryOption[]> {
  const marketingConfig = getMarketingConfig(payload)
  if (marketingConfig.options.enableCategories === false) {
    return []
  }
  if (!(payload.collections as Record<string, unknown>)?.categories) {
    return []
  }

  try {
    const result = await getCategoriesByRootSlug(
      NEWSLETTER_ROOT_SLUG,
      { depth: 0, includeRoot: false, paginate: false },
      payload,
    )
    const docs = Array.isArray(result) ? result : (result?.docs ?? [])
    return docs.map((cat: any) => ({
      id: String(cat.id),
      title: resolveCategoryTitle(cat),
      slug: String(cat.slug || ''),
      color: cat.color || null,
    }))
  } catch {
    return []
  }
}

/**
 * Resolves a list of category IDs or slugs into verified existing category IDs.
 */
export async function resolveNewsletterCategoryIds(
  payload: Payload,
  rawCategories: unknown,
): Promise<string[]> {
  const rawValues = extractCategoryIds(rawCategories)
  if (rawValues.length === 0) return []

  const marketingConfig = getMarketingConfig(payload)
  if (marketingConfig.options.enableCategories === false) {
    return []
  }
  if (!(payload.collections as Record<string, unknown>)?.categories) {
    return []
  }

  const newsletterCategories = await fetchNewsletterCategories(payload)
  const matchedIds = new Set<string>()
  const unmatched: string[] = []

  for (const val of rawValues) {
    const lower = val.toLowerCase()
    const match = newsletterCategories.find(
      (cat) => cat.id === val || cat.slug.toLowerCase() === lower,
    )
    if (match) {
      matchedIds.add(match.id)
    } else {
      unmatched.push(val)
    }
  }

  if (unmatched.length > 0) {
    // Allow matching valid category IDs or slugs that might not yet have rootSlug indexed
    const objectIdLike = unmatched.filter((v) => /^[0-9a-fA-F]{24}$/.test(v))
    const slugCandidates = unmatched.filter((v) => !/^[0-9a-fA-F]{24}$/.test(v))

    const orClauses: any[] = []
    if (objectIdLike.length > 0) orClauses.push({ id: { in: objectIdLike } })
    if (slugCandidates.length > 0) orClauses.push({ slug: { in: slugCandidates } })

    if (orClauses.length > 0) {
      try {
        const res = await payload.find({
          collection: 'categories' as any,
          where: { or: orClauses },
          limit: unmatched.length,
          depth: 0,
          overrideAccess: true,
        })
        for (const doc of res.docs || []) {
          matchedIds.add(String((doc as any).id))
        }
      } catch {
        // Ignore invalid ID cast errors
      }
    }
  }

  return Array.from(matchedIds)
}
