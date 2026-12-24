import { describe, it, expect } from 'vitest'
import type { CollectionConfig, GlobalConfig } from 'payload'
import {
  normalizeRoleName,
  isRoleMatch,
  normalizeRoleVisibilityConfig,
  extractRoleVisibilityConfig,
  createRoleVisibilityEvaluator,
  applyAdminVisibilityToCollections,
  applyAdminVisibilityToGlobals,
  createHideChecker,
  type NormalizedRoleVisibility,
  type RoleAdminVisibilityOptions,
  type AdminRoleVisibilityConfig,
} from '@/core'
import { configureRoleChecks, getRoleChecks } from '@/auth/roleChecks'

describe('Role-Based Admin Panel Visibility System', () => {
  describe('normalizeRoleName', () => {
    it('normalizes role names across casing and separator styles', () => {
      expect(normalizeRoleName('support_agent')).toBe('supportagent')
      expect(normalizeRoleName('support-agent')).toBe('supportagent')
      expect(normalizeRoleName('supportAgent')).toBe('supportagent')
      expect(normalizeRoleName('SUPPORT_AGENT')).toBe('supportagent')
      expect(normalizeRoleName('admin')).toBe('admin')
      expect(normalizeRoleName('Admin')).toBe('admin')
      expect(normalizeRoleName('lead_writer')).toBe('leadwriter')
      expect(normalizeRoleName('lead-writer')).toBe('leadwriter')
    })
  })

  describe('isRoleMatch', () => {
    it('matches base roles (admin, editor, member) using built-in predicates', () => {
      configureRoleChecks({
        isAdmin: (user) => user?.role === 'admin' || user?.role === 'superadmin',
        isEditor: (user) => user?.role === 'editor' || user?.role === 'content_manager',
      })

      const adminRole: NormalizedRoleVisibility = { roleName: 'admin' }
      const editorRole: NormalizedRoleVisibility = { roleName: 'editor' }

      expect(isRoleMatch(adminRole, { role: 'admin' })).toBe(true)
      expect(isRoleMatch(adminRole, { role: 'superadmin' })).toBe(true)
      expect(isRoleMatch(adminRole, { role: 'editor' })).toBe(false)

      expect(isRoleMatch(editorRole, { role: 'editor' })).toBe(true)
      expect(isRoleMatch(editorRole, { role: 'content_manager' })).toBe(true)
      expect(isRoleMatch(editorRole, { role: 'admin' })).toBe(false)
    })

    it('matches custom roles by direct role property and roles array', () => {
      const supportRole: NormalizedRoleVisibility = { roleName: 'support_agent' }

      // Direct single role (snake_case)
      expect(isRoleMatch(supportRole, { role: 'support_agent' })).toBe(true)
      // Different casing/separator
      expect(isRoleMatch(supportRole, { role: 'support-agent' })).toBe(true)
      expect(isRoleMatch(supportRole, { role: 'supportAgent' })).toBe(true)

      // In roles array
      expect(isRoleMatch(supportRole, { roles: ['moderator', 'support_agent'] })).toBe(true)
      expect(isRoleMatch(supportRole, { roles: ['customer', 'guest'] })).toBe(false)
    })

    it('supports custom match predicate callback on role definition', () => {
      const vipRole: NormalizedRoleVisibility = {
        roleName: 'vip_support',
        match: (user) => user?.department === 'support' && user?.tier === 'vip',
      }

      expect(isRoleMatch(vipRole, { department: 'support', tier: 'vip' })).toBe(true)
      expect(isRoleMatch(vipRole, { department: 'support', tier: 'standard' })).toBe(false)
      expect(isRoleMatch(vipRole, { role: 'vip_support' })).toBe(false) // predicate overrides
    })
  })

  describe('extractRoleVisibilityConfig', () => {
    it('extracts role visibility configurations from various developer option shapes', () => {
      const options = {
        hideCollectionsByRole: {
          admin: ['social-shares'],
          editor: ['users', 'orders'],
        },
        hideGlobalsByRole: {
          editor: ['payment-settings'],
        },
        admin: {
          roles: {
            support_agent: {
              hideCollections: ['products'],
            },
          },
        },
      }

      const extracted = extractRoleVisibilityConfig(options)
      expect(extracted.hideCollectionsByRole?.admin).toEqual(['social-shares'])
      expect(extracted.hideCollectionsByRole?.editor).toEqual(['users', 'orders'])
      expect(extracted.hideGlobalsByRole?.editor).toEqual(['payment-settings'])
      expect(extracted.roles?.support_agent).toBeDefined()
    })

    it('supports aliases hideCollectionsForRole and hideCollectionsFor', () => {
      const options = {
        hideCollectionsForRole: {
          editor: ['users'],
        },
        hideCollectionsFor: {
          moderator: ['faqs'],
        },
      }

      const extracted = extractRoleVisibilityConfig(options)
      expect(extracted.hideCollectionsByRole?.editor).toEqual(['users'])
      expect(extracted.hideCollectionsByRole?.moderator).toEqual(['faqs'])
    })
  })

  describe('createRoleVisibilityEvaluator', () => {
    it('evaluates hideCollections per role accurately', () => {
      const normalized = normalizeRoleVisibilityConfig({
        roles: {
          admin: { hideCollections: ['social-shares'] },
          editor: { hideCollections: ['users', 'orders', 'shipping-zones'] },
          support_agent: { hideCollections: ['payments', 'transactions'] },
        },
      })

      const evaluator = createRoleVisibilityEvaluator(normalized)

      const adminUser = { role: 'admin' }
      const editorUser = { role: 'editor' }
      const supportUser = { role: 'support_agent' }

      // Admin checks
      expect(evaluator('social-shares', adminUser, 'collection')).toBe(true)
      expect(evaluator('users', adminUser, 'collection')).toBe(false)
      expect(evaluator('orders', adminUser, 'collection')).toBe(false)

      // Editor checks
      expect(evaluator('social-shares', editorUser, 'collection')).toBe(false)
      expect(evaluator('users', editorUser, 'collection')).toBe(true)
      expect(evaluator('orders', editorUser, 'collection')).toBe(true)
      expect(evaluator('posts', editorUser, 'collection')).toBe(false)

      // Support checks
      expect(evaluator('payments', supportUser, 'collection')).toBe(true)
      expect(evaluator('transactions', supportUser, 'collection')).toBe(true)
      expect(evaluator('posts', supportUser, 'collection')).toBe(false)
    })

    it('supports showCollections (allowlist) hiding unlisted collections', () => {
      const normalized = normalizeRoleVisibilityConfig({
        roles: {
          blogger: {
            showCollections: ['posts', 'post-media', 'faqs'],
          },
        },
      })

      const evaluator = createRoleVisibilityEvaluator(normalized)
      const bloggerUser = { role: 'blogger' }

      // In allowlist: visible (not hidden)
      expect(evaluator('posts', bloggerUser, 'collection')).toBe(false)
      expect(evaluator('post-media', bloggerUser, 'collection')).toBe(false)
      expect(evaluator('faqs', bloggerUser, 'collection')).toBe(false)

      // Not in allowlist: hidden
      expect(evaluator('orders', bloggerUser, 'collection')).toBe(true)
      expect(evaluator('users', bloggerUser, 'collection')).toBe(true)
      expect(evaluator('products', bloggerUser, 'collection')).toBe(true)
    })

    it('evaluates hideGlobals and showGlobals per role', () => {
      const normalized = normalizeRoleVisibilityConfig({
        roles: {
          editor: {
            hideGlobals: ['payment-settings', 'analytics'],
          },
        },
      })

      const evaluator = createRoleVisibilityEvaluator(normalized)

      expect(evaluator('payment-settings', { role: 'editor' }, 'global')).toBe(true)
      expect(evaluator('analytics', { role: 'editor' }, 'global')).toBe(true)
      expect(evaluator('header', { role: 'editor' }, 'global')).toBe(false)

      expect(evaluator('payment-settings', { role: 'admin' }, 'global')).toBe(false)
    })
  })

  describe('applyAdminVisibilityToCollections', () => {
    const mockCollections: CollectionConfig[] = [
      { slug: 'posts', fields: [] },
      { slug: 'users', fields: [] },
      { slug: 'orders', fields: [] },
      { slug: 'social-shares', fields: [] },
      { slug: 'secret-audit', fields: [] },
    ]

    it('statically hides collections that are globally disabled/hidden', () => {
      const globalHideChecker = createHideChecker(['secret-audit'])
      const roleConfig = normalizeRoleVisibilityConfig({
        roles: {
          editor: { hideCollections: ['orders'] },
        },
      })
      const roleEvaluator = createRoleVisibilityEvaluator(roleConfig)

      const result = applyAdminVisibilityToCollections(
        mockCollections,
        globalHideChecker,
        () => false,
        undefined,
        roleEvaluator,
      )

      const secretAudit = result.find((c) => c.slug === 'secret-audit')
      expect(secretAudit?.admin?.hidden).toBe(true) // Statically true!
    })

    it('sets dynamic hidden function for collections with role-specific rules', () => {
      const globalHideChecker = createHideChecker()
      const roleConfig = normalizeRoleVisibilityConfig({
        hideCollectionsByRole: {
          admin: ['social-shares'],
          editor: ['users', 'orders'],
          support_agent: ['users'],
        },
      })
      const roleEvaluator = createRoleVisibilityEvaluator(roleConfig)

      const result = applyAdminVisibilityToCollections(
        mockCollections,
        globalHideChecker,
        () => false,
        undefined,
        roleEvaluator,
      )

      const usersCol = result.find((c) => c.slug === 'users')
      const ordersCol = result.find((c) => c.slug === 'orders')
      const socialCol = result.find((c) => c.slug === 'social-shares')
      const postsCol = result.find((c) => c.slug === 'posts')

      expect(typeof usersCol?.admin?.hidden).toBe('function')
      expect(typeof ordersCol?.admin?.hidden).toBe('function')
      expect(typeof socialCol?.admin?.hidden).toBe('function')

      // Evaluate admin user
      const adminArgs = { user: { role: 'admin' } }
      expect((usersCol?.admin?.hidden as any)(adminArgs)).toBe(false)
      expect((ordersCol?.admin?.hidden as any)(adminArgs)).toBe(false)
      expect((socialCol?.admin?.hidden as any)(adminArgs)).toBe(true) // Hidden for admin!
      expect((postsCol?.admin?.hidden as any)(adminArgs)).toBe(false)

      // Evaluate editor user
      const editorArgs = { user: { role: 'editor' } }
      expect((usersCol?.admin?.hidden as any)(editorArgs)).toBe(true) // Hidden for editor!
      expect((ordersCol?.admin?.hidden as any)(editorArgs)).toBe(true) // Hidden for editor!
      expect((socialCol?.admin?.hidden as any)(editorArgs)).toBe(false)
      expect((postsCol?.admin?.hidden as any)(editorArgs)).toBe(false)

      // Evaluate custom role user: support_agent
      const supportArgs = { user: { role: 'support_agent' } }
      expect((usersCol?.admin?.hidden as any)(supportArgs)).toBe(true) // Hidden for support!
      expect((ordersCol?.admin?.hidden as any)(supportArgs)).toBe(false) // Orders visible for support
      expect((socialCol?.admin?.hidden as any)(supportArgs)).toBe(false)

      // Evaluate unauthenticated/null user
      expect((usersCol?.admin?.hidden as any)({ user: null })).toBe(false)
    })

    it('preserves pre-existing custom hidden function on collection', () => {
      let customChecked = false
      const customCol: CollectionConfig = {
        slug: 'custom-view',
        fields: [],
        admin: {
          hidden: (args: any) => {
            customChecked = true
            return args.user?.hideCustom === true
          },
        },
      }

      const roleConfig = normalizeRoleVisibilityConfig({
        hideCollectionsByRole: {
          editor: ['orders'],
        },
      })
      const roleEvaluator = createRoleVisibilityEvaluator(roleConfig)

      const result = applyAdminVisibilityToCollections(
        [customCol],
        () => false,
        () => false,
        undefined,
        roleEvaluator,
      )

      const hiddenFn = result[0]?.admin?.hidden as any
      expect(typeof hiddenFn).toBe('function')

      // Existing custom check should return true when hideCustom is true
      const res = hiddenFn({ user: { role: 'admin', hideCustom: true } })
      expect(customChecked).toBe(true)
      expect(res).toBe(true)
    })

    it('guarantees database collection safety: never removes collections from config', () => {
      const globalHideChecker = createHideChecker(['posts', 'users'])
      const roleConfig = normalizeRoleVisibilityConfig({
        hideCollectionsByRole: {
          editor: ['orders', 'social-shares'],
        },
      })
      const roleEvaluator = createRoleVisibilityEvaluator(roleConfig)

      const result = applyAdminVisibilityToCollections(
        mockCollections,
        globalHideChecker,
        () => false,
        undefined,
        roleEvaluator,
      )

      // Result MUST still contain all 5 collections in config — never delete!
      expect(result.length).toBe(mockCollections.length)
      expect(result.map((c) => c.slug)).toEqual(mockCollections.map((c) => c.slug))
    })
  })

  describe('applyAdminVisibilityToGlobals', () => {
    const mockGlobals: GlobalConfig[] = [
      { slug: 'header', fields: [] },
      { slug: 'footer', fields: [] },
      { slug: 'payment-settings', fields: [] },
      { slug: 'analytics', fields: [] },
    ]

    it('dynamically hides globals per role', () => {
      const roleConfig = normalizeRoleVisibilityConfig({
        hideGlobalsByRole: {
          editor: ['payment-settings', 'analytics'],
        },
      })
      const roleEvaluator = createRoleVisibilityEvaluator(roleConfig)

      const result = applyAdminVisibilityToGlobals(
        mockGlobals,
        () => false,
        roleEvaluator,
      )

      const paymentGlobal = result.find((g) => g.slug === 'payment-settings')
      const headerGlobal = result.find((g) => g.slug === 'header')

      expect(typeof paymentGlobal?.admin?.hidden).toBe('function')

      // Editor cannot see payment-settings
      expect((paymentGlobal?.admin?.hidden as any)({ user: { role: 'editor' } })).toBe(true)
      // Editor can see header
      expect((headerGlobal?.admin?.hidden as any)({ user: { role: 'editor' } })).toBe(false)
      // Admin can see payment-settings
      expect((paymentGlobal?.admin?.hidden as any)({ user: { role: 'admin' } })).toBe(false)
    })
  })
})
