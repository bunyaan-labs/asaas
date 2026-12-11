/**
 * @bunyaan/payload-realtime — Generic Dispatch Helpers & Presets
 *
 * Lightweight, generic convenience helpers and the primary developer API
 * `sendNotification(event, [channels], options?)` for omnichannel delivery.
 *
 * Fully decoupled from any domain-specific schemas or models.
 */

import type { Payload } from 'payload'
import { renderEmailTemplate } from '../templates/compiler'
import { getEmailContent, resolveEventChannelTemplate } from '../templates/defaultContent'
import type { EmailType } from '../templates/types'
import { adminNotificationsConfig } from '../registry/adminEvents'
import { notify, type NotifyOptions, type NotifyResult } from '../dispatcher/notify'
import { dispatchEmail } from '../channels/email'
import { dispatchSMS } from '../channels/sms'
import type { CreateAlertInput, NotificationChannel, NotifyRecipient } from '../types'
import { logChannelWarning } from '../utils/logger'

// ─────────────────────────────────────────────────────────────────────────────
// HTML & Payload Utilities
// ─────────────────────────────────────────────────────────────────────────────

export function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export async function resolvePayloadFallback(payload?: Payload): Promise<Payload | undefined> {
  if (payload && typeof payload.find === 'function') {
    return payload
  }
  if (payload && typeof (payload as any).sendEmail === 'function') {
    return payload
  }
  try {
    const { getPayload } = await import('payload')
    const configModule = await import('@payload-config' as any)
    const config = configModule.default || configModule
    return await getPayload({ config })
  } catch {
    return undefined
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN & GENERIC DISPATCH HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Send a notification to all admin users (resolved via the configured `isAdmin` predicate).
 * Defaults to `['email', 'realtime', 'alert']` when `channels` is omitted.
 */
export const sendEmailForAdmins = async (
  type: EmailType,
  data?: any,
  payload?: Payload,
  channels: NotificationChannel[] = ['email', 'realtime'],
): Promise<NotifyResult | undefined> => {
  const resolvedPayload = await resolvePayloadFallback(payload)

  if (!resolvedPayload) {
    logChannelWarning(
      undefined,
      'helper',
      'sendEmailForAdmins called without a Payload instance and @payload-config could not be resolved.',
    )
    return undefined
  }

  return notify({
    event: type,
    data,
    recipients: 'admins',
    channels,
    payload: resolvedPayload,
  })
}

/**
 * Send a persistent in-app alert notification to all admin users (resolved via `isAdmin`).
 */
export const sendAlertForAdmins = async (
  alert: Omit<CreateAlertInput, 'recipient'>,
  payload?: Payload,
): Promise<NotifyResult | undefined> => {
  const resolvedPayload = await resolvePayloadFallback(payload)

  if (!resolvedPayload) {
    logChannelWarning(
      undefined,
      'helper',
      'sendAlertForAdmins called without a Payload instance and @payload-config could not be resolved.',
    )
    return undefined
  }

  return notify({
    event: alert.alertType || 'ADMIN_ALERT',
    data: alert,
    recipients: 'admins',
    channels: ['alert', 'realtime'],
    payload: resolvedPayload,
    alert,
  })
}

/**
 * Send a persistent in-app alert notification to a specific user.
 */
export const sendAlertNotification = async (
  userId: string | number,
  alert: Omit<CreateAlertInput, 'recipient'>,
  payload?: Payload,
): Promise<NotifyResult | undefined> => {
  const resolvedPayload = await resolvePayloadFallback(payload)
  if (!resolvedPayload) {
    logChannelWarning(
      undefined,
      'helper',
      'sendAlertNotification called without a Payload instance.',
    )
    return undefined
  }

  if (!userId) {
    logChannelWarning(resolvedPayload, 'helper', 'sendAlertNotification called without a userId.')
    return undefined
  }

  return notify({
    event: alert.alertType || 'USER_ALERT',
    recipients: [String(userId)],
    channels: ['alert', 'realtime'],
    payload: resolvedPayload,
    alert,
  })
}

/**
 * Send a transactional email to a specific user email address using registered templates or inline content.
 */
export const sendEmailNotification = async (
  type: EmailType,
  userEmail?: string,
  content: string = '',
  payload?: Payload,
  options?: {
    subject?: string
    html?: string
    locale?: string
    data?: Record<string, any>
    cta?: { url: string; buttonLabel: string }
    req?: any
  },
): Promise<ReturnType<typeof dispatchEmail> | null> => {
  const resolvedPayload = await resolvePayloadFallback(payload)
  if (!resolvedPayload) {
    logChannelWarning(
      undefined,
      'helper',
      'sendEmailNotification called without a Payload instance.',
    )
    return null
  }

  if (!type || !userEmail) return null

  const locale = options?.locale || 'en'
  const tpl = await resolveEventChannelTemplate({
    event: type,
    channel: 'email',
    locale,
    data: options?.data,
    payload: resolvedPayload,
  })
  const emailContentMap = getEmailContent(locale, undefined, resolvedPayload)
  const legacyItem = emailContentMap[type]

  const subject = options?.subject || tpl?.subject || tpl?.title || legacyItem?.title || type
  const bodyContent = content || tpl?.body || tpl?.content || legacyItem?.content || ''
  const rawCta = options?.cta || tpl?.cta || legacyItem?.cta
  const cta = rawCta
    ? {
        url: rawCta.url,
        buttonLabel:
          ('buttonLabel' in rawCta && rawCta.buttonLabel) ||
          ('label' in rawCta && rawCta.label) ||
          subject,
      }
    : undefined

  const html =
    options?.html ||
    (await renderEmailTemplate(
      {
        headline: tpl?.headline || subject,
        content: bodyContent,
        cta,
        locale,
        req: options?.req,
      },
      { payload: resolvedPayload, req: options?.req },
    ))

  return dispatchEmail({
    payload: resolvedPayload,
    to: userEmail,
    subject,
    html,
  })
}

/**
 * Send an SMS notification to a specific phone number using registered templates or inline content.
 */
export const sendSMSNotification = async (
  type: EmailType,
  phoneNumber?: string,
  content: string = '',
  payload?: Payload,
  options?: { locale?: string; data?: Record<string, any> },
): Promise<ReturnType<typeof dispatchSMS> | null> => {
  const resolvedPayload = await resolvePayloadFallback(payload)
  if (!resolvedPayload) {
    logChannelWarning(undefined, 'helper', 'sendSMSNotification called without a Payload instance.')
    return null
  }

  if (!type || !phoneNumber) return null

  const locale = options?.locale || 'en'
  const tpl = await resolveEventChannelTemplate({
    event: type,
    channel: 'sms',
    locale,
    data: options?.data,
    payload: resolvedPayload,
  })
  const legacyItem = getEmailContent(locale, undefined, resolvedPayload)[type]
  const body = content || tpl?.body || tpl?.text || legacyItem?.content || type

  return dispatchSMS({ payload: resolvedPayload, to: phoneNumber, body })
}

export interface SendNotificationEventOptions<TData = any> extends Omit<
  NotifyOptions<TData>,
  'event' | 'channels'
> {
  /** Convenience shortcut for recipient email address. */
  to?: string
  /** Convenience shortcut for recipient phone number. */
  phone?: string
  /** Convenience shortcut for recipient user ID. */
  userId?: string
}

function buildRecipientsFromEventOptions(
  opts?: SendNotificationEventOptions,
): NotifyRecipient | undefined {
  if (!opts) return undefined
  if (opts.recipients !== undefined) return opts.recipients
  if (opts.to || opts.phone || opts.userId) {
    return {
      ...(opts.to ? { email: opts.to } : {}),
      ...(opts.phone ? { phone: opts.phone } : {}),
      ...(opts.userId ? { userId: opts.userId } : {}),
    }
  }
  return undefined
}

/**
 * Primary omnichannel notification helper.
 *
 * Recommended usage:
 * ```ts
 * await sendNotification('ORDER_PLACED', ['email', 'sms', 'realtime', 'push', 'whatsapp', 'telegram'], {
 *   recipients: { email: order.email, phone: order.phone, userId: order.user },
 *   data: order,
 *   payload,
 * })
 * ```
 *
 * Also supports legacy 5-argument signature for backward compatibility:
 * `sendNotification('email' | 'sms' | 'both', eventType, recipient, content?, payload?)`
 */
export async function sendNotification(
  event: string,
  channels: NotificationChannel[] | SendNotificationEventOptions,
  options?: SendNotificationEventOptions,
): Promise<NotifyResult>
export async function sendNotification(
  provider: 'email' | 'sms' | 'both',
  type: EmailType,
  recipient: string,
  content?: string,
  payload?: Payload,
): Promise<any>
export async function sendNotification(
  arg1: string,
  arg2: NotificationChannel[] | SendNotificationEventOptions | string,
  arg3?: SendNotificationEventOptions | string,
  arg4?: string,
  arg5?: Payload,
): Promise<any> {
  // ── 1. Primary API: sendNotification(event, [channels], options?) ──────────
  if (Array.isArray(arg2)) {
    const opts = (arg3 && typeof arg3 === 'object' ? arg3 : {}) as SendNotificationEventOptions
    const resolvedPayload = await resolvePayloadFallback(opts.payload || opts.req?.payload)
    if (!resolvedPayload) {
      logChannelWarning(
        undefined,
        'notify',
        `sendNotification("${arg1}") called without a Payload instance and @payload-config could not be resolved.`,
      )
      return { success: false, channelsDispatched: [], errors: ['No Payload instance provided'] }
    }

    return notify({
      ...opts,
      event: arg1,
      channels: arg2,
      recipients: buildRecipientsFromEventOptions(opts),
      payload: resolvedPayload,
    })
  }

  // ── 2. Event + Options shorthand: sendNotification(event, options) ─────────
  if (typeof arg2 === 'object' && arg2 !== null) {
    const opts = arg2 as SendNotificationEventOptions & { channels?: NotificationChannel[] }
    const resolvedPayload = await resolvePayloadFallback(opts.payload || opts.req?.payload)
    if (!resolvedPayload) {
      logChannelWarning(
        undefined,
        'notify',
        `sendNotification("${arg1}") called without a Payload instance and @payload-config could not be resolved.`,
      )
      return { success: false, channelsDispatched: [], errors: ['No Payload instance provided'] }
    }

    return notify({
      ...opts,
      event: arg1,
      channels: opts.channels,
      recipients: buildRecipientsFromEventOptions(opts),
      payload: resolvedPayload,
    })
  }

  // ── 3. Legacy overload: sendNotification('email' | 'sms' | 'both', type, recipient, content?, payload?)
  if (
    (arg1 === 'email' || arg1 === 'sms' || arg1 === 'both') &&
    typeof arg2 === 'string' &&
    typeof arg3 === 'string'
  ) {
    const type = arg2
    const recipient = arg3
    const content = arg4
    const payload = arg5

    if (arg1 === 'email') {
      return sendEmailNotification(type, recipient, content, payload)
    }
    if (arg1 === 'sms') {
      return sendSMSNotification(type, recipient, content, payload)
    }
    return Promise.allSettled([
      sendEmailNotification(type, recipient, content, payload),
      sendSMSNotification(type, recipient, content, payload),
    ])
  }

  // ── 4. Single channel shorthand: sendNotification(event, 'email', options) ─
  if (typeof arg2 === 'string') {
    const opts = (arg3 && typeof arg3 === 'object' ? arg3 : {}) as SendNotificationEventOptions
    const resolvedPayload = await resolvePayloadFallback(opts.payload || opts.req?.payload)
    if (!resolvedPayload) {
      logChannelWarning(
        undefined,
        'notify',
        `sendNotification("${arg1}", "${arg2}") called without a Payload instance.`,
      )
      return { success: false, channelsDispatched: [], errors: ['No Payload instance provided'] }
    }

    return notify({
      ...opts,
      event: arg1,
      channels: [arg2 as NotificationChannel],
      recipients: buildRecipientsFromEventOptions(opts),
      payload: resolvedPayload,
    })
  }

  return { success: false, channelsDispatched: [], errors: ['Invalid sendNotification arguments'] }
}

export { adminNotificationsConfig }
