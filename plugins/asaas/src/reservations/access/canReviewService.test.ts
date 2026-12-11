import { describe, expect, it, vi } from 'vitest'
import { canReviewBookedService } from './canReviewService'
import type { PayloadRequest } from 'payload'

describe('canReviewBookedService (Social Reviews Booked & Past-Appointment Gate)', () => {
  const targetDoc = { id: 'service-spa-1', name: 'Deep Tissue Massage' }

  it('rejects unauthenticated guest users with "Authentication required"', async () => {
    const req = {
      user: null,
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Authentication required',
    })
  })

  it('allows administrators to submit reviews regardless of booking history', async () => {
    const req = {
      user: { id: 'admin-user-1', role: 'admin' },
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows store editors to submit reviews regardless of booking history', async () => {
    const req = {
      user: { id: 'editor-user-1', role: 'editor' },
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('rejects customer with no bookings for this service', async () => {
    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async () => ({ docs: [] })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Only clients who have booked this service and completed their appointment can submit a review.',
    })
  })

  it('rejects customer whose bookings are all in the future', async () => {
    const futureTime = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // +1 day
    const futureEndTime = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString()

    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async () => ({
          docs: [
            {
              id: 'res-future',
              service: 'service-spa-1',
              customer: 'cust-1',
              startTime: futureTime,
              endTime: futureEndTime,
              status: 'confirmed',
            },
          ],
        })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'You have booked this service, but you can only submit a review after your appointment date has passed.',
    })
  })

  it('allows customer whose booking appointment date is in the past', async () => {
    const pastTime = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString() // 2 days ago
    const pastEndTime = new Date(Date.now() - 47 * 60 * 60 * 1000).toISOString()

    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async () => ({
          docs: [
            {
              id: 'res-past',
              service: 'service-spa-1',
              customer: 'cust-1',
              startTime: pastTime,
              endTime: pastEndTime,
              status: 'confirmed',
            },
          ],
        })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer whose booking status is explicitly completed even if date is recent', async () => {
    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async () => ({
          docs: [
            {
              id: 'res-completed',
              service: 'service-spa-1',
              customer: 'cust-1',
              status: 'completed',
            },
          ],
        })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer who booked as a guest with matching email and past appointment', async () => {
    const pastTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const req = {
      user: { id: 'cust-2', email: 'guest@example.com', role: 'member' },
      payload: {
        find: vi.fn(async () => ({
          docs: [
            {
              id: 'res-guest-past',
              service: 'service-spa-1',
              guest: { email: 'guest@example.com' },
              startTime: pastTime,
              status: 'confirmed',
            },
          ],
        })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer with multiple bookings if at least one is in the past', async () => {
    const pastTime = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    const futureTime = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()

    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async () => ({
          docs: [
            {
              id: 'res-future',
              service: 'service-spa-1',
              customer: 'cust-1',
              startTime: futureTime,
              status: 'confirmed',
            },
            {
              id: 'res-past',
              service: 'service-spa-1',
              customer: 'cust-1',
              startTime: pastTime,
              status: 'confirmed',
            },
          ],
        })),
      },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('rejects when service ID or user ID is missing', async () => {
    const req = {
      user: { id: '', role: 'member' },
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewBookedService({
      req,
      targetCollection: 'services',
      targetDoc: { id: '' } as any,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Service ID or User ID is missing.',
    })
  })
})

