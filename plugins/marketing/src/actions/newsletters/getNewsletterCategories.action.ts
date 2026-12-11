'use server'

import type { NewsletterCategoryOption } from '../../types'
import { fetchNewsletterCategories } from '../../utils/newsletter'

/**
 * Fetches all currently existing newsletter categories (children of root `'newsletter'`).
 * Returns an empty array if categorization is disabled or no categories have been created.
 */
export async function getNewsletterCategories(): Promise<NewsletterCategoryOption[]> {
  try {
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    const payload = await getPayload({ config })

    return await fetchNewsletterCategories(payload)
  } catch (error) {
    console.error('Error loading newsletter categories:', error)
    return []
  }
}
