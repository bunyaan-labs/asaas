/**
 * Channel-specific dispatch helpers extracted from the notify() orchestrator.
 * Each helper encapsulates the logic for sending notifications to a specific channel.
 * @module dispatcher/channelDispatchers
 */

import type { Payload, PayloadRequest } from 'payload'
import type { NotificationChannel } from '../registry/eventRegistry'
import type { RecipientInfo } from '../types'
import type { AlertClassification, AlertPriority } from '../collections/Alerts'
import type { RenderEmailTemplateOptions } from '../templates/types'
import { dispatchEmail } from '../channels/email'
import { dispatchSMS } from '../channels/sms'
import { dispatchRealtime } from '../channels/realtime'
import { dispatchDatabase } from '../channels/database'
import { dispatchAlert, dispatchAdminAlert } from '../channels/alerts'
import { dispatchPush } from '../channels/push'
import { dispatchApprise, dispatchTelegram, dispatchWhatsApp } from '../channels/apprise'
import { renderEmailTemplate } from '../templates/compiler'
import { logChannelWarning } from '../utils/logger'
import { sanitizeUrl } from '../utils/validation'

/** Common context passed to all channel dispatchers */
export interface ChannelDispatchContext {
  payload: Payload
  req?: PayloadRequest
  event: string
  data: Record<string, unknown>
  resolvedRecipients: RecipientInfo[]
  recipientsWithUserId: RecipientInfo[]
  isAdminRecipients: boolean
  isChannelAllowedForRecipient: (rec: RecipientInfo, ch: NotificationChannel) => boolean
  subject: string
  content: string
  cta?: { url: string; buttonLabel: string }
  locale: string
  brand: {
    name?: string
    logoUrl?: string
    iconUrl?: string
    serverUrl?: string
  }
}

/** Template resolution result for a specific channel */
export interface ChannelTemplate {
  title?: string
  subject?: string
  headline?: string
  body?: string
  html?: string
  content?: string
  url?: string
  cta?: { url: string; buttonLabel?: string; label?: string }
  icon?: string
  badge?: string
  tag?: string
  telegramChatId?: string
  appriseTags?: string | string[]
}

/** Alert-specific options */
export interface AlertOptions {
  title?: string
  description?: string
  classification?: AlertClassification
  priority?: AlertPriority
  icon?: string
  url?: string
  alertType?: string
  reference?: { relationTo: string; value: string | number }
  isDismissible?: boolean
  expiresAt?: string
}

/** Push notification options */
export interface PushOptions {
  title?: string
  body?: string
  url?: string
  icon?: string
  badge?: string
  tag?: string
}

/** Result from a channel dispatch operation */
export interface ChannelDispatchResult {
  dispatched: boolean
  error?: string
}

/**
 * Dispatches notifications to the realtime (WebSocket) channel.
 */
export async function dispatchToRealtimeChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  alertOptions: AlertOptions,
): Promise<ChannelDispatchResult> {
  const { payload, event, data, resolvedRecipients, recipientsWithUserId, isAdminRecipients, isChannelAllowedForRecipient, subject, content, cta } = ctx

  const rtTitle = alertOptions.title || ctx.subject || template?.title || subject
  const rtDesc = alertOptions.description || content || template?.body || ''

  if (!rtDesc && !template && !content && !ctx.subject) {
    logChannelWarning(
      payload,
      'realtime',
      `No realtime template registered for event "${event}" and no inline content was supplied.`,
    )
  }

  // Determine target channels based on recipients
  let realtimeChannels: string[] = []
  if (isAdminRecipients) {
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
    realtimeChannels = Array.from(
      new Set(eligibleUsers.map((r) => `private-user-${r.userId}`)),
    )
  } else {
    realtimeChannels = ['notifications']
  }

  if (realtimeChannels.length === 0) {
    logChannelWarning(
      payload,
      'realtime',
      `All resolved recipients opted out or are in quiet hours for realtime event "${event}".`,
    )
    return { dispatched: false }
  }

  // Build dedup key
  const refObj = alertOptions.reference as { relationTo?: string; value?: unknown } | undefined
  const refRelation = refObj?.relationTo || ''
  const refId =
    (refObj?.value !== undefined && refObj?.value !== null ? String(refObj.value) : '') ||
    String(
      data?.id ||
        data?.contactId ||
        data?.orderId ||
        data?.bookingId ||
        data?.refundId ||
        '',
    )
  const alertType = alertOptions.alertType || event.toLowerCase()
  const dedupKey = refId
    ? `${alertType}:${refRelation ? `${refRelation}:` : ''}${refId}`
    : `${alertType}:${Date.now()}`

  // Sanitize URLs before including in payload
  const rtUrl = sanitizeUrl(alertOptions.url) || sanitizeUrl(template?.url) || sanitizeUrl(cta?.url)

  const realtimeData = {
    ...data,
    dedupKey,
    title: rtTitle,
    description: rtDesc,
    url: rtUrl,
    priority: alertOptions.priority || '3',
    classification: alertOptions.classification || 'info',
    icon: alertOptions.icon,
    alertType,
    reference: alertOptions.reference,
    createdAt: new Date().toISOString(),
  }

  const res = await dispatchRealtime({
    payload,
    event: {
      event,
      collection: 'notifications' as any,
      operation: 'create',
      channels: realtimeChannels,
      data: realtimeData,
    },
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to the email channel.
 */
export async function dispatchToEmailChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  emailContent: string,
  htmlOverride?: string,
  templateOptions?: Partial<RenderEmailTemplateOptions>,
  subjectOverride?: string,
): Promise<ChannelDispatchResult> {
  const { payload, req, event, resolvedRecipients, isChannelAllowedForRecipient, subject, cta, locale } = ctx

  const emailRecipients = resolvedRecipients.filter(
    (r) => r.email && isChannelAllowedForRecipient(r, 'email'),
  )

  if (emailRecipients.length === 0) {
    logChannelWarning(payload, 'email', `No eligible email recipients resolved for event "${event}".`)
    return { dispatched: false }
  }

  let anySuccess = false
  const errors: string[] = []

  for (const recipient of emailRecipients) {
    const targetEmail = recipient.email!

    if (!htmlOverride && !emailContent && !template) {
      logChannelWarning(
        payload,
        'email',
        `No email template registered for event "${event}" and no inline content was supplied.`,
      )
    }

    // Sanitize CTA URL
    const safeCta = cta ? { ...cta, url: sanitizeUrl(cta.url) || '' } : undefined
    const validCta = safeCta?.url ? safeCta : undefined

    const html =
      htmlOverride ||
      (await renderEmailTemplate(
        {
          headline: template?.headline || subject,
          content: emailContent,
          cta: validCta,
          locale,
          ...templateOptions,
        },
        { payload, req },
      ))

    const res = await dispatchEmail({
      payload,
      to: targetEmail,
      subject: subjectOverride || template?.subject || subject,
      html,
    })

    if (res.success) {
      anySuccess = true
    } else if (res.error) {
      errors.push(res.error)
    }
  }

  return {
    dispatched: anySuccess,
    error: errors.length > 0 ? errors.join('; ') : undefined,
  }
}

/**
 * Dispatches notifications to the SMS channel.
 */
export async function dispatchToSmsChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  smsContentOverride?: string,
): Promise<ChannelDispatchResult> {
  const { payload, event, resolvedRecipients, isChannelAllowedForRecipient, subject, content } = ctx

  const smsRecipients = resolvedRecipients.filter(
    (r) => r.phone && isChannelAllowedForRecipient(r, 'sms'),
  )
  const smsBody = smsContentOverride || template?.body || content

  if (!smsBody) {
    logChannelWarning(
      payload,
      'sms',
      `No SMS template registered for event "${event}" and no inline content was supplied.`,
    )
  }

  if (smsRecipients.length === 0) {
    logChannelWarning(payload, 'sms', `No eligible SMS phone numbers resolved for event "${event}".`)
    return { dispatched: false }
  }

  let anySuccess = false
  const errors: string[] = []

  for (const recipient of smsRecipients) {
    const res = await dispatchSMS({
      payload,
      to: recipient.phone!,
      body: smsBody || subject,
    })

    if (res.success) {
      anySuccess = true
    } else if (res.error) {
      errors.push(res.error)
    }
  }

  return {
    dispatched: anySuccess,
    error: errors.length > 0 ? errors.join('; ') : undefined,
  }
}

/**
 * Dispatches notifications to the Web Push channel.
 */
export async function dispatchToPushChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  pushOptions: PushOptions,
  alertOptions: AlertOptions,
): Promise<ChannelDispatchResult> {
  const { payload, event, data, resolvedRecipients, isChannelAllowedForRecipient, subject, content, cta, brand } = ctx

  const eligibleUserIds = resolvedRecipients
    .filter((r) => r.userId && isChannelAllowedForRecipient(r, 'push'))
    .map((r) => r.userId!)

  const pushTitle = pushOptions.title || template?.title || subject
  const pushBody = pushOptions.body || template?.body || content
  
  // Sanitize push URL
  const pushUrl = sanitizeUrl(pushOptions.url) || sanitizeUrl(template?.url) || sanitizeUrl(alertOptions.url) || sanitizeUrl(cta?.url)

  if (!template && !pushOptions.body && !content) {
    logChannelWarning(
      payload,
      'push',
      `No push template registered for event "${event}" and no inline push body was supplied.`,
    )
  }

  const res = await dispatchPush({
    payload,
    userIds: eligibleUserIds.length > 0 ? eligibleUserIds : undefined,
    notification: {
      title: pushTitle,
      body: pushBody || pushTitle,
      url: pushUrl,
      icon: pushOptions.icon || template?.icon || brand.iconUrl || brand.logoUrl,
      badge: pushOptions.badge || template?.badge || brand.iconUrl,
      tag: pushOptions.tag || template?.tag || event,
      data: { event, url: pushUrl, ...(typeof data === 'object' ? data : {}) },
    },
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to WhatsApp via Apprise.
 */
export async function dispatchToWhatsAppChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  whatsappTextOverride?: string,
): Promise<ChannelDispatchResult> {
  const { payload, event, resolvedRecipients, isChannelAllowedForRecipient, subject, content } = ctx

  const waBody = whatsappTextOverride || template?.body || content
  const waTitle = template?.title || subject
  const waRecipients = resolvedRecipients.filter((r) => isChannelAllowedForRecipient(r, 'whatsapp'))

  if (!template && !whatsappTextOverride && !content) {
    logChannelWarning(
      payload,
      'whatsapp',
      `No WhatsApp template registered for event "${event}" and no inline text was supplied.`,
    )
  }

  const firstPhone = waRecipients.find((r) => r.whatsappNumber || r.phone)
  const res = await dispatchWhatsApp({
    payload,
    title: waTitle,
    body: waBody || waTitle,
    to: firstPhone?.whatsappNumber || firstPhone?.phone,
    tag: typeof template?.appriseTags === 'string' ? template.appriseTags : undefined,
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to Telegram via Bot API or Apprise.
 */
export async function dispatchToTelegramChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  telegramTextOverride?: string,
  telegramChatIdOverride?: string,
): Promise<ChannelDispatchResult> {
  const { payload, event, resolvedRecipients, isChannelAllowedForRecipient, subject, content } = ctx

  const tgBody = telegramTextOverride || template?.body || content
  const tgTitle = template?.title || subject
  const tgRecipients = resolvedRecipients.filter((r) => isChannelAllowedForRecipient(r, 'telegram'))

  if (!template && !telegramTextOverride && !content) {
    logChannelWarning(
      payload,
      'telegram',
      `No Telegram template registered for event "${event}" and no inline text was supplied.`,
    )
  }

  const chatId =
    telegramChatIdOverride ||
    template?.telegramChatId ||
    tgRecipients.find((r) => r.telegramChatId)?.telegramChatId

  const res = await dispatchTelegram({
    payload,
    title: tgTitle,
    body: tgBody || tgTitle,
    chatId,
    tag: typeof template?.appriseTags === 'string' ? template.appriseTags : undefined,
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to Apprise (generic multi-service fan-out).
 */
export async function dispatchToAppriseChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  appriseTags?: string | string[],
  appriseUrls?: string | string[],
): Promise<ChannelDispatchResult> {
  const { payload, event, subject, content } = ctx

  const appriseBody = template?.body || content
  const appriseTitle = template?.title || subject

  if (!template && !content) {
    logChannelWarning(
      payload,
      'apprise',
      `No Apprise template registered for event "${event}" and no inline text was supplied.`,
    )
  }

  const res = await dispatchApprise({
    payload,
    title: appriseTitle,
    body: appriseBody || appriseTitle,
    tags: appriseTags || template?.appriseTags,
    urls: appriseUrls,
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to the database log channel.
 */
export async function dispatchToDatabaseChannel(
  ctx: ChannelDispatchContext,
): Promise<ChannelDispatchResult> {
  const { payload, event, data } = ctx

  const res = await dispatchDatabase({
    payload,
    event,
    data: data as Record<string, any>,
  })

  if (res.success) {
    return { dispatched: true }
  }
  return { dispatched: false, error: res.error }
}

/**
 * Dispatches notifications to the in-app persistent alerts channel.
 */
export async function dispatchToAlertChannel(
  ctx: ChannelDispatchContext,
  template: ChannelTemplate | null,
  alertOptions: AlertOptions,
): Promise<ChannelDispatchResult> {
  const { payload, event, resolvedRecipients, isAdminRecipients, isChannelAllowedForRecipient, subject, content, cta } = ctx

  const alertTitle = alertOptions.title || template?.title || subject
  const alertDesc = alertOptions.description || template?.body || content
  const alertIcon = alertOptions.icon
  
  // Sanitize alert URL
  const alertUrl = sanitizeUrl(alertOptions.url) || sanitizeUrl(template?.url) || sanitizeUrl(cta?.url)
  
  const classification = alertOptions.classification || 'info'
  const priority = alertOptions.priority || '3'
  const alertType = alertOptions.alertType || event.toLowerCase()
  const reference = alertOptions.reference
  const isDismissible = alertOptions.isDismissible ?? true
  const expiresAt = alertOptions.expiresAt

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
      return { dispatched: true }
    }
    return { dispatched: false, error: '[Notifications:Alerts] Failed to dispatch alert to recipient(s)' }
  } else if (isAdminRecipients) {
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
      return { dispatched: true }
    }
    return { dispatched: false }
  }

  return { dispatched: false }
}
