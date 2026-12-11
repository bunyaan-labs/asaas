import crypto from 'node:crypto'
import net from 'node:net'
import tls from 'node:tls'
import type { Payload } from 'payload'
import {
  MANAGED_CLOUD_CONFIG,
  MANAGED_PRICING_TIERS,
  resolveManagedTierEntitlement,
  type ManagedTierEntitlement,
} from '../constants/managedCloud'
import type {
  AnalyticsChannelKey,
  AnalyticsPeriodKey,
  AnalyticsSeriesPoint,
  BillingStatusResponse,
  ChannelAnalyticsSummary,
  ChannelOutcomeMetrics,
  MonthlyUsageHistoryEntry,
  NotificationSettingsData,
  QuotaWarningItem,
  UsageAnalyticsPeriodData,
  UsageAnalyticsResponse,
  UsageData,
  UsageHistoryData,
  UsageHistoryEntry,
} from '../types'
import { dispatchAdminAlert } from '../channels/alerts'
import { getNotificationsConfig } from '../utils/config'
import { logChannelWarning } from '../utils/logger'

export type MeteredChannel = 'websocket' | 'push' | 'telegram' | 'whatsapp' | 'email' | 'sms'

export interface CachedTenantEntitlement {
  plan: string
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'unconnected'
  cancelAtPeriodEnd?: boolean
  limits?: Partial<ManagedTierEntitlement>
  updatedAt?: string
}

export interface QuotaCheckResult {
  allowed: boolean
  status: number
  reason?: 'missing_keys' | 'inactive_subscription' | 'rate_limit_exceeded' | 'quota_exceeded'
  currentUsage: number
  limit: number
  percentage: number
  warningTriggered?: '80_percent' | '100_percent'
  currentMinuteCount?: number
  rateLimitPerMinute?: number
}

// ---------------------------------------------------------------------------
// HMAC Request Signing & Webhook Verification
// ---------------------------------------------------------------------------

/**
 * Signs an outbound managed gateway payload with the tenant's Subscription Secret Key.
 */
export function signManagedRequest(
  payloadBody: string,
  secretKey: string,
  timestamp: number = Date.now(),
): { signature: string; timestamp: string } {
  const ts = String(timestamp)
  const hmac = crypto.createHmac('sha256', secretKey).update(`${ts}.${payloadBody}`).digest('hex')
  return { signature: `sha256=${hmac}`, timestamp: ts }
}

/**
 * Verifies an inbound HMAC-SHA256 webhook signature sent by bunyaan.io.
 */
export function verifyManagedWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  secretKey: string,
  timestampHeader?: string,
): boolean {
  if (!signatureHeader || !secretKey) return false
  const received = signatureHeader.replace(/^sha256=/i, '').trim()
  if (!received) return false

  const candidateMessages = timestampHeader ? [`${timestampHeader}.${rawBody}`, rawBody] : [rawBody]

  for (const msg of candidateMessages) {
    const expected = crypto.createHmac('sha256', secretKey).update(msg).digest('hex')
    const receivedBuf = Buffer.from(received, 'utf8')
    const expectedBuf = Buffer.from(expected, 'utf8')
    if (
      receivedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(receivedBuf, expectedBuf)
    ) {
      return true
    }
  }
  return false
}

// ---------------------------------------------------------------------------
// Zero-Dependency Redis Store (REST + Native RESP2 TCP/TLS + Memory Fallback)
// ---------------------------------------------------------------------------

interface MemoryKvEntry {
  value: string
  expiresAt?: number
}

const memoryKv = new Map<string, MemoryKvEntry>()
const memoryHashes = new Map<string, Map<string, string>>()

let lastRedisBackend: 'redis-rest' | 'redis-tcp' | 'memory-fallback' = 'memory-fallback'

export function resetManagedQuotaMemoryStore(): void {
  memoryKv.clear()
  memoryHashes.clear()
  lastRedisBackend = 'memory-fallback'
}

export function getResolvedRedisBackend(): 'redis-rest' | 'redis-tcp' | 'memory-fallback' {
  return lastRedisBackend
}

function getMemKv(key: string): string | null {
  const entry = memoryKv.get(key)
  if (!entry) return null
  if (entry.expiresAt !== undefined && Date.now() > entry.expiresAt) {
    memoryKv.delete(key)
    return null
  }
  return entry.value
}

function setMemKv(key: string, value: string, ttlSeconds?: number): void {
  memoryKv.set(key, {
    value,
    expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : undefined,
  })
}

function incrMemKv(key: string, amount: number, ttlSeconds?: number): number {
  const current = parseInt(getMemKv(key) || '0', 10)
  const next = (Number.isFinite(current) ? current : 0) + amount
  const existing = memoryKv.get(key)
  memoryKv.set(key, {
    value: String(next),
    expiresAt:
      existing?.expiresAt ??
      (ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : undefined),
  })
  return next
}

function hincrbyMem(hashKey: string, field: string, amount: number): number {
  let map = memoryHashes.get(hashKey)
  if (!map) {
    map = new Map<string, string>()
    memoryHashes.set(hashKey, map)
  }
  const current = parseInt(map.get(field) || '0', 10)
  const next = (Number.isFinite(current) ? current : 0) + amount
  map.set(field, String(next))
  return next
}

function hgetallMem(hashKey: string): Record<string, string> {
  const map = memoryHashes.get(hashKey)
  if (!map) return {}
  return Object.fromEntries(map.entries())
}

function isPlaceholderRedisUrl(url: string): boolean {
  return (
    !url ||
    url.includes('CHANGE_ME_VALKEY_PASSWORD') ||
    url.includes('CHANGE_ME_REDIS_PASSWORD') ||
    url.includes('your-')
  )
}

function encodeRespCommand(args: Array<string | number>): Buffer {
  const parts: string[] = [`*${args.length}\r\n`]
  for (const arg of args) {
    const str = String(arg)
    parts.push(`$${Buffer.byteLength(str, 'utf8')}\r\n${str}\r\n`)
  }
  return Buffer.from(parts.join(''), 'utf8')
}

function parseRespValues(buffer: Buffer): { values: any[]; consumed: number } {
  const values: any[] = []
  let offset = 0

  const parseAt = (pos: number): { value: any; nextPos: number } | null => {
    if (pos >= buffer.length) return null
    const prefix = String.fromCharCode(buffer[pos])
    const lineEnd = buffer.indexOf('\r\n', pos)
    if (lineEnd === -1) return null

    if (prefix === '+') {
      return { value: buffer.slice(pos + 1, lineEnd).toString('utf8'), nextPos: lineEnd + 2 }
    }
    if (prefix === '-') {
      return {
        value: new Error(buffer.slice(pos + 1, lineEnd).toString('utf8')),
        nextPos: lineEnd + 2,
      }
    }
    if (prefix === ':') {
      return {
        value: parseInt(buffer.slice(pos + 1, lineEnd).toString('utf8'), 10),
        nextPos: lineEnd + 2,
      }
    }
    if (prefix === '$') {
      const len = parseInt(buffer.slice(pos + 1, lineEnd).toString('utf8'), 10)
      if (len === -1) {
        return { value: null, nextPos: lineEnd + 2 }
      }
      const dataStart = lineEnd + 2
      const dataEnd = dataStart + len
      if (dataEnd + 2 > buffer.length) return null
      return { value: buffer.slice(dataStart, dataEnd).toString('utf8'), nextPos: dataEnd + 2 }
    }
    if (prefix === '*') {
      const count = parseInt(buffer.slice(pos + 1, lineEnd).toString('utf8'), 10)
      if (count === -1) {
        return { value: null, nextPos: lineEnd + 2 }
      }
      const arr: any[] = []
      let cur = lineEnd + 2
      for (let i = 0; i < count; i++) {
        const item = parseAt(cur)
        if (!item) return null
        arr.push(item.value)
        cur = item.nextPos
      }
      return { value: arr, nextPos: cur }
    }
    return null
  }

  while (offset < buffer.length) {
    const res = parseAt(offset)
    if (!res) break
    values.push(res.value)
    offset = res.nextPos
  }

  return { values, consumed: offset }
}

async function execRedisPipeline(commands: Array<Array<string | number>>): Promise<any[] | null> {
  if (commands.length === 0) return []

  const { restUrl, restToken, url, connectTimeoutMs } = MANAGED_CLOUD_CONFIG.redis

  // 1. Redis HTTP REST Proxy (Upstash / Webdis compatible pipeline)
  if (restUrl && restToken) {
    try {
      const res = await fetch(`${restUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${restToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(connectTimeoutMs),
      })
      if (res.ok) {
        const json = (await res.json()) as Array<{ result?: any; error?: string }>
        lastRedisBackend = 'redis-rest'
        return json.map((item) => item?.result ?? null)
      }
    } catch {
      // Fall through to TCP or in-memory fallback
    }
  }

  // 2. Native RESP2 TCP/TLS socket
  if (!isPlaceholderRedisUrl(url)) {
    try {
      const parsed = new URL(url)
      const useTls = parsed.protocol === 'rediss:'
      const host = parsed.hostname
      const port = Number(parsed.port || 6379)
      const password = parsed.password ? decodeURIComponent(parsed.password) : ''
      const username = parsed.username ? decodeURIComponent(parsed.username) : ''
      const dbIndex =
        parsed.pathname && parsed.pathname.length > 1 ? parseInt(parsed.pathname.slice(1), 10) : 0

      const authCommands: Array<Array<string | number>> = []
      if (password) {
        if (username && username !== 'default') {
          authCommands.push(['AUTH', username, password])
        } else {
          authCommands.push(['AUTH', password])
        }
      }
      if (Number.isFinite(dbIndex) && dbIndex > 0) {
        authCommands.push(['SELECT', dbIndex])
      }

      const fullPipeline = [...authCommands, ...commands]
      const expectedResponses = fullPipeline.length

      const results = await new Promise<any[]>((resolve, reject) => {
        const socket = useTls
          ? tls.connect({ host, port, timeout: connectTimeoutMs })
          : net.connect({ host, port })

        let settled = false
        let rawBuffer = Buffer.alloc(0)

        const cleanup = () => {
          socket.removeAllListeners()
          socket.destroy()
        }

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true
            cleanup()
            reject(new Error('Redis TCP timeout'))
          }
        }, connectTimeoutMs)

        socket.on('error', (err) => {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            cleanup()
            reject(err)
          }
        })

        socket.on('data', (chunk: Buffer) => {
          rawBuffer = Buffer.concat([rawBuffer, chunk])
          const parsedResp = parseRespValues(rawBuffer)
          if (parsedResp.values.length >= expectedResponses) {
            settled = true
            clearTimeout(timer)
            cleanup()
            resolve(parsedResp.values.slice(authCommands.length, expectedResponses))
          }
        })

        const payload = Buffer.concat(fullPipeline.map((cmd) => encodeRespCommand(cmd)))
        if (useTls) {
          socket.once('secureConnect', () => socket.write(payload))
        } else {
          socket.once('connect', () => socket.write(payload))
        }
      })

      lastRedisBackend = 'redis-tcp'
      return results
    } catch {
      // Fall back safely to in-memory store
    }
  }

  lastRedisBackend = 'memory-fallback'
  return null
}

async function storeGet(key: string): Promise<string | null> {
  const res = await execRedisPipeline([['GET', key]])
  if (res) {
    return res[0] !== null && res[0] !== undefined ? String(res[0]) : null
  }
  return getMemKv(key)
}

async function storeSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
  const cmd = ttlSeconds && ttlSeconds > 0 ? ['SETEX', key, ttlSeconds, value] : ['SET', key, value]
  const res = await execRedisPipeline([cmd])
  if (!res) {
    setMemKv(key, value, ttlSeconds)
  }
}

async function storeIncrBy(key: string, amount: number, ttlSeconds?: number): Promise<number> {
  const commands: Array<Array<string | number>> = [['INCRBY', key, amount]]
  if (ttlSeconds && ttlSeconds > 0) {
    commands.push(['EXPIRE', key, ttlSeconds])
  }
  const res = await execRedisPipeline(commands)
  if (res) {
    const val = Number(res[0])
    return Number.isFinite(val) ? val : amount
  }
  return incrMemKv(key, amount, ttlSeconds)
}

async function storeHIncrBy(
  hashKey: string,
  field: string,
  amount: number,
  ttlSeconds?: number,
): Promise<number> {
  const commands: Array<Array<string | number>> = [['HINCRBY', hashKey, field, amount]]
  if (ttlSeconds && ttlSeconds > 0) {
    commands.push(['EXPIRE', hashKey, ttlSeconds])
  }
  const res = await execRedisPipeline(commands)
  if (res) {
    const val = Number(res[0])
    return Number.isFinite(val) ? val : amount
  }
  return hincrbyMem(hashKey, field, amount)
}

async function storeHGetAll(hashKey: string): Promise<Record<string, string>> {
  const res = await execRedisPipeline([['HGETALL', hashKey]])
  if (res) {
    const raw = res[0]
    if (Array.isArray(raw)) {
      const out: Record<string, string> = {}
      for (let i = 0; i < raw.length - 1; i += 2) {
        out[String(raw[i])] = String(raw[i + 1])
      }
      return out
    }
    if (raw && typeof raw === 'object') {
      return raw as Record<string, string>
    }
    return {}
  }
  return hgetallMem(hashKey)
}

// ---------------------------------------------------------------------------
// Redis Key Helpers
// ---------------------------------------------------------------------------

function getUtcDateKeys(now = new Date()): { monthKey: string; dayKey: string; minuteKey: string } {
  const yyyy = now.getUTCFullYear()
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(now.getUTCDate()).padStart(2, '0')
  const hh = String(now.getUTCHours()).padStart(2, '0')
  const min = String(now.getUTCMinutes()).padStart(2, '0')
  return {
    monthKey: `${yyyy}-${mm}`,
    dayKey: `${yyyy}-${mm}-${dd}`,
    minuteKey: `${yyyy}-${mm}-${dd}T${hh}:${min}`,
  }
}

export function deriveTenantId(settings?: Partial<NotificationSettingsData> | null): string | null {
  if (settings?.tenantId) return String(settings.tenantId).trim()
  if (settings?.saasApiKey) {
    return `tnt_${crypto.createHash('sha256').update(String(settings.saasApiKey)).digest('hex').slice(0, 12)}`
  }
  return null
}

function kPrefix(): string {
  return MANAGED_CLOUD_CONFIG.redis.keyPrefix || 'bunyaan:rt'
}

export function getChannelLimitFromTier(
  tier: ManagedTierEntitlement,
  channel: MeteredChannel,
): number {
  switch (channel) {
    case 'websocket':
      return tier.websocketLimit
    case 'push':
      return tier.pushLimit
    case 'telegram':
      return tier.telegramLimit
    case 'whatsapp':
      return tier.whatsappLimit
    case 'email':
      return tier.emailLimit
    case 'sms':
      return tier.smsLimit
  }
}

export async function getCachedTenantEntitlement(
  tenantId: string,
): Promise<CachedTenantEntitlement | null> {
  const raw = await storeGet(`${kPrefix()}:entitlement:${tenantId}`)
  if (!raw) return null
  try {
    return JSON.parse(raw) as CachedTenantEntitlement
  } catch {
    return null
  }
}

export async function cacheTenantEntitlement(
  tenantId: string,
  entitlement: CachedTenantEntitlement,
  ttlSeconds: number = 60 * 60 * 24 * 30,
): Promise<void> {
  await storeSet(
    `${kPrefix()}:entitlement:${tenantId}`,
    JSON.stringify({
      ...entitlement,
      updatedAt: entitlement.updatedAt || new Date().toISOString(),
    }),
    ttlSeconds,
  )
}

// ---------------------------------------------------------------------------
// Subscription Verification
// ---------------------------------------------------------------------------

export async function verifyTenantSubscription(args: {
  settings?: Partial<NotificationSettingsData> | null
  gatewayUrl?: string
  remoteSync?: boolean
}): Promise<{
  valid: boolean
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'unconnected'
  plan: string
  limits: ManagedTierEntitlement
  cancelAtPeriodEnd?: boolean
  error?: string
}> {
  const { settings, gatewayUrl, remoteSync = false } = args
  const tenantId = deriveTenantId(settings)

  if (!settings?.saasApiKey || !tenantId) {
    return {
      valid: false,
      status: 'unconnected',
      plan: 'Free',
      limits: resolveManagedTierEntitlement('free'),
      error: 'Missing Subscription Key or Tenant ID',
    }
  }

  let cached = await getCachedTenantEntitlement(tenantId)

  if (remoteSync) {
    const gwBase = (gatewayUrl || MANAGED_CLOUD_CONFIG.gatewayUrl).replace(/\/+$/, '')
    const payloadStr = JSON.stringify({
      tenantId,
      saasApiKey: settings.saasApiKey,
    })
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.saasApiKey}`,
      'X-SaaS-Key': settings.saasApiKey,
      'X-Tenant-ID': tenantId,
    }
    if (settings.saasSecretKey) {
      const signed = signManagedRequest(payloadStr, settings.saasSecretKey)
      headers['X-Bunyaan-Signature'] = signed.signature
      headers['X-Bunyaan-Timestamp'] = signed.timestamp
    }

    try {
      const res = await fetch(`${gwBase}/tenant/verify`, {
        method: 'POST',
        headers,
        body: payloadStr,
        signal: AbortSignal.timeout(5000),
      })

      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          valid?: boolean
          plan?: string
          status?: CachedTenantEntitlement['status']
          cancelAtPeriodEnd?: boolean
          limits?: Partial<ManagedTierEntitlement>
          error?: string
        }
        if (json.valid === false) {
          return {
            valid: false,
            status: json.status || 'canceled',
            plan: json.plan || settings.saasPlan || 'Free',
            limits: resolveManagedTierEntitlement(json.plan || settings.saasPlan),
            error: json.error || 'Subscription verification rejected by bunyaan.io',
          }
        }
        cached = {
          plan: json.plan || settings.saasPlan || 'Starter',
          status: json.status || 'active',
          cancelAtPeriodEnd: json.cancelAtPeriodEnd,
          limits: json.limits,
        }
        await cacheTenantEntitlement(tenantId, cached)
      } else if (res.status === 401 || res.status === 403) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string }
        return {
          valid: false,
          status: 'canceled',
          plan: settings.saasPlan || 'Free',
          limits: resolveManagedTierEntitlement(settings.saasPlan),
          error: errBody?.error || `Billing portal rejected keys (HTTP ${res.status})`,
        }
      }
    } catch {
      // Offline / dev fallback: use local/cached entitlement cleanly
    }
  }

  const effectiveStatus =
    cached?.status ||
    (settings.saasStatus && settings.saasStatus !== 'unconnected' ? settings.saasStatus : 'active')

  const effectivePlan = cached?.plan || settings.saasPlan || 'Free'
  const baseTier = resolveManagedTierEntitlement(effectivePlan)
  const limits: ManagedTierEntitlement = {
    ...baseTier,
    ...(cached?.limits || {}),
  }

  if (effectiveStatus === 'canceled' || effectiveStatus === 'unconnected') {
    return {
      valid: false,
      status: effectiveStatus,
      plan: limits.name,
      limits,
      cancelAtPeriodEnd: cached?.cancelAtPeriodEnd,
      error: `Subscription is ${effectiveStatus}`,
    }
  }

  return {
    valid: true,
    status: effectiveStatus,
    plan: limits.name,
    limits,
    cancelAtPeriodEnd: cached?.cancelAtPeriodEnd,
  }
}

// ---------------------------------------------------------------------------
// Core Authentication, Rate Limiting & Quota Metering
// ---------------------------------------------------------------------------

/**
 * Checks if a tenant has an explicit entitlement synced either in `settings.saasPlan`
 * or in the Redis entitlement cache.
 */
export async function hasExplicitTenantEntitlement(
  settings?: Partial<NotificationSettingsData> | null,
): Promise<boolean> {
  if (settings?.saasPlan) return true
  const tenantId = deriveTenantId(settings)
  if (!tenantId) return false
  const cached = await getCachedTenantEntitlement(tenantId)
  return Boolean(cached?.plan)
}

/**
 * Authenticates the tenant subscription keys, checks the per-minute Redis burst rate limit
 * and monthly channel quota, and atomically records usage + daily/monthly history.
 */
export async function authenticateAndMeterManagedUsage(args: {
  payload?: Payload
  settings?: Partial<NotificationSettingsData> | null
  channel: MeteredChannel
  count?: number
  gatewayUrl?: string
}): Promise<QuotaCheckResult> {
  const { payload, settings, channel, count = 1, gatewayUrl } = args
  const tenantId = deriveTenantId(settings)

  if (!settings?.saasApiKey || !tenantId) {
    return {
      allowed: false,
      status: 401,
      reason: 'missing_keys',
      currentUsage: 0,
      limit: 0,
      percentage: 100,
    }
  }

  const verification = await verifyTenantSubscription({ settings, gatewayUrl })
  if (!verification.valid) {
    return {
      allowed: false,
      status: 403,
      reason: 'inactive_subscription',
      currentUsage: 0,
      limit: 0,
      percentage: 100,
    }
  }

  const { monthKey, dayKey, minuteKey } = getUtcDateKeys()
  const prefix = kPrefix()
  const ttl400Days = 400 * 24 * 60 * 60

  // 1. Check per-minute burst rate limit
  const rateKey = `${prefix}:ratelimit:${tenantId}:${minuteKey}`
  const currentMinuteCount = await storeIncrBy(rateKey, Math.max(count, 1), 120)
  if (currentMinuteCount > verification.limits.rateLimitPerMinute) {
    await Promise.all([
      storeIncrBy(`${prefix}:throttled:${tenantId}:${monthKey}`, 1, ttl400Days),
      writeOutcomeDeltas({
        prefix,
        tenantId,
        monthKey,
        dayKey,
        minuteKey,
        channel,
        throttled: 1,
      }),
    ])
    logChannelWarning(
      payload,
      'saas-gateway',
      `Managed burst rate limit exceeded for tenant ${tenantId} (${currentMinuteCount}/${verification.limits.rateLimitPerMinute} req/min).`,
      { channel, tenantId },
    )
    return {
      allowed: false,
      status: 429,
      reason: 'rate_limit_exceeded',
      currentUsage: currentMinuteCount,
      limit: verification.limits.rateLimitPerMinute,
      percentage: 100,
      currentMinuteCount,
      rateLimitPerMinute: verification.limits.rateLimitPerMinute,
    }
  }

  // 2. Check monthly channel quota
  const usageKey = `${prefix}:usage:${tenantId}:${monthKey}:${channel}`
  const limit = getChannelLimitFromTier(verification.limits, channel)
  const existingUsage = parseInt((await storeGet(usageKey)) || '0', 10) || 0

  if (count > 0 && (limit <= 0 || existingUsage + count > limit)) {
    await Promise.all([
      storeIncrBy(`${prefix}:throttled:${tenantId}:${monthKey}`, 1, ttl400Days),
      writeOutcomeDeltas({
        prefix,
        tenantId,
        monthKey,
        dayKey,
        minuteKey,
        channel,
        throttled: 1,
      }),
    ])

    // Notify admin once per month when hitting 100% exhaustion
    const alertMarkerKey = `${prefix}:alerted:${tenantId}:${monthKey}:${channel}:100`
    const alreadyAlerted = await storeGet(alertMarkerKey)
    if (!alreadyAlerted && payload) {
      await storeSet(alertMarkerKey, '1', ttl400Days)
      dispatchAdminAlert(payload, {
        title: `Managed ${channel.toUpperCase()} Quota Exhausted`,
        description: `Your ${verification.plan} tier monthly quota (${limit.toLocaleString()}) for ${channel} has been reached. Upgrade your plan in Notification Settings.`,
        classification: 'danger',
        priority: '5',
        alertType: `quota_exceeded_${channel}`,
        url: '/admin/globals/notification-settings',
      }).catch(() => {})
    }

    logChannelWarning(
      payload,
      'saas-gateway',
      `Managed monthly quota exceeded for ${channel} (${existingUsage}/${limit} on ${verification.plan} tier).`,
      { channel, tenantId, existingUsage, limit },
    )

    return {
      allowed: false,
      status: 429,
      reason: 'quota_exceeded',
      currentUsage: existingUsage,
      limit,
      percentage: 100,
      warningTriggered: '100_percent',
      currentMinuteCount,
      rateLimitPerMinute: verification.limits.rateLimitPerMinute,
    }
  }

  // 3. Increment monthly usage & daily/monthly history hashes if count > 0
  let updatedUsage = existingUsage
  if (count > 0) {
    updatedUsage = await storeIncrBy(usageKey, count, ttl400Days)
    await Promise.all([
      storeHIncrBy(
        `${prefix}:history:${tenantId}:${monthKey}`,
        `${dayKey}:${channel}`,
        count,
        ttl400Days,
      ),
      storeHIncrBy(
        `${prefix}:history_months:${tenantId}`,
        `${monthKey}:${channel}`,
        count,
        ttl400Days,
      ),
      writeOutcomeDeltas({
        prefix,
        tenantId,
        monthKey,
        dayKey,
        minuteKey,
        channel,
        sent: count,
        delivered: count,
      }),
    ])
  }

  const percentage =
    limit > 0 ? Math.min(100, Number(((updatedUsage / limit) * 100).toFixed(1))) : 0
  let warningTriggered: '80_percent' | '100_percent' | undefined
  if (limit > 0 && updatedUsage >= limit) {
    warningTriggered = '100_percent'
  } else if (limit > 0 && updatedUsage / limit >= 0.8) {
    warningTriggered = '80_percent'
    const alertMarkerKey = `${prefix}:alerted:${tenantId}:${monthKey}:${channel}:80`
    const alreadyAlerted = await storeGet(alertMarkerKey)
    if (!alreadyAlerted && payload) {
      await storeSet(alertMarkerKey, '1', ttl400Days)
      dispatchAdminAlert(payload, {
        title: `80% ${channel.toUpperCase()} Quota Reached`,
        description: `You have used ${updatedUsage.toLocaleString()} of ${limit.toLocaleString()} monthly ${channel} messages (${percentage}%). Consider upgrading to avoid interruption.`,
        classification: 'warning',
        priority: '4',
        alertType: `quota_warning_${channel}`,
        url: '/admin/globals/notification-settings',
      }).catch(() => {})
    }
  }

  return {
    allowed: true,
    status: 200,
    currentUsage: updatedUsage,
    limit,
    percentage,
    warningTriggered,
    currentMinuteCount,
    rateLimitPerMinute: verification.limits.rateLimitPerMinute,
  }
}

// ---------------------------------------------------------------------------
// Billing Status, History & Warnings Aggregator
// ---------------------------------------------------------------------------

function buildHistoryFromHashes(
  dailyHash: Record<string, string>,
  monthlyHash: Record<string, string>,
  now = new Date(),
): UsageHistoryData {
  // Build last 14 UTC days
  const daily: UsageHistoryEntry[] = []
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset))
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    const websocket = parseInt(dailyHash[`${key}:websocket`] || '0', 10) || 0
    const push = parseInt(dailyHash[`${key}:push`] || '0', 10) || 0
    const telegram = parseInt(dailyHash[`${key}:telegram`] || '0', 10) || 0
    const whatsapp = parseInt(dailyHash[`${key}:whatsapp`] || '0', 10) || 0
    daily.push({
      date: key,
      websocket,
      push,
      telegram,
      whatsapp,
      total: websocket + push + telegram + whatsapp,
    })
  }

  // Build last 6 UTC months
  const monthly: MonthlyUsageHistoryEntry[] = []
  for (let offset = 5; offset >= 0; offset--) {
    const mDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
    const mKey = `${mDate.getUTCFullYear()}-${String(mDate.getUTCMonth() + 1).padStart(2, '0')}`
    const websocket = parseInt(monthlyHash[`${mKey}:websocket`] || '0', 10) || 0
    const push = parseInt(monthlyHash[`${mKey}:push`] || '0', 10) || 0
    const telegram = parseInt(monthlyHash[`${mKey}:telegram`] || '0', 10) || 0
    const whatsapp = parseInt(monthlyHash[`${mKey}:whatsapp`] || '0', 10) || 0
    monthly.push({
      month: mKey,
      websocket,
      push,
      telegram,
      whatsapp,
      total: websocket + push + telegram + whatsapp,
    })
  }

  return { daily, monthly }
}

function computeQuotaWarnings(args: {
  usage: UsageData
  status: BillingStatusResponse['status']
  hasSecretKey: boolean
}): QuotaWarningItem[] {
  const { usage, status, hasSecretKey } = args
  const warnings: QuotaWarningItem[] = []

  if (status === 'past_due') {
    warnings.push({
      id: 'billing-past-due',
      channel: 'billing',
      severity: 'critical',
      message:
        'Your subscription payment is past due. Update your payment method on bunyaan.io to prevent service interruption.',
    })
  } else if (status === 'canceled') {
    warnings.push({
      id: 'billing-canceled',
      channel: 'billing',
      severity: 'critical',
      message:
        'Your Managed Cloud subscription is canceled. Managed Sockets, Push, Telegram, and WhatsApp dispatches are paused until you resubscribe.',
    })
  }

  if (!hasSecretKey) {
    warnings.push({
      id: 'missing-secret-key',
      channel: 'billing',
      severity: 'warning',
      message:
        'Subscription Secret Key is not set yet. Paste your secret key from bunyaan.io to sign managed requests with HMAC-SHA256.',
    })
  }

  if ((usage.throttledCount || 0) > 0) {
    warnings.push({
      id: 'throttled-requests',
      channel: 'rate_limit',
      severity: 'warning',
      message: `${usage.throttledCount} dispatch request(s) were throttled this period due to rate or monthly quota limits.`,
    })
  }

  const meteredChannels: Array<{
    key: 'websocket' | 'push' | 'telegram' | 'whatsapp'
    label: string
    current: number
    limit: number
  }> = [
    {
      key: 'websocket',
      label: 'WebSocket Events',
      current: usage.websocketCount,
      limit: usage.websocketLimit,
    },
    {
      key: 'push',
      label: 'Web Push Notifications',
      current: usage.pushCount,
      limit: usage.pushLimit,
    },
    {
      key: 'telegram',
      label: 'Telegram Messages',
      current: usage.telegramCount || 0,
      limit: usage.telegramLimit || 0,
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp Messages',
      current: usage.whatsappCount || 0,
      limit: usage.whatsappLimit || 0,
    },
  ]

  for (const ch of meteredChannels) {
    if (ch.limit <= 0) continue
    const pct = (ch.current / ch.limit) * 100
    if (pct >= 100) {
      warnings.push({
        id: `quota-100-${ch.key}`,
        channel: ch.key,
        severity: 'critical',
        message: `${ch.label} quota exhausted (${ch.current.toLocaleString()} / ${ch.limit.toLocaleString()}). Upgrade tier to resume delivery.`,
        percentage: Number(pct.toFixed(1)),
        current: ch.current,
        limit: ch.limit,
      })
    } else if (pct >= 80) {
      warnings.push({
        id: `quota-80-${ch.key}`,
        channel: ch.key,
        severity: 'warning',
        message: `${ch.label} usage reached ${pct.toFixed(1)}% (${ch.current.toLocaleString()} / ${ch.limit.toLocaleString()}).`,
        percentage: Number(pct.toFixed(1)),
        current: ch.current,
        limit: ch.limit,
      })
    }
  }

  return warnings
}

/**
 * Returns full Managed Cloud billing status, real-time Redis counters, history, and warnings.
 */
export async function getManagedBillingStatus(args: {
  payload?: Payload
  settings?: Partial<NotificationSettingsData> | null
  gatewayUrl?: string
}): Promise<BillingStatusResponse> {
  const { payload, settings, gatewayUrl } = args
  const pluginConfig = getNotificationsConfig(payload)
  const resolvedGw = (
    gatewayUrl ||
    pluginConfig.saasGatewayUrl ||
    MANAGED_CLOUD_CONFIG.gatewayUrl
  ).replace(/\/+$/, '')
  const billingPortalUrl = settings?.billingPortalUrl || MANAGED_CLOUD_CONFIG.billingPortalUrl

  const tenantId = deriveTenantId(settings)
  const connected = Boolean(settings?.saasApiKey)
  const verification = await verifyTenantSubscription({ settings, gatewayUrl: resolvedGw })

  const now = new Date()
  const { monthKey, minuteKey } = getUtcDateKeys(now)
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
  const periodEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59),
  ).toISOString()

  let websocketCount = 0
  let pushCount = 0
  let telegramCount = 0
  let whatsappCount = 0
  let emailCount = 0
  let smsCount = 0
  let currentMinuteCount = 0
  let throttledCount = 0
  let dailyHash: Record<string, string> = {}
  let monthlyHash: Record<string, string> = {}
  let remoteUsageOverride: Partial<UsageData> | null = null

  if (tenantId) {
    const prefix = kPrefix()
    const [wsRaw, pushRaw, tgRaw, waRaw, emRaw, smsRaw, minRaw, thrRaw, dHash, mHash] =
      await Promise.all([
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:websocket`),
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:push`),
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:telegram`),
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:whatsapp`),
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:email`),
        storeGet(`${prefix}:usage:${tenantId}:${monthKey}:sms`),
        storeGet(`${prefix}:ratelimit:${tenantId}:${minuteKey}`),
        storeGet(`${prefix}:throttled:${tenantId}:${monthKey}`),
        storeHGetAll(`${prefix}:history:${tenantId}:${monthKey}`),
        storeHGetAll(`${prefix}:history_months:${tenantId}`),
      ])

    websocketCount = parseInt(wsRaw || '0', 10) || 0
    pushCount = parseInt(pushRaw || '0', 10) || 0
    telegramCount = parseInt(tgRaw || '0', 10) || 0
    whatsappCount = parseInt(waRaw || '0', 10) || 0
    emailCount = parseInt(emRaw || '0', 10) || 0
    smsCount = parseInt(smsRaw || '0', 10) || 0
    currentMinuteCount = parseInt(minRaw || '0', 10) || 0
    throttledCount = parseInt(thrRaw || '0', 10) || 0
    dailyHash = dHash
    monthlyHash = mHash
  }

  // Optionally merge authoritative counters from bunyaan.io /tenant/usage if reachable
  if (connected && settings?.saasApiKey) {
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${settings.saasApiKey}`,
        'X-SaaS-Key': settings.saasApiKey,
        'Content-Type': 'application/json',
        ...(tenantId ? { 'X-Tenant-ID': tenantId } : {}),
      }
      if (settings.saasSecretKey) {
        const signed = signManagedRequest('', settings.saasSecretKey)
        headers['X-Bunyaan-Signature'] = signed.signature
        headers['X-Bunyaan-Timestamp'] = signed.timestamp
      }
      const res = await fetch(`${resolvedGw}/tenant/usage`, {
        headers,
        signal: AbortSignal.timeout(3000),
      })
      if (res.ok) {
        remoteUsageOverride = (await res.json()) as Partial<UsageData>
      }
    } catch {
      // Gateway offline / not yet deployed -> Redis + local counters are sufficient
    }
  }

  const effectiveLimits = resolveManagedTierEntitlement(
    remoteUsageOverride?.plan || verification.plan,
  )

  const history =
    remoteUsageOverride?.history || buildHistoryFromHashes(dailyHash, monthlyHash, now)

  const usage: UsageData = {
    plan: remoteUsageOverride?.plan || verification.plan,
    status: remoteUsageOverride?.status || (connected ? verification.status : 'unconnected'),
    websocketCount: Math.max(websocketCount, remoteUsageOverride?.websocketCount || 0),
    websocketLimit: remoteUsageOverride?.websocketLimit ?? effectiveLimits.websocketLimit,
    pushCount: Math.max(pushCount, remoteUsageOverride?.pushCount || 0),
    pushLimit: remoteUsageOverride?.pushLimit ?? effectiveLimits.pushLimit,
    telegramCount: Math.max(telegramCount, remoteUsageOverride?.telegramCount || 0),
    telegramLimit: remoteUsageOverride?.telegramLimit ?? effectiveLimits.telegramLimit,
    whatsappCount: Math.max(whatsappCount, remoteUsageOverride?.whatsappCount || 0),
    whatsappLimit: remoteUsageOverride?.whatsappLimit ?? effectiveLimits.whatsappLimit,
    emailCount: Math.max(emailCount, remoteUsageOverride?.emailCount || 0),
    emailLimit: remoteUsageOverride?.emailLimit ?? effectiveLimits.emailLimit,
    smsCount: Math.max(smsCount, remoteUsageOverride?.smsCount || 0),
    smsLimit: remoteUsageOverride?.smsLimit ?? effectiveLimits.smsLimit,
    rateLimitPerMinute:
      remoteUsageOverride?.rateLimitPerMinute ?? effectiveLimits.rateLimitPerMinute,
    currentMinuteCount: remoteUsageOverride?.currentMinuteCount ?? currentMinuteCount,
    throttledCount: Math.max(throttledCount, remoteUsageOverride?.throttledCount || 0),
    billingPeriodStart: remoteUsageOverride?.billingPeriodStart || periodStart,
    billingPeriodEnd: remoteUsageOverride?.billingPeriodEnd || periodEnd,
    cancelAtPeriodEnd: remoteUsageOverride?.cancelAtPeriodEnd ?? verification.cancelAtPeriodEnd,
    chatAppsEnabled:
      (remoteUsageOverride?.telegramLimit ?? effectiveLimits.telegramLimit) > 0 ||
      (remoteUsageOverride?.whatsappLimit ?? effectiveLimits.whatsappLimit) > 0,
    history,
  }

  const effectiveStatus = connected ? verification.status : 'unconnected'
  const warnings =
    remoteUsageOverride?.warnings ||
    computeQuotaWarnings({
      usage,
      status: effectiveStatus,
      hasSecretKey: Boolean(settings?.saasSecretKey),
    })

  usage.warnings = warnings

  return {
    connected,
    mode: settings?.mode || 'self-hosted',
    tenantId,
    billingPortalUrl,
    gatewayUrl: resolvedGw,
    plan: usage.plan,
    status: effectiveStatus,
    cancelAtPeriodEnd: usage.cancelAtPeriodEnd,
    hasSecretKey: Boolean(settings?.saasSecretKey),
    redisBackend: getResolvedRedisBackend(),
    usage,
    warnings,
    history,
    tiers: MANAGED_PRICING_TIERS,
  }
}

// ---------------------------------------------------------------------------
// Usage & Analytics (6-Channel Telemetry, Time Periods & Managed Gate)
// ---------------------------------------------------------------------------

export const MANAGED_ANALYTICS_GATE_MESSAGE =
  'This is only available to managed service, subscribe to one of our services to enable tracking usage and analytics in admin panel'

const ALL_ANALYTICS_CHANNELS: readonly AnalyticsChannelKey[] = [
  'websocket',
  'push',
  'telegram',
  'whatsapp',
  'email',
  'sms',
]

const ANALYTICS_CHANNEL_LABELS: Record<AnalyticsChannelKey, string> = {
  websocket: 'WebSockets',
  push: 'Web Push',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  email: 'Email',
  sms: 'SMS',
}

async function writeOutcomeDeltas(args: {
  prefix: string
  tenantId: string
  monthKey: string
  dayKey: string
  minuteKey: string
  channel: MeteredChannel
  sent?: number
  delivered?: number
  failed?: number
  throttled?: number
}): Promise<void> {
  const {
    prefix,
    tenantId,
    monthKey,
    dayKey,
    minuteKey,
    channel,
    sent = 0,
    delivered = 0,
    failed = 0,
    throttled = 0,
  } = args

  const ttl400Days = 400 * 24 * 60 * 60
  const ops: Promise<unknown>[] = []
  const metrics: Array<readonly ['sent' | 'delivered' | 'failed' | 'throttled', number]> = [
    ['sent', sent],
    ['delivered', delivered],
    ['failed', failed],
    ['throttled', throttled],
  ]

  for (const [metric, delta] of metrics) {
    if (!delta) continue
    ops.push(
      storeHIncrBy(
        `${prefix}:outcomes:${tenantId}:${monthKey}`,
        `${dayKey}:${channel}:${metric}`,
        delta,
        ttl400Days,
      ),
      storeHIncrBy(
        `${prefix}:outcomes_months:${tenantId}`,
        `${monthKey}:${channel}:${metric}`,
        delta,
        ttl400Days,
      ),
      storeHIncrBy(`${prefix}:overall:${tenantId}`, `${channel}:${metric}`, delta),
      storeHIncrBy(
        `${prefix}:live_min:${tenantId}:${minuteKey}`,
        `${channel}:${metric}`,
        delta,
        600,
      ),
    )
  }

  if (ops.length > 0) {
    await Promise.all(ops)
  }
}

/**
 * Records per-channel delivery outcomes (`sent`, `delivered`, `failed`, `throttled`)
 * into Valkey/Redis + in-memory fallback hashes for the Usage & Analytics dashboard.
 * Safe no-op when Managed mode (`mode === 'saas'`) or `saasApiKey` is inactive.
 */
export async function recordManagedChannelOutcome(args: {
  settings?: Partial<NotificationSettingsData> | null
  channel: MeteredChannel
  sent?: number
  delivered?: number
  failed?: number
  throttled?: number
  now?: Date
  alsoUpdateHistory?: boolean
}): Promise<void> {
  const { settings, channel, sent = 0, delivered = 0, failed = 0, throttled = 0 } = args
  if (!settings || settings.mode !== 'saas' || !settings.saasApiKey) return
  const tenantId = deriveTenantId(settings)
  if (!tenantId) return

  const { monthKey, dayKey, minuteKey } = getUtcDateKeys(args.now || new Date())
  const prefix = kPrefix()
  const ttl400Days = 400 * 24 * 60 * 60

  const ops: Promise<unknown>[] = [
    writeOutcomeDeltas({
      prefix,
      tenantId,
      monthKey,
      dayKey,
      minuteKey,
      channel,
      sent,
      delivered,
      failed,
      throttled,
    }),
  ]

  if (throttled > 0) {
    ops.push(storeIncrBy(`${prefix}:throttled:${tenantId}:${monthKey}`, throttled, ttl400Days))
  }

  if (args.alsoUpdateHistory && sent > 0) {
    ops.push(
      storeIncrBy(`${prefix}:usage:${tenantId}:${monthKey}:${channel}`, sent, ttl400Days),
      storeHIncrBy(
        `${prefix}:history:${tenantId}:${monthKey}`,
        `${dayKey}:${channel}`,
        sent,
        ttl400Days,
      ),
      storeHIncrBy(
        `${prefix}:history_months:${tenantId}`,
        `${monthKey}:${channel}`,
        sent,
        ttl400Days,
      ),
    )
  }

  await Promise.all(ops)
}

function emptyOutcomeMetrics(): ChannelOutcomeMetrics {
  return { sent: 0, delivered: 0, failed: 0, throttled: 0, deliveryRate: 0 }
}

function finalizeOutcome(m: ChannelOutcomeMetrics): ChannelOutcomeMetrics {
  const sent = Math.max(0, m.sent)
  const failed = Math.max(0, m.failed)
  const throttled = Math.max(0, m.throttled)
  const delivered = Math.max(0, Math.min(sent || m.delivered, m.delivered))
  const deliveryRate =
    sent > 0 ? Number(Math.min(100, Math.max(0, (delivered / sent) * 100)).toFixed(1)) : 0
  return { sent, delivered, failed, throttled, deliveryRate }
}

function createEmptyPeriodData(): UsageAnalyticsPeriodData {
  const channels = {} as Record<AnalyticsChannelKey, ChannelOutcomeMetrics>
  for (const ch of ALL_ANALYTICS_CHANNELS) {
    channels[ch] = emptyOutcomeMetrics()
  }
  return {
    totalSent: 0,
    totalDelivered: 0,
    totalFailed: 0,
    totalThrottled: 0,
    deliveryRate: 0,
    channels,
  }
}

function finalizePeriodData(
  rawChannels: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>,
): UsageAnalyticsPeriodData {
  const channels = {} as Record<AnalyticsChannelKey, ChannelOutcomeMetrics>
  let totalSent = 0
  let totalDelivered = 0
  let totalFailed = 0
  let totalThrottled = 0

  for (const ch of ALL_ANALYTICS_CHANNELS) {
    const finalized = finalizeOutcome(rawChannels[ch] || emptyOutcomeMetrics())
    channels[ch] = finalized
    totalSent += finalized.sent
    totalDelivered += finalized.delivered
    totalFailed += finalized.failed
    totalThrottled += finalized.throttled
  }

  const deliveryRate =
    totalSent > 0
      ? Number(Math.min(100, Math.max(0, (totalDelivered / totalSent) * 100)).toFixed(1))
      : 0

  return {
    totalSent,
    totalDelivered,
    totalFailed,
    totalThrottled,
    deliveryRate,
    channels,
  }
}

function formatUtcDayKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function formatUtcMonthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function addUtcDays(d: Date, days: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days))
}

function extractScopedOutcomes(
  outcomesHash: Record<string, string>,
  legacyHistoryHash: Record<string, string>,
  scopePrefix: string,
): Record<AnalyticsChannelKey, ChannelOutcomeMetrics> {
  const result = {} as Record<AnalyticsChannelKey, ChannelOutcomeMetrics>
  for (const ch of ALL_ANALYTICS_CHANNELS) {
    const keyBase = scopePrefix ? `${scopePrefix}:${ch}` : ch
    const rawSent = parseInt(outcomesHash[`${keyBase}:sent`] || '0', 10) || 0
    const legacySent = legacyHistoryHash[keyBase]
      ? parseInt(legacyHistoryHash[keyBase] || '0', 10) || 0
      : 0
    const sent = Math.max(rawSent, legacySent, 0)
    const failed = Math.max(0, parseInt(outcomesHash[`${keyBase}:failed`] || '0', 10) || 0)
    const throttled = Math.max(0, parseInt(outcomesHash[`${keyBase}:throttled`] || '0', 10) || 0)
    const rawDelivered = outcomesHash[`${keyBase}:delivered`]
    const delivered =
      rawDelivered !== undefined
        ? Math.max(0, parseInt(rawDelivered, 10) || 0)
        : Math.max(0, sent - failed)
    result[ch] = { sent, delivered, failed, throttled, deliveryRate: 0 }
  }
  return result
}

function sumPeriodChannels(
  items: Array<Record<AnalyticsChannelKey, ChannelOutcomeMetrics>>,
): Record<AnalyticsChannelKey, ChannelOutcomeMetrics> {
  const totals = {} as Record<AnalyticsChannelKey, ChannelOutcomeMetrics>
  for (const ch of ALL_ANALYTICS_CHANNELS) {
    totals[ch] = emptyOutcomeMetrics()
  }
  for (const item of items) {
    for (const ch of ALL_ANALYTICS_CHANNELS) {
      totals[ch].sent += item[ch].sent
      totals[ch].delivered += item[ch].delivered
      totals[ch].failed += item[ch].failed
      totals[ch].throttled += item[ch].throttled
    }
  }
  return totals
}

async function querySoketiLiveConnections(
  settings?: Partial<NotificationSettingsData> | null,
): Promise<{ activeConnections: number; socketChannelsCount: number; soketiConnected: boolean }> {
  const host = settings?.wsHost || MANAGED_CLOUD_CONFIG.soketi.host
  const appId = settings?.wsAppId || MANAGED_CLOUD_CONFIG.soketi.appId
  const appKey = settings?.wsAppKey || MANAGED_CLOUD_CONFIG.soketi.appKey
  const appSecret = settings?.wsAppSecret || MANAGED_CLOUD_CONFIG.soketi.appSecret

  if (!host || !appId || !appKey || !appSecret) {
    return { activeConnections: 0, socketChannelsCount: 0, soketiConnected: false }
  }

  try {
    const cleanHost = String(host)
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '')
    const portNum = settings?.wsPort || MANAGED_CLOUD_CONFIG.soketi.port
    const useTls = settings?.wsForceTLS ?? (portNum === 443 || MANAGED_CLOUD_CONFIG.soketi.forceTLS)
    const protocol = useTls ? 'https' : 'http'
    const portSuffix = portNum && portNum !== 80 && portNum !== 443 ? `:${portNum}` : ''

    const path = `/apps/${appId}/channels`
    const authTimestamp = Math.floor(Date.now() / 1000).toString()
    const queryString = `auth_key=${appKey}&auth_timestamp=${authTimestamp}&auth_version=1.0&info=subscription_count`
    const signature = crypto
      .createHmac('sha256', appSecret)
      .update(`GET\n${path}\n${queryString}`)
      .digest('hex')

    const res = await fetch(
      `${protocol}://${cleanHost}${portSuffix}${path}?${queryString}&auth_signature=${signature}`,
      {
        signal: AbortSignal.timeout(2500),
      },
    )
    if (!res.ok) {
      return { activeConnections: 0, socketChannelsCount: 0, soketiConnected: false }
    }
    const json = (await res.json()) as {
      channels?: Record<string, { subscription_count?: number; user_count?: number }>
    }
    const entries = Object.values(json?.channels || {})
    const activeConnections = entries.reduce(
      (sum, entry) => sum + (entry?.subscription_count ?? entry?.user_count ?? 1),
      0,
    )
    return {
      activeConnections,
      socketChannelsCount: entries.length,
      soketiConnected: true,
    }
  } catch {
    return { activeConnections: 0, socketChannelsCount: 0, soketiConnected: false }
  }
}

async function queryPayloadNotificationResources(payload?: Payload): Promise<{
  activePushDevices: number
  linkedTelegramUsers: number
  linkedWhatsAppUsers: number
  activeAlertsCount: number
  unreadAlertsCount: number
  recentFailedLogsCount: number
}> {
  const empty = {
    activePushDevices: 0,
    linkedTelegramUsers: 0,
    linkedWhatsAppUsers: 0,
    activeAlertsCount: 0,
    unreadAlertsCount: 0,
    recentFailedLogsCount: 0,
  }
  if (!payload || typeof (payload as any).count !== 'function') return empty

  const safeCount = async (collection: string, where: Record<string, any>): Promise<number> => {
    try {
      const res = await payload.count({
        collection: collection as any,
        where,
        overrideAccess: true,
      })
      return res?.totalDocs || 0
    } catch {
      return 0
    }
  }

  const [
    activePushDevices,
    linkedTelegramUsers,
    linkedWhatsAppUsers,
    activeAlertsCount,
    unreadAlertsCount,
    recentFailedLogsCount,
  ] = await Promise.all([
    safeCount('push-subscriptions', { isActive: { equals: true } }),
    safeCount('notification-preferences', {
      telegramChatId: { exists: true },
    }),
    safeCount('notification-preferences', {
      whatsappNumber: { exists: true },
    }),
    safeCount('alerts', { status: { not_equals: 'dismissed' } }),
    safeCount('alerts', { status: { equals: 'unread' } }),
    safeCount('realtime-logs', { level: { equals: 'error' } }),
  ])

  return {
    activePushDevices,
    linkedTelegramUsers,
    linkedWhatsAppUsers,
    activeAlertsCount,
    unreadAlertsCount,
    recentFailedLogsCount,
  }
}

function buildChannelsSummaryFromUsage(
  usage: UsageData,
  monthChannels: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>,
  extras?: {
    activeConnections?: number
    activePushDevices?: number
    linkedTelegramUsers?: number
    linkedWhatsAppUsers?: number
  },
): ChannelAnalyticsSummary[] {
  const limits: Record<AnalyticsChannelKey, { used: number; limit: number }> = {
    websocket: { used: usage.websocketCount || 0, limit: usage.websocketLimit || 0 },
    push: { used: usage.pushCount || 0, limit: usage.pushLimit || 0 },
    telegram: { used: usage.telegramCount || 0, limit: usage.telegramLimit || 0 },
    whatsapp: { used: usage.whatsappCount || 0, limit: usage.whatsappLimit || 0 },
    email: { used: usage.emailCount || 0, limit: usage.emailLimit || 0 },
    sms: { used: usage.smsCount || 0, limit: usage.smsLimit || 0 },
  }

  return ALL_ANALYTICS_CHANNELS.map((ch) => {
    const metrics = monthChannels[ch] || emptyOutcomeMetrics()
    const quotaLimit = limits[ch].limit
    const quotaUsed = Math.max(limits[ch].used, metrics.sent)
    const quotaRemaining = quotaLimit > 0 ? Math.max(0, quotaLimit - quotaUsed) : 0
    const quotaPercent =
      quotaLimit > 0 ? Number(Math.min(100, (quotaUsed / quotaLimit) * 100).toFixed(1)) : 0

    return {
      channel: ch,
      label: ANALYTICS_CHANNEL_LABELS[ch],
      sent: metrics.sent,
      delivered: metrics.delivered,
      failed: metrics.failed,
      throttled: metrics.throttled,
      deliveryRate: metrics.deliveryRate,
      quotaLimit,
      quotaUsed,
      quotaRemaining,
      quotaPercent,
      ...(ch === 'websocket' ? { activeConnections: extras?.activeConnections ?? 0 } : {}),
      ...(ch === 'push' ? { registeredDevices: extras?.activePushDevices ?? 0 } : {}),
      ...(ch === 'telegram' ? { linkedUsers: extras?.linkedTelegramUsers ?? 0 } : {}),
      ...(ch === 'whatsapp' ? { linkedUsers: extras?.linkedWhatsAppUsers ?? 0 } : {}),
    }
  })
}

/**
 * Computes full Managed Cloud Usage & Analytics telemetry across all 6 channels
 * (`websocket`, `push`, `telegram`, `whatsapp`, `email`, `sms`) and all time periods
 * (`live`, `today`, `yesterday`, `thisWeek`, `lastWeek`, `thisMonth`, `thisYear`, `overall`).
 * Returns `available: false` with the exact gate message when Managed Cloud is inactive.
 */
export async function getManagedUsageAnalytics(args: {
  payload?: Payload
  settings?: Partial<NotificationSettingsData> | null
  gatewayUrl?: string
  now?: Date
}): Promise<UsageAnalyticsResponse> {
  const { payload, settings, gatewayUrl } = args
  const now = args.now || new Date()
  const billingStatus = await getManagedBillingStatus({ payload, settings, gatewayUrl })

  const effectiveMode = settings?.mode || billingStatus.mode || 'self-hosted'
  const isAvailable =
    effectiveMode === 'saas' &&
    Boolean(settings?.saasApiKey) &&
    (billingStatus.status === 'active' || billingStatus.status === 'trialing')

  if (!isAvailable || !billingStatus.tenantId) {
    const zeroPeriod = createEmptyPeriodData()
    return {
      available: false,
      gateMessage: MANAGED_ANALYTICS_GATE_MESSAGE,
      mode: effectiveMode,
      status: billingStatus.status,
      plan: billingStatus.plan,
      tenantId: billingStatus.tenantId,
      billingPortalUrl: billingStatus.billingPortalUrl,
      settingsUrl: '/admin/globals/notification-settings',
      generatedAt: now.toISOString(),
      redisBackend: billingStatus.redisBackend,
      live: {
        activeConnections: 0,
        socketChannelsCount: 0,
        currentMinuteRequests: 0,
        rateLimitPerMinute: billingStatus.usage.rateLimitPerMinute || 0,
        last5MinutesSent: 0,
        last5MinutesFailed: 0,
        last5MinutesThrottled: 0,
        soketiConnected: false,
      },
      periods: {
        live: zeroPeriod,
        today: createEmptyPeriodData(),
        yesterday: createEmptyPeriodData(),
        thisWeek: createEmptyPeriodData(),
        lastWeek: createEmptyPeriodData(),
        thisMonth: createEmptyPeriodData(),
        thisYear: createEmptyPeriodData(),
        overall: createEmptyPeriodData(),
      },
      channelsSummary: buildChannelsSummaryFromUsage(billingStatus.usage, zeroPeriod.channels),
      daily30d: [],
      monthly12m: [],
      warnings: billingStatus.warnings,
      resources: {
        activePushDevices: 0,
        linkedTelegramUsers: 0,
        linkedWhatsAppUsers: 0,
        activeAlertsCount: 0,
        unreadAlertsCount: 0,
        recentFailedLogsCount: 0,
      },
    }
  }

  const tenantId = billingStatus.tenantId
  const prefix = kPrefix()

  // Cover current month + previous 2 months so 30-day rolling series & week boundaries always resolve
  const m0 = formatUtcMonthKey(now)
  const m1 = formatUtcMonthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)))
  const m2 = formatUtcMonthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)))

  const last5MinKeys: string[] = []
  for (let i = 0; i < 5; i++) {
    last5MinKeys.push(getUtcDateKeys(new Date(now.getTime() - i * 60_000)).minuteKey)
  }

  const [
    histM0,
    histM1,
    histM2,
    outM0,
    outM1,
    outM2,
    histMonths,
    outMonths,
    overallHash,
    liveMinHashes,
    soketiLive,
    resources,
  ] = await Promise.all([
    storeHGetAll(`${prefix}:history:${tenantId}:${m0}`),
    storeHGetAll(`${prefix}:history:${tenantId}:${m1}`),
    storeHGetAll(`${prefix}:history:${tenantId}:${m2}`),
    storeHGetAll(`${prefix}:outcomes:${tenantId}:${m0}`),
    storeHGetAll(`${prefix}:outcomes:${tenantId}:${m1}`),
    storeHGetAll(`${prefix}:outcomes:${tenantId}:${m2}`),
    storeHGetAll(`${prefix}:history_months:${tenantId}`),
    storeHGetAll(`${prefix}:outcomes_months:${tenantId}`),
    storeHGetAll(`${prefix}:overall:${tenantId}`),
    Promise.all(last5MinKeys.map((mk) => storeHGetAll(`${prefix}:live_min:${tenantId}:${mk}`))),
    querySoketiLiveConnections(settings),
    queryPayloadNotificationResources(payload),
  ])

  const mergedDailyHistory = { ...histM2, ...histM1, ...histM0 }
  const mergedDailyOutcomes = { ...outM2, ...outM1, ...outM0 }

  // 1. Live (last 5 minutes rolling)
  const liveRaw = sumPeriodChannels(liveMinHashes.map((h) => extractScopedOutcomes(h, {}, '')))
  const livePeriod = finalizePeriodData(liveRaw)

  // 2. Today & Yesterday
  const todayKey = formatUtcDayKey(now)
  const yesterdayKey = formatUtcDayKey(addUtcDays(now, -1))
  const todayPeriod = finalizePeriodData(
    extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, todayKey),
  )
  const yesterdayPeriod = finalizePeriodData(
    extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, yesterdayKey),
  )

  // 3. This Week & Last Week (ISO Mon..Sun in UTC)
  const utcDay = now.getUTCDay()
  const daysSinceMonday = (utcDay + 6) % 7
  const thisMonday = addUtcDays(now, -daysSinceMonday)

  const thisWeekDays: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>[] = []
  for (let i = 0; i <= daysSinceMonday; i++) {
    const dk = formatUtcDayKey(addUtcDays(thisMonday, i))
    thisWeekDays.push(extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, dk))
  }
  const thisWeekPeriod = finalizePeriodData(sumPeriodChannels(thisWeekDays))

  const lastWeekDays: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>[] = []
  for (let i = 7; i >= 1; i--) {
    const dk = formatUtcDayKey(addUtcDays(thisMonday, -i))
    lastWeekDays.push(extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, dk))
  }
  const lastWeekPeriod = finalizePeriodData(sumPeriodChannels(lastWeekDays))

  // 4. Daily 30d series (also feeds current calendar month summation)
  const daily30d: AnalyticsSeriesPoint[] = []
  for (let offset = 29; offset >= 0; offset--) {
    const dayDate = addUtcDays(now, -offset)
    const dk = formatUtcDayKey(dayDate)
    const dayChannels = extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, dk)
    const finalizedDay = finalizePeriodData(dayChannels)
    daily30d.push({
      key: dk,
      label: dk.slice(5), // MM-DD
      websocket: finalizedDay.channels.websocket.sent,
      push: finalizedDay.channels.push.sent,
      telegram: finalizedDay.channels.telegram.sent,
      whatsapp: finalizedDay.channels.whatsapp.sent,
      email: finalizedDay.channels.email.sent,
      sms: finalizedDay.channels.sms.sent,
      totalSent: finalizedDay.totalSent,
      delivered: finalizedDay.totalDelivered,
      failed: finalizedDay.totalFailed,
      throttled: finalizedDay.totalThrottled,
    })
  }

  // 5. This Month (calendar days + reconcile with monthly usage counters)
  const monthPrefix = `${m0}-`
  const thisMonthDays: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>[] = []
  const daysInThisMonthSoFar = now.getUTCDate()
  for (let d = 1; d <= daysInThisMonthSoFar; d++) {
    const dk = `${monthPrefix}${String(d).padStart(2, '0')}`
    thisMonthDays.push(extractScopedOutcomes(mergedDailyOutcomes, mergedDailyHistory, dk))
  }
  const thisMonthRaw = sumPeriodChannels(thisMonthDays)
  const monthScoped = extractScopedOutcomes(outMonths, histMonths, m0)
  const usageCounts: Record<AnalyticsChannelKey, number> = {
    websocket: billingStatus.usage.websocketCount || 0,
    push: billingStatus.usage.pushCount || 0,
    telegram: billingStatus.usage.telegramCount || 0,
    whatsapp: billingStatus.usage.whatsappCount || 0,
    email: billingStatus.usage.emailCount || 0,
    sms: billingStatus.usage.smsCount || 0,
  }
  for (const ch of ALL_ANALYTICS_CHANNELS) {
    thisMonthRaw[ch].sent = Math.max(thisMonthRaw[ch].sent, monthScoped[ch].sent, usageCounts[ch])
    thisMonthRaw[ch].failed = Math.max(thisMonthRaw[ch].failed, monthScoped[ch].failed)
    thisMonthRaw[ch].throttled = Math.max(thisMonthRaw[ch].throttled, monthScoped[ch].throttled)
    thisMonthRaw[ch].delivered = Math.max(
      thisMonthRaw[ch].delivered,
      monthScoped[ch].delivered,
      thisMonthRaw[ch].sent > 0 && monthScoped[ch].failed === 0 && thisMonthRaw[ch].failed === 0
        ? thisMonthRaw[ch].sent
        : 0,
    )
  }
  const thisMonthPeriod = finalizePeriodData(thisMonthRaw)

  // 6. Monthly 12m series
  const monthly12m: AnalyticsSeriesPoint[] = []
  for (let offset = 11; offset >= 0; offset--) {
    const mDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
    const mk = formatUtcMonthKey(mDate)
    const rawM = extractScopedOutcomes(outMonths, histMonths, mk)
    if (mk === m0) {
      for (const ch of ALL_ANALYTICS_CHANNELS) {
        rawM[ch] = { ...thisMonthPeriod.channels[ch] }
      }
    }
    const finalizedM = finalizePeriodData(rawM)
    monthly12m.push({
      key: mk,
      label: mk,
      websocket: finalizedM.channels.websocket.sent,
      push: finalizedM.channels.push.sent,
      telegram: finalizedM.channels.telegram.sent,
      whatsapp: finalizedM.channels.whatsapp.sent,
      email: finalizedM.channels.email.sent,
      sms: finalizedM.channels.sms.sent,
      totalSent: finalizedM.totalSent,
      delivered: finalizedM.totalDelivered,
      failed: finalizedM.totalFailed,
      throttled: finalizedM.totalThrottled,
    })
  }

  // 7. This Year (UTC Jan..Dec of current year, floored by thisMonth)
  const currentYearPrefix = `${now.getUTCFullYear()}-`
  const yearMonthBuckets: Record<AnalyticsChannelKey, ChannelOutcomeMetrics>[] = []
  for (let m = 1; m <= 12; m++) {
    const mk = `${currentYearPrefix}${String(m).padStart(2, '0')}`
    if (mk === m0) {
      yearMonthBuckets.push(thisMonthPeriod.channels)
    } else {
      yearMonthBuckets.push(extractScopedOutcomes(outMonths, histMonths, mk))
    }
  }
  const thisYearPeriod = finalizePeriodData(sumPeriodChannels(yearMonthBuckets))

  // 8. Overall (lifetime hash floored by all recorded months + thisYear)
  const allMonthKeys = new Set<string>()
  for (const field of [...Object.keys(outMonths), ...Object.keys(histMonths)]) {
    const match = /^(\d{4}-\d{2}):/.exec(field)
    if (match) allMonthKeys.add(match[1])
  }
  allMonthKeys.add(m0)

  const allMonthBuckets = Array.from(allMonthKeys).map((mk) =>
    mk === m0 ? thisMonthPeriod.channels : extractScopedOutcomes(outMonths, histMonths, mk),
  )
  const summedAllMonths = sumPeriodChannels(allMonthBuckets)
  const overallHashRaw = extractScopedOutcomes(overallHash, {}, '')
  for (const ch of ALL_ANALYTICS_CHANNELS) {
    overallHashRaw[ch].sent = Math.max(
      overallHashRaw[ch].sent,
      summedAllMonths[ch].sent,
      thisYearPeriod.channels[ch].sent,
    )
    overallHashRaw[ch].delivered = Math.max(
      overallHashRaw[ch].delivered,
      summedAllMonths[ch].delivered,
      thisYearPeriod.channels[ch].delivered,
    )
    overallHashRaw[ch].failed = Math.max(
      overallHashRaw[ch].failed,
      summedAllMonths[ch].failed,
      thisYearPeriod.channels[ch].failed,
    )
    overallHashRaw[ch].throttled = Math.max(
      overallHashRaw[ch].throttled,
      summedAllMonths[ch].throttled,
      thisYearPeriod.channels[ch].throttled,
    )
  }
  const overallPeriod = finalizePeriodData(overallHashRaw)

  const channelsSummary = buildChannelsSummaryFromUsage(
    billingStatus.usage,
    thisMonthPeriod.channels,
    {
      activeConnections: soketiLive.activeConnections,
      activePushDevices: resources.activePushDevices,
      linkedTelegramUsers: resources.linkedTelegramUsers,
      linkedWhatsAppUsers: resources.linkedWhatsAppUsers,
    },
  )

  const warnings: QuotaWarningItem[] = [...billingStatus.warnings]
  if (
    thisMonthPeriod.totalSent > 0 &&
    thisMonthPeriod.totalFailed / thisMonthPeriod.totalSent >= 0.2
  ) {
    warnings.push({
      id: 'analytics-high-failure-rate',
      channel: 'billing',
      severity: 'warning',
      message: `High delivery failure rate detected this month (${thisMonthPeriod.totalFailed} failed of ${thisMonthPeriod.totalSent} sent). Check Realtime Logs for details.`,
    })
  }

  return {
    available: true,
    mode: effectiveMode,
    status: billingStatus.status,
    plan: billingStatus.plan,
    tenantId,
    billingPortalUrl: billingStatus.billingPortalUrl,
    settingsUrl: '/admin/globals/notification-settings',
    generatedAt: now.toISOString(),
    redisBackend: billingStatus.redisBackend,
    live: {
      activeConnections: soketiLive.activeConnections,
      socketChannelsCount: soketiLive.socketChannelsCount,
      currentMinuteRequests: billingStatus.usage.currentMinuteCount || 0,
      rateLimitPerMinute: billingStatus.usage.rateLimitPerMinute || 0,
      last5MinutesSent: livePeriod.totalSent,
      last5MinutesFailed: livePeriod.totalFailed,
      last5MinutesThrottled: livePeriod.totalThrottled,
      soketiConnected: soketiLive.soketiConnected,
    },
    periods: {
      live: livePeriod,
      today: todayPeriod,
      yesterday: yesterdayPeriod,
      thisWeek: thisWeekPeriod,
      lastWeek: lastWeekPeriod,
      thisMonth: thisMonthPeriod,
      thisYear: thisYearPeriod,
      overall: overallPeriod,
    },
    channelsSummary,
    daily30d,
    monthly12m,
    warnings,
    resources,
  }
}
