'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { enforceActionTwoFactorSetup } from '../../auth/endpoints/resolveRequestUser'
import {
  getUserFavouritesService,
  type UserFavouritesResult,
} from '../services/userFavourites.service'

/**
 * Server action to retrieve the authenticated user's favorited products from @bunyaan/payload-social.
 */
export async function getUserFavouritesAction(params?: {
  page?: number
  limit?: number
  locale?: string
}): Promise<UserFavouritesResult> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Please sign in to view your favourite products.',
        products: [],
        totalDocs: 0,
        page: 1,
        totalPages: 0,
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
        products: [],
        totalDocs: 0,
        page: 1,
        totalPages: 0,
      }
    }

    return await getUserFavouritesService({
      userId: session.user.id,
      page: params?.page,
      limit: params?.limit,
      locale: params?.locale,
    })
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to retrieve favourite products.',
      products: [],
      totalDocs: 0,
      page: 1,
      totalPages: 0,
    }
  }
}
