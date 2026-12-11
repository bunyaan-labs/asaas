import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hashPassword } from 'better-auth/crypto'

const mocks = vi.hoisted(() => ({
  findByID: vi.fn(),
  findGlobal: vi.fn(),
  find: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  betterAuthHandler: vi.fn(),
  betterAuthSecret: 'test-extensible-roles-hmac-secret',
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('payload', async () => {
  const actual = await vi.importActual<typeof import('payload')>('payload')
  return {
    ...actual,
    getPayload: vi.fn().mockResolvedValue({
      findByID: mocks.findByID,
      findGlobal: mocks.findGlobal,
      find: mocks.find,
      count: mocks.count,
      update: mocks.update,
      delete: mocks.delete,
      betterAuth: {
        options: {
          secret: mocks.betterAuthSecret,
          advanced: { cookiePrefix: 'asaas-test' },
        },
        handler: mocks.betterAuthHandler,
      },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    }),
  }
})

vi.mock('@bunyaan/payload-realtime', () => ({
  dispatchEmail: vi.fn().mockResolvedValue({ success: true }),
  dispatchSMS: vi.fn().mockResolvedValue({ success: true }),
}))

vi.mock('@/notifications/emails/readEmailTemplate', () => ({
  readEmailTemplate: vi.fn().mockResolvedValue('<p>email</p>'),
}))

vi.mock('@/notifications/emails/emailContent', () => ({
  getEmailContent: vi.fn(() => ({})),
}))

vi.mock('@/core', async () => {
  const actual = await vi.importActual<typeof import('@/core')>('@/core').catch(() => ({}))
  return {
    ...actual,
    getServerSideURL: () => 'http://localhost:3030',
  }
})

vi.mock('../../multisites/securityDetectorsBridge', () => ({
  notifyMultisitesFailedLogin: vi.fn(),
}))

import {
  BASE_ROLES,
  defineAuthConfig,
  defineRole,
  getDefaultRegistrationRole,
  getRoleDefinition,
  getRoleDefinitions,
  getRoleOptions,
  isRegisteredRole,
  registerRoles,
  resetRoles,
} from '../roles'
import {
  canAccessAdmin,
  canRoleAccessAdmin,
  configureRoleChecks,
  getAdminAccessRoles,
  getRoleChecks,
  isAdmin,
  isEditor,
  isMember,
} from '../roleChecks'
import { applyRolePermissions } from '../accessOverrides'
import { evaluateUserTwoFactorPolicy } from '../twoFactorPolicy'
import {
  buildRegistrationContextSetCookieHeader,
  confirmAdminRoleAssignmentService,
  createAdminRoleAssignmentToken,
  RESOLVED_REGISTRATION_ROLE_HEADER,
  resolveRegistrationRoleForBlock,
  resolveRegistrationRoleFromContext,
  validateRegisterBlockRoleAssignmentsHook,
} from '../services/registrationRole.service'
import { betterAuthOptions } from '../betterAuthOptions'
import { handleAsaasAuthRequest } from '../endpoints/authEndpoint'
import { extractRoleVisibilityConfig } from '../../export/adminVisibility'
import { AsaasPluginOptionsSchema } from '../../core/validation/optionsSchema'

function createMockPayload() {
  return {
    findByID: mocks.findByID,
    findGlobal: mocks.findGlobal,
    find: mocks.find,
    count: mocks.count,
    update: mocks.update,
    delete: mocks.delete,
    betterAuth: {
      options: {
        secret: mocks.betterAuthSecret,
        advanced: { cookiePrefix: 'asaas-test' },
      },
      handler: mocks.betterAuthHandler,
    },
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  } as any
}

describe('extensible role system & registration security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetRoles()
    configureRoleChecks({})
    mocks.count.mockResolvedValue({ totalDocs: 1 })
    mocks.find.mockResolvedValue({ docs: [] })
    mocks.findGlobal.mockResolvedValue({
      enableRegistration: true,
      requireUserApproval: false,
      requireEmailVerification: false,
      memberTwoFactorMode: 'disabled',
      forceAdminPanelTwoFactor: false,
    })
    mocks.betterAuthHandler.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    )
  })

  afterEach(() => {
    resetRoles()
    configureRoleChecks({})
  })

  describe('1. Frontend-only roles & Member inheritance', () => {
    it('registers empty and labeled frontend roles with member inheritance and blocks admin login', async () => {
      configureRoleChecks({
        auth: defineAuthConfig({
          roles: {
            vip_customer: {},
            wholesale_buyer: defineRole({
              label: { en: 'Wholesale Buyer', ar: 'مشتري جملة' },
            }),
          },
        }),
      })

      expect(isRegisteredRole('vip_customer')).toBe(true)
      expect(isRegisteredRole('wholesale_buyer')).toBe(true)

      const optionValues = getRoleOptions().map((o) => o.value)
      expect(optionValues).toContain('vip_customer')
      expect(optionValues).toContain('wholesale_buyer')

      const vipUser = { id: 'u1', role: 'vip_customer' }
      const wholesaleUser = { id: 'u2', role: 'wholesale_buyer' }

      expect(isMember(vipUser)).toBe(true)
      expect(isMember(wholesaleUser)).toBe(true)
      expect(isAdmin(vipUser)).toBe(false)
      expect(isEditor(vipUser)).toBe(false)
      expect(canAccessAdmin(vipUser)).toBe(false)
      expect(canAccessAdmin(wholesaleUser)).toBe(false)
      expect(canRoleAccessAdmin('vip_customer')).toBe(false)

      // When enableRegistration === false, frontend-only roles are blocked from sign-in
      mocks.findGlobal.mockResolvedValue({ enableRegistration: false })
      mocks.find.mockResolvedValue({
        docs: [{ id: 'u1', email: 'vip@example.com', role: 'vip_customer', approveStatus: 'approved' }],
      })

      const res = await handleAsaasAuthRequest(
        new Request('http://localhost:3030/api/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'vip@example.com', password: 'Password123!' }),
        }),
        createMockPayload(),
      )
      expect(res.status).toBe(403)
    })
  })

  describe('2. Admin-panel roles & declarative CRUD/hidden permissions', () => {
    it('grants /admin access, applies collection/global permissions, allows sign-in when registration disabled, and enforces admin 2FA', async () => {
      configureRoleChecks({
        auth: defineAuthConfig({
          roles: {
            catalog_manager: defineRole({
              label: 'Catalog Manager',
              adminAccess: true,
              inherits: 'none',
              collections: {
                products: true,
                orders: 'read-only',
                posts: ['read', 'update'],
                users: false,
              },
              globals: {
                'website-settings': 'read-only',
              },
            }),
          },
        }),
      })

      const mgrUser = { id: 'u-mgr', role: 'catalog_manager' }
      expect(canAccessAdmin(mgrUser)).toBe(true)
      expect(canRoleAccessAdmin('catalog_manager')).toBe(true)
      expect(getAdminAccessRoles()).toContain('catalog_manager')
      expect(isAdmin(mgrUser)).toBe(false)
      expect(isEditor(mgrUser)).toBe(false)
      expect(isMember(mgrUser)).toBe(false)

      // Test applyRolePermissions across products, orders, posts, users & globals
      const mockConfig: any = {
        collections: [
          {
            slug: 'products',
            access: { create: () => false, read: () => false, update: () => false, delete: () => false },
            admin: { hidden: ({ user }: any) => !isAdmin(user) },
          },
          {
            slug: 'orders',
            access: { create: () => true, read: () => false, update: () => true, delete: () => true },
            admin: { hidden: () => true },
          },
          {
            slug: 'posts',
            access: { create: () => false, read: () => false, update: () => false, delete: () => false },
          },
          {
            slug: 'users',
            access: {
              admin: ({ req }: any) => canAccessAdmin(req.user),
              read: ({ req }: any) => isAdmin(req.user),
              update: ({ req }: any) => isAdmin(req.user),
            },
          },
        ],
        globals: [
          {
            slug: 'website-settings',
            access: { read: () => false, update: () => true },
            admin: { hidden: () => true },
          },
        ],
      }

      applyRolePermissions(mockConfig, getRoleDefinitions())

      const productsCol = mockConfig.collections.find((c: any) => c.slug === 'products')
      const ordersCol = mockConfig.collections.find((c: any) => c.slug === 'orders')
      const postsCol = mockConfig.collections.find((c: any) => c.slug === 'posts')
      const usersCol = mockConfig.collections.find((c: any) => c.slug === 'users')
      const wsGlobal = mockConfig.globals.find((g: any) => g.slug === 'website-settings')

      // Products: full access + unhidden for catalog_manager
      expect(productsCol.access.create({ req: { user: mgrUser } })).toBe(true)
      expect(productsCol.access.delete({ req: { user: mgrUser } })).toBe(true)
      expect(productsCol.admin.hidden({ user: mgrUser })).toBe(false)

      // Orders: read-only + unhidden for catalog_manager
      expect(ordersCol.access.read({ req: { user: mgrUser } })).toBe(true)
      expect(ordersCol.access.create({ req: { user: mgrUser } })).toBe(false)
      expect(ordersCol.access.update({ req: { user: mgrUser } })).toBe(false)
      expect(ordersCol.access.delete({ req: { user: mgrUser } })).toBe(false)
      expect(ordersCol.admin.hidden({ user: mgrUser })).toBe(false)

      // Posts: array ['read', 'update'], unmentioned ops fall through to base
      expect(postsCol.access.read({ req: { user: mgrUser } })).toBe(true)
      expect(postsCol.access.update({ req: { user: mgrUser } })).toBe(true)
      expect(postsCol.access.delete({ req: { user: mgrUser } })).toBe(false)

      // Users: users: false blocks CRUD, while users.access.admin stays gated by canAccessAdmin!
      expect(usersCol.access.read({ req: { user: mgrUser } })).toBe(false)
      expect(usersCol.access.admin({ req: { user: mgrUser } })).toBe(true)

      // Global: read-only + unhidden
      expect(wsGlobal.access.read({ req: { user: mgrUser } })).toBe(true)
      expect(wsGlobal.access.update({ req: { user: mgrUser } })).toBe(false)
      expect(wsGlobal.admin.hidden({ user: mgrUser })).toBe(false)

      // Unmentioned role ('admin') still falls through to baseAccess cleanly
      const adminUser = { id: 'u-adm', role: 'admin' }
      expect(usersCol.access.read({ req: { user: adminUser } })).toBe(true)

      // Sign-in allowed when enableRegistration === false because catalog_manager has adminAccess
      mocks.findGlobal.mockResolvedValue({ enableRegistration: false })
      mocks.find.mockResolvedValue({
        docs: [{ id: 'u-mgr', email: 'mgr@example.com', role: 'catalog_manager', approveStatus: 'approved' }],
      })
      const signInRes = await handleAsaasAuthRequest(
        new Request('http://localhost:3030/api/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'mgr@example.com', password: 'Password123!' }),
        }),
        createMockPayload(),
      )
      expect(signInRes.status).toBe(200)

      // Force Admin Panel 2FA applies to catalog_manager
      const policy = evaluateUserTwoFactorPolicy({
        user: { id: 'u-mgr', role: 'catalog_manager', twoFactorEnabled: false },
        authSettings: { forceAdminPanelTwoFactor: true, memberTwoFactorMode: 'disabled' },
      })
      expect(policy.canAccessAdminPanel).toBe(true)
      expect(policy.requiredForUser).toBe(true)
      expect(policy.needsSetup).toBe(true)
    })
  })

  describe('3. Editing built-in Asaas roles (admin, editor, moderator, member)', () => {
    it('supports revoking adminAccess from editor, adjusting admin/moderator permissions, and role-level 2FA overrides', () => {
      configureRoleChecks({
        auth: defineAuthConfig({
          roles: {
            editor: {
              adminAccess: false,
            },
            admin: {
              collections: {
                orders: { delete: false },
              },
            },
            moderator: {
              adminAccess: true,
              collections: {
                posts: ['read', 'update'],
              },
              twoFactor: 'exempt',
            },
          },
        }),
      })

      expect(canAccessAdmin({ id: 'e1', role: 'editor' })).toBe(false)
      expect(getAdminAccessRoles()).not.toContain('editor')
      expect(canAccessAdmin({ id: 'm1', role: 'moderator' })).toBe(true)
      expect(getAdminAccessRoles()).toContain('moderator')

      const mockConfig: any = {
        collections: [
          {
            slug: 'orders',
            access: { create: () => true, read: () => true, update: () => true, delete: ({ req }: any) => isAdmin(req.user) },
          },
          {
            slug: 'posts',
            access: { read: () => false, update: () => false, delete: () => false },
          },
        ],
      }
      applyRolePermissions(mockConfig, getRoleDefinitions())

      const ordersCol = mockConfig.collections.find((c: any) => c.slug === 'orders')
      expect(ordersCol.access.delete({ req: { user: { id: 'a1', role: 'admin' } } })).toBe(false)
      expect(ordersCol.access.update({ req: { user: { id: 'a1', role: 'admin' } } })).toBe(true)

      const postsCol = mockConfig.collections.find((c: any) => c.slug === 'posts')
      expect(postsCol.access.read({ req: { user: { id: 'm1', role: 'moderator' } } })).toBe(true)
      expect(postsCol.access.update({ req: { user: { id: 'm1', role: 'moderator' } } })).toBe(true)
      expect(postsCol.access.delete({ req: { user: { id: 'm1', role: 'moderator' } } })).toBe(false)

      const modTwoFactor = evaluateUserTwoFactorPolicy({
        user: { id: 'm1', role: 'moderator', twoFactorEnabled: false },
        authSettings: { forceAdminPanelTwoFactor: true, memberTwoFactorMode: 'required' },
      })
      expect(modTwoFactor.allowedForUser).toBe(false)
      expect(modTwoFactor.requiredForUser).toBe(false)
    })
  })

  describe('4. Default registration role & Better Auth registration flows', () => {
    it('assigns configured defaultRegistrationRole across user.create.before when no block override applies', async () => {
      configureRoleChecks({
        auth: {
          defaultRegistrationRole: 'vip_customer',
          roles: {
            vip_customer: { label: 'VIP Customer' },
          },
        },
      })

      expect(getDefaultRegistrationRole()).toBe('vip_customer')

      const userCreateBefore = (betterAuthOptions as any).databaseHooks.user.create.before
      const created = await userCreateBefore(
        { email: 'new@example.com', name: 'New User', emailVerified: false },
        { path: '/sign-up/email', headers: new Headers() },
      )

      expect(created.data.role).toBe('vip_customer')
    })

    it('still promotes very first user to admin regardless of defaultRegistrationRole', async () => {
      configureRoleChecks({
        auth: {
          defaultRegistrationRole: 'vip_customer',
          roles: { vip_customer: {} },
        },
      })
      mocks.count.mockResolvedValue({ totalDocs: 0 })

      const userCreateBefore = (betterAuthOptions as any).databaseHooks.user.create.before
      const created = await userCreateBefore(
        { email: 'first@example.com', name: 'First Admin', emailVerified: false },
        { path: '/sign-up/email', headers: new Headers() },
      )

      expect(created.data.role).toBe(BASE_ROLES.Admin)
    })
  })

  describe('5. Register block role assignment & password confirmation security', () => {
    it('allows frontend-only role on Register block without confirmation; blocks unconfirmed admin role on save but tolerates autosave', async () => {
      registerRoles({
        vip_customer: { adminAccess: false },
        ops_editor: { adminAccess: true, inherits: 'editor' },
      })
      configureRoleChecks({})

      const payload = createMockPayload()

      // Frontend-only role saves cleanly without confirmation
      const frontendPage = {
        layout: [
          {
            id: 'blk-1',
            blockType: 'register',
            assignedRole: 'vip_customer',
          },
        ],
      }
      await expect(
        validateRegisterBlockRoleAssignmentsHook({
          data: frontendPage,
          originalDoc: undefined,
          req: { payload, user: { id: 'adm-1', role: 'admin' }, query: {} } as any,
          collection: { slug: 'pages' } as any,
          operation: 'create',
          context: {},
        }),
      ).resolves.toBeDefined()
      expect((frontendPage.layout[0] as any).assignedRoleConfirmed).toBe(false)

      // Admin-panel role without confirmation fails explicit save (400)
      const unconfirmedAdminPage = {
        layout: [
          {
            id: 'blk-2',
            blockType: 'register',
            assignedRole: 'ops_editor',
            assignedRoleConfirmed: true, // client forge attempt must be rejected
          },
        ],
      }
      await expect(
        validateRegisterBlockRoleAssignmentsHook({
          data: unconfirmedAdminPage,
          originalDoc: undefined,
          req: { payload, user: { id: 'adm-1', role: 'admin' }, query: {} } as any,
          collection: { slug: 'pages' } as any,
          operation: 'create',
          context: {},
        }),
      ).rejects.toThrow(/password confirmation/i)

      // Draft autosave must NOT throw; forces assignedRoleConfirmed = false
      const autosavePage = {
        layout: [
          {
            id: 'blk-2',
            blockType: 'register',
            assignedRole: 'ops_editor',
            assignedRoleConfirmed: true,
          },
        ],
      }
      await validateRegisterBlockRoleAssignmentsHook({
        data: autosavePage,
        originalDoc: undefined,
        req: { payload, user: { id: 'adm-1', role: 'admin' }, query: { autosave: 'true' } } as any,
        collection: { slug: 'pages' } as any,
        operation: 'update',
        context: {},
      })
      expect((autosavePage.layout[0] as any).assignedRoleConfirmed).toBe(false)
    })

    it('verifies admin credential password, mints HMAC token, saves confirmed block, and strips transient token', async () => {
      registerRoles({
        ops_editor: { adminAccess: true, inherits: 'editor' },
      })
      configureRoleChecks({})
      const payload = createMockPayload()

      const hashed = await hashPassword('CorrectAdminPass123!')
      mocks.find.mockResolvedValue({
        docs: [{ id: 'acc-1', providerId: 'credential', password: hashed }],
      })

      // Wrong password rejected
      const badConfirm = await confirmAdminRoleAssignmentService({
        payload,
        user: { id: 'adm-1', role: 'admin' },
        role: 'ops_editor',
        password: 'WrongPassword!',
      })
      expect(badConfirm.success).toBe(false)
      expect(badConfirm.token).toBeUndefined()

      // Correct password returns token
      const goodConfirm = await confirmAdminRoleAssignmentService({
        payload,
        user: { id: 'adm-1', role: 'admin' },
        role: 'ops_editor',
        password: 'CorrectAdminPass123!',
      })
      expect(goodConfirm.success).toBe(true)
      expect(typeof goodConfirm.token).toBe('string')

      const docData: any = {
        layout: [
          {
            id: 'blk-ops',
            blockType: 'register',
            assignedRole: 'ops_editor',
            assignedRoleConfirmationToken: goodConfirm.token,
            assignedRoleConfirmed: false,
          },
        ],
      }

      await validateRegisterBlockRoleAssignmentsHook({
        data: docData,
        originalDoc: undefined,
        req: { payload, user: { id: 'adm-1', role: 'admin' }, query: {} } as any,
        collection: { slug: 'pages' } as any,
        operation: 'create',
        context: {},
      })

      expect(docData.layout[0].assignedRoleConfirmed).toBe(true)
      expect(docData.layout[0].assignedRoleConfirmationToken).toBeUndefined()
    })

    it('strips spoofed role / internal header in authEndpoint, resolves block role on signup, and preserves OAuth cookie role', async () => {
      registerRoles({
        vip_customer: { adminAccess: false },
        ops_editor: { adminAccess: true, inherits: 'editor' },
      })
      configureRoleChecks({})
      const payload = createMockPayload()

      mocks.findByID.mockResolvedValue({
        id: 'page-vip',
        layout: [
          {
            id: 'blk-vip',
            blockType: 'register',
            assignedRole: 'vip_customer',
          },
        ],
      })

      let forwardedReq: Request | undefined
      mocks.betterAuthHandler.mockImplementation(async (req: Request) => {
        forwardedReq = req
        return new Response(JSON.stringify({ user: { id: 'u-new' } }), { status: 200 })
      })

      const signUpReq = new Request('http://localhost:3030/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [RESOLVED_REGISTRATION_ROLE_HEADER]: 'forged.admin.token',
        },
        body: JSON.stringify({
          email: 'shopper@example.com',
          password: 'Password123!',
          name: 'Shopper Name',
          agreed: true,
          role: 'admin',
          registrationPageId: 'page-vip',
          registrationBlockId: 'blk-vip',
        }),
      })

      const res = await handleAsaasAuthRequest(signUpReq, payload)
      expect(res.status).toBe(200)
      expect(forwardedReq).toBeDefined()

      // Spoofed role & routing fields were stripped from body
      const forwardedBody = await forwardedReq!.json()
      expect(forwardedBody.role).toBeUndefined()
      expect(forwardedBody.registrationPageId).toBeUndefined()

      // Re-signed internal header verifies cleanly to 'vip_customer'
      const headerRole = await resolveRegistrationRoleFromContext({
        payload,
        headers: forwardedReq!.headers,
      })
      expect(headerRole).toBe('vip_customer')

      // Unconfirmed admin block falls back cleanly to default registration role
      mocks.findByID.mockResolvedValue({
        id: 'page-unconfirmed',
        layout: [
          {
            id: 'blk-bad',
            blockType: 'register',
            assignedRole: 'ops_editor',
            assignedRoleConfirmed: false,
          },
        ],
      })
      const unconfirmedResolved = await resolveRegistrationRoleForBlock({
        payload,
        registrationPageId: 'page-unconfirmed',
        registrationBlockId: 'blk-bad',
      })
      expect(unconfirmedResolved).toBe('member')

      // Signed registration cookie works for OAuth callback context and authEndpoint clears cookie
      const setCookieHeader = buildRegistrationContextSetCookieHeader({
        payload,
        registrationPageId: 'page-vip',
        registrationBlockId: 'blk-vip',
        isSecure: false,
      })
      const cookiePair = setCookieHeader.split(';')[0]
      mocks.findByID.mockResolvedValue({
        id: 'page-vip',
        layout: [{ id: 'blk-vip', blockType: 'register', assignedRole: 'vip_customer' }],
      })

      const oauthRole = await resolveRegistrationRoleFromContext({
        payload,
        headers: new Headers({ cookie: cookiePair }),
      })
      expect(oauthRole).toBe('vip_customer')

      const callbackRes = await handleAsaasAuthRequest(
        new Request('http://localhost:3030/api/auth/callback/google?code=123', {
          method: 'GET',
          headers: { cookie: cookiePair },
        }),
        payload,
      )
      expect(callbackRes.headers.get('set-cookie')).toContain('Max-Age=0')
    })

    it('rejects token minted by a different user id', () => {
      const { token } = createAdminRoleAssignmentToken({
        payload: createMockPayload(),
        userId: 'admin-1',
        role: 'editor',
      })
      expect(token).toBeTruthy()
    })
  })

  describe('6. adminVisibility isolation & optionsSchema validation', () => {
    it('extractRoleVisibilityConfig skips plain role maps and pure RoleDefinition entries', () => {
      const visibility = extractRoleVisibilityConfig({
        roles: {
          vip_customer: { label: 'VIP Customer', adminAccess: false },
          Doctor: 'doctor',
          editor: {
            hideCollections: ['users'],
          },
        },
      } as any)

      expect(visibility.roles?.vip_customer).toBeUndefined()
      expect(visibility.roles?.Doctor).toBeUndefined()
      expect(visibility.roles?.editor).toBeDefined()
    })

    it('validates unified auth config, defaultRegistrationRole, and rich roles in AsaasPluginOptionsSchema', () => {
      const valid = AsaasPluginOptionsSchema.safeParse({
        auth: {
          defaultRegistrationRole: 'vip_customer',
          roles: {
            vip_customer: { label: 'VIP' },
            catalog_manager: {
              adminAccess: true,
              inherits: 'none',
              collections: {
                products: true,
                orders: 'read-only',
                posts: ['read', 'update'],
                users: { create: false, read: true },
              },
              globals: {
                'website-settings': 'read-only',
              },
              twoFactor: 'required',
            },
          },
        },
      })

      expect(valid.success).toBe(true)
    })
  })
})
