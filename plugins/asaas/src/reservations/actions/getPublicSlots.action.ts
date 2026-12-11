'use server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getAvailableSlots } from 'payload-reserve'
import { getResourceDayAvailability } from '@/reservations/services/bookingAdmin.service'

export interface PublicSlotItem {
  time: string // '09:00'
  endTime?: string // '10:00'
  timeRange?: string // '09:00 - 10:00'
  startTimeIso: string
  endTimeIso: string
  formattedTime: string
  status: 'available' | 'booked' | 'holding' | 'past'
  availableResourceId?: string
}

export interface GetPublicSlotsParams {
  serviceId?: string | number | null
  resourceId?: string | number | null
  date: string // 'YYYY-MM-DD'
  serviceDuration?: number
}

export interface GetPublicSlotsResponse {
  success: boolean
  date: string
  resourceId?: string | null
  slots: PublicSlotItem[]
  error?: string
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

function parseHourMinute(val: any, fallback: [number, number]): [number, number] {
  if (!val) return fallback
  const str = String(val).trim()
  const parts = str.split(':')
  const h = parseInt(parts[0], 10)
  const m = parts.length > 1 ? parseInt(parts[1], 10) : 0
  return [isNaN(h) ? fallback[0] : h, isNaN(m) ? fallback[1] : m]
}

function matchesScheduleDate(slotDateVal: any, targetYmd: string): boolean {
  if (!slotDateVal) return false
  if (typeof slotDateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(slotDateVal)) {
    return slotDateVal.slice(0, 10) === targetYmd
  }
  try {
    const d = new Date(slotDateVal)
    if (isNaN(d.getTime())) return false
    return d.toISOString().slice(0, 10) === targetYmd
  } catch {
    return false
  }
}

function toUtcYmd(val: any): string {
  if (!val) return ''
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10)
  }
  const d = new Date(val)
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

function isExceptionDateForYmd(exceptions: any[], targetYmd: string): boolean {
  if (!Array.isArray(exceptions) || exceptions.length === 0) return false
  return exceptions.some((exc) => {
    const excStart = toUtcYmd(exc?.date)
    const excEnd = exc?.endDate ? toUtcYmd(exc.endDate) : excStart
    return Boolean(excStart) && targetYmd >= excStart && targetYmd <= excEnd
  })
}

/**
 * Public server action callable by both visitors and authenticated users.
 * Uses official payload-reserve getAvailableSlots with dynamic rolling slot alignment.
 * Preserves getResourceDayAvailability for backward compatibility and admin views.
 */
export async function getPublicSlotsAction(
  params: GetPublicSlotsParams,
): Promise<GetPublicSlotsResponse> {
  try {
    if (!params.date) {
      return { success: false, date: '', slots: [], error: 'Date parameter is required.' }
    }

    const payload = await getResolvedPayload()

    let duration = Number(params.serviceDuration) > 0 ? Number(params.serviceDuration) : 60
    let bufferBefore = 0
    let bufferAfter = 0
    let leadTimeHours = 0
    let assignedResourceIds: string[] = []
    let serviceDoc: any = null

    if (params.serviceId) {
      try {
        serviceDoc = await payload.findByID({
          collection: 'services' as any,
          id: String(params.serviceId),
          depth: 1,
          overrideAccess: true,
        })
        if (serviceDoc) {
          duration = Number(serviceDoc.duration) || duration
          bufferBefore = Number(serviceDoc.bufferTimeBefore) || 0
          bufferAfter = Number(serviceDoc.bufferTimeAfter) || 0
          leadTimeHours = Number(serviceDoc.leadTimeHours) || 0
          const rawResources = Array.isArray(serviceDoc.resources)
            ? serviceDoc.resources
            : Array.isArray(serviceDoc.resources?.docs)
              ? serviceDoc.resources.docs
              : []
          if (rawResources.length > 0) {
            assignedResourceIds = rawResources
              .filter((r: any) => typeof r !== 'object' || r === null || r.active !== false)
              .map((r: any) => (typeof r === 'object' && r !== null ? String(r.id) : String(r)))
              .filter(Boolean)
          }
        }
      } catch {
        // Fallback
      }
    }

    // If service.resources is empty, look up active resources that offer this service
    if (params.serviceId && assignedResourceIds.length === 0) {
      try {
        const matchingRes = await payload.find({
          collection: 'resources' as any,
          where: {
            and: [
              { active: { equals: true } },
              { services: { in: [String(params.serviceId)] } },
            ],
          },
          limit: 100,
          overrideAccess: true,
        })
        assignedResourceIds = matchingRes.docs.map((r) => String(r.id))
      } catch {}
    }

    const nowMs = Date.now()
    const earliestAllowedMs = nowMs + leadTimeHours * 3600 * 1000

    const [yStr, mStr, dStr] = params.date.split('-')
    const y = parseInt(yStr, 10)
    const m = parseInt(mStr, 10)
    const d = parseInt(dStr, 10)
    const targetDateUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0))
    const dayKey = DAY_KEYS[targetDateUtc.getUTCDay()]

    // Helper: fetch and align slots within working hours, marking occupied ones as 'booked'
    const fetchSlotsForResource = async (resId: string): Promise<PublicSlotItem[]> => {
      try {
        // 1. Resolve all active schedules for this resource on this day
        const schedulesResult = await payload.find({
          collection: 'schedules' as any,
          where: {
            and: [{ resource: { equals: resId } }, { active: { equals: true } }],
          },
          limit: 100,
          overrideAccess: true,
        })

        const schedules: any[] = schedulesResult.docs || []
        const shiftWindows: Array<{
          openHour: number
          openMinute: number
          closeHour: number
          closeMinute: number
        }> = []

        if (schedules.length > 0) {
          for (const schedule of schedules) {
            if (isExceptionDateForYmd(schedule.exceptions || [], params.date)) {
              return []
            }
          }

          for (const schedule of schedules) {
            if (schedule.scheduleType === 'manual') {
              const manualSlots = Array.isArray(schedule.manualSlots) ? schedule.manualSlots : []
              for (const matchingSlot of manualSlots) {
                if (matchesScheduleDate(matchingSlot?.date, params.date)) {
                  const [openHour, openMinute] = parseHourMinute(matchingSlot.startTime, [9, 0])
                  const [closeHour, closeMinute] = parseHourMinute(matchingSlot.endTime, [17, 0])
                  shiftWindows.push({ openHour, openMinute, closeHour, closeMinute })
                }
              }
            } else {
              const recurringSlots = Array.isArray(schedule.recurringSlots)
                ? schedule.recurringSlots
                : []
              for (const daySlot of recurringSlots) {
                if (daySlot?.day === dayKey) {
                  const [openHour, openMinute] = parseHourMinute(daySlot.startTime, [9, 0])
                  const [closeHour, closeMinute] = parseHourMinute(daySlot.endTime, [17, 0])
                  shiftWindows.push({ openHour, openMinute, closeHour, closeMinute })
                }
              }
            }
          }
        }

        if (shiftWindows.length === 0) {
          return []
        }

        // 2. Fetch available non-colliding slots from payload-reserve
        const reserveRes = await getAvailableSlots({
          payload,
          req: { payload } as any,
          date: params.date,
          serviceId: params.serviceId ? String(params.serviceId) : '',
          resourceId: String(resId),
          blockingStatuses: ['confirmed', 'pending'],
          reservationSlug: 'reservations',
          resourceSlug: 'resources',
          scheduleSlug: 'schedules',
          serviceSlug: 'services',
          holdsSlug: 'reservation-holds',
          timeZone: 'UTC',
        })

        const availableTimes = new Set(
          (reserveRes.slots || []).map((s) => new Date(s.start).toISOString().substring(11, 16)),
        )

        // 2.1 Fetch active unexpired holds for this resource on this date
        const dayStartIso = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)).toISOString()
        const dayEndIso = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999)).toISOString()
        const nowIso = new Date().toISOString()

        const activeHoldsRes = await payload
          .find({
            collection: 'reservation-holds',
            depth: 0,
            limit: 100,
            overrideAccess: true,
            where: {
              and: [
                { resource: { equals: resId } },
                { expiresAt: { greater_than: nowIso } },
                { startTime: { greater_than_equal: dayStartIso } },
                { startTime: { less_than_equal: dayEndIso } },
              ],
            },
          })
          .catch(() => ({ docs: [] }))

        const heldRanges = (activeHoldsRes.docs || []).map((h: any) => ({
          startMs: new Date(h.startTime).getTime(),
          endMs: new Date(h.endTime).getTime(),
        }))

        // 3. Generate candidate slots along all working shifts
        // Start the first slot after bufferBefore, ensuring the specialist has time to prepare.
        // Step forward by duration + bufferBefore + bufferAfter to maintain required gaps between sessions.
        const bufferBeforeMs = bufferBefore * 60 * 1000
        const bufferAfterMs = bufferAfter * 60 * 1000
        const durationMs = duration * 60 * 1000
        const stepMs = (duration + bufferBefore + bufferAfter) * 60 * 1000

        const slotsByTime = new Map<string, PublicSlotItem>()
        for (const shift of shiftWindows) {
          let currentStart = new Date(
            Date.UTC(y, m - 1, d, shift.openHour, shift.openMinute, 0, 0) + bufferBeforeMs,
          )
          const dayClose = new Date(Date.UTC(y, m - 1, d, shift.closeHour, shift.closeMinute, 0, 0))

          while (currentStart.getTime() + durationMs + bufferAfterMs <= dayClose.getTime()) {
            const startMs = currentStart.getTime()
            const endMs = startMs + durationMs
            const startTimeIso = new Date(startMs).toISOString()
            const endTimeIso = new Date(endMs).toISOString()
            const timeStr = startTimeIso.substring(11, 16)
            const endTimeStr = endTimeIso.substring(11, 16)
            const timeRange = `${timeStr} - ${endTimeStr}`

            if (!slotsByTime.has(timeStr)) {
              const isAvailable = availableTimes.has(timeStr)
              let status: 'available' | 'booked' | 'holding' | 'past' = 'booked'

              if (startMs < nowMs) {
                status = 'past'
              } else if (isAvailable) {
                status = startMs < earliestAllowedMs ? 'past' : 'available'
              } else {
                // Check if this unavailable slot is temporarily held during checkout
                const isHeld = heldRanges.some((h) => startMs < h.endMs && endMs > h.startMs)
                status = isHeld ? 'holding' : 'booked'
              }

              const dObj = new Date(startMs)
              const hours = dObj.getUTCHours()
              const minutes = dObj.getUTCMinutes()
              const ampm = hours >= 12 ? 'PM' : 'AM'
              const h12 = hours % 12 || 12
              const formattedTime = `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`

              slotsByTime.set(timeStr, {
                time: timeStr,
                endTime: endTimeStr,
                timeRange,
                startTimeIso,
                endTimeIso,
                formattedTime,
                status,
                ...(status === 'available' ? { availableResourceId: String(resId) } : {}),
              })
            }

            currentStart = new Date(currentStart.getTime() + stepMs)
          }
        }

        return Array.from(slotsByTime.values()).sort((a, b) =>
          a.startTimeIso.localeCompare(b.startTimeIso),
        )
      } catch {
        // Fallback to getResourceDayAvailability if payload-reserve service call encounters an edge case
        const fallbackAvail = await getResourceDayAvailability({
          resourceId: String(resId),
          date: params.date,
          serviceDuration: duration,
          serviceId: params.serviceId ? String(params.serviceId) : null,
          bufferTimeBefore: bufferBefore,
          bufferTimeAfter: bufferAfter,
        })
        return (fallbackAvail.slots || []).map((s) => {
          const sStartIso = s.startTimeIso
          const sEndIso =
            s.endTimeIso ||
            new Date(new Date(sStartIso).getTime() + duration * 60000).toISOString()
          const timeStr = s.time || sStartIso.substring(11, 16)
          const endTimeStr = sEndIso.substring(11, 16)
          const timeRange = `${timeStr} - ${endTimeStr}`

          const mappedStatus: PublicSlotItem['status'] =
            s.status === 'past' ? 'past' : s.status === 'booked' ? 'booked' : 'available'
          return {
            time: timeStr,
            endTime: endTimeStr,
            timeRange,
            startTimeIso: sStartIso,
            endTimeIso: sEndIso,
            formattedTime: s.formattedTime,
            status: mappedStatus,
            ...(mappedStatus === 'available' ? { availableResourceId: String(resId) } : {}),
          }
        })
      }
    }

    // 1. If a specific resource is selected
    if (params.resourceId) {
      const publicSlots = await fetchSlotsForResource(String(params.resourceId))
      return {
        success: true,
        date: params.date,
        resourceId: String(params.resourceId),
        slots: publicSlots,
      }
    }

    // 2. If "Any Specialist" is selected: combine slots from all qualified specialists
    if (assignedResourceIds.length > 0) {
      const allResourceSlots = await Promise.all(
        assignedResourceIds.map((resId) => fetchSlotsForResource(resId)),
      )

      const STATUS_PRIORITY: Record<PublicSlotItem['status'], number> = {
        available: 4,
        holding: 3,
        booked: 2,
        past: 1,
      }

      const timeMap = new Map<string, PublicSlotItem>()
      allResourceSlots.flat().forEach((slot) => {
        const existing = timeMap.get(slot.time)
        if (!existing) {
          timeMap.set(slot.time, { ...slot })
        } else {
          // Keep the highest priority status (available > holding > booked > past)
          if (STATUS_PRIORITY[slot.status] > STATUS_PRIORITY[existing.status]) {
            existing.status = slot.status
            if (slot.availableResourceId) {
              existing.availableResourceId = slot.availableResourceId
            }
          } else if (
            slot.status === 'available' &&
            existing.status === 'available' &&
            !existing.availableResourceId &&
            slot.availableResourceId
          ) {
            existing.availableResourceId = slot.availableResourceId
          }
        }
      })

      const sortedSlots = Array.from(timeMap.values()).sort((a, b) =>
        a.startTimeIso.localeCompare(b.startTimeIso),
      )

      return {
        success: true,
        date: params.date,
        resourceId: null,
        slots: sortedSlots,
      }
    }

    // 3. Fallback: general day availability
    const generalAvail = await getResourceDayAvailability({
      date: params.date,
      serviceDuration: duration,
    })

    return {
      success: true,
      date: params.date,
      resourceId: null,
      slots: (generalAvail.slots || []).map((s) => ({
        time: s.time,
        startTimeIso: s.startTimeIso,
        endTimeIso: s.endTimeIso,
        formattedTime: s.formattedTime,
        status: s.status === 'past' ? 'past' : s.status === 'booked' ? 'booked' : 'available',
      })),
    }
  } catch (error: any) {
    return {
      success: false,
      date: params.date || '',
      slots: [],
      error: error?.message || 'Failed to fetch public slots availability.',
    }
  }
}

