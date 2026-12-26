'use server'

import { cache } from 'react'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import type { PublicPaymentSettings } from './PaymentSettings.provider'
import {
  inferStripeEnvironmentFromPublishableKey,
  resolveActiveStripeExpressEnvironment,
  resolveMollieOperatingMode,
  resolveStripeExpressSlot,
  resolveStripeOperatingMode,
} from './utils/expressGateway'
import { resolveStripeGeoCompliance } from './utils/stripeGeoCompliance'

export interface GetPaymentSettingsOptions {
  headers?: Headers | Record<string, string | string[] | undefined> | null
}

export async function getPaymentSettings(
  customPayload?: any,
  options?: GetPaymentSettingsOptions,
): Promise<PublicPaymentSettings> {
  let payload = customPayload
  if (!payload) {
    const configModule = await import('@payload-config')
    const config = configModule.default || configModule
    payload = await getPayload({ config })
  }
  const raw: any = await payload.findGlobal({ slug: 'payment-settings' })

  let reqHeaders = options?.headers
  if (reqHeaders === undefined) {
    try {
      reqHeaders = await getHeaders()
    } catch {
      reqHeaders = undefined
    }
  }
  const stripeGeo = await resolveStripeGeoCompliance(reqHeaders)

  const stripeMode = resolveStripeOperatingMode()
  const mollieMode = resolveMollieOperatingMode()

  const stripeExpressEnv =
    stripeMode === 'express' ? resolveActiveStripeExpressEnvironment(raw?.stripe) : undefined
  const stripeExpressSlot =
    stripeMode === 'express' && stripeExpressEnv
      ? resolveStripeExpressSlot(raw?.stripe, stripeExpressEnv)
      : null

  const stripeExpressConnected =
    Boolean(stripeExpressSlot?.accountId) &&
    Boolean(stripeExpressSlot?.publishableKey) &&
    (stripeExpressSlot?.status === 'connected' || stripeExpressSlot?.status === 'restricted')

  const mollieExpressConnected =
    Boolean(raw?.mollie?.expressAccountId) &&
    (raw?.mollie?.expressStatus === 'connected' || raw?.mollie?.expressStatus === 'restricted')

  const resolvedStripePublicKey =
    stripeMode === 'express'
      ? (stripeExpressSlot?.publishableKey ?? null)
      : (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? null)

  const resolvedStripeEnvironment =
    stripeMode === 'express'
      ? stripeExpressEnv
      : (inferStripeEnvironmentFromPublishableKey(resolvedStripePublicKey) ?? undefined)

  const settings: PublicPaymentSettings = {
    stripe: {
      enabled:
        stripeMode === 'express'
          ? Boolean(raw?.stripe?.enabled && stripeExpressConnected)
          : (raw?.stripe?.enabled ?? false),
      mode: stripeMode === 'platform' ? 'connect' : stripeMode,
      ...(resolvedStripeEnvironment ? { environment: resolvedStripeEnvironment } : {}),
      isTestMode: resolvedStripeEnvironment === 'test',
      connectedAccountId:
        stripeMode === 'express' ? (stripeExpressSlot?.accountId ?? null) : null,
      merchantUserId:
        stripeMode === 'platform' &&
        raw?.stripe?.merchantUserId &&
        typeof raw.stripe.merchantUserId === 'object'
          ? raw.stripe.merchantUserId.id
          : stripeMode === 'platform'
            ? (raw?.stripe?.merchantUserId ?? null)
            : null,
      platformFeePercent:
        stripeMode === 'platform' ? (raw?.stripe?.platformFeePercent ?? 0) : 0,
      platformPublicKey: resolvedStripePublicKey,
      geoBlocked: !stripeGeo.allowed,
      geoCountry: stripeGeo.countryCode,
      geoReason: stripeGeo.reason,
    },
    bankTransfer: {
      enabled: raw?.bankTransfer?.enabled ?? false,
      bankName: raw?.bankTransfer?.bankName ?? null,
      accountHolderName: raw?.bankTransfer?.accountHolderName ?? null,
      accountNumber: raw?.bankTransfer?.accountNumber ?? null,
      sortCode: raw?.bankTransfer?.sortCode ?? null,
      bic: raw?.bankTransfer?.iban ?? null,
      swiftCode: raw?.bankTransfer?.swiftCode ?? null,
    },
    paypal: {
      enabled: raw?.paypal?.enabled ?? false,
      clientId: raw?.paypal?.clientId ?? null,
    },
    mollie: {
      enabled:
        mollieMode === 'express'
          ? Boolean(raw?.mollie?.enabled && mollieExpressConnected)
          : (raw?.mollie?.enabled ?? false),
      mode: mollieMode === 'platform' ? 'connect' : mollieMode,
      connectedAccountId:
        mollieMode === 'express' ? (raw?.mollie?.expressAccountId ?? null) : null,
    },
    moneyTransfer: {
      enabled: raw?.moneyTransfer?.enabled ?? false,
      serviceName: raw?.moneyTransfer?.serviceName ?? null,
      serviceInstructions: raw?.moneyTransfer?.serviceInstructions ?? null,
    },
    cash: {
      instantCashEnabled: raw?.cash?.enabledInstantCash ?? false,
      cashOnDeliveryEnabled: raw?.cash?.enabledCashOnDelivery ?? false,
      cashOnDeliveryInstructions: raw?.cash?.cashOnDeliveryInstructions ?? null,
    },
  }

  return JSON.parse(JSON.stringify(settings))
}

export const getPaymentSettingsCache = cache(getPaymentSettings)
