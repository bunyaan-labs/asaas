import 'only-server'
import type { BasePayload } from 'payload'
import type { ResolvedLiveKitConfig } from '../config'
import type { LiveKitRoleUser } from '../types'

/**
 * Verify that a user has a valid paid ticket for a ticketed live room.
 *
 * When `config.verifyTicket` is supplied, delegates authorization entirely to
 * the host adapter (for Stripe, RevenueCat, custom billing, etc.). Otherwise
 * falls back to checking a Payload `'orders'` collection when present, and
 * fails closed when absent or on lookup error.
 */
export async function verifyTicketAccess(options: {
  userId: string
  roomId: string
  payload: BasePayload
  user?: LiveKitRoleUser
  room?: Record<string, unknown>
  config?: Pick<ResolvedLiveKitConfig, 'verifyTicket'>
}): Promise<{ hasAccess: boolean; previewDurationSeconds: number }> {
  const { userId, roomId, payload, user, config } = options

  let room = options.room as any
  if (!room) {
    const rooms = await payload.find({
      collection: 'live-rooms' as any,
      where: { id: { equals: roomId } },
      limit: 1,
      depth: 1,
      overrideAccess: true,
    })
    room = rooms.docs[0] as any
  }
  if (!room) return { hasAccess: false, previewDurationSeconds: 0 }

  // Not ticketed — allow access
  if (room.access !== 'ticketed') return { hasAccess: true, previewDurationSeconds: 0 }

  const previewDuration = Number(room.ticketing?.previewDurationSeconds ?? 180)

  if (typeof config?.verifyTicket === 'function') {
    try {
      const result = await config.verifyTicket({
        payload,
        user: user ?? { id: userId },
        room,
      })
      return {
        hasAccess: Boolean(result?.hasAccess),
        previewDurationSeconds:
          typeof result?.previewDurationSeconds === 'number'
            ? result.previewDurationSeconds
            : previewDuration,
      }
    } catch {
      return { hasAccess: false, previewDurationSeconds: previewDuration }
    }
  }

  // Standalone Payload apps may not have an `orders` collection.
  const collections = payload.config?.collections
  if (Array.isArray(collections) && !collections.some((c) => c?.slug === 'orders')) {
    return { hasAccess: false, previewDurationSeconds: previewDuration }
  }

  const ticketProductId =
    typeof room.ticketing?.ticketProduct === 'object'
      ? (room.ticketing.ticketProduct as { id: string }).id
      : room.ticketing?.ticketProduct

  if (!ticketProductId) {
    // Ticketed but no product configured — deny
    return { hasAccess: false, previewDurationSeconds: previewDuration }
  }

  // Look for a completed order by this user containing the ticket product
  try {
    const orders = await payload.find({
      collection: 'orders' as any,
      where: {
        and: [
          { customer: { equals: userId } },
          { status: { equals: 'paid' } },
          { 'items.product': { equals: ticketProductId } },
        ],
      },
      limit: 1,
      overrideAccess: true,
    })

    return {
      hasAccess: orders.totalDocs > 0,
      previewDurationSeconds: previewDuration,
    }
  } catch {
    // Fail closed — never grant free ticketed access when order verification fails
    return { hasAccess: false, previewDurationSeconds: previewDuration }
  }
}
