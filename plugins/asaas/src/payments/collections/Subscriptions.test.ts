import { describe, it, expect } from 'vitest'
import { generateSubscriptionKey, Subscriptions } from './Subscriptions'

describe('Subscriptions collection schema & key generator', () => {
  it('generates a 32-character hexadecimal key', () => {
    const key = generateSubscriptionKey()
    expect(typeof key).toBe('string')
    expect(key).toHaveLength(32)
    // Must be hexadecimal (0-9, a-f)
    expect(/^[0-9a-f]{32}$/.test(key)).toBe(true)
  })

  it('generates unique keys without collision', () => {
    const keys = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const k = generateSubscriptionKey()
      expect(keys.has(k)).toBe(false)
      keys.add(k)
    }
    expect(keys.size).toBe(500)
  })

  it('includes all necessary fields for subscriptions, guest checkout, and Stripe Portal', () => {
    const fieldNames = Subscriptions.fields.map((f: any) => f.name).filter(Boolean)

    expect(fieldNames).toContain('stripeSubscriptionId')
    expect(fieldNames).toContain('stripeCustomerId')
    expect(fieldNames).toContain('subscriptionKey')
    expect(fieldNames).toContain('product')
    expect(fieldNames).toContain('user')
    expect(fieldNames).toContain('guestEmail')
    expect(fieldNames).toContain('status')
    expect(fieldNames).toContain('amount')
    expect(fieldNames).toContain('interval')
  })

  it('makes user relationship optional to support guest subscriptions', () => {
    const userField = Subscriptions.fields.find((f: any) => f.name === 'user') as any
    expect(userField).toBeDefined()
    expect(userField.required).toBe(false)
  })

  it('executes beforeValidate hook and auto-assigns subscriptionKey on create', async () => {
    const hook = Subscriptions.hooks?.beforeValidate?.[0]
    expect(typeof hook).toBe('function')

    if (hook) {
      const data: any = { amount: 50, currency: 'USD' }
      const result = await hook({
        data,
        operation: 'create',
        req: {} as any,
        context: {},
        originalDoc: undefined,
        collection: {} as any,
      })

      expect(result.subscriptionKey).toBeDefined()
      expect(result.subscriptionKey).toHaveLength(32)
      expect(/^[0-9a-f]{32}$/.test(result.subscriptionKey)).toBe(true)
    }
  })
})
