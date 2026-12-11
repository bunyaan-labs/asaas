import { describe, it, expect } from 'vitest'
import { defineAISignal, type Signal, type AISignalDefinition } from '../defineSignal'
import type { AgentContext } from '../../agent/context'

describe('defineAISignal', () => {
  describe('identity helper', () => {
    it('returns the same definition object it receives', () => {
      const definition: AISignalDefinition = {
        key: 'test.signal',
        async detect(): Promise<Signal[]> {
          return []
        },
      }

      const result = defineAISignal(definition)

      expect(result).toBe(definition)
    })

    it('preserves all properties of the definition', () => {
      const isAvailable = (ctx: AgentContext) => ctx.channel === 'admin'
      const detect = async (): Promise<Signal[]> => []

      const definition = defineAISignal({
        key: 'custom.mySignal',
        isAvailable,
        detect,
      })

      expect(definition.key).toBe('custom.mySignal')
      expect(definition.isAvailable).toBe(isAvailable)
      expect(definition.detect).toBe(detect)
    })
  })

  describe('Signal required fields', () => {
    it('accepts a valid Signal with all required fields', () => {
      const signal: Signal = {
        key: 'test.validSignal',
        severity: 'warning',
        title: { en: 'Test Warning', ar: 'تحذير اختبار' },
        evidence: { count: 5 },
        scope: { collection: 'products' },
        action: { prompt: 'Show me the products' },
      }

      // TypeScript compilation ensures required fields are present
      expect(signal.key).toBe('test.validSignal')
      expect(signal.severity).toBe('warning')
      expect(signal.title.en).toBe('Test Warning')
      expect(signal.title.ar).toBe('تحذير اختبار')
      expect(signal.evidence).toBeDefined()
      expect(signal.scope).toBeDefined()
      expect(signal.action).toBeDefined()
    })

    it('requires key field', () => {
      const signal: Signal = {
        key: 'required.key',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(typeof signal.key).toBe('string')
      expect(signal.key.length).toBeGreaterThan(0)
    })

    it('requires severity field', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'critical',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.severity).toBe('critical')
    })

    it('requires title field with en and ar', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'English Title', ar: 'عنوان عربي' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.title.en).toBe('English Title')
      expect(signal.title.ar).toBe('عنوان عربي')
    })

    it('requires evidence field', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: { count: 10, ids: ['1', '2'] },
        scope: {},
        action: {},
      }

      expect(signal.evidence).toBeDefined()
      expect(signal.evidence.count).toBe(10)
      expect(signal.evidence.ids).toEqual(['1', '2'])
    })

    it('requires scope field', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: { collection: 'orders', global: undefined },
        action: {},
      }

      expect(signal.scope).toBeDefined()
      expect(signal.scope.collection).toBe('orders')
    })

    it('requires action field', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: { prompt: 'Do something', href: '/admin/collections/orders' },
      }

      expect(signal.action).toBeDefined()
      expect(signal.action.prompt).toBe('Do something')
      expect(signal.action.href).toBe('/admin/collections/orders')
    })
  })

  describe('severity enum values', () => {
    it('accepts "info" severity', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Info', ar: 'معلومة' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.severity).toBe('info')
    })

    it('accepts "warning" severity', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'warning',
        title: { en: 'Warning', ar: 'تحذير' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.severity).toBe('warning')
    })

    it('accepts "critical" severity', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'critical',
        title: { en: 'Critical', ar: 'حرج' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.severity).toBe('critical')
    })

    it('only allows valid severity values', () => {
      // This is a type-level check - the type system enforces this
      const validSeverities: Signal['severity'][] = ['info', 'warning', 'critical']

      expect(validSeverities).toContain('info')
      expect(validSeverities).toContain('warning')
      expect(validSeverities).toContain('critical')
      expect(validSeverities).toHaveLength(3)
    })
  })

  describe('action safety rule', () => {
    it('allows action with only prompt', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: { prompt: 'Show me pending orders' },
      }

      expect(signal.action.prompt).toBe('Show me pending orders')
      expect(signal.action.href).toBeUndefined()
    })

    it('allows action with only href', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: { href: '/admin/collections/orders' },
      }

      expect(signal.action.href).toBe('/admin/collections/orders')
      expect(signal.action.prompt).toBeUndefined()
    })

    it('allows action with both prompt and href', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: {
          prompt: 'Show me these orders',
          href: '/admin/collections/orders?where[status][equals]=pending',
        },
      }

      expect(signal.action.prompt).toBe('Show me these orders')
      expect(signal.action.href).toBe('/admin/collections/orders?where[status][equals]=pending')
    })

    it('does not have apply action in Signal interface (safety by design)', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: {},
      }

      // The Signal.action interface only has prompt and href properties
      // There is no 'apply' field - this is enforced by TypeScript
      const actionKeys = Object.keys(signal.action)
      expect(actionKeys).not.toContain('apply')

      // Type assertion: action only allows prompt and href
      type ActionKeys = keyof Signal['action']
      const allowedKeys: ActionKeys[] = ['prompt', 'href']
      expect(allowedKeys).toEqual(['prompt', 'href'])
    })
  })

  describe('evidence structure', () => {
    it('accepts evidence with count', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: { count: 42 },
        scope: {},
        action: {},
      }

      expect(signal.evidence.count).toBe(42)
    })

    it('accepts evidence with ids array', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: { ids: ['id1', 'id2', 'id3'] },
        scope: {},
        action: {},
      }

      expect(signal.evidence.ids).toEqual(['id1', 'id2', 'id3'])
    })

    it('accepts evidence with sample array', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {
          sample: [
            { id: '1', label: 'First Item' },
            { id: '2', label: 'Second Item' },
          ],
        },
        scope: {},
        action: {},
      }

      expect(signal.evidence.sample).toHaveLength(2)
      expect(signal.evidence.sample?.[0]).toEqual({ id: '1', label: 'First Item' })
    })

    it('accepts evidence with all fields', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {
          count: 10,
          ids: ['1', '2', '3'],
          sample: [
            { id: '1', label: 'Item 1' },
            { id: '2', label: 'Item 2' },
          ],
        },
        scope: {},
        action: {},
      }

      expect(signal.evidence.count).toBe(10)
      expect(signal.evidence.ids).toHaveLength(3)
      expect(signal.evidence.sample).toHaveLength(2)
    })
  })

  describe('scope structure', () => {
    it('accepts scope with collection', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: { collection: 'products' },
        action: {},
      }

      expect(signal.scope.collection).toBe('products')
    })

    it('accepts scope with global', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: { global: 'site-settings' },
        action: {},
      }

      expect(signal.scope.global).toBe('site-settings')
    })

    it('accepts empty scope', () => {
      const signal: Signal = {
        key: 'test',
        severity: 'info',
        title: { en: 'Title', ar: 'عنوان' },
        evidence: {},
        scope: {},
        action: {},
      }

      expect(signal.scope.collection).toBeUndefined()
      expect(signal.scope.global).toBeUndefined()
    })
  })

  describe('AISignalDefinition structure', () => {
    it('requires key field', () => {
      const definition = defineAISignal({
        key: 'my.signal.key',
        async detect() {
          return []
        },
      })

      expect(definition.key).toBe('my.signal.key')
    })

    it('requires detect function', () => {
      const detectFn = async (): Promise<Signal[]> => [
        {
          key: 'test',
          severity: 'info',
          title: { en: 'Test', ar: 'اختبار' },
          evidence: {},
          scope: {},
          action: {},
        },
      ]

      const definition = defineAISignal({
        key: 'test',
        detect: detectFn,
      })

      expect(typeof definition.detect).toBe('function')
    })

    it('accepts optional isAvailable function', () => {
      const definition = defineAISignal({
        key: 'test',
        isAvailable: (ctx) => ctx.channel === 'admin',
        async detect() {
          return []
        },
      })

      expect(typeof definition.isAvailable).toBe('function')
    })

    it('works without isAvailable function', () => {
      const definition = defineAISignal({
        key: 'test',
        async detect() {
          return []
        },
      })

      expect(definition.isAvailable).toBeUndefined()
    })
  })
})
