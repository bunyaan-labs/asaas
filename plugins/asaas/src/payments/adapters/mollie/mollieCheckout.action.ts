'use server'

import { getMollieContext } from './getMollieClient'
import { callExpressBroker } from '../../utils/expressGateway'
import { getResolvedPayload } from '../../../core/utils/getResolvedPayload'

import crypto from 'crypto'
import { headers } from 'next/headers'
import { ASAAS_SLUGS } from '../asaas/constants'

import { fromSmallestUnit, getCurrencyDecimals } from '@/core'
import { validatePricingOrFallback } from '../../utils/pricing'

interface CreateCheckoutArgs {
  amount: number // in smallest currency unit (cents, pence, etc.)
  currency: string
  label?: string
  isSubscription?: boolean
  metadata?: Record<string, string>
}

export async function createMollieCheckout({
  amount,
  currency,
  label,
  isSubscription,
  metadata = {},
}: CreateCheckoutArgs) {
  try {
    const context = await getMollieContext()
    if (!context.enabled) {
      throw new Error('Mollie is not enabled')
    }

    if (!amount || amount <= 0) {
      throw new Error('Invalid payment amount')
    }
    if (!currency) {
      throw new Error('Currency is required')
    }
    const currUpper = currency.trim().toUpperCase()

    const payload = await getResolvedPayload()
    const headersList = await headers()
    const { user } = await payload.auth({ headers: headersList })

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
            currency: currUpper,
            items: parsedItems,
            deliveryFeeInSmallestUnit: Number(metadata.deliveryCost || 0) || 0,
            taxAmountInSmallestUnit: Number(metadata.taxAmount || 0) || 0,
            couponCode: metadata.couponCode,
            voucherCode: metadata.voucherCode,
            ratesSnapshot: parsedRatesSnapshot,
          })

          if (!priceCheck.valid) {
            return { error: priceCheck.error || 'Cart price verification failed.' }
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

    const reference = `mol_${crypto.randomUUID()}`

    // Get host for webhook/redirect URL
    const host = headersList.get('host')
    const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https'
    const baseUrl = `${protocol}://${host}`

    const decimals = getCurrencyDecimals(currency)
    const mainAmount = fromSmallestUnit(authoritativeAmount, currency)
    const amountFormatted =
      decimals > 0 ? mainAmount.toFixed(decimals) : Math.round(mainAmount).toString()

    // Mollie expects amount as string '10.00' and currency
    const paymentParams: any = {
      amount: {
        currency: currency.toUpperCase(),
        value: amountFormatted,
      },
      description: label || 'Checkout',
      redirectUrl: `${baseUrl}/checkout/success?ref=${reference}`,
      webhookUrl: `${baseUrl}/api/mollie-webhook`,
      metadata: {
        reference,
        isSubscription: isSubscription ? 'true' : 'false',
        ...(user?.id ? { userId: user.id } : {}),
        ...(user?.email ? { customerEmail: user.email } : {}),
        ...sanitizedMeta,
      },
    }

    if (isSubscription) {
      paymentParams.sequenceType = 'first'
    }

    if (context.mode === 'connect' && context.connectedAccountId) {
      paymentParams.profileId = context.connectedAccountId
      if (context.platformFeePercent > 0) {
        // Application fee routing in Mollie
        const feeAmount = fromSmallestUnit(
          (authoritativeAmount * context.platformFeePercent) / 100,
          currency,
        ).toFixed(decimals)
        paymentParams.applicationFee = {
          amount: {
            currency: currency.toUpperCase(),
            value: feeAmount,
          },
          description: 'Platform fee',
        }
      }
    }

    let paymentId: string
    let checkoutUrl: string | null = null
    let paymentMethod: string = 'ideal'

    if (context.mode === 'express') {
      const expressRes = await callExpressBroker<{
        id: string
        checkoutUrl?: string | null
        method?: string | null
      }>({
        provider: 'mollie',
        action: 'payments.create',
        body: paymentParams,
        connection: context.expressConnection!,
      })

      if (!expressRes.ok || !expressRes.data?.id) {
        throw new Error(expressRes.error || 'Failed to create Mollie Express payment')
      }

      paymentId = expressRes.data.id
      checkoutUrl = expressRes.data.checkoutUrl ?? null
      paymentMethod = expressRes.data.method || 'ideal'
    } else {
      if (!context.mollie) {
        throw new Error('Mollie client is not configured')
      }
      const payment = await context.mollie.payments.create(paymentParams)
      paymentId = payment.id
      checkoutUrl = payment.getCheckoutUrl()
      paymentMethod = payment.method || 'ideal'
    }

    // Record transaction with base amount unit
    await payload.create({
      collection: ASAAS_SLUGS.transactions,
      data: {
        reference,
        molliePaymentId: paymentId,
        user: user?.id || undefined,
        amount: mainAmount,
        currency: currUpper as any,
        status: 'pending',
        type: 'charge',
        paymentGateway: 'mollie',
        paymentMethod: paymentMethod as any,
        acceptTerms: true,
        metadata: {
          ...sanitizedMeta,
          ...(user?.id ? { userId: user.id } : {}),
        },
      },
    })

    return {
      checkoutUrl,
      paymentId,
    }
  } catch (error: any) {
    return { error: error.message || 'Internal server error' }
  }
}
