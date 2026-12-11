import type { Payload } from 'payload'
import type Stripe from 'stripe'

export async function handlePaymentFailed({
  event,
  payload,
}: {
  event: Stripe.Event
  payload: Payload
  stripe: Stripe
  [key: string]: unknown
}) {
  const paymentIntent = event.data.object as Stripe.PaymentIntent

  const lastError = paymentIntent.last_payment_error
  const failureReason = lastError?.message || lastError?.code || 'Unknown payment failure'
  const { userId } = paymentIntent.metadata ?? {}

  payload.logger.warn(
    `[Webhook] ⚠️ payment_intent.payment_failed` +
      ` | PI: ${paymentIntent.id}` +
      ` | User: ${userId ?? 'unknown'}` +
      ` | Reason: ${failureReason}` +
      ` | Event: ${event.id}`,
  )
}
