import type { Endpoint, PayloadRequest } from 'payload'
import Stripe from 'stripe'
import {
  stripeWebhookHandlers,
  resolveConnectedAccount,
  STRIPE_API_VERSION,
  ASAAS_SLUGS,
} from '../index'
import { notifyMultisitesWebhookSignatureFailure } from '../../multisites/securityDetectorsBridge'
import {
  buildStripeExpressSectionUpdate,
  callExpressBroker,
  type ExpressConnectionRecord,
  type ExpressStripeEnvironment,
  readStripeExpressConnections,
  resolveActiveStripeExpressEnvironment,
  resolveStripeExpressSlot,
  resolveStripeOperatingMode,
  verifyExpressBrokerSignature,
} from '../utils/expressGateway'

/**
 * Lightweight broker-backed Stripe shim passed to webhook handlers in Express mode
 * so subscription/invoice handlers can fetch related objects without local secret keys.
 */
function createExpressStripeWebhookProxy(connection: ExpressConnectionRecord): Stripe {
  return {
    invoices: {
      retrieve: async (invoiceId: string) => {
        const res = await callExpressBroker({
          provider: 'stripe',
          action: 'invoices.retrieve',
          body: { invoiceId },
          connection,
        })
        if (!res.ok) throw new Error(res.error || 'Express invoice retrieve failed')
        return res.data
      },
    },
    subscriptions: {
      retrieve: async (subscriptionId: string) => {
        const res = await callExpressBroker({
          provider: 'stripe',
          action: 'subscriptions.retrieve',
          body: { subscriptionId },
          connection,
        })
        if (!res.ok) throw new Error(res.error || 'Express subscription retrieve failed')
        return res.data
      },
    },
    products: {
      retrieve: async (productId: string) => {
        const res = await callExpressBroker({
          provider: 'stripe',
          action: 'products.retrieve',
          body: { productId },
          connection,
        })
        if (!res.ok) throw new Error(res.error || 'Express product retrieve failed')
        return res.data
      },
    },
  } as unknown as Stripe
}

async function syncExpressAccountLifecycle(
  event: Stripe.Event,
  payload: PayloadRequest['payload'],
  targetEnvironment: ExpressStripeEnvironment,
) {
  const current: any = await payload
    .findGlobal({ slug: ASAAS_SLUGS.paymentSettings as any, depth: 0, overrideAccess: true })
    .catch(() => null)
  const stripeSection = current?.stripe || {}
  const activeEnvironment = resolveActiveStripeExpressEnvironment(stripeSection)
  const existingSlot = resolveStripeExpressSlot(stripeSection, targetEnvironment)
  if (!existingSlot) return

  if (event.type === 'account.updated') {
    const account = event.data.object as Stripe.Account
    const status = account.charges_enabled && account.payouts_enabled ? 'connected' : 'restricted'
    const nextSlot: ExpressConnectionRecord = {
      ...existingSlot,
      status,
      chargesEnabled: Boolean(account.charges_enabled),
      payoutsEnabled: Boolean(account.payouts_enabled),
    }

    const updatedSection = buildStripeExpressSectionUpdate(stripeSection, {
      activeEnvironment,
      ...(targetEnvironment === 'live' ? { liveSlot: nextSlot } : { testSlot: nextSlot }),
    })

    await payload.updateGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      data: {
        stripe: updatedSection,
      } as any,
      overrideAccess: true,
    })
  } else if (event.type === 'account.application.deauthorized') {
    const nextSlot: ExpressConnectionRecord = {
      ...existingSlot,
      status: 'disconnected',
      chargesEnabled: false,
      payoutsEnabled: false,
      gatewaySecret: '',
    }

    const updatedSection = buildStripeExpressSectionUpdate(stripeSection, {
      activeEnvironment,
      ...(targetEnvironment === 'live' ? { liveSlot: nextSlot } : { testSlot: nextSlot }),
      enabled:
        targetEnvironment === activeEnvironment ? false : Boolean(stripeSection?.enabled),
    })

    await payload.updateGlobal({
      slug: ASAAS_SLUGS.paymentSettings as any,
      data: {
        stripe: updatedSection,
      } as any,
      overrideAccess: true,
    })
  }
}

/**
 * Syncs account capability/status changes from Stripe back to the collection.
 */
async function handleAccountUpdated(event: Stripe.Event, payload: PayloadRequest['payload']) {
  const account = event.data.object as Stripe.Account
  const accountId = account.id

  const status = account.charges_enabled && account.payouts_enabled ? 'connected' : 'restricted'

  const accountName =
    account.business_profile?.name ||
    account.settings?.dashboard?.display_name ||
    account.email ||
    null

  try {
    const result = await payload.find({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: { connectedAccountId: { equals: accountId } },
      limit: 1,
      depth: 0,
    })
    const doc = result.docs[0] as any
    if (doc) {
      await payload.update({
        collection: ASAAS_SLUGS.stripeConnectedAccounts,
        id: doc.id,
        data: {
          connectedAccountStatus: status,
          connectedAccountName: accountName,
          chargesEnabled: account.charges_enabled ?? false,
          payoutsEnabled: account.payouts_enabled ?? false,
        },
      })
      payload.logger?.info?.(
        `[stripe-webhook] account.updated → user ${doc.user} status: ${status}`,
      )
    }
  } catch (err: any) {
    payload.logger?.error?.(`[stripe-webhook] handleAccountUpdated failed: ${err?.message || err}`)
  }
}

/**
 * Called when a user disconnects from the platform via their Stripe Dashboard.
 * Marks the collection document as disconnected.
 */
async function handleAccountDeauthorized(event: Stripe.Event, payload: PayloadRequest['payload']) {
  const accountId = (event as any).account as string | undefined
  if (!accountId) return

  try {
    const result = await payload.find({
      collection: ASAAS_SLUGS.stripeConnectedAccounts,
      where: { connectedAccountId: { equals: accountId } },
      limit: 1,
      depth: 0,
    })
    const doc = result.docs[0] as any
    if (doc) {
      await payload.update({
        collection: ASAAS_SLUGS.stripeConnectedAccounts,
        id: doc.id,
        data: {
          connectedAccountStatus: 'disconnected',
          chargesEnabled: false,
          payoutsEnabled: false,
        },
      })
      payload.logger?.info?.(
        `[stripe-webhook] Account ${accountId} deauthorized — user ${doc.user} marked disconnected`,
      )
    }
  } catch (err: any) {
    payload.logger?.error?.(
      `[stripe-webhook] handleAccountDeauthorized failed: ${err?.message || err}`,
    )
  }
}

/**
 * POST /api/stripe-webhook
 *
 * Handles both Direct and Connect mode Stripe webhook events.
 */
export const stripeWebhookEndpoint: Endpoint = {
  path: '/stripe-webhook',
  method: 'post',
  handler: async (req: PayloadRequest): Promise<Response> => {
    const operatingMode = resolveStripeOperatingMode()
    const clientIp =
      req.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers?.get('x-real-ip')?.trim() ||
      req.headers?.get('cf-connecting-ip')?.trim() ||
      undefined

    const rawBody = await req.text?.()
    if (!rawBody) {
      return Response.json({ error: 'Missing request body' }, { status: 400 })
    }

    // ── EXPRESS MODE (Default when no STRIPE_SECRET_KEY in .env) ─────────────
    if (operatingMode === 'express') {
      const dual = await readStripeExpressConnections(req.payload)
      const envHintRaw = req.headers?.get('x-bunyaan-environment')?.trim().toLowerCase()
      const candidates: Array<{ env: ExpressStripeEnvironment; conn: ExpressConnectionRecord }> = []

      const pushIfSecret = (env: ExpressStripeEnvironment, conn: ExpressConnectionRecord | null) => {
        if (conn?.gatewaySecret) {
          candidates.push({ env, conn })
        }
      }

      if (envHintRaw === 'live') {
        pushIfSecret('live', dual.live)
        pushIfSecret('test', dual.test)
      } else if (envHintRaw === 'test') {
        pushIfSecret('test', dual.test)
        pushIfSecret('live', dual.live)
      } else if (dual.activeEnvironment === 'live') {
        pushIfSecret('live', dual.live)
        pushIfSecret('test', dual.test)
      } else {
        pushIfSecret('test', dual.test)
        pushIfSecret('live', dual.live)
      }

      if (candidates.length === 0) {
        req.payload.logger?.error?.(
          '[stripe-webhook] Express gateway secret is not configured in payment-settings',
        )
        return Response.json({ error: 'Express webhook not configured' }, { status: 503 })
      }

      const bSignature = req.headers?.get('x-bunyaan-signature')
      const bTimestamp = req.headers?.get('x-bunyaan-timestamp')

      const matched = candidates.find(({ conn }) =>
        verifyExpressBrokerSignature(rawBody, bSignature, bTimestamp, conn.gatewaySecret),
      )

      if (!matched) {
        req.payload.logger?.error?.('[stripe-webhook] Express HMAC signature verification failed')
        notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'stripe', ip: clientIp })
        return Response.json({ error: 'Webhook verification failed' }, { status: 400 })
      }

      let event: Stripe.Event
      try {
        event = JSON.parse(rawBody) as Stripe.Event
      } catch {
        return Response.json({ error: 'Invalid JSON payload' }, { status: 400 })
      }

      if (event.type === 'account.updated' || event.type === 'account.application.deauthorized') {
        await syncExpressAccountLifecycle(event, req.payload, matched.env)
        return Response.json({ received: true })
      }

      const handler = stripeWebhookHandlers[event.type as keyof typeof stripeWebhookHandlers]
      const connectedAccountId =
        matched.conn.accountId || ((event as any).account as string | undefined)

      if (handler) {
        try {
          await handler({
            event,
            payload: req.payload,
            stripe: createExpressStripeWebhookProxy(matched.conn),
            connectedAccountId,
            userId: null,
          })
        } catch (err: any) {
          req.payload.logger?.error?.(
            `[stripe-webhook] Express handler for ${event.type} threw:`,
            err,
          )
          return Response.json({ error: 'handler_failed' }, { status: 500 })
        }
      }

      return Response.json({ received: true })
    }

    // ── DIRECT / SELF-HOSTED PLATFORM MODE (.env STRIPE_SECRET_KEY) ──────────
    const platformSecretKey = process.env.STRIPE_SECRET_KEY
    if (!platformSecretKey) {
      req.payload.logger?.error?.('[stripe-webhook] STRIPE_SECRET_KEY is not configured')
      return Response.json({ error: 'Platform not configured' }, { status: 503 })
    }

    const connectWebhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET
    const directWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!connectWebhookSecret && !directWebhookSecret) {
      req.payload.logger?.error?.(
        '[stripe-webhook] No webhook secret is configured (set STRIPE_WEBHOOK_SECRET or STRIPE_CONNECT_WEBHOOK_SECRET)',
      )
      return Response.json({ error: 'Webhook secret not configured' }, { status: 503 })
    }

    const signature = req.headers?.get('stripe-signature')
    if (!signature) {
      notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'stripe', ip: clientIp })
      return Response.json({ error: 'Missing stripe-signature header' }, { status: 400 })
    }

    const stripe = new Stripe(platformSecretKey, { apiVersion: STRIPE_API_VERSION as any })

    // ── Attempt signature verification ──────────────────────────────────────
    let event: Stripe.Event | null = null
    let verifiedWith: 'connect' | 'direct' | null = null

    if (connectWebhookSecret) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, connectWebhookSecret)
        verifiedWith = 'connect'
      } catch {
        // fall through to direct
      }
    }

    if (!event && directWebhookSecret) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, directWebhookSecret)
        verifiedWith = 'direct'
      } catch (err: any) {
        req.payload.logger?.error?.(
          '[stripe-webhook] Signature verification failed with all secrets:',
          err.message,
        )
        notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'stripe', ip: clientIp })
        return Response.json({ error: 'Webhook verification failed' }, { status: 400 })
      }
    }

    if (!event) {
      notifyMultisitesWebhookSignatureFailure(req.payload, { source: 'stripe', ip: clientIp })
      return Response.json({ error: 'Webhook verification failed' }, { status: 400 })
    }

    const connectedAccountId = (event as any).account as string | undefined

    req.payload.logger?.info?.(
      `[stripe-webhook] ${event.type} [${verifiedWith} mode]${connectedAccountId ? ` (account: ${connectedAccountId})` : ''}`,
    )

    // ── Connect lifecycle events ─────────────────────────────────────────────
    if (event.type === 'account.updated') {
      await handleAccountUpdated(event, req.payload)
      return Response.json({ received: true })
    }

    if (event.type === 'account.application.deauthorized') {
      await handleAccountDeauthorized(event, req.payload)
      return Response.json({ received: true })
    }

    // ── Payment event handlers ───────────────────────────────────────────────
    const handler = stripeWebhookHandlers[event.type as keyof typeof stripeWebhookHandlers]

    let userId: string | null = null
    if (connectedAccountId) {
      const resolved = await resolveConnectedAccount(connectedAccountId)
      userId = resolved?.userId ?? null
      if (!userId) {
        req.payload.logger?.warn?.(
          `[stripe-webhook] No user found for connected account ${connectedAccountId}`,
        )
      }
    }

    if (handler) {
      try {
        await handler({ event, payload: req.payload, stripe, connectedAccountId, userId })
      } catch (err: any) {
        req.payload.logger?.error?.(`[stripe-webhook] Handler for ${event.type} threw:`, err)
        return Response.json({ error: 'handler_failed' }, { status: 500 })
      }
    } else {
      req.payload.logger?.info?.(
        `[stripe-webhook] No handler registered for event type: ${event.type}`,
      )
    }

    return Response.json({ received: true })
  },
}
