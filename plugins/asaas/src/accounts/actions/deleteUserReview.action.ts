'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '@/core/utils/getResolvedPayload'
import { enforceActionTwoFactorSetup } from '@/auth/endpoints/resolveRequestUser'

function resolveUserRelationId(userField: unknown): string {
  if (userField && typeof userField === 'object' && 'id' in userField) {
    return String((userField as { id?: string | number }).id ?? '')
  }
  return userField != null ? String(userField) : ''
}

/**
 * Deletes a single social review owned by the currently authenticated user.
 */
export async function deleteUserReviewAction(params: {
  reviewId: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    const reviewId = String(params?.reviewId || '').trim()
    if (!reviewId) {
      return { success: false, error: 'Invalid review ID.' }
    }

    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return { success: false, error: 'You must be signed in to manage reviews.' }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return { success: false, error: twoFactorGateCheck.error }
    }

    const reviewsSlug =
      ((payload.config as any)?.custom?.socialPlugin?.collectionSlugs?.reviews as string | undefined) ||
      'social-reviews'

    const existing = await payload.findByID({
      collection: reviewsSlug as any,
      id: reviewId,
      depth: 0,
      overrideAccess: true,
    })

    if (!existing) {
      return { success: false, error: 'Review not found.' }
    }

    if (resolveUserRelationId((existing as any).user) !== String(session.user.id)) {
      return { success: false, error: 'You do not have permission to delete this review.' }
    }

    await payload.delete({
      collection: reviewsSlug as any,
      id: reviewId,
      overrideAccess: true,
    })

    return { success: true }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to delete review.',
    }
  }
}
