'use server'

import { rateLimit } from '../../utils/rateLimit'
import { sanitizePlainText } from '../../utils/sanitize'
import { extractCategoryIds, resolveNewsletterCategoryIds } from '../../utils/newsletter'

const MAX_CATEGORIES_PER_REQUEST = 50

export interface SubscribeToNewsletterInput {
  email: string
  name?: string
  categories?: string[]
}

export type SubscribeResult = {
  success: boolean
  status?: 'success' | 'updated' | 'already_subscribed' | 'error'
  alreadySubscribed?: boolean
  message: string
}

export async function subscribeToNewsletter(
  inputOrEmail: string | SubscribeToNewsletterInput,
  options?: { name?: string; categories?: string[] },
): Promise<SubscribeResult> {
  // ── Rate limiting (5 attempts / minute per IP) ────────────────────────────
  // Guard against bot sign-ups, email enumeration, and database DoS.
  try {
    const { headers: getHeaders } = await import('next/headers')
    const reqHeaders = await getHeaders()
    const ip =
      reqHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      reqHeaders.get('x-real-ip') ||
      'anonymous'

    const { allowed, retryAfter } = rateLimit(ip, 'newsletter-subscribe', {
      maxRequests: 5,
      windowMs: 60_000,
    })

    if (!allowed) {
      return {
        success: false,
        status: 'error',
        message: `Too many subscription attempts. Please try again in ${retryAfter} seconds.`,
      }
    }
  } catch {
    // If header reading fails (e.g. in tests), proceed without rate limiting
  }

  // ── Input validation & sanitization ───────────────────────────────────────
  const rawEmail = typeof inputOrEmail === 'string' ? inputOrEmail : inputOrEmail?.email
  const rawName = typeof inputOrEmail === 'string' ? options?.name : inputOrEmail?.name
  const rawCategories =
    typeof inputOrEmail === 'string' ? options?.categories : inputOrEmail?.categories

  const normalizedEmail = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''
  const normalizedName = typeof rawName === 'string' ? sanitizePlainText(rawName) : ''

  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return {
      success: false,
      status: 'error',
      message: 'Please enter a valid email address.',
    }
  }

  if (normalizedEmail.length > 254) {
    return {
      success: false,
      status: 'error',
      message: 'Email address is too long.',
    }
  }

  if (normalizedName.length > 200) {
    return {
      success: false,
      status: 'error',
      message: 'Name is too long.',
    }
  }

  const boundedCategories = Array.isArray(rawCategories)
    ? rawCategories.slice(0, MAX_CATEGORIES_PER_REQUEST)
    : undefined

  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })

  try {
    const [resolvedCategoryIds, existing] = await Promise.all([
      boundedCategories && boundedCategories.length > 0
        ? resolveNewsletterCategoryIds(payload, boundedCategories)
        : Promise.resolve([] as string[]),
      payload.find({
        collection: 'subscribers',
        where: {
          email: {
            equals: normalizedEmail,
          },
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
    ])

    if (existing.docs.length > 0) {
      const existingDoc = existing.docs[0] as any
      const existingCategoryIds = extractCategoryIds(existingDoc.categories)

      if (existingDoc.status === 'unsubscribed') {
        const updateData: Record<string, any> = {
          email: normalizedEmail,
          status: 'active',
          subscribedAt: new Date().toISOString(),
          categories: resolvedCategoryIds,
        }
        if (normalizedName) {
          updateData.name = normalizedName
        }

        await payload.update({
          collection: 'subscribers',
          id: existingDoc.id,
          data: updateData as any,
          overrideAccess: true,
        })
        return {
          success: true,
          status: 'success',
          message: 'Welcome back! Your newsletter subscription has been reactivated.',
        }
      }

      // Active subscriber: merge any newly requested categories or fill missing name
      const existingCategorySet = new Set(existingCategoryIds)
      const newCategoryIds = resolvedCategoryIds.filter((id) => !existingCategorySet.has(id))
      const shouldUpdateName = Boolean(normalizedName && !existingDoc.name)

      if (newCategoryIds.length > 0 || shouldUpdateName) {
        const updateData: Record<string, any> = {}
        if (newCategoryIds.length > 0) {
          updateData.categories = Array.from(new Set([...existingCategoryIds, ...newCategoryIds]))
        }
        if (shouldUpdateName) {
          updateData.name = normalizedName
        }

        await payload.update({
          collection: 'subscribers',
          id: existingDoc.id,
          data: updateData as any,
          overrideAccess: true,
        })
        return {
          success: true,
          status: 'updated',
          message: 'Your newsletter subscription preferences have been updated!',
        }
      }

      return {
        success: true,
        status: 'already_subscribed',
        alreadySubscribed: true,
        message: 'You are already subscribed with this email address.',
      }
    }

    const createData: Record<string, any> = {
      email: normalizedEmail,
      status: 'active',
      subscribedAt: new Date().toISOString(),
    }
    if (normalizedName) {
      createData.name = normalizedName
    }
    if (resolvedCategoryIds.length > 0) {
      createData.categories = resolvedCategoryIds
    }

    await payload.create({
      collection: 'subscribers',
      data: createData as any,
      overrideAccess: true,
    })

    return {
      success: true,
      status: 'success',
      message: 'Thank you for subscribing to our newsletter!',
    }
  } catch (error: any) {
    // Guard against concurrent duplicate-key race conditions
    if (error?.code === 11000 || /duplicate/i.test(String(error?.message || ''))) {
      return {
        success: true,
        status: 'already_subscribed',
        alreadySubscribed: true,
        message: 'You are already subscribed with this email address.',
      }
    }
    console.error('Error subscribing to newsletter:', error)
    return {
      success: false,
      status: 'error',
      message: 'Failed to subscribe. Please try again later.',
    }
  }
}
