import type Stripe from 'stripe'

/**
 * Type guards for Stripe webhook events.
 *
 * Use these instead of `event.data.object as Stripe.PaymentIntent` casts.
 * They let TypeScript narrow `event` to its concrete subtype and give you
 * type-safe access to the payload without `any`.
 *
 * @example
 *   if (isPaymentIntentEvent(event)) {
 *     const pi = event.data.object // typed as Stripe.PaymentIntent
 *   }
 */

export function isPaymentIntentEvent(
  event: Stripe.Event,
): event is Stripe.Event & { data: { object: Stripe.PaymentIntent } } {
  return event.type.startsWith('payment_intent.')
}

export function isChargeEvent(
  event: Stripe.Event,
): event is Stripe.Event & { data: { object: Stripe.Charge } } {
  return event.type.startsWith('charge.')
}

export function isSubscriptionEvent(
  event: Stripe.Event,
): event is Stripe.Event & { data: { object: Stripe.Subscription } } {
  return event.type.startsWith('customer.subscription.')
}

export function isInvoiceEvent(
  event: Stripe.Event,
): event is Stripe.Event & { data: { object: Stripe.Invoice } } {
  return event.type.startsWith('invoice.')
}

export function isAccountEvent(
  event: Stripe.Event,
): event is Stripe.Event & { data: { object: Stripe.Account } } {
  return event.type.startsWith('account.')
}
