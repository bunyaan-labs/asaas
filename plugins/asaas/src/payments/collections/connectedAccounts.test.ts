import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { StripeConnectedAccounts } from './StripeConnectedAccounts'
import { MollieConnectedAccounts } from './MollieConnectedAccounts'

describe('Connected Accounts Collections - Admin Panel Visibility', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
    delete process.env.STRIPE_CONNECT_CLIENT_ID
    delete process.env.MOLLIE_CLIENT_ID
    delete process.env.MOLLIE_CONNECT_CLIENT_ID
  })

  afterEach(() => {
    process.env = originalEnv
  })

  const adminUser = { id: 'admin-1', role: 'admin' }
  const memberUser = { id: 'member-1', role: 'member' }

  describe('StripeConnectedAccounts', () => {
    it('is hidden from admin panel when STRIPE_CONNECT_CLIENT_ID is not set', () => {
      const hiddenFn = StripeConnectedAccounts.admin?.hidden
      expect(typeof hiddenFn).toBe('function')
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(true)
        expect(hiddenFn({ user: memberUser as any })).toBe(true)
        expect(hiddenFn({ user: null as any })).toBe(true)
      }
    })

    it('is hidden when STRIPE_CONNECT_CLIENT_ID is empty or whitespace', () => {
      process.env.STRIPE_CONNECT_CLIENT_ID = '   '
      const hiddenFn = StripeConnectedAccounts.admin?.hidden
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(true)
      }
    })

    it('is visible to admin users when STRIPE_CONNECT_CLIENT_ID is configured', () => {
      process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_test_12345'
      const hiddenFn = StripeConnectedAccounts.admin?.hidden
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(false)
        expect(hiddenFn({ user: memberUser as any })).toBe(true)
        expect(hiddenFn({ user: null as any })).toBe(true)
      }
    })

    it('denies access.admin when STRIPE_CONNECT_CLIENT_ID is not configured', () => {
      const adminAccess = StripeConnectedAccounts.access?.admin
      expect(typeof adminAccess).toBe('function')
      if (typeof adminAccess === 'function') {
        expect(adminAccess({ req: { user: adminUser } as any })).toBe(false)
      }
    })

    it('allows access.admin only for admins when STRIPE_CONNECT_CLIENT_ID is configured', () => {
      process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_test_12345'
      const adminAccess = StripeConnectedAccounts.access?.admin
      if (typeof adminAccess === 'function') {
        expect(adminAccess({ req: { user: adminUser } as any })).toBe(true)
        expect(adminAccess({ req: { user: memberUser } as any })).toBe(false)
      }
    })
  })

  describe('MollieConnectedAccounts', () => {
    it('is hidden from admin panel when MOLLIE_CLIENT_ID is not set', () => {
      const hiddenFn = MollieConnectedAccounts.admin?.hidden
      expect(typeof hiddenFn).toBe('function')
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(true)
        expect(hiddenFn({ user: memberUser as any })).toBe(true)
        expect(hiddenFn({ user: null as any })).toBe(true)
      }
    })

    it('is visible to admin users when MOLLIE_CLIENT_ID is configured', () => {
      process.env.MOLLIE_CLIENT_ID = 'app_test_12345'
      const hiddenFn = MollieConnectedAccounts.admin?.hidden
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(false)
        expect(hiddenFn({ user: memberUser as any })).toBe(true)
      }
    })

    it('is visible to admin users when MOLLIE_CONNECT_CLIENT_ID fallback is configured', () => {
      process.env.MOLLIE_CONNECT_CLIENT_ID = 'app_connect_12345'
      const hiddenFn = MollieConnectedAccounts.admin?.hidden
      if (typeof hiddenFn === 'function') {
        expect(hiddenFn({ user: adminUser as any })).toBe(false)
      }
    })

    it('denies access.admin when MOLLIE_CLIENT_ID is not configured', () => {
      const adminAccess = MollieConnectedAccounts.access?.admin
      expect(typeof adminAccess).toBe('function')
      if (typeof adminAccess === 'function') {
        expect(adminAccess({ req: { user: adminUser } as any })).toBe(false)
      }
    })

    it('allows access.admin only for admins when MOLLIE_CLIENT_ID is configured', () => {
      process.env.MOLLIE_CLIENT_ID = 'app_test_12345'
      const adminAccess = MollieConnectedAccounts.access?.admin
      if (typeof adminAccess === 'function') {
        expect(adminAccess({ req: { user: adminUser } as any })).toBe(true)
        expect(adminAccess({ req: { user: memberUser } as any })).toBe(false)
      }
    })
  })
})

