import type { Payload } from 'payload'
import { getAvailableSlots } from 'payload-reserve'

import { availabilityCache } from './availabilityCache.service'

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface MonthlyAvailabilityParams {
  serviceId: string
  resourceId?: string | null
  month: string // 'YYYY-MM'
  locale?: string
}

export interface MonthlyAvailabilityResult {
  success: boolean
  month: string
  serviceId: string
  resourceId: string | null
  days: Record<string, { available: boolean }>
  error?: string
}

// ---------------------------------------------------------------------------
// Internal helpers (adapted from getPublicSlotsAction › fetchSlotsForResource)
// ---------------------------------------------------------------------------

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

function parseHourMinute(val: unknown, fallback: [number, number]): [number, number] {
  if (!val) return fallback
  const str = String(val).trim()
  const parts = str.split(':')
  const h = parseInt(parts[0], 10)
  const m = parts.length > 1 ? parseInt(parts[1], 10) : 0
  return [isNaN(h) ? fallback[0] : h, isNaN(m) ? fallback[1] : m]
}

function matchesScheduleDate(slotDateVal: unknown, targetYmd: string): boolean {
  if (!slotDateVal) return false
  if (typeof slotDateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(slotDateVal)) {
    return slotDateVal.slice(0, 10) === targetYmd
  }
  try {
    const d = new Date(slotDateVal as string)
    if (isNaN(d.getTime())) return false
    return d.toISOString().slice(0, 10) === targetYmd
  } catch {
    return false
  }
}

function toUtcYmd(val: unknown): string {
  if (!val) return ''
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10)
  const d = new Date(val as string)
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

function isExceptionDateForYmd(exceptions: unknown[], targetYmd: string): boolean {
  if (!Array.isArray(exceptions) || exceptions.length === 0) return false
  return exceptions.some((exc) => {
    const e = exc as Record<string, unknown>
    const excStart = toUtcYmd(e?.date)
    const excEnd = e?.endDate ? toUtcYmd(e.endDate) : excStart
    return Boolean(excStart) && targetYmd >= excStart && targetYmd <= excEnd
  })
}

// ---------------------------------------------------------------------------
// hasDayAvailability
// ---------------------------------------------------------------------------

interface HasDayAvailabilityParams {
  resourceId: string
  date: string // 'YYYY-MM-DD'
  serviceId: string
  duration: number
  bufferBefore: number
  bufferAfter: number
  leadTimeHours: number
}

/**
 * Lightweight adaptation of `fetchSlotsForResource` from getPublicSlotsAction.
 * Returns `true` as soon as a single slot with status `'available'` would be
 * produced for the given resource + day — without building full slot objects.
 */
async function hasDayAvailability(
  payload: Payload,
  params: HasDayAvailabilityParams,
): Promise<boolean> {
  const { resourceId, date, serviceId, duration, bufferBefore, bufferAfter, leadTimeHours } = params

  const [yStr, mStr, dStr] = date.split('-')
  const y = parseInt(yStr, 10)
  const m = parseInt(mStr, 10)
  const d = parseInt(dStr, 10)
  const targetDateUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0))
  const dayKey = DAY_KEYS[targetDateUtc.getUTCDay()]

  const nowMs = Date.now()
  const earliestAllowedMs = nowMs + leadTimeHours * 3_600_000

  try {
    // 1. Fetch active schedules for this resource
    const schedulesResult = await payload.find({
      collection: 'schedules' as any,
      where: {
        and: [{ resource: { equals: resourceId } }, { active: { equals: true } }],
      },
      limit: 100,
      overrideAccess: true,
    })

    const schedules: any[] = schedulesResult.docs || []
    if (schedules.length === 0) return false

    // 2. Short-circuit on exception dates
    for (const schedule of schedules) {
      if (isExceptionDateForYmd(schedule.exceptions || [], date)) return false
    }

    // 3. Build shift windows for this day
    const shiftWindows: Array<{
      openHour: number
      openMinute: number
      closeHour: number
      closeMinute: number
    }> = []

    for (const schedule of schedules) {
      if (schedule.scheduleType === 'manual') {
        const manualSlots: unknown[] = Array.isArray(schedule.manualSlots)
          ? schedule.manualSlots
          : []
        for (const slot of manualSlots) {
          const s = slot as Record<string, unknown>
          if (matchesScheduleDate(s?.date, date)) {
            const [openHour, openMinute] = parseHourMinute(s.startTime, [9, 0])
            const [closeHour, closeMinute] = parseHourMinute(s.endTime, [17, 0])
            shiftWindows.push({ openHour, openMinute, closeHour, closeMinute })
          }
        }
      } else {
        const recurringSlots: unknown[] = Array.isArray(schedule.recurringSlots)
          ? schedule.recurringSlots
          : []
        for (const slot of recurringSlots) {
          const s = slot as Record<string, unknown>
          if (s?.day === dayKey) {
            const [openHour, openMinute] = parseHourMinute(s.startTime, [9, 0])
            const [closeHour, closeMinute] = parseHourMinute(s.endTime, [17, 0])
            shiftWindows.push({ openHour, openMinute, closeHour, closeMinute })
          }
        }
      }
    }

    if (shiftWindows.length === 0) return false

    // 4. Get collision-free slots via payload-reserve (accounts for reservations + holds)
    const reserveRes = await getAvailableSlots({
      payload,
      req: { payload } as any,
      date,
      serviceId,
      resourceId,
      blockingStatuses: ['confirmed', 'pending'],
      reservationSlug: 'reservations',
      resourceSlug: 'resources',
      scheduleSlug: 'schedules',
      serviceSlug: 'services',
      holdsSlug: 'reservation-holds',
      timeZone: 'UTC',
    })

    const availableTimes = new Set(
      (reserveRes.slots || []).map((s) => s.start.toISOString().substring(11, 16)),
    )

    // 5. Walk shift windows with buffer-aware stepping; short-circuit on first available slot
    const bufferBeforeMs = bufferBefore * 60_000
    const bufferAfterMs = bufferAfter * 60_000
    const durationMs = duration * 60_000
    const stepMs = (duration + bufferBefore + bufferAfter) * 60_000

    for (const shift of shiftWindows) {
      let currentStart = new Date(
        Date.UTC(y, m - 1, d, shift.openHour, shift.openMinute, 0, 0) + bufferBeforeMs,
      )
      const dayClose = new Date(Date.UTC(y, m - 1, d, shift.closeHour, shift.closeMinute, 0, 0))

      while (currentStart.getTime() + durationMs + bufferAfterMs <= dayClose.getTime()) {
        const startMs = currentStart.getTime()
        const timeStr = new Date(startMs).toISOString().substring(11, 16)

        if (availableTimes.has(timeStr) && startMs >= earliestAllowedMs) {
          return true // first available slot found — short-circuit
        }

        currentStart = new Date(currentStart.getTime() + stepMs)
      }
    }

    return false
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// getMonthlyAvailability
// ---------------------------------------------------------------------------

export async function getMonthlyAvailability(
  payload: Payload,
  params: MonthlyAvailabilityParams,
): Promise<MonthlyAvailabilityResult> {
  const { serviceId, month } = params
  const resourceId = params.resourceId ?? null

  // Task 2.2 — cache lookup
  const cacheKey = `monthly-availability:${serviceId}:${resourceId ?? 'any'}:${month}`
  const cached = availabilityCache.get<MonthlyAvailabilityResult>(cacheKey)
  if (cached) return cached

  try {
    // Task 2.3 — enumerate all days in the month
    const [yearStr, monthStr] = month.split('-')
    const year = parseInt(yearStr, 10)
    const monthNum = parseInt(monthStr, 10)
    const daysInMonth = new Date(Date.UTC(year, monthNum - 1 + 1, 0)).getUTCDate()

    const allDays: string[] = []
    for (let day = 1; day <= daysInMonth; day++) {
      const dd = String(day).padStart(2, '0')
      allDays.push(`${yearStr}-${monthStr}-${dd}`)
    }

    // Task 2.4 — resolve resource IDs
    let resourceIds: string[] = []

    if (resourceId) {
      // Specific resource path — use it directly
      resourceIds = [resourceId]
    } else {
      // Load service to extract assigned resources
      let serviceDoc: any = null
      try {
        serviceDoc = await payload.findByID({
          collection: 'services' as any,
          id: serviceId,
          depth: 1,
          overrideAccess: true,
        })
      } catch {
        // ignore; fall through to reverse-lookup
      }

      if (serviceDoc) {
        const rawResources: unknown[] = Array.isArray(serviceDoc.resources)
          ? serviceDoc.resources
          : Array.isArray(serviceDoc.resources?.docs)
            ? serviceDoc.resources.docs
            : []

        resourceIds = rawResources
          .filter((r) => typeof r !== 'object' || r === null || (r as any).active !== false)
          .map((r) =>
            typeof r === 'object' && r !== null ? String((r as any).id) : String(r),
          )
          .filter(Boolean)
      }

      // Reverse-lookup: active resources that list this service
      if (resourceIds.length === 0) {
        try {
          const matchingRes = await payload.find({
            collection: 'resources' as any,
            where: {
              and: [
                { active: { equals: true } },
                { services: { in: [serviceId] } },
              ],
            },
            limit: 100,
            overrideAccess: true,
          })
          resourceIds = matchingRes.docs.map((r) => String(r.id))
        } catch {
          // ignore
        }
      }
    }

    // No resources found — nothing can be booked
    if (resourceIds.length === 0) {
      const result: MonthlyAvailabilityResult = {
        success: true,
        month,
        serviceId,
        resourceId,
        days: {},
      }
      availabilityCache.set(cacheKey, result)
      return result
    }

    // Load service params (duration, buffers, lead time) — single fetch, shared across days
    let duration = 60
    let bufferBefore = 0
    let bufferAfter = 0
    let leadTimeHours = 0

    try {
      const serviceDoc = await payload.findByID({
        collection: 'services' as any,
        id: serviceId,
        depth: 0,
        overrideAccess: true,
      })
      if (serviceDoc) {
        duration = Number((serviceDoc as any).duration) || 60
        bufferBefore = Number((serviceDoc as any).bufferTimeBefore) || 0
        bufferAfter = Number((serviceDoc as any).bufferTimeAfter) || 0
        leadTimeHours = Number((serviceDoc as any).leadTimeHours) || 0
      }
    } catch {
      // use defaults
    }

    // Task 2.6 — per-day aggregation with short-circuit
    const days: Record<string, { available: boolean }> = {}

    for (const dateStr of allDays) {
      let available = false
      for (const resId of resourceIds) {
        if (
          await hasDayAvailability(payload, {
            resourceId: resId,
            date: dateStr,
            serviceId,
            duration,
            bufferBefore,
            bufferAfter,
            leadTimeHours,
          })
        ) {
          available = true
          break // short-circuit: at least one resource has a slot
        }
      }
      days[dateStr] = { available }
    }

    // Task 2.7 — cache and return
    const result: MonthlyAvailabilityResult = {
      success: true,
      month,
      serviceId,
      resourceId,
      days,
    }

    availabilityCache.set(cacheKey, result)
    return result
  } catch (error: unknown) {
    return {
      success: false,
      month,
      serviceId,
      resourceId,
      days: {},
      error: (error as Error)?.message ?? 'Failed to compute monthly availability.',
    }
  }
}
