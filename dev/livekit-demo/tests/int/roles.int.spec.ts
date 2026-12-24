import { describe, it, expect, beforeEach } from 'vitest'
import {
  Roles,
  getRoleChecks,
  configureRoleChecks,
  canAccessAdmin,
  onlyAdmin,
  adminOrEditor,
  onlyMember,
} from '../../../../plugins/asaas/src/core'

describe('Asaas 3-Tier Role-Based Access Control Architecture', () => {
  beforeEach(() => {
    // Reset to default role check predicates before each test
    configureRoleChecks({})
  })

  describe('Core Roles Definition', () => {
    it('defines exactly the three core roles: Admin, Editor, and Member', () => {
      expect(Roles.Admin).toBe('admin')
      expect(Roles.Editor).toBe('editor')
      expect(Roles.Member).toBe('member')
    })
  })

  describe('Default Role Check Predicates', () => {
    it('evaluates admin role correctly with string role', () => {
      const checks = getRoleChecks()
      expect(checks.isAdmin({ role: 'admin' })).toBe(true)
      expect(checks.isEditor({ role: 'admin' })).toBe(false)
      expect(checks.isMember({ role: 'admin' })).toBe(false)
    })

    it('evaluates editor role correctly with string role', () => {
      const checks = getRoleChecks()
      expect(checks.isAdmin({ role: 'editor' })).toBe(false)
      expect(checks.isEditor({ role: 'editor' })).toBe(true)
      expect(checks.isMember({ role: 'editor' })).toBe(false)
    })

    it('evaluates member role correctly with string role', () => {
      const checks = getRoleChecks()
      expect(checks.isAdmin({ role: 'member' })).toBe(false)
      expect(checks.isEditor({ role: 'member' })).toBe(false)
      expect(checks.isMember({ role: 'member' })).toBe(true)
    })

    it('supports array roles format (e.g. roles: string[])', () => {
      const checks = getRoleChecks()
      expect(checks.isAdmin({ roles: ['admin', 'subscriber'] })).toBe(true)
      expect(checks.isEditor({ roles: ['editor'] })).toBe(true)
      expect(checks.isMember({ roles: ['member', 'client'] })).toBe(true)
      expect(checks.isAdmin({ roles: ['member'] })).toBe(false)
    })

    it('handles null, undefined, and empty users safely without errors', () => {
      const checks = getRoleChecks()
      expect(checks.isAdmin(null)).toBe(false)
      expect(checks.isAdmin(undefined)).toBe(false)
      expect(checks.isAdmin({})).toBe(false)
      expect(checks.isEditor(null)).toBe(false)
      expect(checks.isMember(null)).toBe(false)
      expect(checks.isMember(undefined)).toBe(false)
    })

    it('gives the Member role by default to ANY authenticated user who is not admin or editor (even if developer provides no access function)', () => {
      const checks = getRoleChecks()

      // User with an id and email but no role field
      const userWithoutRole = { id: 'user-123', email: 'user@example.com' }
      expect(checks.isAdmin(userWithoutRole)).toBe(false)
      expect(checks.isEditor(userWithoutRole)).toBe(false)
      expect(checks.isMember(userWithoutRole)).toBe(true)

      // User with a custom or unknown role (not admin, not editor)
      const userWithCustomRole = { id: 'cust-456', role: 'customer' }
      expect(checks.isAdmin(userWithCustomRole)).toBe(false)
      expect(checks.isEditor(userWithCustomRole)).toBe(false)
      expect(checks.isMember(userWithCustomRole)).toBe(true)

      // They cannot access the admin panel
      expect(canAccessAdmin(userWithoutRole)).toBe(false)
      expect(canAccessAdmin(userWithCustomRole)).toBe(false)
    })

    it('gives the Member role by default when developer provides custom isAdmin/isEditor but omits isMember', () => {
      configureRoleChecks({
        isAdmin: (user) => user?.role === 'superadmin',
        isEditor: (user) => user?.role === 'lead_writer',
        // isMember omitted!
      })

      const checks = getRoleChecks()

      // Superadmin is admin, not member
      expect(checks.isAdmin({ id: 'sa', role: 'superadmin' })).toBe(true)
      expect(checks.isMember({ id: 'sa', role: 'superadmin' })).toBe(false)
      expect(canAccessAdmin({ id: 'sa', role: 'superadmin' })).toBe(true)

      // Lead writer is editor, not member
      expect(checks.isEditor({ id: 'lw', role: 'lead_writer' })).toBe(true)
      expect(checks.isMember({ id: 'lw', role: 'lead_writer' })).toBe(false)
      expect(canAccessAdmin({ id: 'lw', role: 'lead_writer' })).toBe(true)

      // Any other authenticated user is Member by default
      const regularUser = { id: 'reg-789', role: 'regular_client' }
      expect(checks.isAdmin(regularUser)).toBe(false)
      expect(checks.isEditor(regularUser)).toBe(false)
      expect(checks.isMember(regularUser)).toBe(true)
      expect(canAccessAdmin(regularUser)).toBe(false)
    })
  })

  describe('canAccessAdmin: Admin Panel Access Control', () => {
    it('allows Admin users to access the admin panel', () => {
      expect(canAccessAdmin({ role: 'admin' })).toBe(true)
      expect(canAccessAdmin({ req: { user: { role: 'admin' } } } as any)).toBe(true)
    })

    it('allows Editor users to access the admin panel', () => {
      expect(canAccessAdmin({ role: 'editor' })).toBe(true)
      expect(canAccessAdmin({ req: { user: { role: 'editor' } } } as any)).toBe(true)
    })

    it('STRICTLY FORBIDS Member users from accessing the admin panel', () => {
      expect(canAccessAdmin({ role: 'member' })).toBe(false)
      expect(canAccessAdmin({ req: { user: { role: 'member' } } } as any)).toBe(false)
    })

    it('forbids unauthenticated or guest users from accessing the admin panel', () => {
      expect(canAccessAdmin(null)).toBe(false)
      expect(canAccessAdmin(undefined)).toBe(false)
      expect(canAccessAdmin({ req: { user: null } } as any)).toBe(false)
    })
  })

  describe('Custom Application Roles Mapped to Asaas 3 Base Roles', () => {
    it('allows developers to define custom roles and map them to Asaas base roles', () => {
      // Developer has domain-specific roles: 'superadmin', 'content_manager', 'registered_customer'
      configureRoleChecks({
        isAdmin: (user) => user?.role === 'superadmin' || user?.role === 'admin',
        isEditor: (user) => user?.role === 'content_manager' || user?.role === 'editor',
        isMember: (user) => user?.role === 'registered_customer' || user?.role === 'member',
      })

      const checks = getRoleChecks()

      // Custom Superadmin -> Admin
      expect(checks.isAdmin({ role: 'superadmin' })).toBe(true)
      expect(canAccessAdmin({ role: 'superadmin' })).toBe(true)

      // Custom Content Manager -> Editor
      expect(checks.isEditor({ role: 'content_manager' })).toBe(true)
      expect(canAccessAdmin({ role: 'content_manager' })).toBe(true)

      // Custom Registered Customer -> Member (Cannot access admin panel)
      expect(checks.isMember({ role: 'registered_customer' })).toBe(true)
      expect(canAccessAdmin({ role: 'registered_customer' })).toBe(false)
    })
  })

  describe('Core Access Helpers (onlyAdmin, adminOrEditor, onlyMember)', () => {
    it('onlyAdmin permits only admin users', () => {
      expect(onlyAdmin({ req: { user: { role: 'admin' } } } as any)).toBe(true)
      expect(onlyAdmin({ req: { user: { role: 'editor' } } } as any)).toBe(false)
      expect(onlyAdmin({ req: { user: { role: 'member' } } } as any)).toBe(false)
    })

    it('adminOrEditor permits both admin and editor users', () => {
      expect(adminOrEditor({ req: { user: { role: 'admin' } } } as any)).toBe(true)
      expect(adminOrEditor({ req: { user: { role: 'editor' } } } as any)).toBe(true)
      expect(adminOrEditor({ req: { user: { role: 'member' } } } as any)).toBe(false)
    })

    it('onlyMember permits member users', () => {
      expect(onlyMember({ req: { user: { role: 'member' } } } as any)).toBe(true)
      expect(onlyMember({ req: { user: { role: 'admin' } } } as any)).toBe(false)
      expect(onlyMember({ req: { user: { role: 'editor' } } } as any)).toBe(false)
    })
  })
})
