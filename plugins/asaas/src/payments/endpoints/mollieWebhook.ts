import type { Endpoint, PayloadRequest } from 'payload'
import crypto from 'crypto'
import { getCurrencyDecimals } from '@/core'
import { getMollieContext, ASAAS_SLUGS } from '../index'
import { dispatchPayablePaymentSuccess } from '../services/payableLifecycle.service'
import { notifyMultisitesWebhookSignatureFailure } from '../../multisites/securityDetectorsBridge'
import {
  callExpressBroker,
  type ExpressConnectionRecord,
  readExpressConnection,
  resolveMollieOperatingMode,
  verifyExpressBrokerSignature,
} from '../utils/expressGateway'

function createExpressMollieWebhookProxy(
  connection: ExpressConnectionRecord,
  preloadedPayment?: any,
) {
  return {
    payments: {
      get: async (id: string) => {
        if (preloadedPayment && String(preloadedPayment.id) === String(id)) {
          return preloadedPayment
        }
        const res = await callExpressBroker({
          provider: 'mollie',
          action: 'payments.get',
          body: { id },
          connection,
        })
        if (!res.ok || !res.data) {
          throw new Error(res.error || 'Failed to fetch Mollie Express payment')
        }
        return res.data
      },
    },
    customerSubscriptions: {
      create: async (args: Record<string, unknown>) => {
        const res = await callExpressBroker({
          provider: 'mollie',
          action: 'subscriptions.create',
          body: args,
          connection,
        })
        if (!res.ok || !res.data) {
          throw new Error(res.error || 'Failed to create Mollie Express subscription')
        }
        return res.data
      },
      get: async (id: string, opts: { customerId: string }) => {
        const res = await callExpressBroker({
          provider: 'mollie',
          action: 'subscriptions.get',
          body: { id, customerId: opts.customerId },
          connection,
        })
        if (!res.ok || !res.data) {
          throw new Error(res.error || 'Failed to retrieve Mollie Express subscription')
        }
        return res.data
      },
    },
  } as any
}

function verifyMollieSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const expectedBuf = Buffer.from(expected, 'utf8')
  const signatureBuf = Buffer.from(signature, 'utf8')
  if (expectedBuf.length !== signatureBuf.length) return false
  return crypto.timingSafeEqual(expectedBuf, signatureBuf)
}

/**
 * POST /api/mollie-webhook
 *
 * Handles Mollie webhook notifications for transactions and subscriptions.
 */
export const mollieWebhookEndpoint: Endpoint = {
  path: '/mollie-webhook',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    try {
      const rawBody = await req.text?.()
      if (!rawBody) {
        return Response.json({ error: 'Missing request body' }, { status: 400 })
      }

      const clientIp =
        req.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers?.get('x-real-ip')?.trim() ||
        req.headers?.get('cf-connecting-ip')?.trim() ||
        undefined

      const operatingMode = resolveMollieOperatingMode()
      let id: string | null = null
      let preloadedPayment: any = undefined

      if (operatingMode === 'express') {
        const expressConn = await readExpressConnection(req.payload, 'mollie')
        if (!expressConn?.gatewaySecret) {
          req.payload.logger?.error?.(
            '[mollie-webhook] Mollie Express webhook secret not configured',
          )
          return Response.json({ error: 'Express webhook not configured' }, { status: 503 })
        }

        const bSignature = req.headers?.get('x-bunyaan-signature')
        const bTimestamp = req.headers?.get('x-bunyaan-timestamp')
        if (
          !verifyExpressBrokerSignature(rawBody, bSignature, bTimestamp, expressConn.gatewaySecret)
        ) {
          req.payload.logger?.error?.('[mollie-webhook] Express HMAC signature verification failed')
          notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'mollie', ip: clientIp })
          return Response.json({ error: 'Invalid signature' }, { status: 401 })
        }

        if (rawBody.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(rawBody) as any
            id = parsed?.id ?? parsed?.payment?.id ?? null
            preloadedPayment = parsed?.payment
          } catch {
            return Response.json({ error: 'Invalid JSON payload' }, { status: 400 })
          }
        } else {
          const params = new URLSearchParams(rawBody)
          id = params.get('id')
        }
      } else {
        const mollieWebhookSecret = process.env.MOLLIE_WEBHOOK_SECRET
        if (!mollieWebhookSecret) {
          req.payload.logger?.error?.('[mollie-webhook] MOLLIE_WEBHOOK_SECRET is not configured')
          return Response.json({ error: 'Webhook secret not configured' }, { status: 503 })
        }

        const signature = req.headers?.get('mollie-signature')
        if (!verifyMollieSignature(rawBody, signature, mollieWebhookSecret)) {
          req.payload.logger?.error?.('[mollie-webhook] Signature verification failed')
          notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'mollie', ip: clientIp })
          return Response.json({ error: 'Invalid signature' }, { status: 401 })
        }

        const params = new URLSearchParams(rawBody)
        id = params.get('id')
      }

      if (!id) {
        req.payload.logger?.error?.('[mollie-webhook] Missing id parameter')
        return Response.json({ error: 'Missing id parameter' }, { status: 400 })
      }

      // Find known transaction
      const transactions = await req.payload.find({
        collection: ASAAS_SLUGS.transactions,
        where: {
          molliePaymentId: { equals: id },
        },
        limit: 1,
      })

      const transaction = transactions.docs[0] as any
      let context

      if (transaction) {
        const userId =
          typeof transaction.user === 'string' ? transaction.user : transaction.user?.id
        context = await getMollieContext(userId)
      } else {
        context = await getMollieContext()
      }

      if (!context.enabled) {
        return Response.json({ error: 'Mollie is not enabled' }, { status: 503 })
      }

      const mollieClient: any =
        context.mode === 'express'
          ? createExpressMollieWebhookProxy(context.expressConnection!, preloadedPayment)
          : context.mollie

      if (!mollieClient) {
        return Response.json({ error: 'Mollie client is not initialized' }, { status: 503 })
      }

      if (id.startsWith('tr_')) {
        const payment = await mollieClient.payments.get(id)

        if (!transaction) {
          req.payload.logger?.warn?.(
            `[mollie-webhook] Received payment update for unknown transaction ${id}`,
          )
          return Response.json({ received: true })
        }

        let newStatus: 'pending' | 'completed' | 'failed' = 'pending'

        if (payment.status === 'paid' || payment.status === 'authorized') {
          const expectedCurrency = (transaction.currency || '').trim().toUpperCase()
          const paidCurrency = (payment.amount?.currency || '').trim().toUpperCase()
          const decimals = getCurrencyDecimals(paidCurrency || expectedCurrency || 'USD')
          const formatVal = (val: unknown) => {
            const num = Number(val || 0)
            return decimals > 0 ? num.toFixed(decimals) : Math.round(num).toString()
          }
          const expectedAmount = formatVal(transaction.amount)
          const paidAmount = formatVal(payment.amount?.value)

          if (paidAmount !== expectedAmount || paidCurrency !== expectedCurrency) {
            req.payload.logger?.error?.(
              `[mollie-webhook] Amount/Currency mismatch for transaction ${transaction.id}: expected ${expectedAmount} ${expectedCurrency}, got ${paidAmount} ${paidCurrency}`,
            )
            newStatus = 'failed'
          } else {
            newStatus = 'completed'
          }
        } else if (
          payment.status === 'failed' ||
          payment.status === 'canceled' ||
          payment.status === 'expired'
        ) {
          newStatus = 'failed'
        }

        if (transaction.status !== newStatus) {
          await req.payload.update({
            collection: ASAAS_SLUGS.transactions,
            id: transaction.id,
            data: { status: newStatus },
          })
          req.payload.logger?.info?.(
            `[mollie-webhook] Updated transaction ${transaction.id} to ${newStatus}`,
          )

          if (newStatus === 'completed') {
            const txUserId =
              typeof transaction.user === 'string' ? transaction.user : transaction.user?.id
            await dispatchPayablePaymentSuccess({
              payload: req.payload,
              transactionId: String(transaction.id),
              currency: (transaction.currency || 'USD').toUpperCase(),
              rawItems:
                (payment.metadata as Record<string, any> | undefined)?.items ??
                (transaction.metadata as Record<string, any> | undefined)?.items,
              user: txUserId || null,
            }).catch((err) =>
              req.payload.logger?.error?.(
                `[mollie-webhook] Payable fulfillment hook error for transaction ${transaction.id}: ${err}`,
              ),
            )

            const appliedCouponCode =
              (payment.metadata as Record<string, any> | undefined)?.couponCode ||
              (transaction.metadata as Record<string, any> | undefined)?.couponCode
            if (appliedCouponCode) {
              const { incrementCouponUsage } = await import('@bunyaan/payload-marketing')
              await incrementCouponUsage({
                payload: req.payload,
                code: String(appliedCouponCode),
              }).catch((err) =>
                req.payload.logger?.error?.(
                  `[mollie-webhook] Coupon usage increment error for transaction ${transaction.id}: ${err}`,
                ),
              )
            }

            // Redeem voucher if one was used
            const appliedVoucherCode =
              (payment.metadata as Record<string, any> | undefined)?.voucherCode ||
              (transaction.metadata as Record<string, any> | undefined)?.voucherCode
            const appliedVoucherAmount =
              (payment.metadata as Record<string, any> | undefined)?.voucherAmount ||
              (transaction.metadata as Record<string, any> | undefined)?.voucherAmount
            if (appliedVoucherCode && appliedVoucherAmount) {
              try {
                const { redeemVoucher, getMarketingSettings } =
                  await import('@bunyaan/payload-marketing')
                const { fromSmallestUnit } = await import('../../core/utils/currency')
                const paymentCurrency = (
                  payment.amount?.currency ||
                  transaction.currency ||
                  'USD'
                ).toUpperCase()
                const amountInMajor = fromSmallestUnit(
                  Number(appliedVoucherAmount) || 0,
                  paymentCurrency,
                )
                const userId =
                  typeof transaction.user === 'string' ? transaction.user : transaction.user?.id
                const marketingSettings = await getMarketingSettings(req.payload)
                await redeemVoucher({
                  payload: req.payload,
                  code: String(appliedVoucherCode),
                  voucherId:
                    (payment.metadata as Record<string, any> | undefined)?.voucherId ||
                    (transaction.metadata as Record<string, any> | undefined)?.voucherId,
                  amount: amountInMajor,
                  userId: userId || undefined,
                  orderCollection: marketingSettings.defaultOrdersCollectionSlug,
                  orderId: transaction.id,
                  currency: paymentCurrency,
                })
              } catch (err) {
                req.payload.logger?.error?.(
                  `[mollie-webhook] Voucher redemption error for transaction ${transaction.id}: ${err}`,
                )
              }
            }
          }
        }

        const meta = payment.metadata as any
        if (
          payment.status === 'paid' &&
          meta?.isSubscription === 'true' &&
          payment.mandateId &&
          payment.customerId
        ) {
          try {
            const sub = await mollieClient.customerSubscriptions.create({
              customerId: payment.customerId,
              amount: payment.amount,
              interval: '1 month',
              description: 'Subscription',
              webhookUrl: payment.webhookUrl,
            })

            await req.payload.create({
              collection: ASAAS_SLUGS.subscriptions,
              data: {
                user:
                  typeof transaction.user === 'string'
                    ? transaction.user
                    : transaction.user?.id || '',
                mollieSubscriptionId: sub.id,
                mollieCustomerId: payment.customerId,
                status: 'active',
                amount: parseFloat(payment.amount.value),
                currency: (payment.amount?.currency || transaction.currency || 'USD')
                  .trim()
                  .toUpperCase(),
                interval: 'month',
                paymentGateway: 'mollie',
                currentPeriodEnd: new Date(
                  new Date().setMonth(new Date().getMonth() + 1),
                ).toISOString(),
              } as any,
            })
            req.payload.logger?.info?.(`[mollie-webhook] Created subscription ${sub.id} for user`)
          } catch (subErr: any) {
            req.payload.logger?.error?.(
              `[mollie-webhook] Error creating subscription: ${subErr?.message || subErr}`,
            )
          }
        }
      } else if (id.startsWith('sub_')) {
        const subs = await req.payload.find({
          collection: ASAAS_SLUGS.subscriptions,
          where: { mollieSubscriptionId: { equals: id } },
          limit: 1,
        })

        const subscription = subs.docs[0] as any
        if (subscription && subscription.mollieCustomerId) {
          const sub = await mollieClient.customerSubscriptions.get(id, {
            customerId: subscription.mollieCustomerId,
          })

          let newStatus: 'active' | 'canceled' | 'past_due' = 'active'
          if (sub.status === 'canceled') newStatus = 'canceled'
          else if (sub.status === 'suspended') newStatus = 'past_due'

          await req.payload.update({
            collection: ASAAS_SLUGS.subscriptions,
            id: subscription.id,
            data: { status: newStatus },
          })
          req.payload.logger?.info?.(
            `[mollie-webhook] Updated subscription ${subscription.id} to ${newStatus}`,
          )
        }
      }

      return Response.json({ received: true })
    } catch (err: any) {
      req.payload.logger?.error?.('[mollie-webhook] Error processing webhook:', err)
      return Response.json({ error: 'Webhook processing failed' }, { status: 500 })
    }
  },
}
