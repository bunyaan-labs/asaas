import { describe, it, expect } from 'vitest'
import { isValidFieldPath, setNestedField, getNestedField } from '../utils/fieldPath'

// ── isValidFieldPath ─────────────────────────────────────────────────────────

describe('isValidFieldPath', () => {
  describe('valid paths', () => {
    it('accepts simple field names', () => {
      expect(isValidFieldPath('title')).toBe(true)
      expect(isValidFieldPath('description')).toBe(true)
      expect(isValidFieldPath('_internal')).toBe(true)
      expect(isValidFieldPath('field_name')).toBe(true)
      expect(isValidFieldPath('field-name')).toBe(true)
    })

    it('accepts dot-notation paths', () => {
      expect(isValidFieldPath('hero.subtitle')).toBe(true)
      expect(isValidFieldPath('cta.label')).toBe(true)
      expect(isValidFieldPath('a.b.c.d')).toBe(true)
    })

    it('accepts array index paths', () => {
      expect(isValidFieldPath('items.0.label')).toBe(true)
      expect(isValidFieldPath('items.10.nested.value')).toBe(true)
      expect(isValidFieldPath('0')).toBe(true)
    })
  })

  describe('prototype pollution protection', () => {
    it('rejects __proto__ segment', () => {
      expect(isValidFieldPath('__proto__')).toBe(false)
      expect(isValidFieldPath('__proto__.x')).toBe(false)
      expect(isValidFieldPath('x.__proto__')).toBe(false)
      expect(isValidFieldPath('x.__proto__.y')).toBe(false)
    })

    it('rejects constructor segment', () => {
      expect(isValidFieldPath('constructor')).toBe(false)
      expect(isValidFieldPath('constructor.name')).toBe(false)
      expect(isValidFieldPath('x.constructor')).toBe(false)
    })

    it('rejects prototype segment', () => {
      expect(isValidFieldPath('prototype')).toBe(false)
      expect(isValidFieldPath('x.prototype')).toBe(false)
      expect(isValidFieldPath('prototype.toString')).toBe(false)
    })
  })

  describe('empty / malformed paths', () => {
    it('rejects empty string', () => {
      expect(isValidFieldPath('')).toBe(false)
    })

    it('rejects paths with empty segments', () => {
      expect(isValidFieldPath('a..b')).toBe(false)
      expect(isValidFieldPath('.a')).toBe(false)
      expect(isValidFieldPath('a.')).toBe(false)
      expect(isValidFieldPath('.')).toBe(false)
    })

    it('rejects paths with invalid characters', () => {
      expect(isValidFieldPath('a[b]')).toBe(false)
      expect(isValidFieldPath('a/b')).toBe(false)
      expect(isValidFieldPath('a b')).toBe(false)
      expect(isValidFieldPath('a+b')).toBe(false)
      expect(isValidFieldPath('a=b')).toBe(false)
    })
  })
})

// ── setNestedField ───────────────────────────────────────────────────────────

describe('setNestedField', () => {
  it('sets a top-level field', () => {
    const obj: Record<string, unknown> = {}
    setNestedField(obj, 'title', 'Hello')
    expect(obj.title).toBe('Hello')
  })

  it('sets a deeply nested field', () => {
    const obj: Record<string, unknown> = {}
    setNestedField(obj, 'hero.cta.label', 'Click me')
    expect((obj.hero as Record<string, unknown>).cta).toEqual({ label: 'Click me' })
  })

  it('sets a field within an array index path', () => {
    const obj = { items: [{ title: 'old' }] } as Record<string, unknown>
    setNestedField(obj, 'items.0.title', 'new')
    expect((obj.items as Record<string, unknown>[])[0]!.title).toBe('new')
  })

  it('does not mutate existing sibling fields', () => {
    const obj = { hero: { title: 'unchanged', subtitle: 'old' } } as Record<string, unknown>
    setNestedField(obj, 'hero.subtitle', 'new subtitle')
    const hero = obj.hero as Record<string, unknown>
    expect(hero.title).toBe('unchanged')
    expect(hero.subtitle).toBe('new subtitle')
  })
})

// ── getNestedField ───────────────────────────────────────────────────────────

describe('getNestedField', () => {
  it('retrieves a top-level field', () => {
    expect(getNestedField({ title: 'Hello' }, 'title')).toBe('Hello')
  })

  it('retrieves a deeply nested field', () => {
    expect(getNestedField({ a: { b: { c: 42 } } }, 'a.b.c')).toBe(42)
  })

  it('returns undefined for missing paths', () => {
    expect(getNestedField({ a: 1 }, 'b.c')).toBeUndefined()
  })

  it('returns undefined for null/undefined target', () => {
    expect(getNestedField(null, 'title')).toBeUndefined()
    expect(getNestedField(undefined, 'title')).toBeUndefined()
  })
})
