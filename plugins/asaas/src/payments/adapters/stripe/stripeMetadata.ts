/**
 * Helpers for safely serializing and deserializing structured checkout data inside
 * Stripe PaymentIntent / Subscription `metadata`, strictly respecting Stripe's hard limits:
 * - Max 500 characters per metadata value
 * - String values only (non-empty strings, or explicitly cleared with `""`)
 *
 * When a serialized JSON value exceeds 480 characters (for example a mixed cart with
 * 7+ regular and subscription items), it is chunked deterministically across
 * `<key>`, `<key>_1`, `<key>_2`, ... and reassembled transparently on the server.
 */

const MAX_STRIPE_METADATA_VALUE_LEN = 480

/**
 * Splits a string into Stripe-safe metadata chunks under `maxLen` characters.
 */
export function packStringToStripeMetadata(
  baseKey: string,
  rawValue: string,
  maxLen: number = MAX_STRIPE_METADATA_VALUE_LEN,
): Record<string, string> {
  if (!rawValue) return { [baseKey]: '' }
  if (rawValue.length <= maxLen) {
    return { [baseKey]: rawValue }
  }

  const out: Record<string, string> = {}
  let offset = 0
  let chunkIndex = 0

  while (offset < rawValue.length) {
    const key = chunkIndex === 0 ? baseKey : `${baseKey}_${chunkIndex}`
    out[key] = rawValue.slice(offset, offset + maxLen)
    offset += maxLen
    chunkIndex += 1
  }

  return out
}

/**
 * Reassembles a potentially chunked string from Stripe metadata.
 */
export function unpackStringFromStripeMetadata(
  metadata: Record<string, unknown> | null | undefined,
  baseKey: string,
): string {
  if (!metadata || typeof metadata !== 'object') return ''
  const first = metadata[baseKey]
  if (typeof first !== 'string' || !first) return ''

  let combined = first
  let chunkIndex = 1
  while (typeof metadata[`${baseKey}_${chunkIndex}`] === 'string') {
    combined += String(metadata[`${baseKey}_${chunkIndex}`])
    chunkIndex += 1
  }

  return combined
}

/**
 * Serializes a JSON value and packs it into Stripe-safe `<= 480`-char chunks.
 */
export function packJsonToStripeMetadata(
  baseKey: string,
  value: unknown,
  maxLen: number = MAX_STRIPE_METADATA_VALUE_LEN,
): Record<string, string> {
  try {
    const json = JSON.stringify(value)
    return packStringToStripeMetadata(baseKey, json, maxLen)
  } catch {
    return {}
  }
}

/**
 * Reassembles and parses a JSON value packed via `packJsonToStripeMetadata`.
 */
export function unpackJsonFromStripeMetadata<T = any>(
  metadata: Record<string, unknown> | null | undefined,
  baseKey: string,
): T | null {
  if (!metadata || typeof metadata !== 'object') return null

  const rawExisting = metadata[baseKey]
  if (rawExisting && typeof rawExisting === 'object') {
    return rawExisting as T
  }

  const combined = unpackStringFromStripeMetadata(metadata, baseKey)
  if (!combined) return null

  try {
    return JSON.parse(combined) as T
  } catch {
    return null
  }
}

/**
 * Strips heavy UI-only fields (such as base64 or long CDN thumbnail URLs) from checkout
 * item objects before storing them in Stripe metadata.
 */
export function compactCheckoutItemsForStripe(items: any[]): any[] {
  if (!Array.isArray(items)) return []
  return items
    .filter((i) => i && typeof i === 'object')
    .map((i) => ({
      collection: i.collection || 'products',
      id: String(i.docId || i.productId || i.id || ''),
      title: String(i.title || '').slice(0, 80),
      price: typeof i.price === 'number' ? i.price : undefined,
      quantity: Math.max(1, Number(i.quantity || 1)),
      ...(i.variantId ? { variantId: String(i.variantId) } : {}),
      ...(i.variantTitle ? { variantTitle: String(i.variantTitle).slice(0, 48) } : {}),
      ...(typeof i.isSubscription === 'boolean' ? { isSubscription: i.isSubscription } : {}),
      ...(i.isSubscription && i.subscriptionInterval
        ? { subscriptionInterval: i.subscriptionInterval }
        : {}),
      ...(typeof i.shippable === 'boolean' ? { shippable: i.shippable } : {}),
      ...(typeof i.requiresShipping === 'boolean' ? { requiresShipping: i.requiresShipping } : {}),
      ...(typeof i.shippingRule === 'string' && i.shippingRule ? { shippingRule: i.shippingRule } : {}),
      ...(typeof i.isDeposit === 'boolean' ? { isDeposit: i.isDeposit } : {}),
      ...(i.reservationId ? { reservationId: String(i.reservationId) } : {}),
    }))
}

/**
 * Ensures any metadata dictionary sent to Stripe only contains string values
 * strictly within Stripe's 500-character limit per key (max 50 keys).
 * Oversized JSON fields (`items`, `subscriptionItems`, `shippingAddressJson`,
 * `billingAddressJson`) are transparently chunked rather than truncated.
 */
export function sanitizeStripeMetadata(
  raw: Record<string, unknown> | null | undefined,
): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {}

  const out: Record<string, string> = {}
  const chunkableKeys = new Set([
    'items',
    'subscriptionItems',
    'shippingAddressJson',
    'billingAddressJson',
  ])

  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null) continue
    const strVal = typeof v === 'string' ? v : JSON.stringify(v)
    if (strVal === undefined) continue

    if (chunkableKeys.has(k) && strVal.length > MAX_STRIPE_METADATA_VALUE_LEN) {
      const chunks = packStringToStripeMetadata(k, strVal, MAX_STRIPE_METADATA_VALUE_LEN)
      Object.assign(out, chunks)
    } else {
      out[k] = strVal.length > 495 ? strVal.slice(0, 495) : strVal
    }
  }

  return out
}
