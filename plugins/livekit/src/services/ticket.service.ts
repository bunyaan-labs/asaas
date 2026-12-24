import 'only-server'
import type { BasePayload } from 'payload'

/**
 * Verify that a user has a valid paid ticket for a ticketed live room.
 * Returns true only when the user owns a paid order containing the room's ticketProduct.
 * Fails closed on any lookup error.
 */
export async function verifyTicketAccess(options: {
  userId: string
  roomId: string
  payload: BasePayload
}): Promise<{ hasAccess: boolean; previewDurationSeconds: number }> {
  const { userId, roomId, payload } = options

  const rooms = await payload.find({
    collection: 'live-rooms' as any,
    where: { id: { equals: roomId } },
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })

  const room = rooms.docs[0] as any
  if (!room) return { hasAccess: false, previewDurationSeconds: 0 }

  // Not ticketed — allow access
  if (room.access !== 'ticketed') return { hasAccess: true, previewDurationSeconds: 0 }

  const ticketProductId =
    typeof room.ticketing?.ticketProduct === 'object'
      ? (room.ticketing.ticketProduct as { id: string }).id
      : room.ticketing?.ticketProduct

  const previewDuration = Number(room.ticketing?.previewDurationSeconds ?? 180)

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
