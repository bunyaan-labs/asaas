'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { ASAAS_SLUGS } from '../asaas/constants'

import { fromSmallestUnit, getCurrencyDecimals } from '@/core'

const PAYPAL_CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET
const PAYPAL_API_URL =
  process.env.PAYPAL_ENVIRONMENT === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com'

async function getPayPalAccessToken() {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) {
    throw new Error('PayPal credentials not configured in environment variables.')
  }

  const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64')
  const response = await fetch(`${PAYPAL_API_URL}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${auth}`,
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(`Failed to get PayPal access token: ${data.error_description || data.error}`)
  }
  return data.access_token
}

import { headers as getHeaders } from 'next/headers'
import { validatePricingOrFallback } from '../../utils/pricing'
import { dispatchPayablePaymentSuccess } from '../../services/payableLifecycle.service'

export async function createPayPalOrder(
  amount: number,
  currency: string,
  metadata: Record<string, string> = {},
) {
  try {
    const payload = await getPayload({ config })
    const headers = await getHeaders()
    const { user } = await payload.auth({ headers })

    if (!amount || amount <= 0) {
      return { success: false, error: 'INVALID_AMOUNT: Amount must be greater than zero.' }
    }
    if (!currency) {
      return { success: false, error: 'CURRENCY_REQUIRED: Currency is required.' }
    }

    // Server-side price verification if items are present
    let authoritativeAmount = amount
    let validatedCouponCode: string | undefined
    let validatedDiscountSmallest = 0
    let validatedVoucherCode: string | undefined
    let validatedVoucherId: string | undefined
    let validatedVoucherSmallest = 0
    if (metadata?.items) {
      try {
        const parsedItems = JSON.parse(metadata.items)
        if (Array.isArray(parsedItems) && parsedItems.length > 0) {
          let parsedRatesSnapshot: Record<string, number> | undefined
          if (metadata.ratesSnapshot) {
            try {
              parsedRatesSnapshot = JSON.parse(metadata.ratesSnapshot)
            } catch {
              parsedRatesSnapshot = undefined
            }
          }
          const priceCheck = await validatePricingOrFallback({
            payload,
            user,
            amount,
            currency,
            items: parsedItems,
            deliveryFeeInSmallestUnit: Number(metadata.deliveryCost || 0) || 0,
            taxAmountInSmallestUnit: Number(metadata.taxAmount || 0) || 0,
            couponCode: metadata.couponCode,
            voucherCode: metadata.voucherCode,
            ratesSnapshot: parsedRatesSnapshot,
          })

          if (!priceCheck.valid) {
            return { success: false, error: priceCheck.error || 'Cart price verification failed.' }
          }
          if (typeof priceCheck.calculatedAmount === 'number') {
            authoritativeAmount = priceCheck.calculatedAmount
          }
          if (priceCheck.couponCode) {
            validatedCouponCode = priceCheck.couponCode
            validatedDiscountSmallest = Math.max(
              0,
              Math.round(priceCheck.discountAmountInSmallestUnit || 0),
            )
          }
          if (priceCheck.voucherCode) {
            validatedVoucherCode = priceCheck.voucherCode
            validatedVoucherId = priceCheck.voucherId
            validatedVoucherSmallest = Math.max(
              0,
              Math.round(priceCheck.voucherAmountInSmallestUnit || 0),
            )
          }
        }
      } catch {
        // Fall back to provided amount
      }
    }

    const sanitizedMeta: Record<string, string> = { ...metadata }
    delete sanitizedMeta.couponCode
    delete sanitizedMeta.discountAmount
    delete sanitizedMeta.voucherCode
    delete sanitizedMeta.voucherId
    delete sanitizedMeta.voucherAmount
    if (validatedCouponCode) {
      sanitizedMeta.couponCode = validatedCouponCode
      sanitizedMeta.discountAmount = String(validatedDiscountSmallest)
    }
    if (validatedVoucherCode) {
      sanitizedMeta.voucherCode = validatedVoucherCode
      if (validatedVoucherId) {
        sanitizedMeta.voucherId = validatedVoucherId
      }
      sanitizedMeta.voucherAmount = String(validatedVoucherSmallest)
    }

    const secureMetadata = {
      ...sanitizedMeta,
      ...(user?.id ? { userId: user.id } : {}),
      ...(user?.email ? { customerEmail: user.email } : {}),
    }

    const accessToken = await getPayPalAccessToken()
    const decimals = getCurrencyDecimals(currency)
    const mainUnitAmount = fromSmallestUnit(authoritativeAmount, currency)
    const value =
      decimals > 0 ? mainUnitAmount.toFixed(decimals) : Math.round(mainUnitAmount).toString()

    const response = await fetch(`${PAYPAL_API_URL}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            amount: {
              currency_code: currency.toUpperCase(),
              value,
            },
            custom_id: JSON.stringify(secureMetadata),
          },
        ],
      }),
      cache: 'no-store',
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(`Failed to create PayPal order: ${JSON.stringify(data)}`)
    }

    return { success: true, orderId: data.id }
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  }
}

export async function capturePayPalOrder(orderId: string) {
  const payload = await getPayload({ config })

  try {
    const accessToken = await getPayPalAccessToken()
    const response = await fetch(`${PAYPAL_API_URL}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(`Failed to capture PayPal order: ${JSON.stringify(data)}`)
    }

    // Capture successful, record transaction
    const purchaseUnit = data.purchase_units?.[0]
    const capture = purchaseUnit?.payments?.captures?.[0]

    if (!capture) {
      throw new Error('Capture data is missing from the PayPal response.')
    }

    let metadata = {}
    try {
      if (purchaseUnit.custom_id) {
        metadata = JSON.parse(purchaseUnit.custom_id)
      }
    } catch {
      // Ignored
    }

    // Ensure we do not create duplicate transactions for the same capture ID
    const existingTxn = await payload.find({
      collection: ASAAS_SLUGS.transactions,
      where: {
        stripePaymentIntentId: { equals: capture.id },
      },
      limit: 1,
      depth: 0,
    })

    if (existingTxn.totalDocs > 0) {
      return { success: true, transactionId: existingTxn.docs[0].id }
    }

    const transaction = await payload.create({
      collection: ASAAS_SLUGS.transactions,
      data: {
        user: (metadata as any).userId || undefined,
        type: 'charge',
        amount: parseFloat(capture.amount.value), // Transactions collection expects base unit for display
        currency: (capture.amount.currency_code || 'USD').toUpperCase() as any,
        status: 'completed',
        paymentGateway: 'paypal',
        paymentMethod: 'paypal',
        stripePaymentIntentId: capture.id, // Using capture ID as the unique payment intent ID
        acceptTerms: true,
        metadata: {
          ...metadata,
          paypalOrderId: orderId,
        },
        processedAt: new Date().toISOString(),
      },
    })

    await dispatchPayablePaymentSuccess({
      payload,
      transactionId: String(transaction.id),
      currency: (capture.amount.currency_code || 'USD').toUpperCase(),
      rawItems: (metadata as any)?.items,
      user: (metadata as any)?.userId || null,
    }).catch((err) =>
      payload.logger.error(`[capturePayPalOrder] Payable fulfillment hook error: ${err}`),
    )

    if ((metadata as any)?.couponCode) {
      const { incrementCouponUsage } = await import('@bunyaan/payload-marketing')
      await incrementCouponUsage({
        payload,
        code: String((metadata as any).couponCode),
      }).catch((err) =>
        payload.logger.error(`[capturePayPalOrder] Coupon usage increment error: ${err}`),
      )
    }

    // Redeem voucher if one was used
    if ((metadata as any)?.voucherCode && (metadata as any)?.voucherAmount) {
      try {
        const { redeemVoucher, getMarketingSettings } = await import('@bunyaan/payload-marketing')
        const { fromSmallestUnit } = await import('../../../core/utils/currency')
        const captureCurrency = (capture.amount.currency_code || 'USD').toUpperCase()
        const amountInMajor = fromSmallestUnit(
          Number((metadata as any).voucherAmount) || 0,
          captureCurrency,
        )
        const marketingSettings = await getMarketingSettings(payload)
        await redeemVoucher({
          payload,
          code: String((metadata as any).voucherCode),
          voucherId: (metadata as any).voucherId,
          amount: amountInMajor,
          userId: (metadata as any).userId || undefined,
          orderCollection: marketingSettings.defaultOrdersCollectionSlug,
          orderId: transaction.id,
          currency: captureCurrency,
        })
      } catch (err) {
        payload.logger.error(`[capturePayPalOrder] Voucher redemption error: ${err}`)
      }
    }

    return { success: true, transactionId: transaction.id }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    payload.logger.error(`[capturePayPalOrder] Error: ${errorMessage}`)
    return { success: false, error: errorMessage }
  }
}
