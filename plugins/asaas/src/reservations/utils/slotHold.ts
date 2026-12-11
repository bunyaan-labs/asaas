export const PENDING_BOOKING_STORAGE_KEY = 'asaas_pending_booking'
export const CONFIRMED_BOOKING_STORAGE_KEY = 'asaas_confirmed_booking'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ParsedSlotHold {
  token?: string
  holdId?: string
  expiresAt?: string
  hasHold: boolean
}

/** Returns true when a value is formatted as a UUID (such as a payload-reserve hold bearer token). */
export function isHoldTokenUuid(value: unknown): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value.trim())
}

/**
 * Normalizes responses from `POST /api/reserve/hold`.
 * `payload-reserve` v4 returns `{ token, expiresAt }` without `id`/`holdId`,
 * while custom or legacy adapters may return `{ id, holdId, token, expiresAt }`.
 */
export function parseSlotHoldResponse(data: unknown): ParsedSlotHold {
  if (!data || typeof data !== 'object') {
    return { hasHold: false }
  }

  const record = data as Record<string, unknown>
  const token =
    typeof record.token === 'string' && record.token.trim().length > 0
      ? record.token.trim()
      : undefined
  const rawHoldId = record.holdId ?? record.id
  const holdId =
    typeof rawHoldId === 'string' && rawHoldId.trim().length > 0
      ? rawHoldId.trim()
      : typeof rawHoldId === 'number'
        ? String(rawHoldId)
        : undefined
  const expiresAt =
    typeof record.expiresAt === 'string' && record.expiresAt.trim().length > 0
      ? record.expiresAt.trim()
      : undefined

  return {
    token,
    holdId,
    expiresAt,
    hasHold: Boolean(token || holdId),
  }
}

/**
 * Translates `payload-reserve` `/api/reserve/hold` refusal codes and HTTP errors
 * into user-facing localized messages.
 */
export function formatSlotHoldError(data: unknown, locale: string = 'en'): string {
  const isAr = locale === 'ar'
  const fallback = isAr
    ? 'هذا الموعد لم يعد متاحاً. يرجى اختيار موعد آخر.'
    : 'This time slot is no longer available. Please choose another slot.'

  if (!data || typeof data !== 'object') return fallback

  const record = data as Record<string, unknown>
  const code = typeof record.error === 'string' ? record.error.trim() : ''
  const detail = typeof record.detail === 'string' ? record.detail.trim() : ''
  const message = typeof record.message === 'string' ? record.message.trim() : ''

  switch (code) {
    case 'slot_taken':
      return fallback
    case 'outside_schedule':
      return isAr
        ? 'الوقت المختار خارج ساعات الدوام المحددة لهذا الموعد.'
        : 'The selected time is outside the specialist working schedule.'
    case 'invalid_window':
      return detail || (isAr ? 'الوقت المختار غير صالح أو انتهى.' : 'Selected time window is invalid or in the past.')
    case 'hold_limit_reached':
      return (
        detail ||
        (isAr
          ? 'لديك حجز معلق قيد الدفع حالياً. يرجى إكماله أو المحاولة مرة أخرى.'
          : 'You already have an active slot hold in checkout. Please complete or retry checkout.')
      )
    case 'authentication_required':
      return isAr
        ? 'يرجى تسجيل الدخول لإتمام حجز هذا الموعد.'
        : 'Please sign in to hold and book this time slot.'
    case 'service_inactive':
    case 'service_not_found':
      return isAr ? 'الخدمة المختارة غير متاحة حالياً.' : 'The selected service is currently unavailable.'
    case 'resource_not_found':
      return isAr ? 'المختص المحدد غير متوفر حالياً.' : 'The selected specialist is unavailable.'
    default:
      return detail || message || code || fallback
  }
}

export interface ReleaseHoldOptions {
  baseUrl?: string
  fetchFn?: typeof fetch
}

/** Releases a slot hold on `POST /api/reserve/hold/release` safely and idempotently. */
export async function releaseHoldByToken(
  token: string | null | undefined,
  options?: ReleaseHoldOptions,
): Promise<boolean> {
  const cleanToken = typeof token === 'string' ? token.trim() : ''
  if (!cleanToken) return false

  const fetchImpl = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined)
  if (!fetchImpl) return false

  const base = (options?.baseUrl || '').replace(/\/+$/, '')
  try {
    const res = await fetchImpl(`${base}/api/reserve/hold/release`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: cleanToken }),
      keepalive: true,
    })
    return Boolean(res?.ok)
  } catch {
    return false
  }
}

/**
 * Releases any uncommitted checkout hold cached in `sessionStorage` so a returning
 * or retrying customer never blocks themselves from re-booking their own selected slot.
 */
export async function releasePendingBookingHold(options?: ReleaseHoldOptions): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return false
  }

  let token: string | undefined
  try {
    const raw = window.sessionStorage.getItem(PENDING_BOOKING_STORAGE_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (parsed && typeof parsed.holdToken === 'string' && parsed.holdToken.trim()) {
      token = parsed.holdToken.trim()
    }
    window.sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
  } catch {
    try {
      window.sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY)
    } catch {}
    return false
  }

  if (!token) return false
  await releaseHoldByToken(token, options)
  return true
}
