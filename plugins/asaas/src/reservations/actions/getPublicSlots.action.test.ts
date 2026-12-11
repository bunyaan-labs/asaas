import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockGetResolvedPayload,
  mockGetAvailableSlots,
  mockGetResourceDayAvailability,
} = vi.hoisted(() => ({
  mockGetResolvedPayload: vi.fn(),
  mockGetAvailableSlots: vi.fn(),
  mockGetResourceDayAvailability: vi.fn(),
}))

vi.mock('../../core/utils/getResolvedPayload', () => ({
  getResolvedPayload: mockGetResolvedPayload,
}))

vi.mock('payload-reserve', () => ({
  getAvailableSlots: mockGetAvailableSlots,
}))

vi.mock('@/reservations/services/bookingAdmin.service', () => ({
  getResourceDayAvailability: mockGetResourceDayAvailability,
}))

import { getPublicSlotsAction } from './getPublicSlots.action'

describe('getPublicSlotsAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('respects schedule exceptions, queries schedules with limit 100 and holds with overrideAccess: true, and supports split shifts', async () => {
    const findCalls: any[] = []
    const payload: any = {
      findByID: vi.fn(async () => ({
        id: 'svc_1',
        duration: 60,
        bufferTimeBefore: 0,
        bufferTimeAfter: 0,
        resources: ['res_1'],
      })),
      find: vi.fn(async (args: any) => {
        findCalls.push(args)
        if (args.collection === 'schedules') {
          return {
            docs: [
              // Split shift schedules for Sunday 2027-05-02
              {
                active: true,
                scheduleType: 'recurring',
                recurringSlots: [{ day: 'sun', startTime: '09:00', endTime: '11:00' }],
                exceptions: [{ date: '2027-05-09' }], // Not today's date
              },
              {
                active: true,
                scheduleType: 'recurring',
                recurringSlots: [{ day: 'sun', startTime: '14:00', endTime: '16:00' }],
                exceptions: [],
              },
            ],
          }
        }
        if (args.collection === 'reservation-holds') {
          return {
            docs: [
              {
                startTime: '2027-05-02T10:00:00.000Z',
                endTime: '2027-05-02T11:00:00.000Z',
              },
            ],
          }
        }
        return { docs: [] }
      }),
    }
    mockGetResolvedPayload.mockResolvedValue(payload)
    mockGetAvailableSlots.mockResolvedValue({
      slots: [
        { start: '2027-05-02T09:00:00.000Z' },
        { start: '2027-05-02T14:00:00.000Z' },
      ],
    })

    const res = await getPublicSlotsAction({
      serviceId: 'svc_1',
      resourceId: 'res_1',
      date: '2027-05-02',
    })

    expect(res.success).toBe(true)
    const scheduleQuery = findCalls.find((c) => c.collection === 'schedules')
    expect(scheduleQuery.limit).toBe(100)

    const holdQuery = findCalls.find((c) => c.collection === 'reservation-holds')
    expect(holdQuery.overrideAccess).toBe(true)

    expect(res.slots.map((s) => `${s.time}:${s.status}`)).toEqual([
      '09:00:available',
      '10:00:holding',
      '14:00:available',
      '15:00:booked',
    ])

    // When target date hits a schedule exception range, return no slots
    const blockedRes = await getPublicSlotsAction({
      serviceId: 'svc_1',
      resourceId: 'res_1',
      date: '2027-05-09',
    })
    expect(blockedRes.success).toBe(true)
    expect(blockedRes.slots).toEqual([])
  })

  it('merges Any Specialist slots and records an availableResourceId on available slots', async () => {
    const payload: any = {
      findByID: vi.fn(async () => ({
        id: 'svc_any',
        duration: 60,
        resources: {
          docs: [
            { id: 'res_a', active: true },
            { id: 'res_b', active: true },
          ],
        },
      })),
      find: vi.fn(async (args: any) => {
        if (args.collection === 'schedules') {
          return {
            docs: [
              {
                active: true,
                scheduleType: 'recurring',
                recurringSlots: [{ day: 'sun', startTime: '09:00', endTime: '11:00' }],
              },
            ],
          }
        }
        return { docs: [] }
      }),
    }
    mockGetResolvedPayload.mockResolvedValue(payload)
    // res_a is only free at 09:00; res_b is free at 10:00
    mockGetAvailableSlots.mockImplementation(async ({ resourceId }: { resourceId: string }) => ({
      slots:
        resourceId === 'res_a'
          ? [{ start: '2027-05-02T09:00:00.000Z' }]
          : [{ start: '2027-05-02T10:00:00.000Z' }],
    }))

    const res = await getPublicSlotsAction({
      serviceId: 'svc_any',
      resourceId: null,
      date: '2027-05-02',
    })

    expect(res.success).toBe(true)
    expect(res.slots).toEqual([
      expect.objectContaining({ time: '09:00', status: 'available', availableResourceId: 'res_a' }),
      expect.objectContaining({ time: '10:00', status: 'available', availableResourceId: 'res_b' }),
    ])
  })
})
