import type { SocialFeatureAccessFn } from '@bunyaan/payload-social'
import { getRoleChecks } from '../../auth/roleChecks'

/**
 * Access control function for the Social plugin on the services collection.
 * Ensures that only authenticated clients who have already booked the service
 * and whose appointment date is already in the past can submit a review or rating.
 *
 * Administrators and store editors retain review access for testing and service moderation.
 */
export const canReviewBookedService: SocialFeatureAccessFn = async ({
  req,
  targetCollection,
  targetDoc,
}) => {
  const user = req.user
  if (!user) {
    return {
      allowed: false,
      reason: 'Authentication required',
    }
  }

  // 1. Administrators and editors can always review for testing & service management
  const roleChecks = getRoleChecks()
  if (roleChecks.isAdmin(user) || roleChecks.isEditor(user)) {
    return { allowed: true }
  }

  const userId = String(user.id || (user as any)._id || '')
  const userEmail = typeof user.email === 'string' ? user.email.toLowerCase().trim() : ''
  const serviceId = String(targetDoc?.id || (targetDoc as any)?._id || '')

  if (!userId || !serviceId) {
    return {
      allowed: false,
      reason: 'Service ID or User ID is missing.',
    }
  }

  // 2. Query reservations collection for bookings of this service by this user
  try {
    const userConditions: any[] = [{ customer: { equals: userId } }]
    if (userEmail) {
      userConditions.push({ 'guest.email': { equals: userEmail } })
    }

    const reservationsResult = await req.payload.find({
      collection: 'reservations' as any,
      where: {
        and: [
          { or: userConditions },
          { service: { equals: serviceId } },
          {
            status: {
              not_in: ['cancelled', 'canceled'],
            },
          },
        ],
      },
      depth: 0,
      limit: 100,
      overrideAccess: true,
      req,
    })

    const reservations = reservationsResult?.docs || []
    if (reservations.length === 0) {
      return {
        allowed: false,
        reason: 'Only clients who have booked this service and completed their appointment can submit a review.',
      }
    }

    // 3. Verify that at least one appointment date has already passed
    const nowMs = Date.now()
    let hasFutureBooking = false

    for (const res of reservations) {
      const doc = res as any
      // Completed status explicitly means the appointment occurred
      if (doc.status === 'completed') {
        return { allowed: true }
      }

      // Check endTime if available, or startTime
      const endMs = doc.endTime ? new Date(doc.endTime).getTime() : 0
      const startMs = doc.startTime ? new Date(doc.startTime).getTime() : 0

      if (endMs > 0 && !isNaN(endMs) && endMs <= nowMs) {
        return { allowed: true }
      }
      if (startMs > 0 && !isNaN(startMs) && startMs <= nowMs) {
        return { allowed: true }
      }

      if ((startMs > 0 && startMs > nowMs) || (endMs > 0 && endMs > nowMs)) {
        hasFutureBooking = true
      }
    }

    if (hasFutureBooking) {
      return {
        allowed: false,
        reason: 'You have booked this service, but you can only submit a review after your appointment date has passed.',
      }
    }

    return {
      allowed: false,
      reason: 'Only clients who have booked this service and completed their appointment can submit a review.',
    }
  } catch (err) {
    req.payload.logger?.warn?.(`[canReviewBookedService] Error inspecting reservations: ${err}`)
    return {
      allowed: false,
      reason: 'Only clients who have booked this service and completed their appointment can submit a review.',
    }
  }
}

/**
 * Backward compatibility alias
 */
export const canReviewService = canReviewBookedService

