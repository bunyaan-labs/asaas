import 'only-server'
import {
  formatSlotHoldError,
  parseSlotHoldResponse,
  releaseHoldByToken,
} from '../utils/slotHold'

/**
 * Booking Hold Service
 *
 * Thin wrapper around `payload-reserve` hold REST endpoints (`/api/reserve/hold`
 * and `/api/reserve/hold/release`). Payment settlement and reservation creation are
 * handled by `serviceToPayableItem` + `finalizeBookingAction`.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface SlotHoldResult {
  token?: string
  holdId?: string
  expiresAt: string
  reservationId?: string
}

export interface BookingPaymentOptions {
  serviceId: string
  resourceId: string
  startTime: string
  endTime?: string
  guestCount?: number
  customerId?: string
  guest?: {
    name: string
    email?: string
    phone?: string
  }
  currency?: string
  amount?: number
}

// ── Slot Hold ────────────────────────────────────────────────────────────────

/**
 * Acquires a short-lived slot hold via the payload-reserve REST API.
 * This prevents double-booking while the customer completes checkout.
 */
export async function acquireSlotHold(
  options: BookingPaymentOptions,
  baseUrl: string,
): Promise<SlotHoldResult> {
  const res = await fetch(`${baseUrl}/api/reserve/hold`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service: options.serviceId,
      resource: options.resourceId,
      startTime: options.startTime,
      ...(options.endTime ? { endTime: options.endTime } : {}),
      ...(options.guestCount ? { guestCount: options.guestCount } : {}),
    }),
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw new Error(`Failed to acquire slot hold: ${formatSlotHoldError(error)}`)
  }

  const raw = await res.json().catch(() => ({}))
  const parsed = parseSlotHoldResponse(raw)
  if (!parsed.hasHold) {
    throw new Error('Failed to acquire slot hold: hold endpoint returned neither token nor id.')
  }

  return {
    ...(parsed.token ? { token: parsed.token } : {}),
    ...(parsed.holdId ? { holdId: parsed.holdId } : {}),
    expiresAt: parsed.expiresAt || '',
  }
}

/**
 * Releases a slot hold explicitly via POST /api/reserve/hold/release.
 */
export async function releaseSlotHold(holdToken: string, baseUrl: string): Promise<void> {
  await releaseHoldByToken(holdToken, { baseUrl })
}
