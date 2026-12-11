import crypto from 'node:crypto'
import type { Payload } from 'payload'
import { DEFAULT_SAAS_GATEWAY_URL, MANAGED_CLOUD_CONFIG } from '../constants/managedCloud'
import { signManagedRequest } from '../services/managedQuota'
import { resolveBrandIdentity } from '../templates/compiler'
import { readNotificationSettings } from './settings'

export interface TelegramLinkState {
  connected: boolean
  telegramChatId: string | null
  telegramUsername: string | null
}

/**
 * Generates or verifies an HMAC-signed stateless Telegram /start token encoding userId & tenantId.
 */
function getSigningSecret(payload?: Payload): string {
  const opts = (payload?.config?.custom as any)?.notificationsPluginOptions
  return (
    opts?.webhooks?.inboundSecret ||
    process.env.NOTIFICATIONS_WEBHOOK_SECRET ||
    process.env.PAYLOAD_SECRET ||
    'bunyaan-telegram-link-secret'
  )
}

export function createTelegramStartToken(
  args: { userId: string; tenantId?: string },
  payload?: Payload,
): string {
  const payloadB64 = Buffer.from(
    JSON.stringify({ u: String(args.userId), t: args.tenantId || 'local', iat: Date.now() }),
    'utf8',
  ).toString('base64url')
  const sig = crypto
    .createHmac('sha256', getSigningSecret(payload))
    .update(payloadB64)
    .digest('base64url')
    .slice(0, 16)
  return `tk_${payloadB64}.${sig}`
}

export function parseTelegramStartToken(
  token: string,
  payload?: Payload,
): { userId: string; tenantId?: string } | null {
  if (!token || !token.startsWith('tk_')) return null
  const body = token.slice(3)
  const [payloadB64, sig] = body.split('.')
  if (!payloadB64) return null

  if (sig) {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret(payload))
      .update(payloadB64)
      .digest('base64url')
      .slice(0, 16)
    if (sig !== expectedSig) return null
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      u?: unknown
      t?: unknown
    }
    if (!decoded?.u) return null
    return {
      userId: String(decoded.u),
      tenantId: decoded.t ? String(decoded.t) : undefined,
    }
  } catch {
    return null
  }
}

export async function findOrUpsertTelegramPreference(args: {
  payload: Payload
  userId: string
  telegramChatId: string | null
  telegramUsername?: string | null
}): Promise<void> {
  const { payload, userId, telegramChatId, telegramUsername } = args
  if (!payload || typeof (payload as any).find !== 'function') return

  const existing = await (payload as any).find({
    collection: 'notification-preferences',
    where: { user: { equals: userId } },
    limit: 1,
    overrideAccess: true,
  })

  if (existing?.docs?.length > 0) {
    await (payload as any).update({
      collection: 'notification-preferences',
      id: existing.docs[0].id,
      data: {
        telegramChatId: telegramChatId ?? '',
        ...(telegramUsername !== undefined ? { telegramUsername: telegramUsername ?? '' } : {}),
      },
      overrideAccess: true,
    })
    return
  }

  if (telegramChatId) {
    await (payload as any).create({
      collection: 'notification-preferences',
      data: {
        user: userId,
        telegramChatId,
        ...(telegramUsername ? { telegramUsername } : {}),
      },
      overrideAccess: true,
    })
  }
}

export async function getTelegramLinkStatus(
  payload: Payload,
  userId: string,
): Promise<TelegramLinkState> {
  try {
    const existing = await (payload as any).find({
      collection: 'notification-preferences',
      where: { user: { equals: userId } },
      limit: 1,
      overrideAccess: true,
    })
    const doc = existing?.docs?.[0]
    const chatId = doc?.telegramChatId ? String(doc.telegramChatId) : null
    const username = doc?.telegramUsername ? String(doc.telegramUsername) : null
    return {
      connected: Boolean(chatId),
      telegramChatId: chatId,
      telegramUsername: username,
    }
  } catch {
    return { connected: false, telegramChatId: null, telegramUsername: null }
  }
}

export async function createTelegramConnectLink(args: {
  payload: Payload
  req?: unknown
  userId: string
  endpointPrefix: string
}): Promise<{ connectUrl: string; token: string; mode: string } | { error: string; status: number }> {
  const { payload, req, userId, endpointPrefix } = args
  const { settings, pluginConfig } = await readNotificationSettings(payload)
  const brand = await resolveBrandIdentity(payload, { settings, req })
  const apiRoute = String((payload.config as any)?.routes?.api || '/api').replace(/\/+$/, '')
  const normalizedPrefix = endpointPrefix.startsWith('/') ? endpointPrefix : `/${endpointPrefix}`
  const webhookUrl = brand.serverUrl
    ? `${brand.serverUrl}${apiRoute}${normalizedPrefix}/webhooks/inbound/telegram`
    : undefined

  // Prefer managed SaaS Master Bot when in SaaS mode with active saasApiKey
  if (settings?.mode === 'saas' && settings?.saasApiKey && settings?.saasStatus !== 'canceled') {
    const baseUrl = (
      pluginConfig.saasGatewayUrl ||
      MANAGED_CLOUD_CONFIG.gatewayUrl ||
      DEFAULT_SAAS_GATEWAY_URL
    ).replace(/\/+$/, '')
    const payloadStr = JSON.stringify({
      tenantId: settings.tenantId,
      userId: String(userId),
      brand,
      webhookUrl,
    })
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.saasApiKey}`,
      'X-SaaS-Key': settings.saasApiKey,
      ...(settings.tenantId ? { 'X-Tenant-ID': settings.tenantId } : {}),
    }
    if (settings.saasSecretKey) {
      const signed = signManagedRequest(payloadStr, settings.saasSecretKey)
      headers['X-Bunyaan-Signature'] = signed.signature
      headers['X-Bunyaan-Timestamp'] = signed.timestamp
    }
    try {
      const gwRes = await fetch(`${baseUrl}/telegram/connect-link`, {
        method: 'POST',
        headers,
        body: payloadStr,
        signal: AbortSignal.timeout(8000),
      })

      if (gwRes.ok) {
        const json = (await gwRes.json().catch(() => ({}))) as {
          connectUrl?: string
          token?: string
        }
        if (json.connectUrl) {
          return {
            connectUrl: json.connectUrl,
            token: json.token || '',
            mode: 'saas',
          }
        }
      }
    } catch {
      // Fall through to configured / managed Master Bot fallback if set
    }
  }

  const botUsername = (
    settings?.telegramBotUsername ||
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    (settings?.mode === 'saas' && settings?.saasApiKey
      ? MANAGED_CLOUD_CONFIG.apprise.telegramBotUsername
      : '')
  )
    .replace(/^@/, '')
    .trim()

  if (!botUsername) {
    return {
      error:
        'Telegram bot is not configured. Connect SaaS Cloud in Notification Settings or set telegramBotUsername / TELEGRAM_BOT_USERNAME.',
      status: 400,
    }
  }

  const token = createTelegramStartToken(
    { userId: String(userId), tenantId: settings?.tenantId },
    payload,
  )
  return {
    connectUrl: `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(token)}`,
    token,
    mode: settings?.mode || 'self-hosted',
  }
}

/**
 * Processes either a SaaS Gateway Telegram link callback `{ userId, telegramChatId, telegramUsername }`
 * or a direct Telegram Bot API `/start <token>` update and persists the chat ID to notification-preferences.
 */
export async function handleTelegramInboundWebhook(
  payload: Payload,
  parsed: Record<string, any>,
): Promise<{ linked: boolean; userId?: string; telegramChatId?: string }> {
  // 1. Managed SaaS Gateway callback payload
  if (parsed?.userId && parsed?.telegramChatId) {
    const userId = String(parsed.userId)
    const chatId = String(parsed.telegramChatId)
    const username = parsed.telegramUsername ? String(parsed.telegramUsername) : undefined
    await findOrUpsertTelegramPreference({
      payload,
      userId,
      telegramChatId: chatId,
      telegramUsername: username,
    })
    return { linked: true, userId, telegramChatId: chatId }
  }

  // 2. Direct Telegram Bot API update payload (/start tk_...)
  const message = parsed?.message
  const text = typeof message?.text === 'string' ? message.text.trim() : ''
  const chatId = message?.chat?.id ? String(message.chat.id) : ''
  if (chatId && text.startsWith('/start ')) {
    const token = text.slice('/start '.length).trim()
    const tokenData = parseTelegramStartToken(token, payload)
    if (tokenData?.userId) {
      const username = message?.from?.username ? String(message.from.username) : undefined
      await findOrUpsertTelegramPreference({
        payload,
        userId: tokenData.userId,
        telegramChatId: chatId,
        telegramUsername: username,
      })
      return { linked: true, userId: tokenData.userId, telegramChatId: chatId }
    }
  }

  return { linked: false }
}
