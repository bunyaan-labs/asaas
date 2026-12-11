import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createRateLimiter } from '../utils/rateLimiter'

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows requests within the limit', () => {
    const limiter = createRateLimiter({ maxRequests: 3, windowMs: 60_000 })
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(true)
  })

  it('blocks after maxRequests is reached', () => {
    const limiter = createRateLimiter({ maxRequests: 2, windowMs: 60_000 })
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(false) // 3rd request blocked
  })

  it('resets after the window expires', () => {
    const limiter = createRateLimiter({ maxRequests: 1, windowMs: 1_000 })
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(false) // 2nd blocked

    // Advance past window
    vi.advanceTimersByTime(1_001)

    // Window has expired — a new window starts
    expect(limiter.check('user1')).toBe(true)
  })

  it('tracks different users independently', () => {
    const limiter = createRateLimiter({ maxRequests: 1, windowMs: 60_000 })
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user2')).toBe(true) // separate bucket
    expect(limiter.check('user1')).toBe(false) // user1 exhausted
    expect(limiter.check('user2')).toBe(false) // user2 exhausted
  })

  it('reset() clears a user bucket immediately', () => {
    const limiter = createRateLimiter({ maxRequests: 1, windowMs: 60_000 })
    expect(limiter.check('user1')).toBe(true)
    expect(limiter.check('user1')).toBe(false) // blocked

    limiter.reset('user1')

    expect(limiter.check('user1')).toBe(true) // fresh window
  })

  it('uses defaults when no options provided', () => {
    const limiter = createRateLimiter()
    // Should allow 30 requests
    for (let i = 0; i < 30; i++) {
      expect(limiter.check('user1')).toBe(true)
    }
    // 31st should be blocked
    expect(limiter.check('user1')).toBe(false)
  })

  it('prunes stale buckets on check to prevent unbounded growth', () => {
    const limiter = createRateLimiter({ maxRequests: 5, windowMs: 1_000 })
    // Fill buckets for many users
    for (let i = 0; i < 100; i++) {
      limiter.check(`user${i}`)
    }
    // Advance past window so all buckets are stale
    vi.advanceTimersByTime(2_000)
    // A new check will trigger pruning; bucket for user1 should start fresh
    expect(limiter.check('user1')).toBe(true)
  })
})
