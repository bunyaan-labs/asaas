'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import {
  submitCustomerRefundRequest,
  type ReturnedProductItem,
  type CustomerRefundResult,
} from '../services/orderRefund.service'

/**
 * Server action allowing an authenticated user to submit a return / refund request
 * for products purchased in an order.
 */
export async function submitOrderRefundAction(params: {
  transactionId: string
  refundType: 'full' | 'partial'
  returnItems: ReturnedProductItem[]
  requestedAmount: number
  reason: string
  customerNotes?: string
}): Promise<{
  success: boolean
  message?: string
  refund?: CustomerRefundResult
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const session = await getServerSession(payload, await getHeaders())

    if (!session?.user?.id) {
      return { success: false, error: 'Please sign in to manage your order and request a refund.' }
    }

    const res = await submitCustomerRefundRequest({
      userId: session.user.id,
      userEmail: session.user.email,
      transactionId: params.transactionId,
      refundType: params.refundType,
      returnItems: params.returnItems,
      requestedAmount: params.requestedAmount,
      reason: params.reason,
      customerNotes: params.customerNotes,
    })

    return {
      success: true,
      message: res.message,
      refund: res.refund,
    }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to submit refund request. Please try again.',
    }
  }
}
