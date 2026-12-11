'use server'

import { extractCategoryIds, verifyUnsubscribeToken } from '../../utils/newsletter'

export interface UnsubscribeFromNewsletterInput {
  q: string
  email: string
  newsletterId: string
  /** Category IDs to unsubscribe from. Ignored when `unsubscribeAll` is true. */
  categoryIds?: string[]
  /** When true, unsubscribes from all newsletters completely. */
  unsubscribeAll?: boolean
}

export interface UnsubscribeActionResult {
  success: boolean
  status:
    | 'unsubscribed_all'
    | 'unsubscribed_categories'
    | 'invalid_params'
    | 'not_found'
    | 'invalid_token'
    | 'error'
  remainingCategoryIds?: string[]
  message: string
}

export async function unsubscribeFromNewsletter(
  input: UnsubscribeFromNewsletterInput,
): Promise<UnsubscribeActionResult> {
  const { q, email, newsletterId, categoryIds = [], unsubscribeAll = false } = input || ({} as any)

  if (!q || !email || !newsletterId) {
    return {
      success: false,
      status: 'invalid_params',
      message: 'Missing required parameters.',
    }
  }

  const trimmedEmail = email.trim()
  const normalizedEmail = trimmedEmail.toLowerCase()

  try {
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    const payload = await getPayload({ config })

    const subscribers = await payload.find({
      collection: 'subscribers',
      where: {
        or: [{ email: { equals: normalizedEmail } }, { email: { equals: trimmedEmail } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    if (!subscribers.docs.length) {
      return {
        success: false,
        status: 'not_found',
        message: 'Subscriber not found or already unsubscribed.',
      }
    }

    const subscriber = subscribers.docs[0] as any

    if (!verifyUnsubscribeToken(q, subscriber.id, subscriber.email, newsletterId)) {
      return {
        success: false,
        status: 'invalid_token',
        message: 'Security verification failed.',
      }
    }

    const existingCategoryIds = extractCategoryIds(subscriber.categories)

    if (unsubscribeAll || (existingCategoryIds.length === 0 && categoryIds.length === 0)) {
      await payload.update({
        collection: 'subscribers',
        id: subscriber.id,
        data: {
          status: 'unsubscribed',
          categories: [],
        },
        overrideAccess: true,
      })

      return {
        success: true,
        status: 'unsubscribed_all',
        remainingCategoryIds: [],
        message: 'You have been unsubscribed from all newsletters.',
      }
    }

    if (categoryIds.length === 0) {
      return {
        success: false,
        status: 'invalid_params',
        message: 'Please select at least one category to unsubscribe from.',
      }
    }

    const removeSet = new Set(categoryIds.map((id) => String(id)))
    const remainingCategoryIds = existingCategoryIds.filter((id) => !removeSet.has(id))

    if (remainingCategoryIds.length === 0) {
      await payload.update({
        collection: 'subscribers',
        id: subscriber.id,
        data: {
          status: 'unsubscribed',
          categories: [],
        },
        overrideAccess: true,
      })

      return {
        success: true,
        status: 'unsubscribed_all',
        remainingCategoryIds: [],
        message: 'You have been unsubscribed from all remaining newsletter categories.',
      }
    }

    await payload.update({
      collection: 'subscribers',
      id: subscriber.id,
      data: {
        categories: remainingCategoryIds,
      },
      overrideAccess: true,
    })

    return {
      success: true,
      status: 'unsubscribed_categories',
      remainingCategoryIds,
      message: 'Your subscription preferences have been updated.',
    }
  } catch (error) {
    console.error('Error processing newsletter unsubscribe:', error)
    return {
      success: false,
      status: 'error',
      message: 'An error occurred while processing your request. Please try again later.',
    }
  }
}
