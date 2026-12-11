import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resolveSchedule } from '../resolveSchedule'
import { ToolUserError } from '../../errors'

describe('resolveSchedule', () => {
  const defaultOpts = { maxHorizonDays: 90 }

  beforeEach(() => {
    // Mock Date.now() to a fixed time: 2024-06-15 10:00:00 UTC
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-06-15T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('valid future times', () => {
    it('should accept a time 5 minutes in the future', () => {
      const result = resolveSchedule('2024-06-15T10:05:00Z', 'UTC', defaultOpts)

      expect(result.at).toEqual(new Date('2024-06-15T10:05:00Z'))
      expect(result.timezone).toBe('UTC')
      expect(result.display).toContain('UTC')
    })

    it('should accept a time 1 hour in the future', () => {
      const result = resolveSchedule('2024-06-15T11:00:00Z', 'Europe/London', defaultOpts)

      expect(result.at).toEqual(new Date('2024-06-15T11:00:00Z'))
      expect(result.timezone).toBe('Europe/London')
      expect(result.display).toContain('Europe/London')
    })

    it('should accept a time 30 days in the future', () => {
      const result = resolveSchedule('2024-07-15T10:00:00Z', 'America/New_York', defaultOpts)

      expect(result.at).toEqual(new Date('2024-07-15T10:00:00Z'))
      expect(result.timezone).toBe('America/New_York')
    })

    it('should accept exactly at the horizon boundary', () => {
      // 90 days from now = 2024-09-13T10:00:00Z
      const result = resolveSchedule('2024-09-13T09:59:00Z', 'UTC', defaultOpts)

      expect(result.at).toEqual(new Date('2024-09-13T09:59:00Z'))
    })
  })

  describe('invalid date strings', () => {
    it('should reject invalid ISO strings', () => {
      expect(() => resolveSchedule('not-a-date', 'UTC', defaultOpts)).toThrow(ToolUserError)
      expect(() => resolveSchedule('not-a-date', 'UTC', defaultOpts)).toThrow('Invalid date/time')
    })

    it('should reject empty strings', () => {
      expect(() => resolveSchedule('', 'UTC', defaultOpts)).toThrow(ToolUserError)
    })

    it('should reject malformed dates', () => {
      expect(() => resolveSchedule('2024-13-45T99:99:99Z', 'UTC', defaultOpts)).toThrow(
        ToolUserError,
      )
    })
  })

  describe('past time rejection', () => {
    it('should reject times in the past', () => {
      expect(() => resolveSchedule('2024-06-15T09:00:00Z', 'UTC', defaultOpts)).toThrow(
        ToolUserError,
      )
      expect(() => resolveSchedule('2024-06-15T09:00:00Z', 'UTC', defaultOpts)).toThrow(
        'in the past',
      )
    })

    it('should reject times exactly now', () => {
      expect(() => resolveSchedule('2024-06-15T10:00:00Z', 'UTC', defaultOpts)).toThrow(
        ToolUserError,
      )
    })

    it('should reject times under 1 minute away', () => {
      // 30 seconds in the future
      expect(() => resolveSchedule('2024-06-15T10:00:30Z', 'UTC', defaultOpts)).toThrow(
        ToolUserError,
      )
      expect(() => resolveSchedule('2024-06-15T10:00:30Z', 'UTC', defaultOpts)).toThrow(
        'under 1 minute away',
      )
    })

    it('should accept times exactly 1 minute away', () => {
      const result = resolveSchedule('2024-06-15T10:01:01Z', 'UTC', defaultOpts)
      expect(result.at).toEqual(new Date('2024-06-15T10:01:01Z'))
    })
  })

  describe('horizon limit', () => {
    it('should reject times beyond the configured horizon', () => {
      // 91 days from now
      expect(() => resolveSchedule('2024-09-14T10:00:00Z', 'UTC', defaultOpts)).toThrow(
        ToolUserError,
      )
      expect(() => resolveSchedule('2024-09-14T10:00:00Z', 'UTC', defaultOpts)).toThrow(
        'Schedules are limited to 90 days ahead',
      )
    })

    it('should respect custom horizon limits', () => {
      // 8 days from now with 7-day horizon
      expect(() =>
        resolveSchedule('2024-06-23T10:00:00Z', 'UTC', { maxHorizonDays: 7 }),
      ).toThrow(ToolUserError)
      expect(() =>
        resolveSchedule('2024-06-23T10:00:00Z', 'UTC', { maxHorizonDays: 7 }),
      ).toThrow('Schedules are limited to 7 days ahead')
    })

    it('should allow longer horizons', () => {
      // 180 days from now with 365-day horizon
      const result = resolveSchedule('2024-12-12T10:00:00Z', 'UTC', { maxHorizonDays: 365 })
      expect(result.at).toEqual(new Date('2024-12-12T10:00:00Z'))
    })
  })

  describe('display format', () => {
    it('should format display with day, date and time', () => {
      const result = resolveSchedule('2024-06-20T14:30:00Z', 'UTC', defaultOpts)

      // The format is "EEE d MMM yyyy, HH:mm (timezone)"
      expect(result.display).toMatch(/\w+ \d+ \w+ \d{4}, \d{2}:\d{2}/)
      expect(result.display).toContain('(UTC)')
    })

    it('should include timezone in display', () => {
      const result = resolveSchedule('2024-06-20T14:30:00Z', 'Europe/London', defaultOpts)
      expect(result.display).toContain('(Europe/London)')
    })
  })

  describe('DST boundaries', () => {
    it('should handle DST transition (clocks go back - last Sunday of October in UK)', () => {
      // Reset to just before DST transition
      vi.setSystemTime(new Date('2024-10-25T10:00:00Z'))

      // Schedule for 2am on the day clocks go back (27 Oct 2024 in UK)
      // At 2am BST, clocks go back to 1am GMT
      const result = resolveSchedule('2024-10-27T02:00:00Z', 'Europe/London', defaultOpts)

      expect(result.at).toEqual(new Date('2024-10-27T02:00:00Z'))
      expect(result.timezone).toBe('Europe/London')
    })

    it('should handle DST transition (clocks go forward - last Sunday of March in UK)', () => {
      // Reset to just before DST transition
      vi.setSystemTime(new Date('2024-03-29T10:00:00Z'))

      // Schedule for 2am on the day clocks go forward (31 Mar 2024 in UK)
      // At 1am GMT, clocks go forward to 2am BST
      const result = resolveSchedule('2024-03-31T02:00:00Z', 'Europe/London', defaultOpts)

      expect(result.at).toEqual(new Date('2024-03-31T02:00:00Z'))
      expect(result.timezone).toBe('Europe/London')
    })
  })
})
