import {
  SANITIZE_MAX_DEPTH,
  SANITIZE_MAX_ARRAY_ITEMS,
  REALTIME_PAYLOAD_MAX_BYTES,
} from '../constants/limits'

const STRIPPED_KEYS = new Set(['payload', 'req', 'res', 'next', 'socket', 'connection', 'client'])

/**
 * Checks whether a value looks like a runtime Payload CMS instance or HTTP Request/Response object
 * that must never be serialized into outbound notification payloads.
 */
function isNonSerializableFrameworkObject(value: Record<string, unknown>): boolean {
  if ('collections' in value && 'config' in value && ('find' in value || 'db' in value)) {
    return true
  }
  if (
    typeof (value as any).text === 'function' &&
    typeof (value as any).json === 'function' &&
    'headers' in value
  ) {
    return true
  }
  if ('readable' in value && 'writable' in value && 'socket' in value) {
    return true
  }
  return false
}

function sanitizeValue(value: unknown, seen: WeakSet<object>, depth: number): unknown {
  if (value === null || value === undefined) return value

  const valueType = typeof value
  if (valueType === 'string' || valueType === 'number' || valueType === 'boolean') {
    return value
  }
  if (valueType === 'bigint') {
    return value.toString()
  }
  if (valueType === 'function' || valueType === 'symbol') {
    return undefined
  }

  if (value instanceof Date) {
    return value.toISOString()
  }

  if (value instanceof Error) {
    return { name: value.name, message: value.message }
  }

  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return undefined
  }

  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
    return undefined
  }

  if (typeof value !== 'object') {
    return undefined
  }

  const obj = value as object
  if (seen.has(obj)) {
    return '[Circular]'
  }

  if (depth >= SANITIZE_MAX_DEPTH) {
    return undefined
  }

  const record = obj as Record<string, unknown>
  if (isNonSerializableFrameworkObject(record)) {
    return undefined
  }

  seen.add(obj)
  try {
    if (Array.isArray(value)) {
      const items: unknown[] = []
      const limit = Math.min(value.length, SANITIZE_MAX_ARRAY_ITEMS)
      for (let i = 0; i < limit; i++) {
        const sanitized = sanitizeValue(value[i], seen, depth + 1)
        if (sanitized !== undefined) {
          items.push(sanitized)
        }
      }
      return items
    }

    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(record)) {
      if (STRIPPED_KEYS.has(key)) continue
      const sanitized = sanitizeValue(entry, seen, depth + 1)
      if (sanitized !== undefined) {
        out[key] = sanitized
      }
    }
    return out
  } finally {
    seen.delete(obj)
  }
}

/**
 * Strips non-serializable framework references (`payload`, `req`, `res`),
 * functions, buffers, and circular structures from notification event data.
 */
export function sanitizeNotificationData(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {}
  }

  const sanitized = sanitizeValue(input, new WeakSet<object>(), 0)
  if (!sanitized || typeof sanitized !== 'object' || Array.isArray(sanitized)) {
    return {}
  }

  return sanitized as Record<string, unknown>
}

function getUtf8ByteLength(text: string): number {
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(text, 'utf8')
  }
  return new TextEncoder().encode(text).length
}

const COMPACT_UI_KEYS = [
  'id',
  'dedupKey',
  'title',
  'description',
  'url',
  'priority',
  'classification',
  'icon',
  'alertType',
  'reference',
  'createdAt',
  'timestamp',
  'orderId',
  'bookingId',
  'refundId',
  'contactId',
  'customerName',
  'serviceName',
] as const

/**
 * Produces a JSON string for Pusher/Soketi event `data` that is free of circular/framework
 * references and guaranteed to fit within Soketi's 10KB per-message payload limit.
 */
export function buildSafeRealtimeEventData(
  data: Record<string, unknown> | undefined,
  timestamp?: number,
  maxBytes = REALTIME_PAYLOAD_MAX_BYTES,
): string {
  const sanitized = sanitizeNotificationData(data)
  const fullPayload: Record<string, unknown> = {
    ...sanitized,
    timestamp: timestamp ?? (sanitized.timestamp as number | undefined) ?? Date.now(),
  }

  const fullJson = JSON.stringify(fullPayload)
  if (getUtf8ByteLength(fullJson) <= maxBytes) {
    return fullJson
  }

  // Payload exceeded the WebSocket broker limit (Soketi defaults to 10KB):
  // retain essential alert/UI fields cleanly rather than failing event dispatch.
  const compact: Record<string, unknown> = {}
  for (const key of COMPACT_UI_KEYS) {
    if (fullPayload[key] !== undefined) {
      compact[key] = fullPayload[key]
    }
  }

  let compactJson = JSON.stringify(compact)
  if (getUtf8ByteLength(compactJson) <= maxBytes) {
    return compactJson
  }

  if (typeof compact.description === 'string' && compact.description.length > 240) {
    compact.description = `${compact.description.slice(0, 237)}...`
  }

  compactJson = JSON.stringify(compact)
  if (getUtf8ByteLength(compactJson) <= maxBytes) {
    return compactJson
  }

  return JSON.stringify({
    id: compact.id,
    dedupKey: compact.dedupKey,
    title: typeof compact.title === 'string' ? compact.title.slice(0, 200) : 'Notification',
    url: compact.url,
    alertType: compact.alertType,
    priority: compact.priority,
    classification: compact.classification,
    createdAt: compact.createdAt,
    timestamp: fullPayload.timestamp,
  })
}
