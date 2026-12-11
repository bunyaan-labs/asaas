'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import {
  raiseOrderIssueService,
  type OrderIssueCategory,
  type RaiseOrderIssueResult,
} from '../services/orderIssue.service'

/**
 * Server action allowing an authenticated user to submit an issue or support ticket
 * for a specific order.
 */
export async function raiseOrderIssueAction(params: {
  orderId: string
  category: OrderIssueCategory
  subject: string
  message: string
}): Promise<RaiseOrderIssueResult> {
  try {
    const payload = await getResolvedPayload()
    const session = await getServerSession(payload, await getHeaders())

    if (!session?.user?.id) {
      return { success: false, error: 'Please sign in to report an issue with your order.' }
    }

    const user = session.user as any

    return await raiseOrderIssueService({
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      orderId: params.orderId,
      category: params.category,
      subject: params.subject,
      message: params.message,
    })
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to submit issue report. Please try again.',
    }
  }
}
