import type { Payload, PayloadRequest } from 'payload'
import {
  eventRegistry as moduleEventRegistry,
  type NotificationChannel,
} from '../registry/eventRegistry'
import type { NotificationCategory, NotifyRecipient, RecipientInfo } from '../types'
import { dispatchEmail } from '../channels/email'
import { dispatchSMS } from '../channels/sms'
import { dispatchRealtime } from '../channels/realtime'
import { dispatchDatabase } from '../channels/database'
import { dispatchAlert, dispatchAdminAlert } from '../channels/alerts'
import { dispatchPush } from '../channels/push'
import { dispatchApprise, dispatchTelegram, dispatchWhatsApp } from '../channels/apprise'
import { dispatchViaSaasGateway } from './saasGateway'
import { resolveAllowedChannels } from '../services/channelRouter'
import { dispatchOutboundWebhook } from '../webhooks/outboundWebhook'
import type { AlertClassification, AlertPriority } from '../collections/Alerts'
import { getEmailContent, resolveEventChannelTemplate } from '../templates/defaultContent'
import { renderEmailTemplate, resolveBrandIdentity, resolveServerUrl } from '../templates/compiler'
import type { RenderEmailTemplateOptions } from '../templates/types'
import {
  getNotificationsConfig,
  getEventRegistryFromPayload,
  resolveAdminUsers,
} from '../utils/config'
import { logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'
import { sanitizeNotificationData } from '../utils/sanitizeData'
import { normalizePhoneToE164, sanitizeUrl } from '../utils/validation'
import { NOTIFICATION_PREFERENCES_LIMIT } from '../constants/limits'

export type { NotifyRecipient, RecipientInfo } from '../types'

export interface NotifyOptions<TData = any> {
  event: string
  data?: TData
  channels?: NotificationChannel[]
  recipients?: NotifyRecipient
  locale?: string
  category?: NotificationCategory
  /**
   * When `true`, bypasses user category opt-outs and quiet hours (e.g. OTP, password reset).
   */
  critical?: boolean
  subject?: string
  content?: string
  /**
   * Rich HTML content specifically for email notifications.
   * If omitted, falls back to `content`.
   */
  emailContent?: string
  /**
   * Pre-rendered full HTML email override (skips wrapping in base layout if provided).
   */
  html?: string
  smsContent?: string
  whatsappText?: string
  telegramText?: string
  telegramChatId?: string
  appriseTags?: string | string[]
  appriseUrls?: string | string[]
  push?: {
    title?: string
    body?: string
    url?: string
    icon?: string
    badge?: string
    tag?: string
  }
  cta?: { url: string; buttonLabel: string }
  templateOptions?: Partial<RenderEmailTemplateOptions>
  payload?: Payload
  req?: PayloadRequest
  /**
   * Optional configuration when the persistent in-app 'alert' channel is dispatched.
   */
  alert?: {
    title?: string
    description?: string
    classification?: AlertClassification
    priority?: AlertPriority
    icon?: string
    url?: string
    alertType?: string
    reference?: {
      relationTo: string
      value: string | number
    }
    isDismissible?: boolean
    expiresAt?: string
  }
}

export interface NotifyResult {
  success: boolean
  channelsDispatched: NotificationChannel[]
  errors?: string[]
}

function normalizeRecipient(rec: string | RecipientInfo): RecipientInfo {
  if (typeof rec === 'string') {
    if (rec.includes('@')) {
      return { email: rec }
    }
    // Check if it looks like a phone number - try to normalize to E.164
    if (rec.startsWith('+') || (rec.length >= 8 && /^[0-9\-\s()]+$/.test(rec))) {
      const normalized = normalizePhoneToE164(rec)
      if (normalized) {
        return { phone: normalized }
      }
      // If normalization fails but it started with +, still treat as phone (best effort)
      if (rec.startsWith('+')) {
        return { phone: rec }
      }
    }
    return { userId: rec }
  }
  return rec
}

function expandAndNormalizeChannels(channels: NotificationChannel[]): NotificationChannel[] {
  const result: NotificationChannel[] = []
  const add = (ch: NotificationChannel) => {
    if (!result.includes(ch)) result.push(ch)
  }

  for (const ch of channels) {
    if (ch === 'socket') {
      add('realtime')
    } else if (ch === 'in-app') {
      add('realtime')
      add('alert')
    } else {
      add(ch)
    }
  }
  return result
}

function isPluginChannelEnabled(
  channelsConfig: Record<string, boolean>,
  ch: NotificationChannel,
): boolean {
  if (ch in channelsConfig) {
    return channelsConfig[ch] !== false
  }
  return true
}

export async function notify<TData = any>(options: NotifyOptions<TData>): Promise<NotifyResult> {
  const { event, data: rawData, locale = 'en' } = options
  const data = sanitizeNotificationData(rawData)
  const payload = options.payload || options.req?.payload

  if (!payload) {
    logChannelWarning(
      undefined,
      'notify',
      `Skipped dispatch for event "${event}" because no Payload instance was provided.`,
    )
    return { success: false, channelsDispatched: [], errors: ['No Payload instance provided'] }
  }

  const pluginConfig = getNotificationsConfig(payload)
  const registry = getEventRegistryFromPayload(payload) ?? moduleEventRegistry
  const channelsConfig = pluginConfig.channels as Record<string, boolean>

  const { settings } = await readNotificationSettings(payload)
  if (settings && settings.enabled === false) {
    logChannelWarning(
      payload,
      'notify',
      `Notifications are globally disabled in NotificationSettings; skipping event "${event}".`,
    )
    return {
      success: false,
      channelsDispatched: [],
      errors: ['Notifications are globally disabled in NotificationSettings'],
    }
  }

  const eventDef = registry.get(event)
  const requestedChannels = expandAndNormalizeChannels(
    options.channels || eventDef?.channels || ['email', 'realtime'],
  )

  const channels = requestedChannels.filter((ch) => {
    const enabled = isPluginChannelEnabled(channelsConfig, ch)
    if (!enabled) {
      logChannelWarning(payload, ch, `Channel "${ch}" is disabled in plugin configuration.`, {
        event,
      })
    }
    return enabled
  })

  if (channels.length === 0) {
    return { success: true, channelsDispatched: [] }
  }

  const errors: string[] = []
  const channelsDispatched: NotificationChannel[] = []

  // ── 1. Resolve Recipients ──────────────────────────────────────────────────
  const resolvedRecipients: RecipientInfo[] = []
  const usersCollection = pluginConfig.usersCollection

  if (options.recipients === 'admins') {
    try {
      const adminDocs = await resolveAdminUsers(payload)

      if (adminDocs.length > 0) {
        const adminIds = adminDocs.map((u) => u.id)
        const prefKey = eventDef?.prefKey

        const prefsMap = new Map<string, Record<string, boolean>>()
        try {
          const preferencesRes = await payload.find({
            collection: 'notification-preferences' as any,
            where: {
              user: { in: adminIds },
            },
            limit: NOTIFICATION_PREFERENCES_LIMIT,
            overrideAccess: true,
          })

          preferencesRes.docs.forEach((doc: any) => {
            const userId = typeof doc.user === 'object' ? doc.user.id : doc.user
            prefsMap.set(String(userId), doc.preferences || {})
          })
        } catch {
          // If notification-preferences collection doesn't exist yet, fallback to all admins
        }

        for (const admin of adminDocs as any[]) {
          if (prefKey && !options.critical) {
            const userPrefs = prefsMap.get(String(admin.id))
            if (userPrefs && userPrefs[prefKey] === false) {
              continue
            }
          }

          resolvedRecipients.push({
            userId: String(admin.id),
            email: admin.email,
            phone: admin.phone || admin.phoneNumber,
            telegramChatId: admin.telegramChatId,
            whatsappNumber: admin.whatsappNumber || admin.phoneNumber || admin.phone,
          })
        }
      }
    } catch (err: any) {
      errors.push(`Admin recipient resolution failed: ${err?.message}`)
    }
  } else if (Array.isArray(options.recipients)) {
    options.recipients.forEach((r) => resolvedRecipients.push(normalizeRecipient(r)))
  } else if (options.recipients && typeof options.recipients === 'object') {
    resolvedRecipients.push(options.recipients)
  } else if (typeof options.recipients === 'string' && options.recipients !== 'user') {
    resolvedRecipients.push(normalizeRecipient(options.recipients))
  }

  // Batch enrich bare userId recipients with email/phone/chat IDs using a single query
  // instead of sequential findByID calls (MEDIUM-5: Batch Recipient Enrichment)
  const userIdsNeedingEnrichment = resolvedRecipients
    .filter((r) => r.userId && (!r.email || !r.phone))
    .map((r) => r.userId!)

  if (userIdsNeedingEnrichment.length > 0 && typeof (payload as any)?.find === 'function') {
    try {
      const usersRes = await payload.find({
        collection: usersCollection as any,
        where: { id: { in: userIdsNeedingEnrichment } },
        limit: userIdsNeedingEnrichment.length,
        depth: 0,
        overrideAccess: true,
      })

      // Build a map for O(1) lookup during enrichment
      const userDataMap = new Map<string, any>()
      for (const userDoc of usersRes?.docs || []) {
        if (userDoc?.id) {
          userDataMap.set(String(userDoc.id), userDoc)
        }
      }

      // Apply enrichment data from the batch query
      for (const rec of resolvedRecipients) {
        if (!rec.userId) continue
        const userDoc = userDataMap.get(String(rec.userId))
        if (!userDoc) continue
        if (!rec.email && userDoc.email) rec.email = userDoc.email
        if (!rec.phone && (userDoc.phone || userDoc.phoneNumber)) {
          rec.phone = userDoc.phone || userDoc.phoneNumber
        }
        if (!rec.telegramChatId && userDoc.telegramChatId) {
          rec.telegramChatId = userDoc.telegramChatId
        }
        if (!rec.whatsappNumber && (userDoc.whatsappNumber || rec.phone)) {
          rec.whatsappNumber = userDoc.whatsappNumber || rec.phone
        }
      }
    } catch {
      // Non-fatal: continue with what caller supplied
    }
  }

  // Enrich userId recipients with linked telegramChatId / whatsappNumber from notification-preferences
  const userIdsNeedingChatInfo = Array.from(
    new Set(
      resolvedRecipients
        .filter((r) => Boolean(r.userId) && (!r.telegramChatId || !r.whatsappNumber))
        .map((r) => String(r.userId)),
    ),
  )
  if (userIdsNeedingChatInfo.length > 0 && typeof (payload as any)?.find === 'function') {
    try {
      const chatPrefsRes = await (payload as any).find({
        collection: 'notification-preferences',
        where: { user: { in: userIdsNeedingChatInfo } },
        limit: userIdsNeedingChatInfo.length,
        depth: 0,
        overrideAccess: true,
      })
      const chatPrefByUserId = new Map<string, any>()
      for (const doc of chatPrefsRes?.docs || []) {
        const uid = typeof doc.user === 'object' && doc.user ? doc.user.id : doc.user
        if (uid) chatPrefByUserId.set(String(uid), doc)
      }
      for (const rec of resolvedRecipients) {
        if (!rec.userId) continue
        const pref = chatPrefByUserId.get(String(rec.userId))
        if (!pref) continue
        if (!rec.telegramChatId && pref.telegramChatId) {
          rec.telegramChatId = String(pref.telegramChatId)
        }
        if (!rec.whatsappNumber && (pref.whatsappNumber || rec.phone)) {
          rec.whatsappNumber = String(pref.whatsappNumber || rec.phone)
        }
      }
    } catch {
      // Non-fatal: notification-preferences may not exist in minimal setups
    }
  }

  // ── 2. Per-User Channel Preference & Quiet Hours Filtering ─────────────────
  const eventCategory = options.category || eventDef?.category
  const userAllowedChannelsMap = new Map<string, Set<NotificationChannel>>()
  const recipientsWithUserId = resolvedRecipients.filter((r) => Boolean(r.userId))

  await Promise.all(
    recipientsWithUserId.map(async (rec) => {
      const allowed = await resolveAllowedChannels({
        payload,
        userId: rec.userId!,
        event,
        category: eventCategory,
        requestedChannels: channels,
        critical: options.critical,
      })
      userAllowedChannelsMap.set(rec.userId!, new Set(allowed))
    }),
  )

  const isChannelAllowedForRecipient = (rec: RecipientInfo, ch: NotificationChannel): boolean => {
    if (!rec.userId) return true
    const allowedSet = userAllowedChannelsMap.get(rec.userId)
    return allowedSet ? allowedSet.has(ch) : true
  }

  // ── 3. Content, Brand Identity & Multi-Channel Template Resolution ────────
  const brand = await resolveBrandIdentity(payload, {
    settings,
    locale,
    req: options.req,
  }).catch(() => ({}) as any)
  const baseUrl = brand.serverUrl || resolveServerUrl(options.req)
  const emailContentDict = getEmailContent(locale, baseUrl, payload)
  const legacyDefaultItem = emailContentDict[event]

  const resolveTemplateFor = async (channel: NotificationChannel) =>
    resolveEventChannelTemplate({
      event,
      channel,
      locale,
      data: (data || {}) as Record<string, any>,
      recipients: options.recipients,
      serverUrl: baseUrl,
      siteName: brand.name || settings?.senderName || settings?.emailFromName,
      pluginTemplates: pluginConfig.templates,
      emailContentOption: pluginConfig.emailContent,
      payload,
    } as any)

  const emailTpl = channels.includes('email') ? await resolveTemplateFor('email') : null
  const realtimeTpl = channels.includes('realtime') ? await resolveTemplateFor('realtime') : null
  const alertTpl = channels.includes('alert') ? await resolveTemplateFor('alert') : null
  const smsTpl = channels.includes('sms') ? await resolveTemplateFor('sms') : null
  const pushTpl = channels.includes('push') ? await resolveTemplateFor('push') : null
  const whatsappTpl = channels.includes('whatsapp') ? await resolveTemplateFor('whatsapp') : null
  const telegramTpl = channels.includes('telegram') ? await resolveTemplateFor('telegram') : null
  const appriseTpl = channels.includes('apprise') ? await resolveTemplateFor('apprise') : null

  const subject =
    options.subject ||
    emailTpl?.subject ||
    emailTpl?.title ||
    realtimeTpl?.title ||
    legacyDefaultItem?.title ||
    eventDef?.label?.[locale.startsWith('ar') ? 'ar' : 'en'] ||
    event

  const content =
    options.content || emailTpl?.body || realtimeTpl?.body || legacyDefaultItem?.content || ''

  const emailContent =
    options.emailContent || options.content || emailTpl?.html || emailTpl?.content || content

  const rawCta =
    options.cta ||
    emailTpl?.cta ||
    (emailTpl?.url ? { url: emailTpl.url, buttonLabel: subject } : undefined) ||
    legacyDefaultItem?.cta

  let cta: { url: string; buttonLabel: string } | undefined = rawCta
    ? {
        url: rawCta.url,
        buttonLabel:
          ('buttonLabel' in rawCta && rawCta.buttonLabel) ||
          ('label' in rawCta && rawCta.label) ||
          subject,
      }
    : undefined

  // Preserve convenient admin deep-link enrichment when CTA points to a collection root
  if (!options.cta && cta?.url && typeof data === 'object' && data !== null) {
    const docId =
      (data as any).id ||
      (data as any).orderId ||
      (data as any).bookingId ||
      (data as any).refundId ||
      (data as any).contactId
    if (docId) {
      const match = cta.url.match(/^(\/admin\/collections\/[a-z0-9_-]+)$/i)
      if (match) {
        cta = {
          url: `${match[1]}/${docId}`,
          buttonLabel: cta.buttonLabel,
        }
      }
    }
  }

  // ── 4. SaaS Managed Gateway Mode (Hybrid BYO Email/SMS/VAPID + Managed Hub) ──
  const hasPayloadEmail = typeof (payload as any)?.sendEmail === 'function'
  const hasResendKey = Boolean(settings?.resendApiKey || process.env.RESEND_API_KEY)
  const hasApprise = Boolean(settings?.appriseUrl || process.env.APPRISE_URL)
  const hasLocalEmail =
    settings?.emailProvider === 'resend'
      ? hasResendKey
      : settings?.emailProvider === 'apprise'
        ? hasApprise
        : settings?.emailProvider === 'saas'
          ? false
          : hasPayloadEmail || hasResendKey

  const hasPayloadSMS = typeof (payload as any)?.sendSMS === 'function'
  const hasTwilio = Boolean(
    (settings?.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID) &&
    (settings?.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN) &&
    (settings?.twilioFromNumber || process.env.TWILIO_FROM_NUMBER),
  )
  const hasTelnyx = Boolean(
    (settings?.telnyxApiKey || process.env.TELNYX_API_KEY) &&
    (settings?.telnyxFromNumber || process.env.TELNYX_FROM_NUMBER),
  )
  const hasLocalSMS =
    settings?.smsProvider === 'twilio'
      ? hasTwilio
      : settings?.smsProvider === 'telnyx'
        ? hasTelnyx
        : settings?.smsProvider === 'apprise'
          ? hasApprise
          : settings?.smsProvider === 'saas'
            ? false
            : hasPayloadSMS || hasTwilio || hasTelnyx

  const hasLocalVapid = Boolean(
    (settings?.vapidPublicKey ||
      pluginConfig.push?.vapidPublicKey ||
      process.env.VAPID_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) &&
    (settings?.vapidPrivateKey ||
      pluginConfig.push?.vapidPrivateKey ||
      process.env.VAPID_PRIVATE_KEY),
  )

  const gatewayManagedChannels = channels.filter((ch) => {
    if (ch === 'database' || ch === 'alert') return false
    if (ch === 'email') return settings?.emailProvider === 'saas' || !hasLocalEmail
    if (ch === 'sms') return settings?.smsProvider === 'saas' || !hasLocalSMS
    if (ch === 'push') return !hasLocalVapid
    return true
  })

  const handledGatewayChannels = new Set<NotificationChannel>()

  if (settings?.mode === 'saas' && settings?.saasApiKey && gatewayManagedChannels.length > 0) {
    const saasRes = await dispatchViaSaasGateway({
      payload,
      settings,
      event,
      channels: gatewayManagedChannels,
      recipients: resolvedRecipients,
      data: (data || {}) as Record<string, unknown>,
      subject,
      content,
      locale,
      brand,
    })

    if (saasRes.handled) {
      for (const ch of gatewayManagedChannels) {
        handledGatewayChannels.add(ch)
        if (saasRes.success && !channelsDispatched.includes(ch)) {
          channelsDispatched.push(ch)
        }
      }
      if (!saasRes.success && saasRes.error) {
        errors.push(saasRes.error)
      }
    }
  }

  // ── 5. Self-Hosted / Local Dispatch Across Remaining Channels ──────────────
  const dispatchPromises: Promise<any>[] = []

  // A. Realtime (WebSockets / Soketi / Pusher)
  if (channels.includes('realtime') && !handledGatewayChannels.has('realtime')) {
    const alertConfig = options.alert || {}
    const rtTitle = alertConfig.title || options.subject || realtimeTpl?.title || subject
    const rtDesc = alertConfig.description || options.content || realtimeTpl?.body || content
    if (!rtDesc && !realtimeTpl && !options.content && !options.subject) {
      logChannelWarning(
        payload,
        'realtime',
        `No realtime template registered for event "${event}" and no inline content was supplied.`,
      )
    }

    // Enforce per-user channel preferences & quiet hours and route to privacy-scoped channels
    let realtimeChannels: string[] = []
    if (options.recipients === 'admins') {
      if (resolvedRecipients.length === 0) {
        realtimeChannels = ['private-admin-notifications']
      } else {
        const eligibleAdmins = resolvedRecipients.filter((r) =>
          isChannelAllowedForRecipient(r, 'realtime'),
        )
        if (eligibleAdmins.length === resolvedRecipients.length) {
          realtimeChannels = ['private-admin-notifications']
        } else if (eligibleAdmins.length > 0) {
          realtimeChannels = Array.from(
            new Set(
              eligibleAdmins
                .filter((r) => Boolean(r.userId))
                .map((r) => `private-user-${r.userId}`),
            ),
          )
        }
      }
    } else if (recipientsWithUserId.length > 0) {
      const eligibleUsers = recipientsWithUserId.filter((r) =>
        isChannelAllowedForRecipient(r, 'realtime'),
      )
      realtimeChannels = Array.from(new Set(eligibleUsers.map((r) => `private-user-${r.userId}`)))
    } else {
      realtimeChannels = ['notifications']
    }

    if (realtimeChannels.length === 0) {
      logChannelWarning(
        payload,
        'realtime',
        `All resolved recipients opted out or are in quiet hours for realtime event "${event}".`,
      )
    } else {
      const refObj = alertConfig.reference as { relationTo?: string; value?: unknown } | undefined
      const refRelation = refObj?.relationTo || ''
      const refId =
        (refObj?.value !== undefined && refObj?.value !== null ? String(refObj.value) : '') ||
        String(
          (data as any)?.id ||
            (data as any)?.contactId ||
            (data as any)?.orderId ||
            (data as any)?.bookingId ||
            (data as any)?.refundId ||
            '',
        )
      const alertType = alertConfig.alertType || event.toLowerCase()
      const dedupKey = refId
        ? `${alertType}:${refRelation ? `${refRelation}:` : ''}${refId}`
        : `${alertType}:${Date.now()}`

      const realtimeData = {
        ...(typeof data === 'object' && data !== null ? data : {}),
        dedupKey,
        title: rtTitle,
        description: rtDesc,
        url: sanitizeUrl(alertConfig.url) || sanitizeUrl(realtimeTpl?.url) || sanitizeUrl(cta?.url),
        priority: alertConfig.priority || '3',
        classification: alertConfig.classification || 'info',
        icon: alertConfig.icon,
        alertType,
        reference: alertConfig.reference,
        createdAt: new Date().toISOString(),
      }

      dispatchPromises.push(
        dispatchRealtime({
          payload,
          event: {
            event,
            collection: 'notifications' as any,
            operation: 'create',
            channels: realtimeChannels,
            data: realtimeData as Record<string, unknown>,
          },
        }).then((res) => {
          if (res.success) channelsDispatched.push('realtime')
          else if (res.error) errors.push(res.error)
        }),
      )
    }
  }

  // B. Email
  if (channels.includes('email') && !handledGatewayChannels.has('email')) {
    const emailRecipients = resolvedRecipients.filter(
      (r) => r.email && isChannelAllowedForRecipient(r, 'email'),
    )

    if (emailRecipients.length === 0) {
      logChannelWarning(
        payload,
        'email',
        `No eligible email recipients resolved for event "${event}".`,
      )
    }

    for (const recipient of emailRecipients) {
      const targetEmail = recipient.email!
      if (!options.html && !emailContent && !emailTpl) {
        logChannelWarning(
          payload,
          'email',
          `No email template registered for event "${event}" and no inline content was supplied.`,
        )
      }

      dispatchPromises.push(
        (async () => {
          // Sanitize CTA URL before rendering in email template
          const safeCta = cta ? { ...cta, url: sanitizeUrl(cta.url) || '' } : undefined
          const validCta = safeCta?.url ? safeCta : undefined

          const html =
            options.html ||
            (await renderEmailTemplate(
              {
                headline: emailTpl?.headline || subject,
                content: emailContent,
                cta: validCta,
                locale,
                ...options.templateOptions,
              },
              { payload, req: options.req },
            ))

          const res = await dispatchEmail({
            payload,
            to: targetEmail,
            subject: options.subject || emailTpl?.subject || subject,
            html,
          })

          if (res.success) {
            if (!channelsDispatched.includes('email')) channelsDispatched.push('email')
          } else if (res.error) {
            errors.push(res.error)
          }
        })(),
      )
    }
  }

  // C. SMS
  if (channels.includes('sms') && !handledGatewayChannels.has('sms')) {
    const smsRecipients = resolvedRecipients.filter(
      (r) => r.phone && isChannelAllowedForRecipient(r, 'sms'),
    )
    const smsBody = options.smsContent || smsTpl?.body || options.content || content

    if (!smsBody) {
      logChannelWarning(
        payload,
        'sms',
        `No SMS template registered for event "${event}" and no inline content was supplied.`,
      )
    }

    if (smsRecipients.length === 0) {
      logChannelWarning(
        payload,
        'sms',
        `No eligible SMS phone numbers resolved for event "${event}".`,
      )
    }

    for (const recipient of smsRecipients) {
      dispatchPromises.push(
        dispatchSMS({
          payload,
          to: recipient.phone!,
          body: smsBody || subject,
        }).then((res) => {
          if (res.success) {
            if (!channelsDispatched.includes('sms')) channelsDispatched.push('sms')
          } else if (res.error) {
            errors.push(res.error)
          }
        }),
      )
    }
  }

  // D. Web Push (VAPID)
  if (channels.includes('push') && !handledGatewayChannels.has('push')) {
    const eligibleUserIds = resolvedRecipients
      .filter((r) => r.userId && isChannelAllowedForRecipient(r, 'push'))
      .map((r) => r.userId!)

    const pushTitle = options.push?.title || pushTpl?.title || options.subject || subject
    const pushBody = options.push?.body || pushTpl?.body || options.content || content
    // Sanitize push URL to prevent malicious links
    const pushUrl =
      sanitizeUrl(options.push?.url) ||
      sanitizeUrl(pushTpl?.url) ||
      sanitizeUrl(options.alert?.url) ||
      sanitizeUrl(cta?.url)

    if (!pushTpl && !options.push?.body && !options.content) {
      logChannelWarning(
        payload,
        'push',
        `No push template registered for event "${event}" and no inline push body was supplied.`,
      )
    }

    dispatchPromises.push(
      dispatchPush({
        payload,
        userIds: eligibleUserIds.length > 0 ? eligibleUserIds : undefined,
        notification: {
          title: pushTitle,
          body: pushBody || pushTitle,
          url: pushUrl,
          icon: options.push?.icon || pushTpl?.icon || brand.iconUrl || brand.logoUrl,
          badge: options.push?.badge || pushTpl?.badge || brand.iconUrl,
          tag: options.push?.tag || pushTpl?.tag || event,
          data: { event, url: pushUrl, ...(typeof data === 'object' ? data : {}) },
        },
      }).then((res) => {
        if (res.success) channelsDispatched.push('push')
        else if (res.error) errors.push(res.error)
      }),
    )
  }

  // E. WhatsApp (via Apprise)
  if (channels.includes('whatsapp') && !handledGatewayChannels.has('whatsapp')) {
    const waBody = options.whatsappText || whatsappTpl?.body || options.content || content
    const waTitle = whatsappTpl?.title || options.subject || subject
    const waRecipients = resolvedRecipients.filter((r) =>
      isChannelAllowedForRecipient(r, 'whatsapp'),
    )

    if (!whatsappTpl && !options.whatsappText && !options.content) {
      logChannelWarning(
        payload,
        'whatsapp',
        `No WhatsApp template registered for event "${event}" and no inline text was supplied.`,
      )
    }

    const firstPhone = waRecipients.find((r) => r.whatsappNumber || r.phone)
    dispatchPromises.push(
      dispatchWhatsApp({
        payload,
        title: waTitle,
        body: waBody || waTitle,
        to: firstPhone?.whatsappNumber || firstPhone?.phone,
        tag: typeof whatsappTpl?.appriseTags === 'string' ? whatsappTpl.appriseTags : undefined,
      }).then((res) => {
        if (res.success) channelsDispatched.push('whatsapp')
        else if (res.error) errors.push(res.error)
      }),
    )
  }

  // F. Telegram (Bot API or Apprise)
  if (channels.includes('telegram') && !handledGatewayChannels.has('telegram')) {
    const tgBody = options.telegramText || telegramTpl?.body || options.content || content
    const tgTitle = telegramTpl?.title || options.subject || subject
    const tgRecipients = resolvedRecipients.filter((r) =>
      isChannelAllowedForRecipient(r, 'telegram'),
    )

    if (!telegramTpl && !options.telegramText && !options.content) {
      logChannelWarning(
        payload,
        'telegram',
        `No Telegram template registered for event "${event}" and no inline text was supplied.`,
      )
    }

    const chatId =
      options.telegramChatId ||
      telegramTpl?.telegramChatId ||
      tgRecipients.find((r) => r.telegramChatId)?.telegramChatId

    dispatchPromises.push(
      dispatchTelegram({
        payload,
        title: tgTitle,
        body: tgBody || tgTitle,
        chatId,
        tag: typeof telegramTpl?.appriseTags === 'string' ? telegramTpl.appriseTags : undefined,
      }).then((res) => {
        if (res.success) channelsDispatched.push('telegram')
        else if (res.error) errors.push(res.error)
      }),
    )
  }

  // G. Apprise (Generic multi-service fan-out)
  if (channels.includes('apprise') && !handledGatewayChannels.has('apprise')) {
    const appriseBody = appriseTpl?.body || options.content || content
    const appriseTitle = appriseTpl?.title || options.subject || subject

    if (!appriseTpl && !options.content) {
      logChannelWarning(
        payload,
        'apprise',
        `No Apprise template registered for event "${event}" and no inline text was supplied.`,
      )
    }

    dispatchPromises.push(
      dispatchApprise({
        payload,
        title: appriseTitle,
        body: appriseBody || appriseTitle,
        tags: options.appriseTags || appriseTpl?.appriseTags,
        urls: options.appriseUrls,
      }).then((res) => {
        if (res.success) channelsDispatched.push('apprise')
        else if (res.error) errors.push(res.error)
      }),
    )
  }

  // H. Database Logs (always local Payload collection)
  if (channels.includes('database')) {
    dispatchPromises.push(
      dispatchDatabase({
        payload,
        event,
        data: (data || {}) as Record<string, any>,
      }).then((res) => {
        if (res.success) channelsDispatched.push('database')
        else if (res.error) errors.push(res.error)
      }),
    )
  }

  // I. In-App Persistent Alerts (always local Payload collection)
  if (channels.includes('alert')) {
    dispatchPromises.push(
      (async () => {
        try {
          const alertConfig = options.alert || {}
          const alertTitle = alertConfig.title || alertTpl?.title || subject
          const alertDesc = alertConfig.description || alertTpl?.body || content
          const alertIcon = alertConfig.icon
          // Sanitize alert URL to prevent XSS
          const alertUrl =
            sanitizeUrl(alertConfig.url) || sanitizeUrl(alertTpl?.url) || sanitizeUrl(cta?.url)
          const classification = alertConfig.classification || 'info'
          const priority = alertConfig.priority || '3'
          const alertType = alertConfig.alertType || event.toLowerCase()
          const reference = alertConfig.reference
          const isDismissible = alertConfig.isDismissible ?? true
          const expiresAt = alertConfig.expiresAt

          const targetUserIds = resolvedRecipients
            .filter((r) => Boolean(r.userId) && isChannelAllowedForRecipient(r, 'alert'))
            .map((r) => r.userId!)

          if (targetUserIds.length > 0) {
            const results = await Promise.allSettled(
              targetUserIds.map((userId) =>
                dispatchAlert(payload, {
                  title: alertTitle,
                  description: alertDesc,
                  icon: alertIcon,
                  url: alertUrl,
                  recipient: userId,
                  classification,
                  priority,
                  alertType,
                  reference,
                  isDismissible,
                  expiresAt,
                }),
              ),
            )

            const anySuccess = results.some((r) => r.status === 'fulfilled' && r.value.success)
            if (anySuccess) {
              if (!channelsDispatched.includes('alert')) channelsDispatched.push('alert')
            } else {
              errors.push('[Notifications:Alerts] Failed to dispatch alert to recipient(s)')
            }
          } else if (options.recipients === 'admins') {
            const adminRes = await dispatchAdminAlert(payload, {
              title: alertTitle,
              description: alertDesc,
              icon: alertIcon,
              url: alertUrl,
              classification,
              priority,
              alertType,
              reference,
              isDismissible,
              expiresAt,
            })
            if (adminRes.success && adminRes.count > 0) {
              if (!channelsDispatched.includes('alert')) channelsDispatched.push('alert')
            }
          }
        } catch (err: any) {
          errors.push(`[Notifications:Alerts] Alert dispatch error: ${err?.message || err}`)
        }
      })(),
    )
  }

  await Promise.allSettled(dispatchPromises)

  // Fire outbound delivery webhook if configured
  await dispatchOutboundWebhook(payload, {
    event,
    status: errors.length === 0 ? 'sent' : channelsDispatched.length > 0 ? 'partial' : 'failed',
    channels: channelsDispatched,
    ...(errors.length > 0 ? { results: { errors } } : {}),
    timestamp: new Date().toISOString(),
  }).catch(() => {})

  return {
    success: errors.length === 0,
    channelsDispatched,
    errors: errors.length > 0 ? errors : undefined,
  }
}
