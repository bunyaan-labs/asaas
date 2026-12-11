'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { enforceActionTwoFactorSetup } from '../../auth/endpoints/resolveRequestUser'
import {
  getUserOrdersService,
  type GetUserOrdersResult,
} from '../services/userOrders.service'

/**
 * Server action to retrieve all orders belonging to the authenticated customer.
 */
export async function getUserOrdersAction(): Promise<GetUserOrdersResult> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Please sign in to view your orders.',
        orders: [],
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
        orders: [],
      }
    }

    return await getUserOrdersService({
      userId: session.user.id,
      userEmail: session.user.email,
    })
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to retrieve orders.',
      orders: [],
    }
  }
}
