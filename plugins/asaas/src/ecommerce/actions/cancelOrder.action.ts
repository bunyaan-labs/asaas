'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { cancelOrderService, type CancelOrderResult } from '../services/cancelOrder.service'

/**
 * Server action allowing an authenticated user to cancel their pending or processing order.
 */
export async function cancelOrderAction(params: {
  orderId: string
  reason?: string
  notes?: string
}): Promise<CancelOrderResult> {
  try {
    const payload = await getResolvedPayload()
    const session = await getServerSession(payload, await getHeaders())

    if (!session?.user?.id) {
      return { success: false, error: 'Please sign in to manage your order.' }
    }

    return await cancelOrderService({
      userId: session.user.id,
      userEmail: session.user.email,
      orderId: params.orderId,
      reason: params.reason,
      notes: params.notes,
    })
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to cancel order. Please try again.',
    }
  }
}
