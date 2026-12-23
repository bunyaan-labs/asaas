import 'only-server'
import type { BasePayload } from 'payload'

/**
 * Verify that a user has a valid paid ticket for a ticketed live room.
 * Returns true when the user owns a paid order containing the room's ticketProduct.
 */
export async function verifyTicketAccess(options: {
  userId: string
  roomId: string
  payload: BasePayload
}): Promise<{ hasAccess: boolean; previewDurationSeconds: number }> {
  const { userId, roomId, payload } = options

  const rooms = await payload.find({
    collection: 'live-rooms',
    where: { id: { equals: roomId } },
    limit: 1,
    depth: 1,
  })

  const room = rooms.docs[0]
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
      collection: 'orders',
      where: {
        and: [
          { customer: { equals: userId } },
          { status: { equals: 'paid' } },
          { 'items.product': { equals: ticketProductId } },
        ],
      },
      limit: 1,
    })

    return {
      hasAccess: orders.totalDocs > 0,
      previewDurationSeconds: previewDuration,
    }
  } catch {
    // orders collection may not exist in this app — fall back to allowing
    return { hasAccess: true, previewDurationSeconds: previewDuration }
  }
}
