import type { Payload } from 'payload'
import { GamificationEngine } from '@bunyaan/payload-gamifications'

export interface RecordBookingGamificationArgs {
  doc: Record<string, any>
  payload: Payload
  fallbackUserId?: string | number | null
}

function resolveRelationId(ref: unknown): string | null {
  if (!ref) return null
  if (typeof ref === 'object' && ref !== null) {
    const id = (ref as any).id
    return id !== undefined && id !== null && String(id).trim() !== '' ? String(id) : null
  }
  const str = String(ref).trim()
  return str || null
}

/**
 * Records a `service_booked` gamification event when a reservation is created.
 * Includes `serviceId` and `targetId` in metadata so badges can track either
 * overall bookings or bookings for a specific service.
 */
export async function recordBookingGamification({
  doc,
  payload,
  fallbackUserId,
}: RecordBookingGamificationArgs): Promise<void> {
  if (!doc || !payload) return
  if (!payload.collections?.['badges']) return
  if (doc.status === 'cancelled') return

  const userId = resolveRelationId(doc.customer) ?? resolveRelationId(fallbackUserId)
  if (!userId) return

  const reservationId = doc.id ? String(doc.id) : ''
  if (!reservationId) return

  const serviceId = resolveRelationId(doc.service)
  const resourceId = resolveRelationId(doc.resource)

  try {
    await GamificationEngine.registerEvent({
      userId,
      activityKey: 'service_booked',
      value: 1,
      metadata: {
        reservationId,
        ...(serviceId ? { serviceId, targetId: serviceId } : {}),
        ...(resourceId ? { resourceId } : {}),
        ...(doc.bookingReference ? { bookingReference: String(doc.bookingReference) } : {}),
      },
      payload,
    })
  } catch (err) {
    payload.logger?.warn?.(
      `[Gamification] Failed to record service_booked for reservation ${reservationId}: ${err}`,
    )
  }
}
