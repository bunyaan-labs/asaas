import type { Payload } from 'payload'
import type { BrandIdentity } from '../types'
import { MANAGED_CLOUD_CONFIG } from '../constants/managedCloud'
import { dispatchViaSaasGateway } from '../dispatcher/saasGateway'
import { authenticateAndMeterManagedUsage } from '../services/managedQuota'
import { resolveBrandIdentity } from '../templates/compiler'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'

function formatBrandedTitle(title: string | undefined, brand: BrandIdentity): string | undefined {
  if (!brand?.name) return title
  const brandPrefix = brand.domain ? `${brand.name} (${brand.domain})` : brand.name
  if (!title) return brandPrefix
  if (title.toLowerCase().includes(brand.name.toLowerCase())) return title
  return `${brandPrefix} — ${title}`
}

export interface DispatchAppriseArgs {
  payload: Payload
  title?: string
  body: string
  tags?: string | string[]
  urls?: string | string[]
  type?: 'info' | 'success' | 'warning' | 'failure'
  format?: 'text' | 'markdown' | 'html'
}

export interface DispatchChatResult {
  success: boolean
  provider?: 'apprise' | 'telegram-api'
  error?: string
}

/**
 * Sends a notification through a self-hosted Apprise API server.
 * Supports stateful config keys (`/notify/{configKey}`) filtered by tags as well as
 * stateless per-recipient URLs (`/notify`). Fails silently with a structured warning.
 */
export async function dispatchApprise(args: DispatchAppriseArgs): Promise<DispatchChatResult> {
  const { payload, title, body, tags, urls, type = 'info', format = 'markdown' } = args

  if (!body) {
    logChannelWarning(payload, 'apprise', 'Skipped Apprise dispatch because message body is empty.')
    return { success: false, error: 'Message body is missing' }
  }

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.apprise === false) {
      logChannelWarning(payload, 'apprise', 'Apprise channel is disabled in plugin options.')
      return { success: false, error: 'Apprise channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(payload, 'apprise', 'Notifications are globally disabled in NotificationSettings.')
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.appriseEnabled === false) {
      logChannelWarning(payload, 'apprise', 'Apprise channel is disabled in NotificationSettings.')
      return { success: false, error: 'Apprise channel disabled in settings' }
    }

    const appriseBaseUrl = (
      settings?.appriseUrl ||
      process.env.APPRISE_URL ||
      ''
    ).replace(/\/+$/, '')

    if (!appriseBaseUrl) {
      if (settings?.mode === 'saas' && settings?.saasApiKey) {
        const saasRes = await dispatchViaSaasGateway({
          payload,
          settings,
          event: title || 'notification.apprise',
          channels: ['apprise'],
          subject: title,
          content: body,
          data: { tags, urls, type, format },
        })
        return {
          success: saasRes.success,
          provider: 'apprise',
          error: saasRes.error,
        }
      }
      logChannelWarning(
        payload,
        'apprise',
        'Apprise server URL is not configured (set appriseUrl in NotificationSettings or APPRISE_URL). Skipping dispatch.',
      )
      return { success: false, error: 'Apprise URL not configured' }
    }

    if (settings?.mode === 'saas' && settings?.saasApiKey) {
      const quotaRes = await authenticateAndMeterManagedUsage({
        payload,
        settings,
        channel: 'telegram',
        count: 1,
        gatewayUrl: pluginConfig.saasGatewayUrl,
      })
      if (!quotaRes.allowed) {
        return {
          success: false,
          provider: 'apprise',
          error:
            quotaRes.reason === 'rate_limit_exceeded'
              ? 'Managed rate limit exceeded'
              : 'Managed Apprise quota exceeded',
        }
      }
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const bearer =
      settings?.appriseBearerToken ||
      process.env.APPRISE_BEARER_TOKEN ||
      (appriseBaseUrl === MANAGED_CLOUD_CONFIG.apprise.url
        ? MANAGED_CLOUD_CONFIG.apprise.bearerToken
        : '')
    if (bearer) {
      headers['Authorization'] = `Bearer ${bearer}`
    }

    const explicitUrls = Array.isArray(urls)
      ? urls.filter(Boolean)
      : typeof urls === 'string' && urls.trim()
        ? [urls.trim()]
        : []

    const resolvedTags = Array.isArray(tags)
      ? tags.filter(Boolean).join(',')
      : tags || settings?.appriseTags

    const configKey = settings?.appriseConfigKey || process.env.APPRISE_CONFIG_KEY || 'apprise'
    const endpoint =
      explicitUrls.length > 0 && !settings?.appriseConfigKey
        ? `${appriseBaseUrl}/notify`
        : `${appriseBaseUrl}/notify/${encodeURIComponent(configKey)}`

    const brand = await resolveBrandIdentity(payload, { settings }).catch(() => ({}) as BrandIdentity)
    const brandedTitle = formatBrandedTitle(title, brand)

    const payloadBody: Record<string, unknown> = {
      title: brandedTitle || settings?.senderName || 'Notification',
      body,
      type,
      format,
    }

    if (explicitUrls.length > 0 && endpoint.endsWith('/notify')) {
      payloadBody.urls = explicitUrls.join(',')
    } else if (resolvedTags) {
      payloadBody.tag = resolvedTags
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payloadBody),
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      const errorText = await res.text().catch(() => '')
      logChannelWarning(payload, 'apprise', `Apprise server returned ${res.status}`, {
        status: res.status,
        response: errorText,
      })
      return { success: false, provider: 'apprise', error: `Apprise HTTP ${res.status}` }
    }

    return { success: true, provider: 'apprise' }
  } catch (err: unknown) {
    const error = logChannelError(payload, 'apprise', 'Apprise dispatch failed', err)
    return { success: false, error }
  }
}

export interface DispatchWhatsAppArgs {
  payload: Payload
  title?: string
  body: string
  to?: string
  targetUrl?: string
  tag?: string
}

/**
 * Dispatches a WhatsApp message via Apprise (configured tag or stateless WhatsApp Apprise URL).
 * If neither Apprise nor SaaS Gateway is configured, logs a warning and returns `{ success: false }`.
 */
export async function dispatchWhatsApp(args: DispatchWhatsAppArgs): Promise<DispatchChatResult> {
  const { payload, title, body, to, targetUrl, tag } = args

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.whatsapp === false) {
      logChannelWarning(payload, 'whatsapp', 'WhatsApp channel is disabled in plugin options.')
      return { success: false, error: 'WhatsApp channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(payload, 'whatsapp', 'Notifications are globally disabled in NotificationSettings.')
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.whatsappEnabled === false) {
      logChannelWarning(payload, 'whatsapp', 'WhatsApp channel is disabled in NotificationSettings.')
      return { success: false, error: 'WhatsApp channel disabled in settings' }
    }

    const resolvedTag = tag || settings?.whatsappTag || 'whatsapp'
    const resolvedUrl =
      targetUrl ||
      settings?.whatsappTargetUrl ||
      (to ? `whatsapp://${to.replace(/[^+\d]/g, '')}` : undefined)

    if (!settings?.appriseUrl && !process.env.APPRISE_URL) {
      if (settings?.mode === 'saas' && settings?.saasApiKey) {
        const quotaRes = await authenticateAndMeterManagedUsage({
          payload,
          settings,
          channel: 'whatsapp',
          count: 1,
          gatewayUrl: pluginConfig.saasGatewayUrl,
        })
        if (!quotaRes.allowed) {
          return {
            success: false,
            error:
              quotaRes.reason === 'rate_limit_exceeded'
                ? 'Managed rate limit exceeded'
                : 'Managed WhatsApp quota exceeded',
          }
        }
        const saasRes = await dispatchViaSaasGateway({
          payload,
          settings,
          event: title || 'notification.whatsapp',
          channels: ['whatsapp'],
          recipients: to ? { whatsappNumber: to, phone: to } : undefined,
          subject: title,
          content: body,
          data: { tag: resolvedTag, targetUrl: resolvedUrl },
        })
        return { success: saasRes.success, provider: 'apprise', error: saasRes.error }
      }
      logChannelWarning(
        payload,
        'whatsapp',
        'WhatsApp requires Apprise Server (self-hosted) or SaaS Gateway mode. Configure appriseUrl in NotificationSettings.',
      )
      return { success: false, error: 'WhatsApp transport not configured' }
    }

    return await dispatchApprise({
      payload,
      title,
      body,
      tags: resolvedTag,
      ...(resolvedUrl && !settings?.appriseConfigKey ? { urls: resolvedUrl } : {}),
    })
  } catch (err: unknown) {
    const error = logChannelError(payload, 'whatsapp', 'WhatsApp dispatch failed', err)
    return { success: false, error }
  }
}

export interface DispatchTelegramArgs {
  payload: Payload
  title?: string
  body: string
  chatId?: string
  botToken?: string
  tag?: string
}

/**
 * Dispatches a Telegram message via either:
 * 1. Direct Telegram Bot API (`telegramBotToken` + `telegramChatId` in NotificationSettings or env), OR
 * 2. Apprise (`appriseUrl` + `telegramTag`).
 * Fails silently and logs a warning if unconfigured or unreachable.
 */
export async function dispatchTelegram(args: DispatchTelegramArgs): Promise<DispatchChatResult> {
  const { payload, title, body, chatId, botToken, tag } = args

  if (!body) {
    logChannelWarning(payload, 'telegram', 'Skipped Telegram dispatch because message body is empty.')
    return { success: false, error: 'Message body is missing' }
  }

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.telegram === false) {
      logChannelWarning(payload, 'telegram', 'Telegram channel is disabled in plugin options.')
      return { success: false, error: 'Telegram channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(payload, 'telegram', 'Notifications are globally disabled in NotificationSettings.')
      return { success: false, error: 'Notifications globally disabled' }
    }

    if (settings && settings.telegramEnabled === false) {
      logChannelWarning(payload, 'telegram', 'Telegram channel is disabled in NotificationSettings.')
      return { success: false, error: 'Telegram channel disabled in settings' }
    }

    const brand = await resolveBrandIdentity(payload, { settings }).catch(() => ({}) as BrandIdentity)
    const brandedTitle = formatBrandedTitle(title, brand)
    const resolvedToken = botToken || settings?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN
    const resolvedChatId = chatId || settings?.telegramChatId || process.env.TELEGRAM_CHAT_ID

    if (resolvedToken && resolvedChatId) {
      const footerLink = brand?.serverUrl && !body.includes(brand.domain || brand.serverUrl)
        ? `\n\n🔗 ${brand.serverUrl}`
        : ''
      const text = brandedTitle
        ? `*${brandedTitle}*\n\n${body}${footerLink}`
        : `${body}${footerLink}`
      const res = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(resolvedToken)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: resolvedChatId,
            text,
            parse_mode: 'Markdown',
            disable_web_page_preview: false,
          }),
          signal: AbortSignal.timeout(8000),
        },
      )

      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        logChannelWarning(payload, 'telegram', `Telegram Bot API returned ${res.status}`, {
          status: res.status,
          response: errText,
        })
        return { success: false, provider: 'telegram-api', error: `Telegram API ${res.status}` }
      }

      return { success: true, provider: 'telegram-api' }
    }

    if (settings?.appriseUrl || process.env.APPRISE_URL) {
      return await dispatchApprise({
        payload,
        title,
        body,
        tags: tag || settings?.telegramTag || 'telegram',
      })
    }

    if (settings?.mode === 'saas' && settings?.saasApiKey) {
      const quotaRes = await authenticateAndMeterManagedUsage({
        payload,
        settings,
        channel: 'telegram',
        count: 1,
        gatewayUrl: pluginConfig.saasGatewayUrl,
      })
      if (!quotaRes.allowed) {
        return {
          success: false,
          error:
            quotaRes.reason === 'rate_limit_exceeded'
              ? 'Managed rate limit exceeded'
              : 'Managed Telegram quota exceeded',
        }
      }
      const saasRes = await dispatchViaSaasGateway({
        payload,
        settings,
        event: title || 'notification.telegram',
        channels: ['telegram'],
        recipients: resolvedChatId ? { telegramChatId: resolvedChatId } : undefined,
        subject: title,
        content: body,
        data: { tag: tag || settings?.telegramTag || 'telegram' },
      })
      return { success: saasRes.success, provider: 'telegram-api', error: saasRes.error }
    }

    logChannelWarning(
      payload,
      'telegram',
      'Telegram is not configured (set telegramBotToken/telegramChatId or appriseUrl in NotificationSettings). Skipping dispatch.',
    )
    return { success: false, error: 'Telegram not configured' }
  } catch (err: unknown) {
    const error = logChannelError(payload, 'telegram', 'Telegram dispatch failed', err)
    return { success: false, error }
  }
}
