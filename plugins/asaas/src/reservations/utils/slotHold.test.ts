import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  PENDING_BOOKING_STORAGE_KEY,
  formatSlotHoldError,
  isHoldTokenUuid,
  parseSlotHoldResponse,
  releaseHoldByToken,
  releasePendingBookingHold,
} from './slotHold'

describe('slotHold utilities', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    ;(globalThis as any).window = {
      sessionStorage: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    }
  })

  it('accepts payload-reserve v4 { token, expiresAt } response without id or holdId', () => {
    const parsed = parseSlotHoldResponse({
      expiresAt: '2026-11-27T15:20:00.000Z',
      token: 'ddf86183-c49d-4a18-b355-d1931c042d18',
    })

    expect(parsed).toEqual({
      token: 'ddf86183-c49d-4a18-b355-d1931c042d18',
      holdId: undefined,
      expiresAt: '2026-11-27T15:20:00.000Z',
      hasHold: true,
    })
  })

  it('rejects empty/missing hold responses cleanly', () => {
    expect(parseSlotHoldResponse({}).hasHold).toBe(false)
    expect(parseSlotHoldResponse({ token: '   ' }).hasHold).toBe(false)
    expect(parseSlotHoldResponse(null).hasHold).toBe(false)
  })

  it('maps payload-reserve error codes to clear localized messages', () => {
    expect(formatSlotHoldError({ error: 'slot_taken' }, 'en')).toContain(
      'This time slot is no longer available',
    )
    expect(formatSlotHoldError({ error: 'outside_schedule' }, 'ar')).toContain('خارج ساعات الدوام')
    expect(
      formatSlotHoldError({ error: 'invalid_window', detail: 'startTime cannot be in the past' }, 'en'),
    ).toBe('startTime cannot be in the past')
  })

  it('identifies UUID hold tokens so they never pollute orders.reservation', () => {
    expect(isHoldTokenUuid('ddf86183-c49d-4a18-b355-d1931c042d18')).toBe(true)
    expect(isHoldTokenUuid('6b06d4002fd7d9a204498601')).toBe(false)
    expect(isHoldTokenUuid(undefined)).toBe(false)
  })

  it('releases uncommitted pending booking hold in sessionStorage and clears it', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true })) as any
    ;(globalThis as any).window.sessionStorage.setItem(
      PENDING_BOOKING_STORAGE_KEY,
      JSON.stringify({ holdToken: 'tok_pending_1', serviceId: 'svc_1' }),
    )

    const released = await releasePendingBookingHold({ fetchFn: fetchMock })

    expect(released).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/reserve/hold/release',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ token: 'tok_pending_1' }),
      }),
    )
    expect(
      (globalThis as any).window.sessionStorage.getItem(PENDING_BOOKING_STORAGE_KEY),
    ).toBeNull()
  })

  it('returns false safely on releaseHoldByToken when token is empty or fetch rejects', async () => {
    expect(await releaseHoldByToken('')).toBe(false)
    const failingFetch = vi.fn(async () => {
      throw new Error('network error')
    }) as any
    expect(await releaseHoldByToken('tok_x', { fetchFn: failingFetch })).toBe(false)
  })
})
