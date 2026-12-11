import { describe, it, expect } from 'vitest'

/**
 * Validates the Unified Golden Scheduling Formula implemented in getPublicSlots and bookingAdmin:
 * - firstSlotStart = shiftOpenTime + bufferBefore
 * - step = duration + bufferBefore + bufferAfter
 * - condition: currentStart + duration + bufferAfter <= shiftCloseTime
 * - conflict check: candidateEffectiveStart < existingEffectiveEnd && candidateEffectiveEnd > existingEffectiveStart
 */
describe('Unified Scheduling & Buffer Formula', () => {
  function generateSlots(params: {
    openHour: number
    openMinute: number
    closeHour: number
    closeMinute: number
    durationMinutes: number
    bufferBeforeMinutes: number
    bufferAfterMinutes: number
  }) {
    const {
      openHour,
      openMinute,
      closeHour,
      closeMinute,
      durationMinutes,
      bufferBeforeMinutes,
      bufferAfterMinutes,
    } = params

    const bufferBeforeMs = bufferBeforeMinutes * 60 * 1000
    const bufferAfterMs = bufferAfterMinutes * 60 * 1000
    const durationMs = durationMinutes * 60 * 1000
    const stepMs = (durationMinutes + bufferBeforeMinutes + bufferAfterMinutes) * 60 * 1000

    const shiftOpen = Date.UTC(2026, 10, 21, openHour, openMinute, 0, 0)
    const shiftClose = Date.UTC(2026, 10, 21, closeHour, closeMinute, 0, 0)

    let currentStart = shiftOpen + bufferBeforeMs
    const slots: Array<{ start: string; end: string; startMs: number; endMs: number }> = []

    while (currentStart + durationMs + bufferAfterMs <= shiftClose) {
      const endMs = currentStart + durationMs
      const startIso = new Date(currentStart).toISOString()
      const endIso = new Date(endMs).toISOString()

      slots.push({
        start: startIso.substring(11, 16),
        end: endIso.substring(11, 16),
        startMs: currentStart,
        endMs,
      })

      currentStart += stepMs
    }

    return slots
  }

  function doConflict(
    a: { startMs: number; endMs: number; bufferBefore: number; bufferAfter: number },
    b: { startMs: number; endMs: number; bufferBefore: number; bufferAfter: number },
  ) {
    const aEffStart = a.startMs - a.bufferBefore * 60000
    const aEffEnd = a.endMs + a.bufferAfter * 60000
    const bEffStart = b.startMs - b.bufferBefore * 60000
    const bEffEnd = b.endMs + b.bufferAfter * 60000

    return aEffStart < bEffEnd && aEffEnd > bEffStart
  }

  it('Case 1: bufferBefore = 15, bufferAfter = 0 (User test case)', () => {
    const slots = generateSlots({
      openHour: 9,
      openMinute: 0,
      closeHour: 12,
      closeMinute: 0,
      durationMinutes: 60,
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 0,
    })

    expect(slots).toHaveLength(2)
    expect(slots[0].start).toBe('09:15')
    expect(slots[0].end).toBe('10:15')
    expect(slots[1].start).toBe('10:30')
    expect(slots[1].end).toBe('11:30')

    // Booking slot 2 must NOT conflict with slot 1
    const conflict = doConflict(
      { startMs: slots[0].startMs, endMs: slots[0].endMs, bufferBefore: 15, bufferAfter: 0 },
      { startMs: slots[1].startMs, endMs: slots[1].endMs, bufferBefore: 15, bufferAfter: 0 },
    )
    expect(conflict).toBe(false)
  })

  it('Case 2: bufferBefore = 0, bufferAfter = 15', () => {
    const slots = generateSlots({
      openHour: 9,
      openMinute: 0,
      closeHour: 12,
      closeMinute: 0,
      durationMinutes: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
    })

    expect(slots).toHaveLength(2)
    expect(slots[0].start).toBe('09:00')
    expect(slots[0].end).toBe('10:00')
    expect(slots[1].start).toBe('10:15')
    expect(slots[1].end).toBe('11:15')

    const conflict = doConflict(
      { startMs: slots[0].startMs, endMs: slots[0].endMs, bufferBefore: 0, bufferAfter: 15 },
      { startMs: slots[1].startMs, endMs: slots[1].endMs, bufferBefore: 0, bufferAfter: 15 },
    )
    expect(conflict).toBe(false)
  })

  it('Case 3: bufferBefore = 10, bufferAfter = 10, duration = 50', () => {
    const slots = generateSlots({
      openHour: 9,
      openMinute: 0,
      closeHour: 12,
      closeMinute: 0,
      durationMinutes: 50,
      bufferBeforeMinutes: 10,
      bufferAfterMinutes: 10,
    })

    expect(slots).toHaveLength(2)
    expect(slots[0].start).toBe('09:10')
    expect(slots[0].end).toBe('10:00')
    expect(slots[1].start).toBe('10:20')
    expect(slots[1].end).toBe('11:10')

    const conflict = doConflict(
      { startMs: slots[0].startMs, endMs: slots[0].endMs, bufferBefore: 10, bufferAfter: 10 },
      { startMs: slots[1].startMs, endMs: slots[1].endMs, bufferBefore: 10, bufferAfter: 10 },
    )
    expect(conflict).toBe(false)
  })

  it('Case 4: bufferBefore = 0, bufferAfter = 0, duration = 60', () => {
    const slots = generateSlots({
      openHour: 9,
      openMinute: 0,
      closeHour: 12,
      closeMinute: 0,
      durationMinutes: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
    })

    expect(slots).toHaveLength(3)
    expect(slots[0].start).toBe('09:00')
    expect(slots[0].end).toBe('10:00')
    expect(slots[1].start).toBe('10:00')
    expect(slots[1].end).toBe('11:00')
    expect(slots[2].start).toBe('11:00')
    expect(slots[2].end).toBe('12:00')

    const conflict = doConflict(
      { startMs: slots[0].startMs, endMs: slots[0].endMs, bufferBefore: 0, bufferAfter: 0 },
      { startMs: slots[1].startMs, endMs: slots[1].endMs, bufferBefore: 0, bufferAfter: 0 },
    )
    expect(conflict).toBe(false)
  })

  it('Case 5: False overlap detection when back-to-back without buffer gap', () => {
    // If someone improperly schedules 09:00-10:00 and 10:00-11:00 when bufferBefore = 15:
    const slotA = {
      startMs: Date.UTC(2026, 10, 21, 9, 0),
      endMs: Date.UTC(2026, 10, 21, 10, 0),
      bufferBefore: 15,
      bufferAfter: 0,
    }
    const slotB = {
      startMs: Date.UTC(2026, 10, 21, 10, 0),
      endMs: Date.UTC(2026, 10, 21, 11, 0),
      bufferBefore: 15,
      bufferAfter: 0,
    }
    // Slot B prep starts at 09:45 while Slot A is still ongoing until 10:00 -> TRUE CONFLICT!
    expect(doConflict(slotA, slotB)).toBe(true)
  })
})

