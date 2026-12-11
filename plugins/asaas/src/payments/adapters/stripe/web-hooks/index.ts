import { handlePaymentSuccess } from './handlePaymentSuccess'
import { handlePaymentFailed } from './handlePaymentFailed'
import { handleRefund } from './handleRefund'
import { handleSubscriptionUpdate } from './handleSubscriptionUpdate'

export const stripeWebhookHandlers = {
  'payment_intent.succeeded': handlePaymentSuccess,
  'payment_intent.payment_failed': handlePaymentFailed,
  'charge.refunded': handleRefund,
  'customer.subscription.created': handleSubscriptionUpdate,
  'customer.subscription.updated': handleSubscriptionUpdate,
  'customer.subscription.deleted': handleSubscriptionUpdate,
}
