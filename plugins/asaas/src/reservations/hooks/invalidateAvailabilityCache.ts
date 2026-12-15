import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { availabilityCache } from '../services/availabilityCache.service'

// ── Schedules ────────────────────────────────────────────────────────────────
// A schedule change can affect any service using the associated resource, so
// flush the entire monthly-availability namespace.
export const invalidateCacheOnScheduleChange: CollectionAfterChangeHook = ({ doc }) => {
  try {
    availabilityCache.invalidateByPrefix('monthly-availability:')
  } catch {
    // hook must never throw
  }
  return doc
}

// ── Reservations ─────────────────────────────────────────────────────────────
// Invalidate the specific service+resource+month key and the aggregated
// "any-resource" variant so both cached paths stay consistent.
export const invalidateCacheOnReservationChange: CollectionAfterChangeHook = ({ doc }) => {
  try {
    const serviceId =
      doc.service && typeof doc.service === 'object'
        ? (doc.service as Record<string, unknown>).id
        : doc.service
    const resourceId =
      doc.resource && typeof doc.resource === 'object'
        ? (doc.resource as Record<string, unknown>).id
        : doc.resource
    const month = typeof doc.startTime === 'string' ? doc.startTime.slice(0, 7) : undefined

    if (serviceId && month) {
      availabilityCache.invalidate(
        `monthly-availability:${serviceId}:${resourceId ?? 'any'}:${month}`,
      )
      availabilityCache.invalidate(`monthly-availability:${serviceId}:any:${month}`)
    }
  } catch {
    // hook must never throw
  }
  return doc
}

// ── Reservation Holds ────────────────────────────────────────────────────────
// Identical logic to the reservation hook; holds also occupy slots and affect
// day availability.
export const invalidateCacheOnHoldChange: CollectionAfterChangeHook = ({ doc }) => {
  try {
    const serviceId =
      doc.service && typeof doc.service === 'object'
        ? (doc.service as Record<string, unknown>).id
        : doc.service
    const resourceId =
      doc.resource && typeof doc.resource === 'object'
        ? (doc.resource as Record<string, unknown>).id
        : doc.resource
    const month = typeof doc.startTime === 'string' ? doc.startTime.slice(0, 7) : undefined

    if (serviceId && month) {
      availabilityCache.invalidate(
        `monthly-availability:${serviceId}:${resourceId ?? 'any'}:${month}`,
      )
      availabilityCache.invalidate(`monthly-availability:${serviceId}:any:${month}`)
    }
  } catch {
    // hook must never throw
  }
  return doc
}

// ── Services ─────────────────────────────────────────────────────────────────
// A service change (duration, resources, active state, …) invalidates all
// cached months for that service.
export const invalidateCacheOnServiceChange: CollectionAfterChangeHook = ({ doc }) => {
  try {
    const serviceId = String(doc.id)
    availabilityCache.invalidateByPrefix(`monthly-availability:${serviceId}:`)
  } catch {
    // hook must never throw
  }
  return doc
}

// Re-export a typed alias so callers can reference the shared shape without
// an extra cast at the usage site.
export type AvailabilityCacheHook = CollectionAfterChangeHook | CollectionAfterDeleteHook
