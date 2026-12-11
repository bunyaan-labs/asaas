import type { Payload } from 'payload'
import type { Coupon, CouponType, ValidateCouponResult } from '../types'

export const COUPONS_COLLECTION_SLUG = 'coupons'

/**
 * Normalizes a coupon code for storage and case-insensitive lookup.
 */
export function normalizeCouponCode(code: unknown): string {
  if (typeof code !== 'string') return ''
  return code.trim().toUpperCase()
}

function roundMoneyFloat(value: number): number {
  return Number(value.toFixed(6))
}

/**
 * Computes discountAmount and newSubtotal for a validated coupon against a checkout subtotal.
 * Discount is clamped so it never exceeds the subtotal and newSubtotal never drops below 0.
 */
export function calculateCouponDiscount(args: {
  type: CouponType
  value: number
  subtotal: number
}): { discountAmount: number; newSubtotal: number } {
  const safeSubtotal = Number.isFinite(args.subtotal) && args.subtotal > 0 ? args.subtotal : 0
  const safeValue = Number.isFinite(args.value) && args.value > 0 ? args.value : 0

  let rawDiscount = 0
  if (args.type === 'percentage') {
    const pct = Math.min(100, safeValue)
    rawDiscount = safeSubtotal * (pct / 100)
  } else {
    rawDiscount = Math.min(safeValue, safeSubtotal)
  }

  const discountAmount = Math.min(safeSubtotal, Math.max(0, roundMoneyFloat(rawDiscount)))
  const newSubtotal = Math.max(0, roundMoneyFloat(safeSubtotal - discountAmount))

  return { discountAmount, newSubtotal }
}

async function findCouponByCode(payload: Payload, normalizedCode: string): Promise<Coupon | null> {
  if (!normalizedCode) return null

  const exact = await payload.find({
    collection: COUPONS_COLLECTION_SLUG as any,
    where: {
      code: { equals: normalizedCode },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  if (exact.docs.length > 0) {
    return exact.docs[0] as unknown as Coupon
  }

  // Fuzzy fallback: handles legacy documents seeded before the normalization hook
  // was added, where codes may have been stored in mixed case.
  // This path is only hit on exact-match misses; remove once all legacy data
  // has been migrated via a one-time normalization script.
  const fuzzy = await payload
    .find({
      collection: COUPONS_COLLECTION_SLUG as any,
      where: {
        code: { like: normalizedCode },
      },
      limit: 10,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] as any[] }))

  const matched = fuzzy.docs.find((doc: any) => normalizeCouponCode(doc?.code) === normalizedCode)
  return (matched as unknown as Coupon) ?? null
}

export interface ValidateCouponServerArgs {
  payload: Payload
  code: unknown
  subtotal: unknown
  /** Optional override for current time (useful for deterministic unit tests). */
  now?: Date
}

/**
 * Validates a coupon code against a checkout subtotal and returns the calculated discount.
 * Collection-agnostic: operates purely on the checkout subtotal before tax and shipping.
 */
export async function validateCoupon(
  args: ValidateCouponServerArgs,
): Promise<ValidateCouponResult> {
  const { payload, code, subtotal, now = new Date() } = args

  const normalizedCode = normalizeCouponCode(code)
  if (!normalizedCode) {
    return { valid: false, error: 'Please enter a coupon code.' }
  }

  const numericSubtotal = typeof subtotal === 'number' ? subtotal : Number(subtotal)
  if (!Number.isFinite(numericSubtotal) || numericSubtotal < 0) {
    return { valid: false, error: 'Invalid checkout subtotal.' }
  }

  const coupon = await findCouponByCode(payload, normalizedCode)
  if (!coupon) {
    return { valid: false, error: 'Invalid coupon code.' }
  }

  if (coupon.isActive !== true) {
    return { valid: false, error: 'This coupon code is no longer active.' }
  }

  if (coupon.startsAt) {
    const startsTime = new Date(coupon.startsAt).getTime()
    if (Number.isFinite(startsTime) && now.getTime() < startsTime) {
      return { valid: false, error: 'This coupon code is not active yet.' }
    }
  }

  if (coupon.expiresAt) {
    const expiresTime = new Date(coupon.expiresAt).getTime()
    if (Number.isFinite(expiresTime) && expiresTime < now.getTime()) {
      return { valid: false, error: 'This coupon code has expired.' }
    }
  }

  const usedCount =
    typeof coupon.usedCount === 'number' && Number.isFinite(coupon.usedCount) ? coupon.usedCount : 0

  if (
    typeof coupon.maxUses === 'number' &&
    Number.isFinite(coupon.maxUses) &&
    usedCount >= coupon.maxUses
  ) {
    return { valid: false, error: 'This coupon code has reached its usage limit.' }
  }

  if (
    typeof coupon.minOrderAmount === 'number' &&
    Number.isFinite(coupon.minOrderAmount) &&
    numericSubtotal < coupon.minOrderAmount
  ) {
    return {
      valid: false,
      error: `A minimum order amount of ${coupon.minOrderAmount} is required to use this coupon.`,
    }
  }

  const couponType: CouponType = coupon.type === 'fixed' ? 'fixed' : 'percentage'
  const couponValue =
    typeof coupon.value === 'number' && Number.isFinite(coupon.value) ? coupon.value : 0

  const { discountAmount, newSubtotal } = calculateCouponDiscount({
    type: couponType,
    value: couponValue,
    subtotal: numericSubtotal,
  })

  return {
    valid: true,
    couponId: String(coupon.id),
    code: normalizeCouponCode(coupon.code),
    type: couponType,
    value: couponValue,
    discountAmount,
    newSubtotal,
  }
}

export interface IncrementCouponUsageArgs {
  payload: Payload
  code?: string | null
  couponId?: string | null
}

/**
 * Atomically increments a coupon's `usedCount` by 1 after a successful order/payment.
 *
 * Uses MongoDB `findOneAndUpdate` with `$inc` for atomic updates (no read-modify-write
 * race condition). Falls back to Payload ORM `update()` for non-MongoDB adapters.
 *
 * Accepts either `couponId` (preferred) or `code` (case-insensitive).
 */
export async function incrementCouponUsage(
  args: IncrementCouponUsageArgs,
): Promise<{ incremented: boolean; couponId?: string; usedCount?: number }> {
  const { payload, code, couponId } = args

  let doc: Coupon | null = null
  if (couponId) {
    doc = (await payload
      .findByID({
        collection: COUPONS_COLLECTION_SLUG as any,
        id: String(couponId),
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as unknown as Coupon | null
  }

  if (!doc && code) {
    doc = await findCouponByCode(payload, normalizeCouponCode(code))
  }

  if (!doc?.id) {
    return { incremented: false }
  }

  // ── Atomic increment via MongoDB $inc (fixes Issue #8) ──────────────────
  // Using $inc prevents the read-modify-write race where two simultaneous orders
  // could both read usedCount=5 and both write usedCount=6 instead of 7.
  try {
    const mongooseAdapter = payload.db as any
    // Payload v3 MongoDB adapter exposes the Mongoose model map on .collections
    const Model = mongooseAdapter?.collections?.[COUPONS_COLLECTION_SLUG]
    if (Model && typeof Model.findByIdAndUpdate === 'function') {
      const updated = await Model.findByIdAndUpdate(
        String(doc.id),
        { $inc: { usedCount: 1 } },
        { new: true, lean: true },
      )
      if (updated) {
        return {
          incremented: true,
          couponId: String(doc.id),
          usedCount: typeof updated.usedCount === 'number' ? updated.usedCount : undefined,
        }
      }
    }
  } catch {
    // Model not available (non-MongoDB adapter) — fall through to ORM update
  }

  // ── Payload ORM fallback for non-MongoDB adapters ────────────────────────
  const currentCount =
    typeof doc.usedCount === 'number' && Number.isFinite(doc.usedCount) ? doc.usedCount : 0
  const nextCount = currentCount + 1

  await payload.update({
    collection: COUPONS_COLLECTION_SLUG as any,
    id: String(doc.id),
    data: { usedCount: nextCount } as any,
    overrideAccess: true,
  })

  return {
    incremented: true,
    couponId: String(doc.id),
    usedCount: nextCount,
  }
}
