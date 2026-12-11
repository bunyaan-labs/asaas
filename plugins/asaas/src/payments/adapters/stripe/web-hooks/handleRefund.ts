import type { Payload } from 'payload'
import type Stripe from 'stripe'
import { ASAAS_SLUGS } from '../../asaas/constants'
import { recordRefundSettlement } from '../../../services/recordRefund'

export async function handleRefund({
  event,
  payload,
}: {
  event: Stripe.Event
  payload: Payload
  stripe: Stripe
  [key: string]: unknown
}) {
  const charge = event.data.object as Stripe.Charge
  const refunds = charge.refunds?.data || []
  const latestRefund = refunds[0]

  payload.logger.info(`[Webhook] charge.refunded | Charge: ${charge.id} | Event: ${event.id}`)

  const paymentIntentId =
    typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id

  if (!paymentIntentId) {
    payload.logger.error('[Webhook] Could not extract payment_intent from charge')
    return
  }

  const originalTxn = await payload.find({
    collection: ASAAS_SLUGS.transactions,
    where: {
      stripePaymentIntentId: { equals: paymentIntentId },
      type: { equals: 'charge' },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  if (originalTxn.totalDocs === 0) {
    payload.logger.warn(`[Webhook] No original transaction found for PI: ${paymentIntentId}`)
    return
  }

  const txnDoc = originalTxn.docs[0]
  const refundAmountSmallest = Number(latestRefund?.amount || charge.amount_refunded || 0)
  const isFullRefund = Boolean(
    charge.refunded && Number(charge.amount_refunded || 0) >= Number(charge.amount || 0),
  )
  const chargeCurrency = (charge.currency || txnDoc.currency || 'USD').toUpperCase()

  try {
    const result = await recordRefundSettlement({
      payload,
      originalTransaction: txnDoc,
      refundAmountSmallest,
      currency: chargeCurrency,
      isFullRefund,
      reason: latestRefund?.reason || 'other',
      externalRefundId: latestRefund?.id || null,
    })

    if (!result.created) {
      payload.logger.info(
        `[Webhook] Refund for transaction ${txnDoc.id} already recorded — skipping.`,
      )
      return
    }

    payload.logger.info(
      `[Webhook] ✅ Refund recorded for transaction ${txnDoc.id} (${result.effectiveFullRefund ? 'FULL' : 'PARTIAL'}, updated ${result.updatedOrderIds.length} orders)`,
    )
  } catch (error) {
    payload.logger.error(
      `[Webhook] ❌ Failed to create refund record for transaction ${txnDoc.id}: ${error}`,
    )
  }
}
