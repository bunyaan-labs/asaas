import { describe, it, expect, beforeEach } from 'vitest'
import type { Config } from 'payload'
import {
  Roles,
  BASE_ROLES,
  extendRoles,
  registerRoles,
  getRoles,
  getRegisteredRoles,
  getRoleOptions,
  resetRoles,
  hasRole,
  hasAnyRole,
  hasAllRoles,
  isUserInRole,
  allowRoles,
  allowRoleAccess,
  canAccessAdmin,
  configureRoleChecks,
  applyAccessOverrides,
  asaasPlugin,
} from '../../../../plugins/asaas/src'

describe('Asaas Developer Role Extension & Access Control Overrides', () => {
  beforeEach(() => {
    resetRoles()
    configureRoleChecks({})
  })

  describe('Role Extension API', () => {
    it('provides base Asaas roles by default', () => {
      expect(Roles.Admin).toBe('admin')
      expect(Roles.Editor).toBe('editor')
      expect(Roles.Member).toBe('member')
      expect(BASE_ROLES.Admin).toBe('admin')
      expect(BASE_ROLES.Editor).toBe('editor')
      expect(BASE_ROLES.Member).toBe('member')
    })

    it('allows developers to extend existing roles via extendRoles()', () => {
      const AppRoles = extendRoles({
        Doctor: 'doctor',
        Nurse: 'nurse',
      } as const)

      // Base roles remain intact
      expect(AppRoles.Admin).toBe('admin')
      expect(AppRoles.Editor).toBe('editor')
      expect(AppRoles.Member).toBe('member')

      // Extended roles are added and typed
      expect(AppRoles.Doctor).toBe('doctor')
      expect(AppRoles.Nurse).toBe('nurse')
      expect((Roles as any).Doctor).toBe('doctor')

      const registered = getRegisteredRoles()
      expect(registered.Doctor).toBe('doctor')
      expect(registered.Nurse).toBe('nurse')
    })

    it('supports custom labels when extending roles', () => {
      extendRoles(
        {
          Manager: 'manager',
        },
        {
          labels: {
            Manager: { en: 'Branch Manager', ar: 'مدير الفرع' },
          },
        },
      )

      const options = getRoleOptions()
      const managerOption = options.find((o) => o.value === 'manager')
      expect(managerOption).toBeDefined()
      expect(managerOption?.label).toEqual({ en: 'Branch Manager', ar: 'مدير الفرع' })
    })

    it('allows registering roles via registerRoles with string arrays and objects', () => {
      registerRoles(['support_agent', 'moderator'])

      const registered = getRoles()
      expect(registered.SupportAgent).toBe('support_agent')
      expect(registered.Moderator).toBe('moderator')

      const options = getRoleOptions()
      expect(options.some((o) => o.value === 'support_agent')).toBe(true)
      expect(options.some((o) => o.value === 'moderator')).toBe(true)
    })

    it('getRoleOptions() includes base roles and extended roles for Payload select fields', () => {
      extendRoles({
        Vendor: 'vendor',
      })

      const options = getRoleOptions()
      expect(options).toHaveLength(4) // admin, editor, member, vendor
      expect(options.map((o) => o.value)).toEqual(['admin', 'editor', 'member', 'vendor'])
    })
  })

  describe('Role Verification Helpers (hasRole, hasAnyRole, hasAllRoles, isUserInRole)', () => {
    it('verifies single string role property', () => {
      const user = { id: '1', role: 'doctor' }
      expect(hasRole(user, 'doctor')).toBe(true)
      expect(hasRole(user, 'Doctor')).toBe(true) // case-insensitive
      expect(hasRole(user, 'admin')).toBe(false)
      expect(isUserInRole(user, 'doctor')).toBe(true)
    })

    it('verifies array roles property', () => {
      const user = { id: '2', roles: ['nurse', 'support'] }
      expect(hasRole(user, 'nurse')).toBe(true)
      expect(hasRole(user, 'support')).toBe(true)
      expect(hasRole(user, 'doctor')).toBe(false)
    })

    it('hasAnyRole checks if user has at least one of target roles', () => {
      const user = { id: '3', role: 'doctor' }
      expect(hasAnyRole(user, ['admin', 'doctor'])).toBe(true)
      expect(hasAnyRole(user, ['editor', 'nurse'])).toBe(false)
    })

    it('hasAllRoles checks if user holds all target roles', () => {
      const user = { id: '4', roles: ['admin', 'doctor', 'trainer'] }
      expect(hasAllRoles(user, ['admin', 'doctor'])).toBe(true)
      expect(hasAllRoles(user, ['admin', 'nurse'])).toBe(false)
    })

    it('handles falsy or empty user gracefully', () => {
      expect(hasRole(null, 'admin')).toBe(false)
      expect(hasRole(undefined, 'admin')).toBe(false)
      expect(hasRole({} as any, 'admin')).toBe(false)
    })
  })

  describe('Admin Panel Access Extension (canAccessAdminRoles)', () => {
    it('by default grants admin access only to admin and editor', () => {
      expect(canAccessAdmin({ id: '1', role: 'admin' })).toBe(true)
      expect(canAccessAdmin({ id: '2', role: 'editor' })).toBe(true)
      expect(canAccessAdmin({ id: '3', role: 'member' })).toBe(false)
      expect(canAccessAdmin({ id: '4', role: 'doctor' })).toBe(false)
    })

    it('allows developers to grant admin panel access to extended roles via canAccessAdminRoles', () => {
      extendRoles({
        Manager: 'manager',
        Doctor: 'doctor',
      })

      configureRoleChecks({
        canAccessAdminRoles: ['admin', 'editor', 'manager', 'doctor'],
      })

      expect(canAccessAdmin({ id: '1', role: 'admin' })).toBe(true)
      expect(canAccessAdmin({ id: '2', role: 'editor' })).toBe(true)
      expect(canAccessAdmin({ id: '3', role: 'manager' })).toBe(true)
      expect(canAccessAdmin({ id: '4', role: 'doctor' })).toBe(true)

      // Regular member is still prohibited
      expect(canAccessAdmin({ id: '5', role: 'member' })).toBe(false)
    })

    it('supports custom canAccessAdmin predicate function', () => {
      configureRoleChecks({
        canAccessAdmin: (user) => Boolean(user?.role === 'superadmin' || user?.role === 'admin'),
      })

      expect(canAccessAdmin({ id: '1', role: 'superadmin' })).toBe(true)
      expect(canAccessAdmin({ id: '2', role: 'admin' })).toBe(true)
      expect(canAccessAdmin({ id: '3', role: 'editor' })).toBe(false)
    })
  })

  describe('Access Helpers (allowRoles, allowRoleAccess)', () => {
    it('allowRoles generates a Payload access predicate', () => {
      const isDoctorOrAdmin = allowRoles(['admin', 'doctor'])

      expect(isDoctorOrAdmin({ req: { user: { role: 'admin' } } })).toBe(true)
      expect(isDoctorOrAdmin({ req: { user: { role: 'doctor' } } })).toBe(true)
      expect(isDoctorOrAdmin({ req: { user: { role: 'editor' } } })).toBe(false)
      expect(isDoctorOrAdmin({ req: { user: { role: 'member' } } })).toBe(false)
    })

    it('allowRoleAccess generates a full CollectionConfig access object', () => {
      const accessConfig = allowRoleAccess({
        read: ['admin', 'editor', 'doctor'],
        create: ['admin', 'doctor'],
        update: ['admin', 'doctor'],
        delete: ['admin'],
      })

      expect(accessConfig.read).toBeDefined()
      expect(accessConfig.create).toBeDefined()
      expect(accessConfig.update).toBeDefined()
      expect(accessConfig.delete).toBeDefined()

      // Doctor can read and create, but cannot delete
      expect(accessConfig.read({ req: { user: { role: 'doctor' } } })).toBe(true)
      expect(accessConfig.create({ req: { user: { role: 'doctor' } } })).toBe(true)
      expect(accessConfig.delete({ req: { user: { role: 'doctor' } } })).toBe(false)

      // Admin can do all
      expect(accessConfig.delete({ req: { user: { role: 'admin' } } })).toBe(true)
    })
  })

  describe('Collection & Global Access Overrides (applyAccessOverrides)', () => {
    it('overrides access control on Asaas collections using object override', () => {
      const baseConfig: Config = {
        collections: [
          {
            slug: 'posts',
            fields: [],
            access: {
              create: () => false,
              read: () => true,
              delete: () => false,
            },
          },
        ],
      } as any

      const updated = applyAccessOverrides(baseConfig, {
        collections: {
          posts: {
            delete: allowRoles(['admin', 'editor']),
          },
        },
      })

      const posts = updated.collections?.find((c) => c.slug === 'posts')
      expect(posts).toBeDefined()
      // Existing read remains
      expect(posts?.access?.read!({} as any)).toBe(true)
      // Delete is overridden to allow editor
      expect(posts?.access?.delete!({ req: { user: { role: 'editor' } } } as any)).toBe(true)
      expect(posts?.access?.delete!({ req: { user: { role: 'member' } } } as any)).toBe(false)
    })

    it('overrides access control on underlying plugin collections (e.g. categories, reservations)', () => {
      const baseConfig: Config = {
        collections: [
          {
            slug: 'categories',
            fields: [],
            access: {
              read: () => true,
              create: () => false,
            },
          },
          {
            slug: 'reservations',
            fields: [],
            access: {
              read: () => false,
            },
          },
        ],
      } as any

      const updated = applyAccessOverrides(baseConfig, {
        collections: {
          categories: {
            create: allowRoles(['admin', 'taxonomy_manager']),
          },
          reservations: (defaultAccess) => ({
            ...defaultAccess,
            read: allowRoles(['admin', 'doctor', 'receptionist']),
          }),
        },
      })

      const categories = updated.collections?.find((c) => c.slug === 'categories')
      expect(
        categories?.access?.create!({ req: { user: { role: 'taxonomy_manager' } } } as any),
      ).toBe(true)

      const reservations = updated.collections?.find((c) => c.slug === 'reservations')
      expect(
        reservations?.access?.read!({ req: { user: { role: 'receptionist' } } } as any),
      ).toBe(true)
      expect(
        reservations?.access?.read!({ req: { user: { role: 'member' } } } as any),
      ).toBe(false)
    })

    it('overrides global access control (e.g. payment-settings)', () => {
      const baseConfig: Config = {
        globals: [
          {
            slug: 'payment-settings',
            fields: [],
            access: {
              read: () => false,
              update: () => false,
            },
          },
        ],
      } as any

      const updated = applyAccessOverrides(baseConfig, {
        globals: {
          'payment-settings': {
            read: allowRoles(['admin', 'finance_officer']),
          },
        },
      })

      const paymentSettings = updated.globals?.find((g) => g.slug === 'payment-settings')
      expect(
        paymentSettings?.access?.read!({ req: { user: { role: 'finance_officer' } } } as any),
      ).toBe(true)
      expect(
        paymentSettings?.access?.read!({ req: { user: { role: 'editor' } } } as any),
      ).toBe(false)
    })
  })

  describe('End-to-End asaasPlugin Integration with Roles & Access Overrides', () => {
    it('registers extended roles and applies access overrides during plugin execution', async () => {
      const initialConfig: Config = {
        collections: [
          {
            slug: 'posts',
            fields: [],
            access: {
              delete: () => false,
            },
          },
        ],
        plugins: [],
      } as any

      const plugin = asaasPlugin({
        roles: {
          Pharmacist: 'pharmacist',
        },
        canAccessAdminRoles: ['admin', 'editor', 'pharmacist'],
        collectionAccess: {
          posts: {
            delete: allowRoles(['admin', 'editor']),
          },
        },
      })

      const finalConfig = await plugin(initialConfig)

      // 1. Pharmacist role is registered
      expect(Roles.Pharmacist).toBe('pharmacist')

      // 2. Users collection role field contains pharmacist option
      const usersCol = finalConfig.collections?.find((c) => c.slug === 'users')
      expect(usersCol).toBeDefined()
      const roleField = usersCol?.fields?.find((f) => 'name' in f && f.name === 'role') as any
      expect(roleField).toBeDefined()
      expect(roleField.options.some((o: any) => o.value === 'pharmacist')).toBe(true)

      // 3. Pharmacist can access admin panel
      expect(canAccessAdmin({ id: '10', role: 'pharmacist' })).toBe(true)
      expect(canAccessAdmin({ id: '11', role: 'member' })).toBe(false)

      // 4. Posts collection access override was applied
      const postsCol = finalConfig.collections?.find((c) => c.slug === 'posts')
      expect(postsCol?.access?.delete!({ req: { user: { role: 'editor' } } } as any)).toBe(true)
      expect(postsCol?.access?.delete!({ req: { user: { role: 'member' } } } as any)).toBe(false)
    })
  })
})
