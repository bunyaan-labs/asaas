import crypto from 'node:crypto'
import type { Payload } from 'payload'
import type { PushSubscriptionData } from '../types'
import {
  authenticateAndMeterManagedUsage,
  recordManagedChannelOutcome,
} from '../services/managedQuota'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { readNotificationSettings } from '../utils/settings'
import { SUBSCRIPTION_BATCH_SIZE, PUSH_TTL_SECONDS } from '../constants/limits'

export interface VapidKeyPair {
  publicKey: string
  privateKey: string
}

export interface WebPushPayload {
  title: string
  body: string
  url?: string
  icon?: string
  badge?: string
  tag?: string
  data?: Record<string, unknown>
}

export interface DispatchPushArgs {
  payload: Payload
  userIds?: string[]
  subscriptions?: PushSubscriptionData[]
  notification: WebPushPayload
}

export interface DispatchPushResult {
  success: boolean
  sent: number
  failed: number
  removed: number
  error?: string
}

function padBufferLeft(buf: Buffer, length: number): Buffer {
  if (buf.length >= length) return buf.subarray(buf.length - length)
  const padded = Buffer.alloc(length)
  buf.copy(padded, length - buf.length)
  return padded
}

/**
 * Generates a fresh P-256 ECDSA VAPID keypair encoded as URL-safe Base64.
 */
export function generateVapidKeys(): VapidKeyPair {
  const ecdh = crypto.createECDH('prime256v1')
  ecdh.generateKeys()
  const publicKey = ecdh.getPublicKey(undefined, 'uncompressed').toString('base64url')
  const privateKey = padBufferLeft(ecdh.getPrivateKey(), 32).toString('base64url')
  return { publicKey, privateKey }
}

/**
 * Builds an RFC 8292 VAPID ES256 Authorization header (`vapid t=..., k=...`).
 */
export function buildVapidAuthHeader(args: {
  endpoint: string
  subject: string
  publicKey: string
  privateKey: string
  expirationSeconds?: number
}): string {
  const url = new URL(args.endpoint)
  const audience = `${url.protocol}//${url.host}`
  const exp = Math.floor(Date.now() / 1000) + (args.expirationSeconds ?? 12 * 3600)

  const headerB64 = Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).toString('base64url')
  const payloadB64 = Buffer.from(
    JSON.stringify({
      aud: audience,
      exp,
      sub:
        args.subject.startsWith('mailto:') || args.subject.startsWith('https://')
          ? args.subject
          : `mailto:${args.subject}`,
    }),
  ).toString('base64url')

  const signingInput = `${headerB64}.${payloadB64}`

  const pubBuf = Buffer.from(args.publicKey, 'base64url')
  if (pubBuf.length !== 65 || pubBuf[0] !== 0x04) {
    throw new Error('Invalid VAPID public key: expected 65-byte uncompressed P-256 point.')
  }

  const x = pubBuf.subarray(1, 33).toString('base64url')
  const y = pubBuf.subarray(33, 65).toString('base64url')
  const d = padBufferLeft(Buffer.from(args.privateKey, 'base64url'), 32).toString('base64url')

  const keyObject = crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', x, y, d },
    format: 'jwk',
  })

  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: keyObject,
    dsaEncoding: 'ieee-p1363',
  })

  return `vapid t=${signingInput}.${signature.toString('base64url')}, k=${args.publicKey}`
}

/**
 * Encrypts a push message payload according to RFC 8291 + RFC 8188 (`aes128gcm`).
 */
export function encryptWebPushPayload(
  plaintext: Buffer,
  subscriberPublicKeyB64: string,
  subscriberAuthB64: string,
): Buffer {
  const uaPublic = Buffer.from(subscriberPublicKeyB64, 'base64url')
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh key.')
  }
  const authSecret = Buffer.from(subscriberAuthB64, 'base64url')

  const asECDH = crypto.createECDH('prime256v1')
  asECDH.generateKeys()
  const asPublic = asECDH.getPublicKey(undefined, 'uncompressed')
  const sharedSecret = asECDH.computeSecret(uaPublic)

  const salt = crypto.randomBytes(16)
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic])
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, keyInfo, 32))

  const cek = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16),
  )
  const nonce = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12),
  )

  const paddedPlaintext = Buffer.concat([plaintext, Buffer.from([0x02])])
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce)
  const encrypted = Buffer.concat([
    cipher.update(paddedPlaintext),
    cipher.final(),
    cipher.getAuthTag(),
  ])

  const rs = Buffer.alloc(4)
  rs.writeUInt32BE(4096, 0)
  const idlen = Buffer.from([asPublic.length])

  return Buffer.concat([salt, rs, idlen, asPublic, encrypted])
}

/**
 * Dispatches Web Push notifications to matching `push-subscriptions` records or explicit subscriptions.
 * Fails silently and logs a structured warning if VAPID keys are unconfigured or endpoints fail.
 */
export async function dispatchPush(args: DispatchPushArgs): Promise<DispatchPushResult> {
  const { payload, userIds, subscriptions: explicitSubs, notification } = args

  try {
    const { settings, pluginConfig } = await readNotificationSettings(payload)

    if (pluginConfig.channels.push === false || pluginConfig.push?.enabled === false) {
      logChannelWarning(payload, 'push', 'Web Push channel is disabled in plugin options.')
      return { success: false, sent: 0, failed: 0, removed: 0, error: 'Push channel disabled' }
    }

    if (settings && settings.enabled === false) {
      logChannelWarning(
        payload,
        'push',
        'Notifications are globally disabled in NotificationSettings.',
      )
      return {
        success: false,
        sent: 0,
        failed: 0,
        removed: 0,
        error: 'Notifications globally disabled',
      }
    }

    if (settings && settings.pushEnabled === false) {
      logChannelWarning(payload, 'push', 'Web Push channel is disabled in NotificationSettings.')
      return { success: false, sent: 0, failed: 0, removed: 0, error: 'Push disabled in settings' }
    }

    if (settings?.mode === 'saas' && settings?.saasStatus === 'canceled') {
      logChannelWarning(
        payload,
        'push',
        'Managed Cloud subscription is canceled. Skipping Web Push dispatch.',
      )
      return {
        success: false,
        sent: 0,
        failed: 0,
        removed: 0,
        error: 'SaaS subscription canceled',
      }
    }

    const vapidPublicKey =
      settings?.vapidPublicKey ||
      pluginConfig.push?.vapidPublicKey ||
      process.env.VAPID_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const vapidPrivateKey =
      settings?.vapidPrivateKey ||
      pluginConfig.push?.vapidPrivateKey ||
      process.env.VAPID_PRIVATE_KEY
    const vapidSubject =
      settings?.vapidSubject ||
      pluginConfig.push?.vapidSubject ||
      process.env.VAPID_SUBJECT ||
      'mailto:admin@example.com'

    if (!vapidPublicKey || !vapidPrivateKey) {
      logChannelWarning(
        payload,
        'push',
        'Web Push VAPID keys are not configured (set vapidPublicKey/vapidPrivateKey in NotificationSettings or env). Skipping push dispatch.',
      )
      return { success: false, sent: 0, failed: 0, removed: 0, error: 'VAPID keys not configured' }
    }

    const subscriptionsSlug = pluginConfig.push?.subscriptionsSlug || 'push-subscriptions'
    let targetSubs: Array<{ id?: string; sub: PushSubscriptionData }> = []

    if (explicitSubs && explicitSubs.length > 0) {
      targetSubs = explicitSubs.map((sub) => ({ sub }))
    } else if (typeof (payload as any)?.find === 'function') {
      const where: Record<string, any> = { active: { equals: true } }
      if (userIds && userIds.length > 0) {
        where.user = { in: userIds }
      }
      const res = await (payload as any)
        .find({
          collection: subscriptionsSlug,
          where,
          limit: SUBSCRIPTION_BATCH_SIZE,
          overrideAccess: true,
        })
        .catch(() => null)

      const docs = Array.isArray(res?.docs) ? res.docs : []
      targetSubs = docs
        .filter((d: any) => d?.endpoint && d?.keys?.p256dh && d?.keys?.auth)
        .map((d: any) => ({
          id: String(d.id),
          sub: {
            endpoint: d.endpoint,
            keys: { p256dh: d.keys.p256dh, auth: d.keys.auth },
          },
        }))
    }

    if (targetSubs.length === 0) {
      logChannelWarning(
        payload,
        'push',
        'No active Web Push subscriptions found for target recipients.',
      )
      return {
        success: false,
        sent: 0,
        failed: 0,
        removed: 0,
        error: 'No active push subscriptions',
      }
    }

    if (settings?.mode === 'saas' && settings?.saasApiKey) {
      const quotaRes = await authenticateAndMeterManagedUsage({
        payload,
        settings,
        channel: 'push',
        count: targetSubs.length,
        gatewayUrl: pluginConfig.saasGatewayUrl,
      })
      if (!quotaRes.allowed) {
        return {
          success: false,
          sent: 0,
          failed: 0,
          removed: 0,
          error:
            quotaRes.reason === 'rate_limit_exceeded'
              ? 'SaaS Web Push rate limit exceeded'
              : 'SaaS Web Push quota exceeded',
        }
      }
    }

    const plaintext = Buffer.from(
      JSON.stringify({
        title: notification.title,
        body: notification.body,
        url: notification.url,
        icon: notification.icon,
        badge: notification.badge,
        tag: notification.tag,
        data: notification.data || { url: notification.url },
      }),
      'utf8',
    )

    let sent = 0
    let failed = 0
    let removed = 0

    await Promise.allSettled(
      targetSubs.map(async ({ id, sub }) => {
        try {
          const authHeader = buildVapidAuthHeader({
            endpoint: sub.endpoint,
            subject: vapidSubject,
            publicKey: vapidPublicKey,
            privateKey: vapidPrivateKey,
          })
          const encryptedBody = encryptWebPushPayload(plaintext, sub.keys.p256dh, sub.keys.auth)

          const res = await fetch(sub.endpoint, {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Encoding': 'aes128gcm',
              'Content-Type': 'application/octet-stream',
              'Content-Length': String(encryptedBody.length),
              TTL: String(PUSH_TTL_SECONDS),
            },
            body: new Uint8Array(encryptedBody),
            signal: AbortSignal.timeout(8000),
          })

          if (res.status === 410 || res.status === 404) {
            removed++
            failed++
            logChannelWarning(
              payload,
              'push',
              `Push subscription expired (${res.status}); deactivating endpoint.`,
              { endpoint: sub.endpoint.slice(0, 60) },
            )
            if (id && typeof (payload as any)?.update === 'function') {
              await (payload as any)
                .update({
                  collection: subscriptionsSlug,
                  id,
                  data: { active: false },
                  overrideAccess: true,
                })
                .catch(() => {})
            }
            return
          }

          if (!res.ok) {
            failed++
            const errText = await res.text().catch(() => '')
            logChannelWarning(payload, 'push', `Web Push endpoint returned ${res.status}`, {
              status: res.status,
              response: errText,
            })
            return
          }

          sent++
        } catch (err: unknown) {
          failed++
          logChannelError(payload, 'push', 'Web Push request error', err)
        }
      }),
    )

    if (failed > 0 && settings?.mode === 'saas' && settings?.saasApiKey) {
      await recordManagedChannelOutcome({
        settings,
        channel: 'push',
        delivered: -failed,
        failed,
      })
    }

    return {
      success: sent > 0,
      sent,
      failed,
      removed,
      ...(sent === 0 ? { error: 'All Web Push delivery attempts failed' } : {}),
    }
  } catch (err: unknown) {
    const error = logChannelError(payload, 'push', 'Unexpected Web Push dispatcher error', err)
    return { success: false, sent: 0, failed: 0, removed: 0, error }
  }
}
