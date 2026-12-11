import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Payload } from 'payload'
import type { AuthenticatedUser } from '../../trust/types'
import type { AISignalDefinition, Signal } from '../defineSignal'

// Mock only-server
vi.mock('only-server', () => ({}))

// Mock plugin options
vi.mock('../../plugin/options', () => ({
  getAIPluginOptions: vi.fn(() => ({
    suggestions: { cacheMinutes: 5 },
  })),
}))

// Mock createAgentContext
vi.mock('../../agent/context', () => ({
  createAgentContext: vi.fn().mockResolvedValue({
    user: { id: '1', email: 'admin@example.com', role: 'admin' },
    channel: 'admin',
    read: {
      find: vi.fn(),
      findByID: vi.fn(),
      count: vi.fn(),
      findGlobal: vi.fn(),
      aggregate: vi.fn(),
    },
    pageContext: undefined,
  }),
}))

// Mock core signals
vi.mock('../signals', () => ({
  coreSignals: [],
}))

// Mock registerAISignals
vi.mock('../registerAISignals', () => ({
  getRegisteredSignals: vi.fn(() => []),
}))

import {
  computeSuggestions,
  invalidateCache,
  computeFingerprint,
  dismissSuggestion,
  snoozeSuggestion,
} from '../computeSuggestions'
import { getRegisteredSignals } from '../registerAISignals'
import { coreSignals } from '../signals'

describe('computeSuggestions', () => {
  let mockPayload: Partial<Payload>
  let mockUser: AuthenticatedUser

  beforeEach(() => {
    vi.clearAllMocks()
    invalidateCache() // Clear cache between tests

    mockUser = {
      id: 'user-1',
      email: 'admin@example.com',
      role: 'admin',
    }

    mockPayload = {
      find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0 }),
      update: vi.fn().mockResolvedValue({}),
      create: vi.fn().mockResolvedValue({ id: 'new-suggestion' }),
      config: {
        collections: [],
        globals: [],
        custom: { aiSignals: [] },
      },
    } as unknown as Payload
  })

  afterEach(() => {
    invalidateCache()
  })

  describe('ranking by severity', () => {
    it('ranks critical > warning > info', async () => {
      const infoSignal: Signal = {
        key: 'test.info',
        severity: 'info',
        title: { en: 'Info Signal', ar: 'إشارة معلومات' },
        evidence: { count: 5 },
        scope: {},
        action: {},
      }

      const warningSignal: Signal = {
        key: 'test.warning',
        severity: 'warning',
        title: { en: 'Warning Signal', ar: 'إشارة تحذير' },
        evidence: { count: 3 },
        scope: {},
        action: {},
      }

      const criticalSignal: Signal = {
        key: 'test.critical',
        severity: 'critical',
        title: { en: 'Critical Signal', ar: 'إشارة حرجة' },
        evidence: { count: 1 },
        scope: {},
        action: {},
      }

      // Register test signals in reverse order
      const testDetector: AISignalDefinition = {
        key: 'test.detector',
        async detect() {
          return [infoSignal, warningSignal, criticalSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      expect(results[0].severity).toBe('critical')
      expect(results[1].severity).toBe('warning')
      expect(results[2].severity).toBe('info')
    })

    it('maintains severity ordering with multiple signals at same level', async () => {
      const critical1: Signal = {
        key: 'test.critical1',
        severity: 'critical',
        title: { en: 'Critical 1', ar: 'حرج 1' },
        evidence: { count: 10 },
        scope: {},
        action: {},
      }

      const critical2: Signal = {
        key: 'test.critical2',
        severity: 'critical',
        title: { en: 'Critical 2', ar: 'حرج 2' },
        evidence: { count: 5 },
        scope: {},
        action: {},
      }

      const warning1: Signal = {
        key: 'test.warning1',
        severity: 'warning',
        title: { en: 'Warning 1', ar: 'تحذير 1' },
        evidence: { count: 8 },
        scope: {},
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.detector',
        async detect() {
          return [warning1, critical2, critical1]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Both critical signals should come before warning
      expect(results[0].severity).toBe('critical')
      expect(results[1].severity).toBe('critical')
      expect(results[2].severity).toBe('warning')
    })
  })

  describe('fingerprinting', () => {
    it('generates same fingerprint for same evidence', () => {
      const signal1: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5, ids: ['a', 'b', 'c'] },
        scope: {},
        action: {},
      }

      const signal2: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5, ids: ['a', 'b', 'c'] },
        scope: {},
        action: {},
      }

      const fp1 = computeFingerprint(signal1)
      const fp2 = computeFingerprint(signal2)

      expect(fp1).toBe(fp2)
    })

    it('generates different fingerprint for different evidence ids', () => {
      const signal1: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { ids: ['a', 'b', 'c'] },
        scope: {},
        action: {},
      }

      const signal2: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { ids: ['x', 'y', 'z'] },
        scope: {},
        action: {},
      }

      const fp1 = computeFingerprint(signal1)
      const fp2 = computeFingerprint(signal2)

      expect(fp1).not.toBe(fp2)
    })

    it('generates same fingerprint regardless of ids order', () => {
      const signal1: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { ids: ['c', 'a', 'b'] },
        scope: {},
        action: {},
      }

      const signal2: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { ids: ['a', 'b', 'c'] },
        scope: {},
        action: {},
      }

      const fp1 = computeFingerprint(signal1)
      const fp2 = computeFingerprint(signal2)

      expect(fp1).toBe(fp2)
    })

    it('generates different fingerprint for different signal key', () => {
      const signal1: Signal = {
        key: 'test.signalA',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5 },
        scope: {},
        action: {},
      }

      const signal2: Signal = {
        key: 'test.signalB',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5 },
        scope: {},
        action: {},
      }

      const fp1 = computeFingerprint(signal1)
      const fp2 = computeFingerprint(signal2)

      expect(fp1).not.toBe(fp2)
    })

    it('uses count buckets for fuzzy matching', () => {
      // Counts within same bucket should produce same fingerprint
      const signal1: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 7 },
        scope: {},
        action: {},
      }

      const signal2: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 9 }, // Same bucket (6-10)
        scope: {},
        action: {},
      }

      const signal3: Signal = {
        key: 'test.signal',
        severity: 'warning',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 15 }, // Different bucket (11-20)
        scope: {},
        action: {},
      }

      const fp1 = computeFingerprint(signal1)
      const fp2 = computeFingerprint(signal2)
      const fp3 = computeFingerprint(signal3)

      expect(fp1).toBe(fp2) // Same bucket
      expect(fp1).not.toBe(fp3) // Different bucket
    })
  })

  describe('dismissal', () => {
    it('hides dismissed signals until fingerprint changes', async () => {
      const testSignal: Signal = {
        key: 'test.dismissable',
        severity: 'info',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5, ids: ['1', '2'] },
        scope: {},
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.dismissable',
        async detect() {
          return [testSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      // Mock existing dismissed state with matching fingerprint
      const fingerprint = computeFingerprint(testSignal)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [
          {
            id: 'sugg-1',
            signalKey: 'test.dismissable',
            fingerprint,
            dismissed: true,
            snoozedUntil: null,
          },
        ],
        totalDocs: 1,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Signal should be hidden because it's dismissed with matching fingerprint
      expect(results.find((s) => s.key === 'test.dismissable')).toBeUndefined()
    })

    it('shows dismissed signal when fingerprint changes', async () => {
      const testSignal: Signal = {
        key: 'test.dismissable',
        severity: 'info',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 5, ids: ['new-1', 'new-2'] }, // Different evidence
        scope: {},
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.dismissable',
        async detect() {
          return [testSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      // Mock existing dismissed state with OLD fingerprint
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [
          {
            id: 'sugg-1',
            signalKey: 'test.dismissable',
            fingerprint: 'old-fingerprint-that-no-longer-matches',
            dismissed: true,
            snoozedUntil: null,
          },
        ],
        totalDocs: 1,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Signal should be visible because fingerprint changed
      expect(results.find((s) => s.key === 'test.dismissable')).toBeDefined()
    })
  })

  describe('snoozing', () => {
    it('hides snoozed signals until snoozeUntil passes', async () => {
      const testSignal: Signal = {
        key: 'test.snoozable',
        severity: 'info',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 3 },
        scope: {},
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.snoozable',
        async detect() {
          return [testSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      // Mock snoozed until future date
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000) // Tomorrow
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [
          {
            id: 'sugg-1',
            signalKey: 'test.snoozable',
            fingerprint: computeFingerprint(testSignal),
            dismissed: false,
            snoozedUntil: futureDate.toISOString(),
          },
        ],
        totalDocs: 1,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Signal should be hidden because it's snoozed
      expect(results.find((s) => s.key === 'test.snoozable')).toBeUndefined()
    })

    it('shows snoozed signal after snoozeUntil passes', async () => {
      const testSignal: Signal = {
        key: 'test.snoozable',
        severity: 'info',
        title: { en: 'Test', ar: 'اختبار' },
        evidence: { count: 3 },
        scope: {},
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.snoozable',
        async detect() {
          return [testSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)

      // Mock snoozed until past date
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000) // Yesterday
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [
          {
            id: 'sugg-1',
            signalKey: 'test.snoozable',
            fingerprint: computeFingerprint(testSignal),
            dismissed: false,
            snoozedUntil: pastDate.toISOString(),
          },
        ],
        totalDocs: 1,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Signal should be visible because snooze has expired
      expect(results.find((s) => s.key === 'test.snoozable')).toBeDefined()
    })
  })

  describe('caching', () => {
    it('returns cached results within cache duration', async () => {
      const detectSpy = vi.fn().mockResolvedValue([
        {
          key: 'test.cached',
          severity: 'info',
          title: { en: 'Cached', ar: 'مخزنة' },
          evidence: { count: 1 },
          scope: {},
          action: {},
        },
      ])

      const testDetector: AISignalDefinition = {
        key: 'test.cached',
        detect: detectSpy,
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      // First call
      await computeSuggestions(mockPayload as Payload, mockUser, {})
      expect(detectSpy).toHaveBeenCalledTimes(1)

      // Second call should use cache
      await computeSuggestions(mockPayload as Payload, mockUser, {})
      expect(detectSpy).toHaveBeenCalledTimes(1) // Not called again
    })

    it('invalidates cache when explicitly cleared', async () => {
      const detectSpy = vi.fn().mockResolvedValue([
        {
          key: 'test.cached',
          severity: 'info',
          title: { en: 'Cached', ar: 'مخزنة' },
          evidence: { count: 1 },
          scope: {},
          action: {},
        },
      ])

      const testDetector: AISignalDefinition = {
        key: 'test.cached',
        detect: detectSpy,
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      // First call
      await computeSuggestions(mockPayload as Payload, mockUser, {})
      expect(detectSpy).toHaveBeenCalledTimes(1)

      // Invalidate cache
      invalidateCache(mockUser.id)

      // Third call should run detectors again
      await computeSuggestions(mockPayload as Payload, mockUser, {})
      expect(detectSpy).toHaveBeenCalledTimes(2)
    })

    it('invalidates all caches when no userId provided', async () => {
      const detectSpy = vi.fn().mockResolvedValue([])

      const testDetector: AISignalDefinition = {
        key: 'test.cached',
        detect: detectSpy,
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const user1 = { ...mockUser, id: 'user-1' }
      const user2 = { ...mockUser, id: 'user-2' }

      // Populate caches for two users
      await computeSuggestions(mockPayload as Payload, user1, {})
      await computeSuggestions(mockPayload as Payload, user2, {})
      expect(detectSpy).toHaveBeenCalledTimes(2)

      // Invalidate all caches
      invalidateCache()

      // Both users should trigger new detections
      await computeSuggestions(mockPayload as Payload, user1, {})
      await computeSuggestions(mockPayload as Payload, user2, {})
      expect(detectSpy).toHaveBeenCalledTimes(4)
    })
  })

  describe('page relevance boost', () => {
    it('boosts signals matching page collection', async () => {
      const productsSignal: Signal = {
        key: 'ecommerce.productsIssue',
        severity: 'warning',
        title: { en: 'Products Issue', ar: 'مشكلة منتجات' },
        evidence: { count: 5 },
        scope: { collection: 'products' },
        action: {},
      }

      const ordersSignal: Signal = {
        key: 'ecommerce.ordersIssue',
        severity: 'warning',
        title: { en: 'Orders Issue', ar: 'مشكلة طلبات' },
        evidence: { count: 10 }, // Higher count but should rank lower
        scope: { collection: 'orders' },
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.relevance',
        async detect() {
          return [ordersSignal, productsSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {
        pageContext: { collection: 'products' },
      })

      // Products signal should be first due to page relevance even though orders has higher count
      expect(results[0].key).toBe('ecommerce.productsIssue')
    })

    it('boosts signals matching page global', async () => {
      const settingsSignal: Signal = {
        key: 'admin.settingsIssue',
        severity: 'info',
        title: { en: 'Settings Issue', ar: 'مشكلة إعدادات' },
        evidence: { count: 1 },
        scope: { global: 'site-settings' },
        action: {},
      }

      const otherSignal: Signal = {
        key: 'admin.otherIssue',
        severity: 'info',
        title: { en: 'Other Issue', ar: 'مشكلة أخرى' },
        evidence: { count: 5 },
        scope: { global: 'other-global' },
        action: {},
      }

      const testDetector: AISignalDefinition = {
        key: 'test.relevance',
        async detect() {
          return [otherSignal, settingsSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {
        pageContext: { global: 'site-settings' },
      })

      // Settings signal should be first due to page relevance
      expect(results[0].key).toBe('admin.settingsIssue')
    })
  })

  describe('detector timeout', () => {
    it('skips slow detectors that exceed 2s timeout', async () => {
      const fastSignal: Signal = {
        key: 'test.fast',
        severity: 'info',
        title: { en: 'Fast Signal', ar: 'إشارة سريعة' },
        evidence: { count: 1 },
        scope: {},
        action: {},
      }

      const fastDetector: AISignalDefinition = {
        key: 'test.fast',
        async detect() {
          return [fastSignal]
        },
      }

      const slowDetector: AISignalDefinition = {
        key: 'test.slow',
        async detect() {
          // Simulate slow detector - this should timeout
          await new Promise((resolve) => setTimeout(resolve, 3000))
          return [
            {
              key: 'test.slow',
              severity: 'critical',
              title: { en: 'Slow Signal', ar: 'إشارة بطيئة' },
              evidence: { count: 100 },
              scope: {},
              action: {},
            },
          ]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(slowDetector, fastDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Only fast signal should be present
      expect(results).toHaveLength(1)
      expect(results[0].key).toBe('test.fast')
    }, 10000) // Increase test timeout
  })

  describe('failed detectors', () => {
    it('logs errors but continues with other detectors', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const goodSignal: Signal = {
        key: 'test.good',
        severity: 'info',
        title: { en: 'Good Signal', ar: 'إشارة جيدة' },
        evidence: { count: 1 },
        scope: {},
        action: {},
      }

      const goodDetector: AISignalDefinition = {
        key: 'test.good',
        async detect() {
          return [goodSignal]
        },
      }

      const failingDetector: AISignalDefinition = {
        key: 'test.failing',
        async detect() {
          throw new Error('Database connection failed')
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(failingDetector, goodDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Good signal should still be present
      expect(results).toHaveLength(1)
      expect(results[0].key).toBe('test.good')

      // Error should be logged
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[ai:suggestions] Detector'),
        expect.stringContaining('Database connection failed'),
      )

      consoleSpy.mockRestore()
    })

    it('does not break when all detectors fail', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const failingDetector1: AISignalDefinition = {
        key: 'test.failing1',
        async detect() {
          throw new Error('Error 1')
        },
      }

      const failingDetector2: AISignalDefinition = {
        key: 'test.failing2',
        async detect() {
          throw new Error('Error 2')
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(failingDetector1, failingDetector2)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      // Should return empty array without throwing
      expect(results).toEqual([])
      expect(consoleSpy).toHaveBeenCalledTimes(2)

      consoleSpy.mockRestore()
    })
  })

  describe('limit parameter', () => {
    it('respects limit parameter', async () => {
      const signals: Signal[] = Array.from({ length: 15 }, (_, i) => ({
        key: `test.signal${i}`,
        severity: 'info' as const,
        title: { en: `Signal ${i}`, ar: `إشارة ${i}` },
        evidence: { count: i + 1 },
        scope: {},
        action: {},
      }))

      const testDetector: AISignalDefinition = {
        key: 'test.many',
        async detect() {
          return signals
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {
        limit: 5,
      })

      expect(results).toHaveLength(5)
    })

    it('defaults to limit of 10', async () => {
      const signals: Signal[] = Array.from({ length: 20 }, (_, i) => ({
        key: `test.signal${i}`,
        severity: 'info' as const,
        title: { en: `Signal ${i}`, ar: `إشارة ${i}` },
        evidence: { count: i + 1 },
        scope: {},
        action: {},
      }))

      const testDetector: AISignalDefinition = {
        key: 'test.many',
        async detect() {
          return signals
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(testDetector)
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      expect(results).toHaveLength(10)
    })
  })

  describe('registered signals', () => {
    it('combines core signals with registered signals', async () => {
      const coreSignal: Signal = {
        key: 'core.signal',
        severity: 'info',
        title: { en: 'Core Signal', ar: 'إشارة أساسية' },
        evidence: { count: 1 },
        scope: {},
        action: {},
      }

      const registeredSignal: Signal = {
        key: 'registered.signal',
        severity: 'warning',
        title: { en: 'Registered Signal', ar: 'إشارة مسجلة' },
        evidence: { count: 2 },
        scope: {},
        action: {},
      }

      const coreDetector: AISignalDefinition = {
        key: 'core.signal',
        async detect() {
          return [coreSignal]
        },
      }

      const registeredDetector: AISignalDefinition = {
        key: 'registered.signal',
        async detect() {
          return [registeredSignal]
        },
      }

      vi.mocked(coreSignals).length = 0
      vi.mocked(coreSignals).push(coreDetector)
      vi.mocked(getRegisteredSignals).mockReturnValue([registeredDetector])
      ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
        docs: [],
        totalDocs: 0,
      })

      const results = await computeSuggestions(mockPayload as Payload, mockUser, {})

      expect(results).toHaveLength(2)
      // Warning should come before info
      expect(results[0].key).toBe('registered.signal')
      expect(results[1].key).toBe('core.signal')
    })
  })
})

describe('dismissSuggestion', () => {
  let mockPayload: Partial<Payload>

  beforeEach(() => {
    vi.clearAllMocks()
    mockPayload = {
      find: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    } as unknown as Payload
  })

  it('updates existing record when dismissing', async () => {
    ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
      docs: [{ id: 'existing-id', signalKey: 'test.signal' }],
      totalDocs: 1,
    })
    ;(mockPayload.update as ReturnType<typeof vi.fn>).mockResolvedValue({})

    await dismissSuggestion(mockPayload as Payload, 'user-1', 'test.signal', 'fingerprint-123')

    expect(mockPayload.update).toHaveBeenCalledWith({
      collection: 'ai-suggestions',
      id: 'existing-id',
      data: {
        fingerprint: 'fingerprint-123',
        dismissed: true,
        snoozedUntil: null,
      },
      overrideAccess: true,
    })
  })

  it('creates new record when no existing record', async () => {
    ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
      docs: [],
      totalDocs: 0,
    })
    ;(mockPayload.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-id' })

    await dismissSuggestion(mockPayload as Payload, 'user-1', 'test.signal', 'fingerprint-123')

    expect(mockPayload.create).toHaveBeenCalledWith({
      collection: 'ai-suggestions',
      data: {
        user: 'user-1',
        signalKey: 'test.signal',
        fingerprint: 'fingerprint-123',
        dismissed: true,
      },
      overrideAccess: true,
    })
  })
})

describe('snoozeSuggestion', () => {
  let mockPayload: Partial<Payload>

  beforeEach(() => {
    vi.clearAllMocks()
    mockPayload = {
      find: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    } as unknown as Payload
  })

  it('updates existing record when snoozing', async () => {
    const snoozeUntil = new Date('2024-12-31T23:59:59Z')
    ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
      docs: [{ id: 'existing-id', signalKey: 'test.signal' }],
      totalDocs: 1,
    })
    ;(mockPayload.update as ReturnType<typeof vi.fn>).mockResolvedValue({})

    await snoozeSuggestion(
      mockPayload as Payload,
      'user-1',
      'test.signal',
      'fingerprint-123',
      snoozeUntil,
    )

    expect(mockPayload.update).toHaveBeenCalledWith({
      collection: 'ai-suggestions',
      id: 'existing-id',
      data: {
        fingerprint: 'fingerprint-123',
        dismissed: false,
        snoozedUntil: snoozeUntil.toISOString(),
      },
      overrideAccess: true,
    })
  })

  it('creates new record when snoozing without existing record', async () => {
    const snoozeUntil = new Date('2024-12-31T23:59:59Z')
    ;(mockPayload.find as ReturnType<typeof vi.fn>).mockResolvedValue({
      docs: [],
      totalDocs: 0,
    })
    ;(mockPayload.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-id' })

    await snoozeSuggestion(
      mockPayload as Payload,
      'user-1',
      'test.signal',
      'fingerprint-123',
      snoozeUntil,
    )

    expect(mockPayload.create).toHaveBeenCalledWith({
      collection: 'ai-suggestions',
      data: {
        user: 'user-1',
        signalKey: 'test.signal',
        fingerprint: 'fingerprint-123',
        dismissed: false,
        snoozedUntil: snoozeUntil.toISOString(),
      },
      overrideAccess: true,
    })
  })
})
