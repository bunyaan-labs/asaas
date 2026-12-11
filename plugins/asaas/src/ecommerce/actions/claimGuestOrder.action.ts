'use server'

import { headers as getHeaders } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { claimGuestOrderService, type ClaimOrderResult } from '../services/claimGuestOrder.service'
import { getPageUrl } from '../../core/services/pageUrls.service'

/**
 * Server Action for authenticated users to link previous guest orders to their account.
 */
export async function claimGuestOrderAction(orderNumber: string): Promise<ClaimOrderResult> {
  try {
    const payload = await getResolvedPayload()
    const session = await getServerSession(payload, await getHeaders())

    if (!session?.user?.id || !session?.user?.email) {
      return {
        success: false,
        error: 'You must be signed in to link orders to your account.',
      }
    }

    const result = await claimGuestOrderService({
      userId: session.user.id,
      userEmail: session.user.email,
      orderNumber,
    })

    if (result.success) {
      const ordersPath = await getPageUrl('accountOrders')
      const accountPath = await getPageUrl('account')
      revalidatePath(ordersPath)
      revalidatePath(accountPath)
    }

    return result
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to claim order. Please try again.',
    }
  }
}
