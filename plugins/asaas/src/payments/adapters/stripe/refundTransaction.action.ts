'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}
import { fromSmallestUnit, getCurrencyDecimals, toSmallestUnit } from '@/core'
import { getMollieContext } from '../mollie/getMollieClient'
import { getStripeContext } from './getStripeClient'
import { callExpressBroker } from '../../utils/expressGateway'
import { ASAAS_SLUGS } from '../asaas/constants'
import { getRoleChecks } from '@/auth/roleChecks'
import { recordRefundSettlement } from '../../services/recordRefund'

export interface RefundTransactionInput {
  transactionId: string
  /**
   * Amount to refund in smallest currency unit (e.g., pence/cents).
   * If omitted, performs a full refund.
   */
  amount?: number
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer'
}

export async function refundTransaction(input: RefundTransactionInput) {
  const { transactionId, amount, reason = 'requested_by_customer' } = input

  const payload = await getResolvedPayload()
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    return { success: false, error: 'Unauthorized: You must be logged in to issue a refund.' }
  }

  if (!getRoleChecks().isAdmin(user)) {
    return { success: false, error: 'Forbidden: Only administrators can issue refunds.' }
  }

  try {
    // 1. Fetch the transaction from the database
    const transaction = await payload.findByID({
      collection: ASAAS_SLUGS.transactions,
      id: transactionId,
    })

    if (!transaction) {
      return { success: false, error: 'Transaction not found.' }
    }

    if (transaction.type !== 'charge') {
      return { success: false, error: 'Only charge transactions can be refunded.' }
    }

    const gateway = transaction.paymentGateway || ''
    const REFUNDABLE_GATEWAYS = new Set([
      'stripe',
      'paypal',
      'mollie',
      'bank_transfer',
      'moneyTransfer',
      'cash',
    ])
    if (!REFUNDABLE_GATEWAYS.has(gateway)) {
      return { success: false, error: `Unknown payment gateway: ${gateway}` }
    }

    const isOffline =
      gateway === 'bank_transfer' || gateway === 'moneyTransfer' || gateway === 'cash'
    const isPayPal = gateway === 'paypal'
    const isMollie = gateway === 'mollie'

    if (!isOffline && !isPayPal && !isMollie && !transaction.stripePaymentIntentId) {
      return { success: false, error: 'Transaction has no associated payment reference.' }
    }

    // 2. Calculate prior refunds and enforce cumulative caps
    const existingRefunds = await payload.find({
      collection: ASAAS_SLUGS.refunds,
      where: {
        transaction: { equals: transaction.id },
        status: { equals: 'succeeded' },
      },
      limit: 100,
      overrideAccess: true,
    })

    const txnCurrency = (transaction.currency || 'USD').trim().toUpperCase()
    const decimals = getCurrencyDecimals(txnCurrency)
    const formatMajor = (val: number) =>
      decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString()

    const alreadyRefundedSmallest = (existingRefunds.docs || []).reduce(
      (sum, r: any) => sum + toSmallestUnit(Number(r.amount) || 0, txnCurrency),
      0,
    )

    const maxRefundableSmallest = Math.max(
      0,
      toSmallestUnit(Number(transaction.amount) || 0, txnCurrency) - alreadyRefundedSmallest,
    )
    const maxRefundableMajor = fromSmallestUnit(maxRefundableSmallest, txnCurrency)
    if (maxRefundableSmallest <= 0) {
      return { success: false, error: 'This transaction has already been fully refunded.' }
    }

    const hasExplicitAmount = amount !== undefined && amount !== null
    const requestedSmallest = hasExplicitAmount ? Math.round(Number(amount)) : maxRefundableSmallest

    if (
      hasExplicitAmount &&
      (!Number.isFinite(requestedSmallest) ||
        requestedSmallest <= 0 ||
        requestedSmallest > maxRefundableSmallest)
    ) {
      return {
        success: false,
        error: `Invalid refund amount. Maximum refundable balance is ${formatMajor(maxRefundableMajor)} ${txnCurrency}.`,
      }
    }

    const effectiveRefundSmallest = requestedSmallest
    const effectiveRefundMajor = fromSmallestUnit(effectiveRefundSmallest, txnCurrency)
    const isFullRefund = effectiveRefundSmallest >= maxRefundableSmallest

    // 3. Resolve transaction user
    const transactionUserId =
      typeof transaction.user === 'string' ? transaction.user : transaction.user?.id

    // ── Helper: delegate to shared idempotent refund settlement service ────────
    const createRefundRecords = async (_refundMajor: number, externalRefundId?: string) => {
      const settled = await recordRefundSettlement({
        payload,
        originalTransaction: transaction,
        refundAmountSmallest: effectiveRefundSmallest,
        currency: txnCurrency,
        isFullRefund,
        reason,
        externalRefundId: externalRefundId || null,
      })
      return settled.refundDoc
    }

    // ── PATH A: Offline refund ────────────────────────────────────────────────
    if (isOffline) {
      const refundRecord = await createRefundRecords(effectiveRefundMajor)

      payload.logger.info(
        `[refundTransaction] User ${user.id} manually refunded offline transaction ${transactionId}`,
      )

      return { success: true, refundId: refundRecord.id, status: 'succeeded' }
    }

    // ── PATH B: PayPal refund (online via PayPal Captures API) ────────────────
    if (isPayPal) {
      const captureId = transaction.stripePaymentIntentId // PayPal capture ID stored here
      if (!captureId) {
        return { success: false, error: 'Transaction has no associated PayPal capture ID.' }
      }

      const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID
      const paypalClientSecret = process.env.PAYPAL_CLIENT_SECRET
      if (!paypalClientId || !paypalClientSecret) {
        return { success: false, error: 'PayPal is not configured.' }
      }

      const paypalApiUrl =
        process.env.PAYPAL_ENVIRONMENT === 'sandbox'
          ? 'https://api-m.sandbox.paypal.com'
          : 'https://api-m.paypal.com'

      // Get access token
      const authBase64 = Buffer.from(`${paypalClientId}:${paypalClientSecret}`).toString('base64')
      const tokenRes = await fetch(`${paypalApiUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authBase64}`,
        },
        body: 'grant_type=client_credentials',
        cache: 'no-store',
      })
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok) {
        return {
          success: false,
          error: `PayPal auth failed: ${tokenData.error_description || tokenData.error}`,
        }
      }

      // Issue refund on the capture
      const refundBody: Record<string, any> = {}
      if (hasExplicitAmount) {
        // Partial refund: PayPal expects the amount in major currency units (e.g. "10.00", "1200", "12.345")
        refundBody.amount = {
          value: formatMajor(effectiveRefundMajor),
          currency_code: txnCurrency,
        }
      }
      // If amount is omitted, PayPal defaults to a full refund

      const refundRes = await fetch(`${paypalApiUrl}/v2/payments/captures/${captureId}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        body: JSON.stringify(refundBody),
        cache: 'no-store',
      })
      const refundData = await refundRes.json()

      if (!refundRes.ok) {
        payload.logger.error(
          `[refundTransaction] PayPal refund failed: ${JSON.stringify(refundData)}`,
        )
        return {
          success: false,
          error: 'PayPal Error: The refund could not be processed. Please contact support.',
        }
      }

      // PayPal does NOT have webhooks wired up, so we create the records manually
      const refundRecord = await createRefundRecords(effectiveRefundMajor, refundData.id)

      payload.logger.info(
        `[refundTransaction] User ${user.id} refunded PayPal transaction ${transactionId} (PayPal refund: ${refundData.id})`,
      )

      return {
        success: true,
        refundId: refundRecord.id,
        status: refundData.status?.toLowerCase() || 'succeeded',
      }
    }

    // ── PATH C: Mollie refund (online via Mollie API) ─────────────────────────
    if (isMollie) {
      const molliePaymentId = transaction.molliePaymentId
      if (!molliePaymentId) {
        return { success: false, error: 'Transaction has no associated Mollie payment ID.' }
      }

      const context = await getMollieContext(transactionUserId)
      if (!context.enabled) {
        return { success: false, error: 'Mollie is not configured.' }
      }

      const refundParams: any = {
        paymentId: molliePaymentId,
        description: reason,
      }

      if (hasExplicitAmount) {
        // Partial refund
        refundParams.amount = {
          currency: txnCurrency,
          value: formatMajor(effectiveRefundMajor),
        }
      }

      let refund: { id: string; status?: string }
      if (context.mode === 'express') {
        const expressRefund = await callExpressBroker<{ id: string; status?: string }>({
          provider: 'mollie',
          action: 'refunds.create',
          body: refundParams,
          connection: context.expressConnection!,
        })
        if (!expressRefund.ok || !expressRefund.data?.id) {
          return {
            success: false,
            error: expressRefund.error || 'Failed to process Mollie Express refund.',
          }
        }
        refund = expressRefund.data
      } else {
        if (!context.mollie) {
          return { success: false, error: 'Mollie client is not configured.' }
        }
        refund = await context.mollie.paymentRefunds.create(refundParams)
      }

      const refundRecord = await createRefundRecords(effectiveRefundMajor, refund.id)

      payload.logger.info(
        `[refundTransaction] User ${user.id} refunded Mollie transaction ${transactionId} (Mollie refund: ${refund.id})`,
      )

      return { success: true, refundId: refundRecord.id, status: refund.status || 'succeeded' }
    }

    // ── PATH D: Stripe refund (Express broker OR Direct/Connect Stripe API) ──
    const stripeCtx = await getStripeContext(transactionUserId)
    if (!stripeCtx) {
      return { success: false, error: 'Stripe is not configured.' }
    }

    if (stripeCtx.mode === 'express') {
      const expressRefund = await callExpressBroker<{ id: string; status?: string | null }>({
        provider: 'stripe',
        action: 'refunds.create',
        body: {
          payment_intent: transaction.stripePaymentIntentId!,
          amount: hasExplicitAmount ? effectiveRefundSmallest : undefined,
          reason,
        },
        connection: stripeCtx.expressConnection!,
      })
      if (!expressRefund.ok || !expressRefund.data?.id) {
        return {
          success: false,
          error: expressRefund.error || 'Failed to process Stripe Express refund.',
        }
      }

      payload.logger.info(
        `[refundTransaction] User ${user.id} refunded Express transaction ${transactionId} via PI ${transaction.stripePaymentIntentId}`,
      )

      return {
        success: true,
        refundId: expressRefund.data.id,
        status: expressRefund.data.status,
      }
    }

    if (!stripeCtx.stripe) {
      return { success: false, error: 'Stripe SDK client is not configured.' }
    }

    const metadata = (transaction.metadata as Record<string, string>) || {}
    const connectedAccountId = metadata.connectedAccountId
    const stripeAccountOptions = connectedAccountId
      ? { stripeAccount: connectedAccountId }
      : stripeCtx.stripeAccountOptions()

    const refund = await stripeCtx.stripe.refunds.create(
      {
        payment_intent: transaction.stripePaymentIntentId!,
        amount: hasExplicitAmount ? effectiveRefundSmallest : undefined, // if undefined, Stripe refunds the full remaining amount
        reason,
      },
      stripeAccountOptions,
    )

    payload.logger.info(
      `[refundTransaction] User ${user.id} refunded transaction ${transactionId} via PI ${transaction.stripePaymentIntentId}`,
    )

    // Note: We do NOT explicitly create the `refunds` document here for Stripe.
    // The `charge.refunded` webhook will automatically catch this refund
    // and create the exact `refunds` document in the database, ensuring perfect synchronization.

    return {
      success: true,
      refundId: refund.id,
      status: refund.status,
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    payload.logger.error(`[refundTransaction] Failed to refund ${transactionId}: ${errorMessage}`)
    return {
      success: false,
      error: 'Error: The refund could not be processed. Please contact support.',
    }
  }
}
