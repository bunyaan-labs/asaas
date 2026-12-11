import type Stripe from 'stripe'
import type { Payload } from 'payload'
import { resolvePrice } from '../../currency/resolvePrice'
import { resolveStoreEnabledCurrencies } from '../../../core/static/currencies'

export interface StripeProductPriceResult {
  stripeProductId: string
  stripePriceId: string
}

/**
 * Finds or creates a Stripe Product anchored to a Payload `products` ID via
 * `metadata.payloadProductId` (falling back to exact name lookup) so plan switches
 * in Stripe Customer Portal map back reliably to the authoritative Payload product.
 */
export async function findOrCreateStripeProductForPayload(params: {
  stripe: Stripe
  stripeAccountOptions?: Stripe.RequestOptions
  payloadProductId?: string | null
  title: string
}): Promise<string> {
  const { stripe, stripeAccountOptions, payloadProductId, title } = params
  const cleanInputTitle = String(title || 'Store Product')
    .replace(/\s+[x×]\d+$/i, '')
    .trim()
  const safeName = cleanInputTitle.slice(0, 200) || 'Store Product'
  const cleanPayloadId = payloadProductId ? String(payloadProductId).trim() : ''

  if (cleanPayloadId && typeof stripe.products?.search === 'function') {
    const escapedId = cleanPayloadId.replace(/['\\]/g, '')
    const byMeta = await stripe.products
      .search(
        { query: `metadata['payloadProductId']:'${escapedId}'`, limit: 1 },
        stripeAccountOptions,
      )
      .catch(() => ({ data: [] as Stripe.Product[] }))

    const existingByMeta = byMeta.data[0]
    if (existingByMeta?.id) {
      if (
        safeName !== 'Store Product' &&
        existingByMeta.name !== safeName &&
        typeof stripe.products?.update === 'function'
      ) {
        await Promise.resolve(
          stripe.products.update(existingByMeta.id, { name: safeName }, stripeAccountOptions),
        ).catch(() => null)
      }
      return existingByMeta.id
    }
  }

  if (typeof stripe.products?.search === 'function') {
    const escapedName = safeName.replace(/['\\]/g, '')
    const byName = await stripe.products
      .search({ query: `name:'${escapedName}'`, limit: 1 }, stripeAccountOptions)
      .catch(() => ({ data: [] as Stripe.Product[] }))

    const existing = byName.data[0]
    if (existing?.id) {
      const needsMetaUpdate = cleanPayloadId && existing.metadata?.payloadProductId !== cleanPayloadId
      const needsNameSync = safeName !== 'Store Product' && existing.name !== safeName
      if ((needsMetaUpdate || needsNameSync) && typeof stripe.products?.update === 'function') {
        await Promise.resolve(
          stripe.products.update(
            existing.id,
            {
              ...(needsNameSync ? { name: safeName } : {}),
              ...(needsMetaUpdate
                ? {
                    metadata: {
                      ...(existing.metadata || {}),
                      payloadProductId: cleanPayloadId,
                    },
                  }
                : {}),
            },
            stripeAccountOptions,
          ),
        ).catch(() => null)
      }
      return existing.id
    }
  }

  const created = await stripe.products.create(
    {
      name: safeName,
      ...(cleanPayloadId ? { metadata: { payloadProductId: cleanPayloadId } } : {}),
    },
    stripeAccountOptions,
  )
  return created.id
}

/**
 * Reuses an active recurring Stripe Price matching `(stripeProductId, unitAmount, currency, interval)`
 * whenever available instead of creating duplicate Price records per checkout, keeping
 * Stripe Customer Portal plan-switching crisp and deduplicated.
 */
export async function ensureReusableStripeRecurringPrice(params: {
  stripe: Stripe
  stripeAccountOptions?: Stripe.RequestOptions
  stripeProductId: string
  unitAmount: number
  currency: string
  interval: Stripe.PriceCreateParams.Recurring.Interval
}): Promise<Stripe.Price> {
  const { stripe, stripeAccountOptions, stripeProductId, unitAmount, currency, interval } = params
  const roundedAmount = Math.round(unitAmount)
  const currLower = currency.toLowerCase()

  if (typeof stripe.prices?.list === 'function') {
    const existingList = await stripe.prices
      .list(
        {
          product: stripeProductId,
          active: true,
          currency: currLower,
          type: 'recurring',
          limit: 25,
        },
        stripeAccountOptions,
      )
      .catch(() => ({ data: [] as Stripe.Price[] }))

    const matched = existingList.data.find(
      (p) =>
        p.active &&
        p.currency.toLowerCase() === currLower &&
        p.unit_amount === roundedAmount &&
        p.recurring?.interval === interval &&
        (p.recurring?.interval_count ?? 1) === 1,
    )
    if (matched) return matched
  }

  return stripe.prices.create(
    {
      product: stripeProductId,
      unit_amount: roundedAmount,
      currency: currLower,
      recurring: { interval },
    },
    stripeAccountOptions,
  )
}

/**
 * Resolves (or creates/updates) a dynamic Stripe Billing Portal Configuration scoped
 * strictly to subscription products sharing the subscriber's current billing `interval`
 * (e.g. Monthly <-> Monthly only, never Monthly -> Yearly) and `currency`.
 *
 * Returns `undefined` safely if catalog lookup or Stripe Billing Portal Configuration
 * APIs are unavailable (falling back to Stripe's default portal configuration).
 */
export async function resolveSameIntervalPortalConfiguration(params: {
  stripe: Stripe
  stripeAccountOptions?: Stripe.RequestOptions
  payload: Payload
  subscriptionDoc: any
  stripeSubscription?: Stripe.Subscription | null
}): Promise<string | undefined> {
  const { stripe, stripeAccountOptions, payload, subscriptionDoc, stripeSubscription } = params

  if (
    typeof payload?.find !== 'function' ||
    typeof stripe?.billingPortal?.configurations?.create !== 'function'
  ) {
    return undefined
  }

  try {
    const firstStripePrice = stripeSubscription?.items?.data?.[0]?.price
    const interval = (
      firstStripePrice?.recurring?.interval ||
      subscriptionDoc?.interval ||
      'month'
    ) as Stripe.PriceCreateParams.Recurring.Interval
    const currUpper = String(
      firstStripePrice?.currency || subscriptionDoc?.currency || 'USD',
    ).toUpperCase()

    const productMap = new Map<string, Set<string>>()

    // 1. Seed current active subscription price(s) so Stripe always accepts the configuration
    for (const item of stripeSubscription?.items?.data ?? []) {
      const pId =
        typeof item.price?.product === 'string'
          ? item.price.product
          : item.price?.product?.id
      const prId = item.price?.id
      if (pId && prId) {
        if (!productMap.has(pId)) productMap.set(pId, new Set())
        productMap.get(pId)!.add(prId)
      }
    }

    // 2. Load store pricing settings & all published same-interval subscription products
    const [{ getActiveRates }, settingsDoc, productsRes] = await Promise.all([
      import('../../currency/fxSync.service').then((m) => ({
        getActiveRates: () => m.getActiveRates(payload),
      })),
      typeof payload.findGlobal === 'function'
        ? payload
            .findGlobal({ slug: 'settings' as any, depth: 0, overrideAccess: true })
            .catch(() => null)
        : Promise.resolve(null),
      payload
        .find({
          collection: 'products' as any,
          where: {
            and: [
              { isSubscription: { equals: true } },
              { subscriptionInterval: { equals: interval } },
              { _status: { not_equals: 'draft' } },
            ],
          },
          limit: 20,
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] as any[] })),
    ])

    const fxState = await getActiveRates().catch(() => ({
      base: 'USD',
      rates: {} as Record<string, number>,
      mode: 'manual' as const,
      spreadPercent: 0,
      roundingMode: 'none' as const,
    }))
    const enabledCurrencies = settingsDoc
      ? resolveStoreEnabledCurrencies(settingsDoc as Record<string, any>)
      : undefined

    const MAX_PORTAL_PRODUCTS = 10
    for (const prod of productsRes?.docs ?? []) {
      if (productMap.size >= MAX_PORTAL_PRODUCTS && prod?.id) {
        // Still allow matching prices on products already in map
        const alreadyTracked = Array.from(productMap.keys())
        if (alreadyTracked.length >= MAX_PORTAL_PRODUCTS) break
      }

      const resolved = resolvePrice({
        overrides: prod,
        targetCurrency: currUpper,
        baseCurrency: fxState.base,
        mode: fxState.mode,
        rates: fxState.rates,
        spreadPercent: fxState.spreadPercent,
        roundingMode: fxState.roundingMode,
        enabledCurrencies,
      })

      if (!resolved.available || resolved.smallestUnitAmount <= 0) continue

      const stripeProductId = await findOrCreateStripeProductForPayload({
        stripe,
        stripeAccountOptions,
        payloadProductId: String(prod.id),
        title: String(prod.title || 'Subscription Plan'),
      })

      if (productMap.size >= MAX_PORTAL_PRODUCTS && !productMap.has(stripeProductId)) {
        continue
      }

      const stripePrice = await ensureReusableStripeRecurringPrice({
        stripe,
        stripeAccountOptions,
        stripeProductId,
        unitAmount: resolved.smallestUnitAmount,
        currency: currUpper,
        interval,
      })

      if (!productMap.has(stripeProductId)) {
        productMap.set(stripeProductId, new Set())
      }
      productMap.get(stripeProductId)!.add(stripePrice.id)
    }

    const portalProducts: Stripe.BillingPortal.ConfigurationCreateParams.Features.SubscriptionUpdate.Product[] =
      Array.from(productMap.entries()).map(([product, pricesSet]) => ({
        product,
        prices: Array.from(pricesSet),
      }))

    const totalSelectablePrices = portalProducts.reduce((sum, entry) => sum + entry.prices.length, 0)
    const canSwitchPlans = portalProducts.length >= 2 || totalSelectablePrices >= 2

    const asaasPortalKey = `${currUpper}_${interval}`
    const featuresPayload: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
      customer_update: {
        enabled: true,
        allowed_updates: ['email', 'address'],
      },
      invoice_history: {
        enabled: true,
      },
      payment_method_update: {
        enabled: true,
      },
      subscription_cancel: {
        enabled: true,
        mode: 'immediately',
      },
      subscription_update: canSwitchPlans
        ? {
            enabled: true,
            default_allowed_updates: ['price'],
            proration_behavior: 'always_invoice',
            products: portalProducts,
          }
        : {
            enabled: false,
          },
    }

    if (typeof stripe.billingPortal.configurations.list === 'function') {
      const existingConfigs = await stripe.billingPortal.configurations
        .list({ active: true, limit: 25 }, stripeAccountOptions)
        .catch(() => ({ data: [] as Stripe.BillingPortal.Configuration[] }))

      const matchedCfg = existingConfigs.data.find(
        (cfg) => cfg.metadata?.asaasPortalKey === asaasPortalKey,
      )
      if (matchedCfg && typeof stripe.billingPortal.configurations.update === 'function') {
        const updated = await stripe.billingPortal.configurations.update(
          matchedCfg.id,
          { features: featuresPayload },
          stripeAccountOptions,
        )
        return updated.id
      }
    }

    const created = await stripe.billingPortal.configurations.create(
      {
        features: featuresPayload,
        metadata: { asaasPortalKey },
      },
      stripeAccountOptions,
    )
    return created.id
  } catch (err: any) {
    payload?.logger?.warn?.(
      `[StripePortal] Dynamic same-interval portal configuration skipped (using default portal): ${err?.message || err}`,
    )
    return undefined
  }
}
