import type { Endpoint, Payload } from 'payload'
import { dispatchAdminAlert } from '../channels/alerts'
import { MANAGED_CLOUD_CONFIG, resolveManagedTierEntitlement } from '../constants/managedCloud'
import {
  cacheTenantEntitlement,
  deriveTenantId,
  getManagedBillingStatus,
  getManagedUsageAnalytics,
  signManagedRequest,
  verifyManagedWebhookSignature,
  verifyTenantSubscription,
} from '../services/managedQuota'
import type {
  BillingWebhookEvent,
  NotificationSettingsData,
  SubscriptionActionRequest,
} from '../types'
import { getNotificationsConfig } from '../utils/config'
import { isRequestAdmin, type IsAdminCheck } from '../utils/roles'

async function resolveAuthenticatedUser(req: any): Promise<any> {
  let user = req?.user
  if (!user && req?.headers && typeof req?.payload?.auth === 'function') {
    try {
      const authRes = await req.payload.auth({ headers: req.headers })
      user = authRes?.user
    } catch {
      // Treat as unauthenticated
    }
  }
  return user || null
}

async function readSettingsDoc(
  payload: Payload,
  settingsSlug: string,
): Promise<NotificationSettingsData> {
  const doc = await payload
    .findGlobal({ slug: settingsSlug as any, overrideAccess: true })
    .catch(() => ({}))
  return (doc || {}) as unknown as NotificationSettingsData
}

function buildGatewayHeaders(
  settings: NotificationSettingsData,
  bodyStr: string,
): Record<string, string> {
  const tenantId = deriveTenantId(settings)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(settings.saasApiKey
      ? {
          Authorization: `Bearer ${settings.saasApiKey}`,
          'X-SaaS-Key': settings.saasApiKey,
        }
      : {}),
    ...(tenantId ? { 'X-Tenant-ID': tenantId } : {}),
  }
  if (settings.saasSecretKey) {
    const signed = signManagedRequest(bodyStr, settings.saasSecretKey)
    headers['X-Bunyaan-Signature'] = signed.signature
    headers['X-Bunyaan-Timestamp'] = signed.timestamp
  }
  return headers
}

export interface BillingEndpointsOptions {
  endpointPrefix: string
  settingsGlobal: string
  isAdmin: IsAdminCheck
  saasGatewayUrl?: string
  inboundWebhookSecret?: string
}

/**
 * Creates the custom REST endpoints used by the CMS Admin Dashboard and bunyaan.io
 * to connect keys, inspect usage/history/warnings, manage tier upgrades/downgrades/cancellations,
 * and receive signed billing & quota webhooks.
 */
export function createBillingEndpoints(options: BillingEndpointsOptions): Endpoint[] {
  const { endpointPrefix, settingsGlobal, isAdmin, saasGatewayUrl, inboundWebhookSecret } = options

  const requireAdminUser = async (req: any) => {
    const user = await resolveAuthenticatedUser(req)
    if (!user) {
      return {
        ok: false as const,
        response: Response.json({ error: 'Unauthorized' }, { status: 401 }),
      }
    }
    if (!isRequestAdmin({ user, payload: req.payload }, isAdmin)) {
      return {
        ok: false as const,
        response: Response.json({ error: 'Forbidden' }, { status: 403 }),
      }
    }
    return { ok: true as const, user }
  }

  return [
    // ── 1. GET {prefix}/billing/status ──────────────────────────────────────────
    {
      path: `${endpointPrefix}/billing/status`,
      method: 'get',
      handler: async (req: any) => {
        const authCheck = await requireAdminUser(req)
        if (!authCheck.ok) return authCheck.response

        try {
          const settings = await readSettingsDoc(req.payload, settingsGlobal)
          const status = await getManagedBillingStatus({
            payload: req.payload,
            settings,
            gatewayUrl: saasGatewayUrl,
          })
          return Response.json(status)
        } catch (err: any) {
          return Response.json(
            { error: err?.message || 'Failed to read billing status' },
            { status: 500 },
          )
        }
      },
    },

    // ── 1b. GET {prefix}/billing/analytics ──────────────────────────────────────
    {
      path: `${endpointPrefix}/billing/analytics`,
      method: 'get',
      handler: async (req: any) => {
        const authCheck = await requireAdminUser(req)
        if (!authCheck.ok) return authCheck.response

        try {
          const settings = await readSettingsDoc(req.payload, settingsGlobal)
          const analytics = await getManagedUsageAnalytics({
            payload: req.payload,
            settings,
            gatewayUrl: saasGatewayUrl,
          })
          return Response.json(analytics)
        } catch (err: any) {
          return Response.json(
            { error: err?.message || 'Failed to read usage analytics' },
            { status: 500 },
          )
        }
      },
    },

    // ── 2. POST {prefix}/billing/connect ────────────────────────────────────────
    {
      path: `${endpointPrefix}/billing/connect`,
      method: 'post',
      handler: async (req: any) => {
        const authCheck = await requireAdminUser(req)
        if (!authCheck.ok) return authCheck.response

        try {
          const body = ((await req.json?.().catch(() => ({}))) || {}) as {
            tenantId?: string
            saasApiKey?: string
            saasSecretKey?: string
            saasPlan?: string
          }

          const tenantId = String(body.tenantId || '').trim()
          const saasApiKey = String(body.saasApiKey || '').trim()
          const saasSecretKey = String(body.saasSecretKey || '').trim()

          if (!tenantId || !saasApiKey) {
            return Response.json(
              { success: false, error: 'Both tenantId and saasApiKey are required.' },
              { status: 400 },
            )
          }

          const currentSettings = await readSettingsDoc(req.payload, settingsGlobal)
          const pluginConfig = getNotificationsConfig(req.payload)
          const resolvedGw = saasGatewayUrl || pluginConfig.saasGatewayUrl

          const verifyResult = await verifyTenantSubscription({
            settings: {
              ...currentSettings,
              mode: 'saas',
              tenantId,
              saasApiKey,
              saasSecretKey: saasSecretKey || currentSettings.saasSecretKey,
              saasPlan: body.saasPlan || currentSettings.saasPlan,
              saasStatus: 'active',
            },
            gatewayUrl: resolvedGw,
            remoteSync: true,
          })

          if (!verifyResult.valid) {
            return Response.json(
              {
                success: false,
                error: verifyResult.error || 'Could not verify subscription credentials.',
              },
              { status: 401 },
            )
          }

          const nextSettingsPatch: Record<string, any> = {
            enabled: true,
            mode: 'saas',
            tenantId,
            saasApiKey,
            saasPlan: verifyResult.plan,
            saasStatus: verifyResult.status,
          }
          if (saasSecretKey) {
            nextSettingsPatch.saasSecretKey = saasSecretKey
          }

          await req.payload.updateGlobal({
            slug: settingsGlobal as any,
            data: nextSettingsPatch,
            overrideAccess: true,
          })

          await cacheTenantEntitlement(tenantId, {
            plan: verifyResult.plan,
            status: verifyResult.status,
            cancelAtPeriodEnd: verifyResult.cancelAtPeriodEnd,
          })

          const updatedSettings: NotificationSettingsData = {
            ...currentSettings,
            ...nextSettingsPatch,
          }
          const status = await getManagedBillingStatus({
            payload: req.payload,
            settings: updatedSettings,
            gatewayUrl: resolvedGw,
          })

          return Response.json({ success: true, status })
        } catch (err: any) {
          return Response.json(
            { success: false, error: err?.message || 'Failed to connect subscription keys' },
            { status: 500 },
          )
        }
      },
    },

    // ── 3. POST {prefix}/billing/subscription ───────────────────────────────────
    {
      path: `${endpointPrefix}/billing/subscription`,
      method: 'post',
      handler: async (req: any) => {
        const authCheck = await requireAdminUser(req)
        if (!authCheck.ok) return authCheck.response

        try {
          const body = ((await req.json?.().catch(() => ({}))) || {}) as SubscriptionActionRequest
          const action = body.action

          if (
            !action ||
            !['subscribe', 'upgrade', 'downgrade', 'cancel', 'resume', 'portal-session'].includes(
              action,
            )
          ) {
            return Response.json(
              { success: false, action, error: 'Unsupported subscription action' },
              { status: 400 },
            )
          }

          const currentSettings = await readSettingsDoc(req.payload, settingsGlobal)
          const pluginConfig = getNotificationsConfig(req.payload)
          const gatewayBase = (
            saasGatewayUrl ||
            pluginConfig.saasGatewayUrl ||
            MANAGED_CLOUD_CONFIG.gatewayUrl
          ).replace(/\/+$/, '')
          const portalBase = (
            currentSettings.billingPortalUrl || MANAGED_CLOUD_CONFIG.billingPortalUrl
          ).replace(/\/+$/, '')
          const tenantId = deriveTenantId(currentSettings)

          // Unconnected subscribe request -> redirect to bunyaan.io/connect
          if (!currentSettings.saasApiKey && action === 'subscribe') {
            const tierSlug = resolveManagedTierEntitlement(body.targetPlan).id
            const callbackUrl =
              body.returnUrl || `${portalBase}/connect?plan=${encodeURIComponent(tierSlug)}`
            const redirectUrl = body.returnUrl
              ? `${portalBase}/connect?callback_url=${encodeURIComponent(callbackUrl)}&plan=${encodeURIComponent(tierSlug)}`
              : `${portalBase}/connect?plan=${encodeURIComponent(tierSlug)}`
            return Response.json({
              success: true,
              action,
              redirectUrl,
            })
          }

          if (!currentSettings.saasApiKey || !tenantId) {
            return Response.json(
              {
                success: false,
                action,
                error: 'No connected SaaS subscription found. Connect keys first.',
              },
              { status: 400 },
            )
          }

          // Portal session action (Stripe / Bunyaan billing portal redirect)
          if (action === 'portal-session') {
            const payloadStr = JSON.stringify({
              tenantId,
              returnUrl: body.returnUrl,
            })
            try {
              const gwRes = await fetch(`${gatewayBase}/tenant/portal-session`, {
                method: 'POST',
                headers: buildGatewayHeaders(currentSettings, payloadStr),
                body: payloadStr,
                signal: AbortSignal.timeout(6000),
              })
              if (gwRes.ok) {
                const json = (await gwRes.json().catch(() => ({}))) as { url?: string }
                if (json.url) {
                  return Response.json({ success: true, action, redirectUrl: json.url })
                }
              }
            } catch {
              // Fall back to direct portal URL below
            }
            return Response.json({
              success: true,
              action,
              redirectUrl: `${portalBase}/account/subscriptions?tenant_id=${encodeURIComponent(tenantId)}`,
            })
          }

          // Tier change / cancel / resume
          const targetEntitlement = body.targetPlan
            ? resolveManagedTierEntitlement(body.targetPlan)
            : resolveManagedTierEntitlement(currentSettings.saasPlan)

          const payloadStr = JSON.stringify({
            tenantId,
            action,
            targetPlan: targetEntitlement.id,
            returnUrl: body.returnUrl,
          })

          let remoteHandled = false
          let redirectUrl: string | undefined
          let remotePlan = targetEntitlement.name
          let remoteStatus: NotificationSettingsData['saasStatus'] =
            action === 'cancel' ? 'canceled' : 'active'
          let cancelAtPeriodEnd = action === 'cancel'

          try {
            const gwRes = await fetch(`${gatewayBase}/tenant/subscription`, {
              method: 'POST',
              headers: buildGatewayHeaders(currentSettings, payloadStr),
              body: payloadStr,
              signal: AbortSignal.timeout(8000),
            })

            if (gwRes.status >= 400 && gwRes.status < 500) {
              const errData = (await gwRes.json().catch(() => ({}))) as { error?: string }
              return Response.json(
                {
                  success: false,
                  action,
                  error: errData.error || `Billing service rejected request (HTTP ${gwRes.status})`,
                },
                { status: gwRes.status },
              )
            }

            if (gwRes.ok) {
              remoteHandled = true
              const gwJson = (await gwRes.json().catch(() => ({}))) as {
                checkoutUrl?: string
                redirectUrl?: string
                plan?: string
                status?: NotificationSettingsData['saasStatus']
                cancelAtPeriodEnd?: boolean
              }
              redirectUrl = gwJson.checkoutUrl || gwJson.redirectUrl
              if (gwJson.plan) remotePlan = resolveManagedTierEntitlement(gwJson.plan).name
              if (gwJson.status) remoteStatus = gwJson.status
              if (typeof gwJson.cancelAtPeriodEnd === 'boolean') {
                cancelAtPeriodEnd = gwJson.cancelAtPeriodEnd
              }
            }
          } catch {
            // Gateway offline / sandboxed — proceed with local state sync if direct update, or provide checkout link on upgrade
            if (
              (action === 'subscribe' || action === 'upgrade') &&
              targetEntitlement.id !== 'free' &&
              !remoteHandled
            ) {
              // Keep state updated ONLY if already verified or redirect to portal checkout when offline
              redirectUrl = `${portalBase}/connect?plan=${encodeURIComponent(targetEntitlement.id)}&tenant_id=${encodeURIComponent(tenantId)}${body.returnUrl ? `&callback_url=${encodeURIComponent(body.returnUrl)}` : ''}`
            }
          }

          // When immediate change happened (gateway confirmed, downgrade to free, cancel, resume, or offline dev sync)
          if (
            !redirectUrl ||
            remoteHandled ||
            action === 'cancel' ||
            action === 'resume' ||
            action === 'downgrade'
          ) {
            const updatedPatch: Record<string, any> = {
              saasPlan:
                action === 'cancel' || action === 'resume'
                  ? currentSettings.saasPlan || remotePlan
                  : remotePlan,
              saasStatus: remoteStatus,
            }

            await req.payload.updateGlobal({
              slug: settingsGlobal as any,
              data: updatedPatch,
              overrideAccess: true,
            })

            await cacheTenantEntitlement(tenantId, {
              plan: updatedPatch.saasPlan,
              status: remoteStatus || 'active',
              cancelAtPeriodEnd,
            })

            await dispatchAdminAlert(req.payload, {
              title:
                action === 'cancel'
                  ? 'Managed Notification Subscription Canceled'
                  : action === 'resume'
                    ? 'Managed Notification Subscription Resumed'
                    : `Notification Plan Updated to ${updatedPatch.saasPlan}`,
              description:
                action === 'cancel'
                  ? 'Managed Socket, Web Push, Telegram, and WhatsApp channels have been paused.'
                  : `Your Managed Notification tier is now ${updatedPatch.saasPlan} (${remoteStatus}).`,
              classification: action === 'cancel' ? 'warning' : 'info',
              priority: '4',
              alertType: `billing_${action}`,
              url: '/admin/globals/notification-settings',
            }).catch(() => {})
          }

          const refreshedSettings = await readSettingsDoc(req.payload, settingsGlobal)
          const status = await getManagedBillingStatus({
            payload: req.payload,
            settings: refreshedSettings,
            gatewayUrl: gatewayBase,
          })

          return Response.json({
            success: true,
            action,
            ...(redirectUrl ? { redirectUrl } : {}),
            status,
          })
        } catch (err: any) {
          return Response.json(
            { success: false, error: err?.message || 'Subscription action failed' },
            { status: 500 },
          )
        }
      },
    },

    // ── 4. POST {prefix}/billing/webhook ────────────────────────────────────────
    {
      path: `${endpointPrefix}/billing/webhook`,
      method: 'post',
      handler: async (req: any) => {
        try {
          const rawBody = (await req.text?.()) || ''
          const settings = await readSettingsDoc(req.payload, settingsGlobal)
          const pluginConfig = getNotificationsConfig(req.payload)
          const secret =
            settings.saasSecretKey ||
            inboundWebhookSecret ||
            pluginConfig.webhooks?.inboundSecret ||
            process.env.NOTIFICATIONS_WEBHOOK_SECRET

          const sigHeader =
            req.headers?.get?.('x-bunyaan-billing-signature') ||
            req.headers?.get?.('x-bunyaan-signature') ||
            req.headers?.get?.('x-webhook-signature') ||
            ''
          const tsHeader = req.headers?.get?.('x-bunyaan-timestamp') || undefined

          if (!secret || !verifyManagedWebhookSignature(rawBody, sigHeader, secret, tsHeader)) {
            return Response.json({ error: 'Invalid billing webhook signature' }, { status: 401 })
          }

          const eventPayload = (rawBody ? JSON.parse(rawBody) : {}) as BillingWebhookEvent
          if (!eventPayload?.event || !eventPayload?.tenantId) {
            return Response.json({ error: 'Malformed billing webhook payload' }, { status: 400 })
          }

          if (settings.tenantId && eventPayload.tenantId !== settings.tenantId) {
            return Response.json({ error: 'Tenant ID mismatch' }, { status: 403 })
          }

          const nextPatch: Record<string, any> = {}
          const entitlement = resolveManagedTierEntitlement(
            eventPayload.plan || settings.saasPlan || 'Free',
          )

          if (
            eventPayload.event === 'subscription.activated' ||
            eventPayload.event === 'subscription.upgraded' ||
            eventPayload.event === 'subscription.downgraded'
          ) {
            nextPatch.saasPlan = entitlement.name
            nextPatch.saasStatus = eventPayload.status || 'active'
          } else if (eventPayload.event === 'subscription.canceled') {
            nextPatch.saasStatus = 'canceled'
          } else if (eventPayload.event === 'subscription.past_due') {
            nextPatch.saasStatus = 'past_due'
          } else if (eventPayload.event === 'keys.rotated') {
            if (eventPayload.saasApiKey) nextPatch.saasApiKey = eventPayload.saasApiKey
            if (eventPayload.saasSecretKey) nextPatch.saasSecretKey = eventPayload.saasSecretKey
          }

          if (Object.keys(nextPatch).length > 0) {
            await req.payload.updateGlobal({
              slug: settingsGlobal as any,
              data: nextPatch,
              overrideAccess: true,
            })

            await cacheTenantEntitlement(eventPayload.tenantId, {
              plan: nextPatch.saasPlan || settings.saasPlan || 'Free',
              status: nextPatch.saasStatus || settings.saasStatus || 'active',
              cancelAtPeriodEnd: eventPayload.cancelAtPeriodEnd,
            })
          }

          // Alert admin in-app
          const alertTitles: Record<
            string,
            { title: string; classification: 'info' | 'warning' | 'danger' }
          > = {
            'subscription.activated': {
              title: `Managed Subscription Activated (${entitlement.name})`,
              classification: 'info',
            },
            'subscription.upgraded': {
              title: `Plan Upgraded to ${entitlement.name}`,
              classification: 'info',
            },
            'subscription.downgraded': {
              title: `Plan Changed to ${entitlement.name}`,
              classification: 'info',
            },
            'subscription.canceled': {
              title: 'Managed Subscription Canceled',
              classification: 'warning',
            },
            'subscription.past_due': {
              title: 'Managed Billing Payment Past Due',
              classification: 'danger',
            },
            'quota.warning': {
              title: `${String(eventPayload.channel || 'Notification').toUpperCase()} Quota Warning`,
              classification: 'warning',
            },
            'quota.exceeded': {
              title: `${String(eventPayload.channel || 'Notification').toUpperCase()} Quota Exhausted`,
              classification: 'danger',
            },
            'keys.rotated': {
              title: 'Managed Subscription Keys Rotated',
              classification: 'info',
            },
          }

          const meta = alertTitles[eventPayload.event]
          if (meta) {
            await dispatchAdminAlert(req.payload, {
              title: meta.title,
              description:
                eventPayload.event === 'quota.warning' || eventPayload.event === 'quota.exceeded'
                  ? `Channel ${eventPayload.channel || ''} usage is ${eventPayload.currentUsage ?? 0}/${eventPayload.limit ?? 0}.`
                  : `Billing portal event '${eventPayload.event}' processed for tenant ${eventPayload.tenantId}.`,
              classification: meta.classification,
              priority: meta.classification === 'danger' ? '5' : '4',
              alertType: eventPayload.event,
              url: '/admin/globals/notification-settings',
            }).catch(() => {})
          }

          return Response.json({ received: true, event: eventPayload.event })
        } catch (err: any) {
          return Response.json({ error: err?.message || 'Billing webhook error' }, { status: 500 })
        }
      },
    },
  ]
}
