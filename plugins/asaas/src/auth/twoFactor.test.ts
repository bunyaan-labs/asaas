import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  findByID: vi.fn(),
  findGlobal: vi.fn(),
  find: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  update: vi.fn(),
  updateGlobal: vi.fn(),
  enable: vi.fn(),
  verifyTotp: vi.fn(),
  verifyBackupCode: vi.fn(),
  disable: vi.fn(),
  generateBackupCodes: vi.fn(),
  signOut: vi.fn(),
  getSessionFromCtx: vi.fn(),
  deleteSessionCookie: vi.fn(),
  themeMode: 'light' as 'light' | 'dark',
  locale: 'en' as 'en' | 'ar',
  dir: 'ltr' as 'ltr' | 'rtl',
  editModeActive: false,
  sessionUser: null as Record<string, any> | null,
  requestHeaders: new Headers(),
  payloadAuth: vi.fn().mockResolvedValue({ user: null }),
  appSettingsCache: vi.fn().mockResolvedValue({
    loginSlug: 'login',
    registerSlug: 'register',
    twoFactorSlug: 'two-factor',
    twoFactorSetupSlug: 'two-factor/setup',
  }),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn().mockResolvedValue({
    findByID: mocks.findByID,
    findGlobal: mocks.findGlobal,
    find: mocks.find,
    create: mocks.create,
    delete: mocks.delete,
    update: mocks.update,
    updateGlobal: mocks.updateGlobal,
    auth: mocks.payloadAuth,
  }),
}))

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => mocks.requestHeaders),
}))

vi.mock('@/essentials/actions/getAppSettings', () => ({
  appSettingsCache: mocks.appSettingsCache,
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('better-auth/api', () => ({
  APIError: class MockAPIError extends Error {
    status: string
    body: { code?: string; message?: string }
    constructor(status: string, body: { code?: string; message?: string }) {
      super(body?.message || status)
      this.status = status
      this.body = body
    }
    static from(status: string, body: { code?: string; message?: string }) {
      return new MockAPIError(status, body)
    }
  },
  createAuthMiddleware: (fn: any) => fn,
  getSessionFromCtx: mocks.getSessionFromCtx,
}))

vi.mock('better-auth/cookies', () => ({
  deleteSessionCookie: mocks.deleteSessionCookie,
}))

vi.mock('better-auth/crypto', async () => {
  const crypto = await import('node:crypto')
  return {
    generateRandomString: () => 'mock-2fa-token-1234567890',
    makeSignature: async (value: string, secret: string) =>
      crypto.createHmac('sha256', secret).update(value).digest('base64'),
  }
})

vi.mock('@delmaredigital/payload-better-auth', () => ({
  betterAuthStrategy: () => ({}),
  createBetterAuthClient: () => ({}),
}))

vi.mock('@delmaredigital/payload-better-auth/client', () => ({
  twoFactorClient: vi.fn(() => ({ id: 'two-factor-client' })),
}))

vi.mock('@bunyaan/payload-categorization', () => ({
  categoryField: () => ({ name: 'categories', type: 'text' }),
}))

vi.mock('@bunyaan/payload-frontend-editor', () => ({
  editableImageField: ({ overrides }: any = {}) => ({
    name: overrides?.name || 'image',
    type: 'group',
    label: overrides?.label,
    admin: overrides?.admin,
    fields: [],
  }),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({
    canEdit: mocks.editModeActive,
    editModeActive: mocks.editModeActive,
    isEditModeActive: mocks.editModeActive,
    locale: mocks.locale,
  }),
  EditableText: ({ value, placeholder, field, pageId, blockId }: any) =>
    React.createElement(
      'span',
      {
        'data-editable-text': field,
        'data-page-id': pageId || '',
        'data-block-id': blockId || '',
      },
      value || placeholder || '',
    ),
  EditableImage: ({ field, alt, pageId, blockId }: any) =>
    React.createElement('div', {
      'data-editable-image': field,
      'data-alt': alt || '',
      'data-page-id': pageId || '',
      'data-block-id': blockId || '',
    }),
}))

vi.mock('@/core', () => ({
  onlyAdmin: () => true,
  validateTextLength: () => () => true,
  resolveAuthErrorMessage: (e: any) => e?.message || 'err',
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
  link: ({ overrides }: any = {}) => ({
    name: overrides?.name || 'link',
    type: 'group',
    fields: [],
  }),
}))

vi.mock('@/core/hooks/usePageUrls', () => {
  const urls = {
    home: '/',
    signIn: '/custom-login',
    twoFactor: '/custom-2fa',
    twoFactorSetup: '/custom-2fa/setup',
    account: '/account',
    accountOrders: '/account/orders',
    accountBookings: '/account/bookings',
    accountFavourites: '/account/favourites',
    accountAddresses: '/account/addresses',
    accountReviews: '/account/reviews',
    accountNotifications: '/account/notifications',
    accountSecurity: '/account/custom-security',
    services: '/services',
  }
  return {
    useOptionalPageUrls: () => urls,
    usePageUrls: () => urls,
  }
})

vi.mock('@bunyaan/payload-gamifications/client', () => ({
  GamificationProgress: () => React.createElement('div', { 'data-gamification': 'true' }),
  useDailyLoginListener: () => {},
}))

vi.mock('@/accounts/utils/redirect', () => ({
  useRedirectAfterLogin: () => '/account',
}))

vi.mock('@/notifications/services/sendEmailForAdmins.service', () => ({
  sendEmailForAdmins: vi.fn(),
}))

vi.mock('@/notifications/services/sendNotification.service', () => ({
  sendNotification: vi.fn(),
}))

vi.mock('@/notifications/emails/generateForgotPasswordEmail', () => ({
  generateForgotPasswordEmail: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/admin/account',
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: any) =>
    React.createElement('a', { href, ...rest }, children),
}))

vi.mock('@payloadcms/ui', () => ({
  useAuth: () => ({
    user: { id: 'admin-1', role: 'admin', email: 'admin@example.com' },
    permissions: { canAccessAdmin: true },
  }),
  useConfig: () => ({
    config: {
      routes: {
        api: '/api',
        admin: '/admin',
      },
    },
  }),
  useDocumentInfo: () => ({ id: 'user-2' }),
  useField: () => ({ value: false, setValue: vi.fn() }),
  useTranslation: () => ({ i18n: { language: mocks.locale } }),
}))

vi.mock('@payloadcms/next/templates', () => ({
  DefaultTemplate: ({ children }: any) =>
    React.createElement('div', { 'data-default-template': 'true' }, children),
}))

vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value, size }: { value: string; size?: number }) =>
    React.createElement('svg', { 'data-testid': 'qr-svg', 'data-value': value, width: size }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: mocks.locale,
    dir: mocks.dir,
    t: (key: string) => key,
  }),
}))

vi.mock('@/theme/providers/Theme.provider', () => ({
  useTheme: () => ({
    themeMode: mocks.themeMode,
    isDark: mocks.themeMode === 'dark',
    palette: { primary: '#2563eb', accent: '#0ea5e9' },
    buttons: {
      primary: { backgroundColor: '#2563eb', color: '#ffffff' },
      secondary: { backgroundColor: '#64748b', color: '#ffffff' },
    },
  }),
}))

vi.mock('@/ui', () => ({
  AsaasInput: (props: any) => React.createElement('input', { 'data-asaas-input': 'true', ...props }),
  AsaasButton: ({ label, href, onClick, type, className, loading, disabled, icon, dir }: any) =>
    href
      ? React.createElement(
          'a',
          { href, className, 'data-asaas-button': 'true', 'data-dir': dir },
          icon,
          label,
        )
      : React.createElement(
          'button',
          {
            type: type || 'button',
            onClick,
            disabled: Boolean(disabled || loading),
            className,
            'data-asaas-button': 'true',
            'data-dir': dir,
          },
          icon,
          label,
        ),
  AsaasField: ({ children, ...rest }: any) => React.createElement('div', rest, children),
  AsaasFieldLabel: ({ children, ...rest }: any) => React.createElement('label', rest, children),
  AsaasFieldDescription: ({ children, ...rest }: any) => React.createElement('p', rest, children),
  AsaasFieldError: ({ children, ...rest }: any) => React.createElement('div', rest, children),
  Card: ({ children, className, ...rest }: any) =>
    React.createElement('div', { className, 'data-asaas-card': 'true', ...rest }, children),
  CardHeader: ({ children, className }: any) => React.createElement('div', { className }, children),
  CardTitle: ({ children, className }: any) => React.createElement('h2', { className }, children),
  CardDescription: ({ children, className }: any) => React.createElement('p', { className }, children),
  CardContent: ({ children, className }: any) => React.createElement('div', { className }, children),
  Alert: ({ children, ...rest }: any) => React.createElement('div', { 'data-alert': 'true', ...rest }, children),
  AlertDescription: ({ children, ...rest }: any) => React.createElement('div', rest, children),
  Badge: ({ children, ...rest }: any) => React.createElement('span', { 'data-badge': 'true', ...rest }, children),
  Checkbox: ({ checked, onCheckedChange, disabled }: any) =>
    React.createElement('input', {
      type: 'checkbox',
      checked: Boolean(checked),
      onChange: (e: any) => onCheckedChange?.(e.target.checked),
      disabled,
    }),
}))

vi.mock('./client', () => ({
  authClient: {
    twoFactor: {
      enable: mocks.enable,
      verifyTotp: mocks.verifyTotp,
      verifyBackupCode: mocks.verifyBackupCode,
      disable: mocks.disable,
      generateBackupCodes: mocks.generateBackupCodes,
    },
  },
  signOut: mocks.signOut,
  useSession: () => ({
    data: mocks.sessionUser ? { user: mocks.sessionUser } : null,
    isPending: false,
  }),
}))

import {
  clearTwoFactorEnrollments,
  evaluateUserTwoFactorPolicy,
  isStaffTwoFactorRole,
  resolveMemberTwoFactorMode,
} from './twoFactorPolicy'
import { configureRoleChecks } from './roleChecks'
import { AuthSettingsProvider } from './AuthSettings.provider'
import { twoFactorAccessGuard, twoFactorGate } from './twoFactorGate'
import { AuthSettings } from './config'
import { Users } from '../accounts/collections/users'
import { twoFactorStatusEndpoint } from './endpoints/twoFactorStatusEndpoint'
import { twoFactorAdminEndpoints } from './endpoints/twoFactorAdminEndpoint'
import { maintenanceStatusEndpoint } from '../essentials/endpoints/maintenanceStatusEndpoint'
import { createAsaasSsoSessionResponse } from '../multisites/asaasSsoSession'
import { createMultisitesSsoBypassValue } from './twoFactorSsoBypass'
import { __resetProxyStatusCacheForTests, asaasProxy } from '../proxy'
import {
  downloadTwoFactorBackupCodes,
  extractSecretFromTotpUri,
  formatTwoFactorBackupCodesText,
  isInvalidPasswordAuthError,
  isSafeInternalRedirectPath,
  resolvePostAuthDestination,
} from './twoFactorClientHelpers'
import { TwoFactorBackupCodesCard } from '../accounts/components/auth/TwoFactorBlockParts'
import { UserDashboard } from '../accounts/components/account/UserDashboard.client'
import { TwoFactor } from '../accounts/blocks/two-factor/config'
import { TwoFactorChallengeBlock } from '../accounts/blocks/two-factor/TwoFactorChallengeBlock'
import { TwoFactorSetup } from '../accounts/blocks/two-factor-setup/config'
import { TwoFactorSetupBlock } from '../accounts/blocks/two-factor-setup/TwoFactorSetupBlock'
import { AccountSecurity } from '../accounts/blocks/account-security/config'
import { AccountSecurityBlock } from '../accounts/blocks/account-security/AccountSecurityBlock'
import { TwoFactorSettingsField } from './admin/TwoFactorSettingsField'
import { TwoFactorUserFieldClient } from './admin/TwoFactorUserField.client'
import { TwoFactorSelfService } from './admin/TwoFactorSelfService.client'
import {
  hideBlock,
  showBlock,
  isBlockHidden,
  registerBlock,
  _clearBlockRegistry,
} from '../blocks/registry'
import {
  resolvePageBlocks,
  findBlockComponent,
} from '../export/blocksRegistry'
import { extendAsaasPlugin, _clearComponentOverrides } from '../core/extensibility'
import { seedPages } from '../seed/seedPages'
import { migratePages } from '../seed/migratePages'
import { Account } from '../accounts/blocks/account/config'
import { extractSafeRedirectFromSearch, normalizeToSafeInternalRedirect } from './redirectSafety'
import {
  buildTwoFactorSetupRedirectPath,
  isTwoFactorFrontendExemptPath,
  resolveClientTwoFactorRedirectUrl,
  resolveTwoFactorPathsFromSettings,
} from './twoFactorPaths'
import { enforceActionTwoFactorSetup } from './endpoints/resolveRequestUser'
import { enforceFrontendTwoFactorSetup } from './enforceFrontendTwoFactorSetup'
import { resolveTwoFactorSetupGuardTarget } from './components/TwoFactorSetupGuard'

describe('Two-Factor Policy & Role Separation', () => {
  it('separates Admin and Editor 2FA policy from regular member settings', () => {
    const regularOffStaffOn = {
      enableTwoFactor: false,
      requireTwoFactor: false,
      staffTwoFactor: {
        enableForAdminsAndEditors: true,
        requireForAdmins: false,
        requireForEditors: true,
      },
    }

    const adminPolicy = evaluateUserTwoFactorPolicy({
      user: { id: '1', role: 'admin', twoFactorEnabled: false },
      authSettings: regularOffStaffOn,
    })
    expect(adminPolicy.isAdmin).toBe(true)
    expect(adminPolicy.isStaff).toBe(true)
    expect(adminPolicy.allowedForUser).toBe(true)
    expect(adminPolicy.requiredForUser).toBe(false)
    expect(adminPolicy.needsSetup).toBe(false)
    expect(adminPolicy.reason).toBe('staff_policy')

    const editorPolicy = evaluateUserTwoFactorPolicy({
      user: { id: '2', role: 'editor', twoFactorEnabled: false },
      authSettings: regularOffStaffOn,
    })
    expect(editorPolicy.isEditor).toBe(true)
    expect(editorPolicy.isStaff).toBe(true)
    expect(editorPolicy.allowedForUser).toBe(true)
    expect(editorPolicy.requiredForUser).toBe(true)
    expect(editorPolicy.needsSetup).toBe(true)
    expect(editorPolicy.reason).toBe('staff_policy')

    const memberPolicy = evaluateUserTwoFactorPolicy({
      user: { id: '3', role: 'member', twoFactorEnabled: false },
      authSettings: regularOffStaffOn,
    })
    expect(memberPolicy.isStaff).toBe(false)
    expect(memberPolicy.allowedForUser).toBe(false)
    expect(memberPolicy.requiredForUser).toBe(false)
    expect(memberPolicy.needsSetup).toBe(false)
    expect(memberPolicy.reason).toBe('user_policy')
  })

  it('supports regular users enabled while staff policy disabled independently', () => {
    const authSettings = {
      enableTwoFactor: true,
      requireTwoFactor: true,
      staffTwoFactor: {
        enableForAdminsAndEditors: false,
        requireForAdmins: true,
        requireForEditors: true,
      },
    }

    const memberPolicy = evaluateUserTwoFactorPolicy({
      user: { id: 'm1', role: 'member', twoFactorEnabled: false },
      authSettings,
    })
    expect(memberPolicy.allowedForUser).toBe(true)
    expect(memberPolicy.requiredForUser).toBe(true)
    expect(memberPolicy.needsSetup).toBe(true)

    const adminPolicy = evaluateUserTwoFactorPolicy({
      user: { id: 'a1', role: 'admin', twoFactorEnabled: true },
      authSettings,
    })
    expect(adminPolicy.allowedForUser).toBe(false)
    expect(adminPolicy.requiredForUser).toBe(false)
    expect(adminPolicy.needsSetup).toBe(false)
  })

  it('ignores deprecated per-user override properties and evaluates strictly from role and AuthSettings', () => {
    const strictSettings = {
      memberTwoFactorMode: 'disabled' as const,
      forceAdminPanelTwoFactor: true,
    }

    const adminPolicy = evaluateUserTwoFactorPolicy({
      user: { id: 'a1', role: 'admin', twoFactorEnabled: false, twoFactorPolicy: 'disabled' } as any,
      authSettings: strictSettings,
    })
    expect(adminPolicy.allowedForUser).toBe(true)
    expect(adminPolicy.requiredForUser).toBe(true)
    expect(adminPolicy.needsSetup).toBe(true)
    expect(adminPolicy.reason).toBe('staff_policy')

    const memberPolicy = evaluateUserTwoFactorPolicy({
      user: { id: 'm2', role: 'member', twoFactorEnabled: false, twoFactorPolicy: 'required' } as any,
      authSettings: { memberTwoFactorMode: 'disabled', forceAdminPanelTwoFactor: false },
    })
    expect(memberPolicy.allowedForUser).toBe(false)
    expect(memberPolicy.requiredForUser).toBe(false)
    expect(memberPolicy.needsSetup).toBe(false)
    expect(memberPolicy.reason).toBe('user_policy')
  })

  it('handles unauthenticated users and role checks cleanly', () => {
    expect(isStaffTwoFactorRole({ role: 'admin' })).toBe(true)
    expect(isStaffTwoFactorRole({ role: 'editor' })).toBe(true)
    expect(isStaffTwoFactorRole({ role: 'member' })).toBe(false)
    expect(isStaffTwoFactorRole(null)).toBe(false)

    const anonPolicy = evaluateUserTwoFactorPolicy({ user: null, authSettings: { enableTwoFactor: true } })
    expect(anonPolicy.allowedForUser).toBe(false)
    expect(anonPolicy.requiredForUser).toBe(false)
    expect(anonPolicy.needsSetup).toBe(false)
  })
})

describe('clearTwoFactorEnrollments & AuthSettings afterChange Cleanup', () => {
  const createMockPayload = (users: Array<{ id: string; role: string; twoFactorEnabled: boolean }>) => {
    const deleted: any[] = []
    const updated: any[] = []
    const payload: any = {
      find: vi.fn(async () => ({
        docs: users.filter((u) => u.twoFactorEnabled),
        totalDocs: users.filter((u) => u.twoFactorEnabled).length,
      })),
      delete: vi.fn(async (args: any) => {
        deleted.push(args)
        return { docs: [] }
      }),
      update: vi.fn(async (args: any) => {
        updated.push(args)
        return args.data
      }),
    }
    return { payload, deleted, updated }
  }

  it('clears only non-staff enrollments while preserving Admin and Editor 2FA', async () => {
    const { payload, deleted, updated } = createMockPayload([
      { id: 'admin-1', role: 'admin', twoFactorEnabled: true },
      { id: 'editor-1', role: 'editor', twoFactorEnabled: true },
      { id: 'member-1', role: 'member', twoFactorEnabled: true },
    ])

    const count = await clearTwoFactorEnrollments({ payload, scope: 'non-staff' })
    expect(count).toBe(1)
    expect(deleted).toHaveLength(1)
    expect(updated).toHaveLength(1)
    expect(updated[0].id).toBe('member-1')
    expect(updated[0].data).toEqual({ twoFactorEnabled: false })
  })

  it('clears only staff enrollments when staff scope is used', async () => {
    const { payload, updated } = createMockPayload([
      { id: 'admin-1', role: 'admin', twoFactorEnabled: true },
      { id: 'editor-1', role: 'editor', twoFactorEnabled: true },
      { id: 'member-1', role: 'member', twoFactorEnabled: true },
    ])

    const count = await clearTwoFactorEnrollments({ payload, scope: 'staff' })
    expect(count).toBe(2)
    expect(updated.map((u) => u.id).sort()).toEqual(['admin-1', 'editor-1'])
  })

  it('triggers non-staff cleanup when AuthSettings.enableTwoFactor transitions true -> false', async () => {
    const { payload, updated } = createMockPayload([
      { id: 'admin-1', role: 'admin', twoFactorEnabled: true },
      { id: 'member-1', role: 'member', twoFactorEnabled: true },
    ])

    const afterChangeHooks = AuthSettings.hooks?.afterChange ?? []
    expect(afterChangeHooks.length).toBeGreaterThan(0)

    await afterChangeHooks[0]({
      doc: { enableTwoFactor: false, staffTwoFactor: { enableForAdminsAndEditors: true } },
      previousDoc: { enableTwoFactor: true, staffTwoFactor: { enableForAdminsAndEditors: true } },
      req: { payload } as any,
      global: AuthSettings,
      context: {},
      data: {},
    } as any)

    expect(updated).toHaveLength(1)
    expect(updated[0].id).toBe('member-1')
  })

  it('registers twoFactorEnabled and TwoFactorUserField in Users schema and excludes removed twoFactorPolicy override', () => {
    const fieldNames = Users.fields.map((f: any) => f.name).filter(Boolean)
    expect(fieldNames).toContain('twoFactorEnabled')
    expect(fieldNames).toContain('twoFactorManagement')
    expect(fieldNames).not.toContain('twoFactorPolicy')
  })
})

describe('Two-Factor Guard & Gate Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks /two-factor/enable when disabled by policy and /two-factor/disable when required', async () => {
    const guard = twoFactorAccessGuard()
    const beforeHandler = guard.hooks!.before![0].handler

    mocks.getSessionFromCtx.mockResolvedValue({ user: { id: 'm-1' } })
    mocks.findGlobal.mockResolvedValue({ enableTwoFactor: false, staffTwoFactor: { enableForAdminsAndEditors: true } })
    mocks.findByID.mockResolvedValue({ id: 'm-1', role: 'member', twoFactorEnabled: false })

    await expect(
      beforeHandler({ path: '/two-factor/enable', context: {} } as any),
    ).rejects.toMatchObject({
      body: expect.objectContaining({ code: 'TWO_FACTOR_DISABLED_BY_ADMIN' }),
    })

    mocks.findGlobal.mockResolvedValue({ enableTwoFactor: true, requireTwoFactor: true })
    mocks.findByID.mockResolvedValue({ id: 'm-1', role: 'member', twoFactorEnabled: true })

    await expect(
      beforeHandler({ path: '/two-factor/disable', context: {} } as any),
    ).rejects.toMatchObject({
      body: expect.objectContaining({ code: 'TWO_FACTOR_REQUIRED_BY_POLICY' }),
    })
  })

  it('intercepts passwordless sign-in cleanly when allowed and uses dynamic twoFactorSlug redirect', async () => {
    const gate = twoFactorGate()
    mocks.findGlobal.mockImplementation(async ({ slug }: any) => {
      if (slug === 'settings') return { twoFactorSlug: 'custom-verify-2fa' }
      return {
        staffTwoFactor: { enableForAdminsAndEditors: true, requireForAdmins: false, requireForEditors: false },
      }
    })
    mocks.findByID.mockResolvedValue({
      id: 'admin-1',
      role: 'admin',
      twoFactorEnabled: true,
    })

    const deleteSession = vi.fn().mockResolvedValue(undefined)
    const setNewSession = vi.fn()
    const createVerificationValue = vi.fn().mockResolvedValue(undefined)
    const setSignedCookie = vi.fn().mockResolvedValue(undefined)
    const json = vi.fn((body: any) => new Response(JSON.stringify(body), { status: 200 }))
    const redirect = vi.fn((url: string) => new Error(`REDIRECT:${url}`))

    const otpCtx: any = {
      path: '/phone-number/verify',
      context: {
        secret: 'test-secret',
        baseURL: 'http://localhost:3030/api/auth',
        newSession: {
          user: { id: 'admin-1', twoFactorEnabled: true },
          session: { token: 'sess-123' },
        },
        setNewSession,
        internalAdapter: { deleteSession, createVerificationValue },
        createAuthCookie: (name: string) => ({ name, attributes: {} }),
      },
      setSignedCookie,
      json,
      redirect,
    }

    await gate.hooks!.after![0].handler(otpCtx)
    expect(deleteSession).toHaveBeenCalledWith('sess-123')
    expect(json).toHaveBeenCalledWith({ twoFactorRedirect: true, twoFactorMethods: ['totp'] })

    const oauthCtx: any = {
      ...otpCtx,
      path: '/callback/google',
      context: {
        ...otpCtx.context,
        newSession: { user: { id: 'admin-1', twoFactorEnabled: true }, session: { token: 'sess-789' } },
      },
    }
    await expect(gate.hooks!.after![0].handler(oauthCtx)).rejects.toThrow(
      'REDIRECT:http://localhost:3030/custom-verify-2fa',
    )
  })
})

describe('Two-Factor API Endpoints & Dynamic Slugs Proxy', () => {
  const originalFetch = globalThis.fetch
  const policyStatusEndpoint = twoFactorAdminEndpoints.find((e) => e.path === '/two-factor/policy-status')!
  const adminDisableEndpoint = twoFactorAdminEndpoints.find((e) => e.path === '/two-factor/admin-disable')!

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('GET /api/two-factor-status and /api/maintenance-status resolve dynamic slugs from Settings', async () => {
    const mockPayload: any = {
      findByID: vi.fn(async () => ({ id: 'ed-1', role: 'editor', twoFactorEnabled: false })),
      findGlobal: vi.fn(async ({ slug }: any) => {
        if (slug === 'auth-settings') {
          return { staffTwoFactor: { enableForAdminsAndEditors: true, requireForEditors: true } }
        }
        return {
          maintenanceMode: false,
          loginSlug: 'custom-signin',
          twoFactorSlug: 'auth/verify-code',
          twoFactorSetupSlug: 'auth/setup-2fa',
        }
      }),
    }

    const statusRes = await twoFactorStatusEndpoint.handler({
      user: { id: 'ed-1', role: 'editor' },
      payload: mockPayload,
      headers: new Headers(),
    } as any)
    const statusJson = await statusRes.json()
    expect(statusJson.twoFactorPath).toBe('/auth/verify-code')
    expect(statusJson.setupPath).toBe('/auth/setup-2fa')
    expect(statusJson.needsSetup).toBe(true)

    const maintRes = await maintenanceStatusEndpoint.handler({
      user: { id: 'ed-1', role: 'editor' },
      payload: mockPayload,
      headers: new Headers(),
    } as any)
    const maintJson = await maintRes.json()
    expect(maintJson.twoFactorPath).toBe('/auth/verify-code')
    expect(maintJson.twoFactorSetupPath).toBe('/auth/setup-2fa')
    expect(maintJson.authExemptSlugs).toContain('/auth/setup-2fa')
  })

  it('POST /api/two-factor/admin-disable enforces Admin-only access and GET /api/two-factor/policy-status checks permissions', async () => {
    const editorPolicyRes = await policyStatusEndpoint.handler({
      url: 'http://localhost:3030/api/two-factor/policy-status?userId=user-99',
      user: { id: 'ed-1', role: 'editor' },
      payload: {
        findByID: vi.fn(async () => ({ id: 'ed-1', role: 'editor' })),
        findGlobal: vi.fn(async () => ({})),
      } as any,
      headers: new Headers(),
    } as any)
    expect(editorPolicyRes.status).toBe(403)

    const editorDisableRes = await adminDisableEndpoint.handler({
      user: { id: 'ed-1', role: 'editor' },
      payload: { findByID: vi.fn(async () => ({ id: 'ed-1', role: 'editor' })) } as any,
      headers: new Headers(),
      json: async () => ({ userId: 'u-1' }),
    } as any)
    expect(editorDisableRes.status).toBe(403)
  })

  it('asaasProxy routes forced admin users to /admin/account and frontend users to dynamic twoFactorSetupPath without looping', async () => {
    globalThis.fetch = vi.fn(async () =>
      Response.json({
        maintenance: false,
        userRole: 'admin',
        canAccessAdminPanel: true,
        signedIn: true,
        needsTwoFactorSetup: true,
        twoFactorPath: '/verify-mfa',
        twoFactorSetupPath: '/enroll-mfa',
        authExemptSlugs: ['/verify-mfa', '/enroll-mfa'],
      }),
    ) as any

    const adminRes = await asaasProxy(
      new NextRequest('http://localhost:3030/admin/collections/users', {
        headers: { cookie: 'better-auth.session_token=abc' },
      }),
    )
    expect(adminRes.status).toBe(307)
    expect(adminRes.headers.get('location')).toBe(
      'http://localhost:3030/admin/account?redirect=%2Fadmin%2Fcollections%2Fusers',
    )

    const adminAccountRes = await asaasProxy(
      new NextRequest('http://localhost:3030/admin/account', {
        headers: { cookie: 'better-auth.session_token=abc' },
      }),
    )
    expect(adminAccountRes.status).toBe(200)

    const frontendRes = await asaasProxy(
      new NextRequest('http://localhost:3030/account', {
        headers: { cookie: 'better-auth.session_token=abc' },
      }),
    )
    expect(frontendRes.status).toBe(307)
    expect(frontendRes.headers.get('location')).toBe(
      'http://localhost:3030/enroll-mfa?redirect=%2Faccount',
    )

    const customSetupRes = await asaasProxy(new NextRequest('http://localhost:3030/enroll-mfa'))
    expect(customSetupRes.status).toBe(200)

    const customChallengeRes = await asaasProxy(new NextRequest('http://localhost:3030/verify-mfa'))
    expect(customChallengeRes.status).toBe(200)

    globalThis.fetch = originalFetch
  })
})

describe('Dynamic Page Seeding, Block Hiding & Developer Extensibility', () => {
  beforeEach(() => {
    _clearBlockRegistry()
    _clearComponentOverrides()
  })

  it('seeds two-factor, two-factor/setup, and account/security pages and syncs settings slugs', async () => {
    const createdPages: any[] = []
    let settingsData: any = null

    const mockPayload: any = {
      find: vi.fn(async () => ({ docs: [] })),
      create: vi.fn(async ({ collection, data }: any) => {
        if (collection === 'pages') createdPages.push(data)
        return { id: `doc-${createdPages.length}`, ...data }
      }),
      update: vi.fn(async () => ({})),
      findGlobal: vi.fn(async () => ({})),
      updateGlobal: vi.fn(async ({ slug, data }: any) => {
        if (slug === 'settings') settingsData = data
        return data
      }),
    }

    const res = await seedPages(mockPayload, { silent: true })
    expect(res.errors).toEqual([])

    const seededSlugs = createdPages.map((p) => p.slug)
    expect(seededSlugs).toContain('two-factor')
    expect(seededSlugs).toContain('two-factor/setup')
    expect(seededSlugs).toContain('my-account/security')

    const twoFactorPage = createdPages.find((p) => p.slug === 'two-factor')
    const setupPage = createdPages.find((p) => p.slug === 'two-factor/setup')
    const securityPage = createdPages.find((p) => p.slug === 'my-account/security')
    expect(twoFactorPage.layout[0].blockType).toBe('two-factor')
    expect(setupPage.layout[0].blockType).toBe('two-factor-setup')
    expect(securityPage.layout[0].blockType).toBe('accountSecurity')

    expect(settingsData.twoFactorSlug).toBe('two-factor')
    expect(settingsData.twoFactorSetupSlug).toBe('two-factor/setup')
    expect(settingsData.securitySlug).toBe('security')
  })

  it('migrates two-factor, two-factor/setup, and my-account/security pages via migratePages and exposes 2FA UI blocks cleanly', async () => {
    const migratedPages: any[] = []
    let settingsData: any = null

    const mockPayload: any = {
      find: vi.fn(async () => ({ docs: [] })),
      create: vi.fn(async ({ collection, data }: any) => {
        if (collection === 'pages') migratedPages.push(data)
        return { id: `mig-${migratedPages.length}`, ...data }
      }),
      update: vi.fn(async () => ({})),
      updateGlobal: vi.fn(async ({ slug, data }: any) => {
        if (slug === 'settings') settingsData = data
        return data
      }),
    }

    const migRes = await migratePages(mockPayload, { silent: true })
    expect(migRes.errors).toEqual([])
    expect(migratedPages.map((p) => p.slug)).toEqual(
      expect.arrayContaining(['two-factor', 'two-factor/setup', 'my-account/security']),
    )
    expect(migratedPages.find((p) => p.slug === 'two-factor')?.layout?.[0]?.blockType).toBe(
      'two-factor',
    )
    expect(migratedPages.find((p) => p.slug === 'two-factor/setup')?.layout?.[0]?.blockType).toBe(
      'two-factor-setup',
    )
    expect(migratedPages.find((p) => p.slug === 'my-account/security')?.layout?.[0]?.blockType).toBe(
      'accountSecurity',
    )
    expect(settingsData.twoFactorSlug).toBe('two-factor')
    expect(settingsData.twoFactorSetupSlug).toBe('two-factor/setup')
    expect(settingsData.securitySlug).toBe('security')

    // Confirm frontend 2FA UI blocks and Account dashboard showSecurity/securityLink fields
    expect(TwoFactor.slug).toBe('two-factor')
    expect(TwoFactorSetup.slug).toBe('two-factor-setup')
    expect(AccountSecurity.slug).toBe('accountSecurity')
    const accountFieldNames = Account.fields.flatMap((f: any) =>
      Array.isArray(f.fields) ? f.fields.map((nf: any) => nf.name) : [f.name],
    )
    expect(accountFieldNames).toContain('showSecurity')
    expect(accountFieldNames).toContain('securityLink')
  })

  it('allows hiding built-in blocks through code and adding/overriding custom blocks', () => {
    hideBlock('two-factor')
    expect(isBlockHidden('two-factor')).toBe(true)
    expect(isBlockHidden('twoFactor')).toBe(true)

    const CustomWidgetBlock: any = {
      slug: 'custom-widget',
      fields: [],
    }
    const CustomWidgetComp = () => React.createElement('div', null, 'Custom')
    const CustomTwoFactorComp = () => React.createElement('div', null, 'Override 2FA')

    extendAsaasPlugin({
      blocks: [
        {
          slug: 'custom-widget',
          config: CustomWidgetBlock,
          Component: CustomWidgetComp,
          category: 'accounts',
        },
      ],
      hiddenBlocks: ['accountSecurity'],
      components: {
        'two-factor': CustomTwoFactorComp,
      },
    })

    const resolved = resolvePageBlocks([TwoFactor, TwoFactorSetup, AccountSecurity])
    const resolvedSlugs = resolved.map((b) => b.slug)

    expect(resolvedSlugs).not.toContain('two-factor')
    expect(resolvedSlugs).not.toContain('accountSecurity')
    expect(resolvedSlugs).toContain('two-factor-setup')
    expect(resolvedSlugs).toContain('custom-widget')

    showBlock('two-factor')
    expect(isBlockHidden('two-factor')).toBe(false)

    // Register another block directly via registerBlock and verify custom component lookup
    registerBlock({
      slug: 'developer-badge',
      config: { slug: 'developer-badge', fields: [] } as any,
      Component: CustomWidgetComp,
      category: 'custom',
    })
    expect(findBlockComponent('custom-widget')).toBe(CustomWidgetComp)
    expect(findBlockComponent('developer-badge')).toBe(CustomWidgetComp)
  })
})

describe('Decoupled 2FA Payload Blocks: Asaas UI, Theme, RTL/LTR & Frontend Editor', () => {
  beforeEach(() => {
    mocks.themeMode = 'light'
    mocks.locale = 'en'
    mocks.dir = 'ltr'
    mocks.editModeActive = false
  })

  it('parses TOTP secret keys and guards open redirects', () => {
    expect(
      extractSecretFromTotpUri(
        'otpauth://totp/Asaas:admin@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Asaas',
      ),
    ).toBe('JBSWY3DPEHPK3PXP')
    expect(isSafeInternalRedirectPath('/admin/users')).toBe('/admin/users')
    expect(isSafeInternalRedirectPath('https://evil.com', '/account')).toBe('/account')
    expect(isInvalidPasswordAuthError({ code: 'INVALID_PASSWORD' })).toBe(true)
  })

  it('renders TwoFactorChallengeBlock, TwoFactorSetupBlock, and AccountSecurityBlock with Asaas UI, Dark Mode, RTL, and Frontend Editor', () => {
    mocks.themeMode = 'dark'
    mocks.locale = 'ar'
    mocks.dir = 'rtl'
    mocks.editModeActive = true

    const challengeHtml = renderToStaticMarkup(
      React.createElement(TwoFactorChallengeBlock, {
        id: 'blk_1',
        pageId: 'page_1',
        variant: 'split',
        title: 'التحقق الثنائي',
        verifyButtonLabel: 'تحقق الآن',
      }),
    )
    expect(challengeHtml).toContain('dir="rtl"')
    expect(challengeHtml).toContain('data-theme="dark"')
    expect(challengeHtml).toContain('data-asaas-input="true"')
    expect(challengeHtml).toContain('data-asaas-button="true"')
    expect(challengeHtml).toContain('data-editable-text="title"')
    expect(challengeHtml).toContain('data-editable-image="backgroundImage"')

    const setupHtml = renderToStaticMarkup(
      React.createElement(TwoFactorSetupBlock, {
        id: 'blk_2',
        pageId: 'page_2',
        variant: 'split',
        initialStatus: {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: true,
          requiredForUser: true,
          twoFactorEnabled: false,
          needsSetup: true,
        },
      }),
    )
    expect(setupHtml).toContain('dir="rtl"')
    expect(setupHtml).toContain('data-theme="dark"')
    expect(setupHtml).toContain('data-editable-text="title"')
    expect(setupHtml).toContain('data-editable-image="backgroundImage"')

    const securityHtml = renderToStaticMarkup(
      React.createElement(AccountSecurityBlock, {
        id: 'blk_3',
        pageId: 'page_3',
        initialStatus: {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: true,
          requiredForUser: false,
          twoFactorEnabled: false,
          needsSetup: false,
        },
      }),
    )
    expect(securityHtml).toContain('dir="rtl"')
    expect(securityHtml).toContain('data-theme="dark"')
    expect(securityHtml).toContain('data-asaas-button="true"')
    expect(securityHtml).toContain('data-editable-text="title"')
  })

  it('renders Admin & Editor self-service and inspect fields cleanly', () => {
    const adminSettingsFieldHtml = renderToStaticMarkup(
      React.createElement(TwoFactorSettingsField, {}),
    )
    expect(adminSettingsFieldHtml).toContain('Your Personal Authenticator 2FA')
    expect(adminSettingsFieldHtml).toContain('/admin/account')
    expect(adminSettingsFieldHtml).not.toContain('/admin/two-factor')

    const adminInspectOtherUserHtml = renderToStaticMarkup(
      React.createElement(TwoFactorUserFieldClient, {
        initialTargetUserId: 'member-2',
        initialIsSelf: false,
        initialViewerIsAdmin: true,
        initialStatus: {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: true,
          requiredForUser: false,
          twoFactorEnabled: true,
          needsSetup: false,
          reason: 'user_policy',
        },
      }),
    )
    expect(adminInspectOtherUserHtml).toContain('Disable / Reset User 2FA')
  })
})

describe('Multisites Hub & Spoke 2FA and Seamless Super-Admin SSO Bypass', () => {
  const spokeSecret = 'test-spoke-better-auth-secret-32chars!!'

  beforeEach(() => {
    mocks.findByID.mockReset()
    mocks.findGlobal.mockReset()
    mocks.create.mockReset()
  })

  function extractCookieMap(headers: Headers): Record<string, string> {
    const out: Record<string, string> = {}
    const rawSetCookies: string[] =
      typeof (headers as any).getSetCookie === 'function'
        ? (headers as any).getSetCookie()
        : headers.get('set-cookie')
          ? [headers.get('set-cookie') as string]
          : []
    for (const sc of rawSetCookies) {
      const firstPart = sc.split(';')[0] || ''
      const eq = firstPart.indexOf('=')
      if (eq > 0) {
        out[firstPart.slice(0, eq).trim()] = firstPart.slice(eq + 1).trim()
      }
    }
    return out
  }

  it('grants seamless spoke /admin access to Hub Super-Admin SSO sessions even when spoke requires 2FA', async () => {
    const adminUser = {
      id: 'admin-1',
      email: 'superadmin@bunyaan.io',
      role: 'admin',
      twoFactorEnabled: false,
      twoFactorPolicy: 'inherit',
    }
    mocks.create.mockResolvedValueOnce({ id: 'sess-doc-1' })

    const payloadMock: any = {
      create: mocks.create,
      findByID: vi.fn().mockResolvedValue(adminUser),
      findGlobal: vi.fn().mockImplementation(async ({ slug }: any) => {
        if (slug === 'auth-settings') {
          return {
            enableTwoFactor: true,
            requireTwoFactor: true,
            staffTwoFactor: {
              enableForAdminsAndEditors: true,
              requireForAdmins: true,
              requireForEditors: true,
            },
          }
        }
        return {
          maintenanceMode: false,
          twoFactorSlug: 'two-factor',
          twoFactorSetupSlug: 'two-factor/setup',
        }
      }),
      betterAuth: {
        options: {
          secret: spokeSecret,
          advanced: { cookiePrefix: 'better-auth' },
        },
        api: {
          getSession: vi.fn().mockImplementation(async ({ headers }: any) => {
            const cookieStr =
              typeof headers?.get === 'function' ? headers.get('cookie') || '' : ''
            const m = cookieStr.match(/better-auth\.session_token=([^;]+)/)
            const raw = m ? decodeURIComponent(m[1]) : ''
            const token = raw.split('.')[0]
            return token ? { user: adminUser, session: { token } } : null
          }),
        },
      },
    }

    const res = await createAsaasSsoSessionResponse({
      payload: payloadMock,
      req: {
        url: 'http://localhost:3030/api/multisites/sso/callback',
        headers: new Headers({ 'user-agent': 'vitest' }),
      } as any,
      user: adminUser,
      targetPath: '/admin/collections/orders',
    })

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toContain('/admin/collections/orders')

    const cookies = extractCookieMap(res.headers)
    expect(cookies['better-auth.session_token']).toBeTruthy()
    expect(cookies['better-auth.multisites_sso']).toBeTruthy()
    expect(cookies['better-auth.two_factor']).toBe('')

    const ssoCookieHeader = `better-auth.session_token=${cookies['better-auth.session_token']}; better-auth.multisites_sso=${cookies['better-auth.multisites_sso']}`

    // 1. /api/maintenance-status reports needsTwoFactorSetup: false for the SSO session
    const maintRes = await maintenanceStatusEndpoint.handler({
      payload: payloadMock,
      headers: new Headers({ cookie: ssoCookieHeader }),
    } as any)
    const maintJson = await maintRes.json()
    expect(maintJson.signedIn).toBe(true)
    expect(maintJson.needsTwoFactorSetup).toBe(false)
    expect(maintJson.requireTwoFactor).toBe(false)
    expect(maintJson.ssoTwoFactorBypass).toBe(true)

    // 2. /api/two-factor-status reports needsSetup: false with reason multisites_hub_sso
    const statusRes = await twoFactorStatusEndpoint.handler({
      payload: payloadMock,
      headers: new Headers({ cookie: ssoCookieHeader }),
    } as any)
    const statusJson = await statusRes.json()
    expect(statusJson.needsSetup).toBe(false)
    expect(statusJson.requiredForUser).toBe(false)
    expect(statusJson.ssoBypass).toBe(true)
    expect(statusJson.reason).toBe('multisites_hub_sso')

    // 3. Inspecting ANOTHER user via /api/two-factor/policy-status still returns that user's real policy
    const editorUser = {
      id: 'editor-1',
      role: 'editor',
      twoFactorEnabled: false,
      twoFactorPolicy: 'inherit',
    }
    payloadMock.findByID.mockImplementation(async ({ id }: any) =>
      id === 'editor-1' ? editorUser : adminUser,
    )
    const policyStatusEp = twoFactorAdminEndpoints.find(
      (e) => e.path === '/two-factor/policy-status',
    )!
    const otherRes = await policyStatusEp.handler({
      url: 'http://localhost:3030/api/two-factor/policy-status?userId=editor-1',
      payload: payloadMock,
      headers: new Headers({ cookie: ssoCookieHeader }),
    } as any)
    const otherJson = await otherRes.json()
    expect(otherJson.isSelf).toBe(false)
    expect(otherJson.ssoBypass).toBe(false)
    expect(otherJson.needsSetup).toBe(true)

    // 4. Proxy passes through /admin immediately for the Hub SSO session
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify(maintJson), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    try {
      const proxyRes = await asaasProxy(
        new NextRequest('http://localhost:3030/admin', {
          headers: { cookie: ssoCookieHeader },
        }),
      )
      expect(proxyRes.status).toBe(200)
      expect(proxyRes.headers.get('location')).toBeNull()
    } finally {
      globalThis.fetch = origFetch
    }
  })

  it('rejects tampered, mismatched-session, expired, or non-admin SSO bypass cookies', async () => {
    const adminUser = {
      id: 'admin-1',
      role: 'admin',
      twoFactorEnabled: false,
      twoFactorPolicy: 'inherit',
    }
    const memberUser = {
      id: 'member-1',
      role: 'member',
      twoFactorEnabled: false,
      twoFactorPolicy: 'inherit',
    }
    const activeToken = 'normal-password-session-token-999'

    const makePayload = (userObj: any) => ({
      findByID: vi.fn().mockResolvedValue(userObj),
      findGlobal: vi.fn().mockResolvedValue({
        enableTwoFactor: true,
        requireTwoFactor: true,
        staffTwoFactor: {
          enableForAdminsAndEditors: true,
          requireForAdmins: true,
          requireForEditors: true,
        },
      }),
      betterAuth: {
        options: { secret: spokeSecret, advanced: { cookiePrefix: 'better-auth' } },
        api: {
          getSession: vi.fn().mockResolvedValue({
            user: userObj,
            session: { token: activeToken },
          }),
        },
      },
    })

    // A. Mismatched sessionToken (e.g. after logging out and logging in with password on spoke)
    const oldSessionBypass = encodeURIComponent(
      createMultisitesSsoBypassValue({
        sessionToken: 'different-sso-token-111',
        userId: 'admin-1',
        expiresAtMs: Date.now() + 60_000,
        secret: spokeSecret,
      }),
    )
    const mismatchRes = await twoFactorStatusEndpoint.handler({
      payload: makePayload(adminUser) as any,
      headers: new Headers({ cookie: `better-auth.multisites_sso=${oldSessionBypass}` }),
    } as any)
    const mismatchJson = await mismatchRes.json()
    expect(mismatchJson.ssoBypass).toBe(false)
    expect(mismatchJson.needsSetup).toBe(true)

    // B. Expired SSO cookie
    const expiredBypass = encodeURIComponent(
      createMultisitesSsoBypassValue({
        sessionToken: activeToken,
        userId: 'admin-1',
        expiresAtMs: Date.now() - 10_000,
        secret: spokeSecret,
      }),
    )
    const expiredRes = await twoFactorStatusEndpoint.handler({
      payload: makePayload(adminUser) as any,
      headers: new Headers({ cookie: `better-auth.multisites_sso=${expiredBypass}` }),
    } as any)
    expect((await expiredRes.json()).needsSetup).toBe(true)

    // C. Non-admin member cannot bypass even with a signed token matching their session
    const memberBypass = encodeURIComponent(
      createMultisitesSsoBypassValue({
        sessionToken: activeToken,
        userId: 'member-1',
        expiresAtMs: Date.now() + 60_000,
        secret: spokeSecret,
      }),
    )
    const memberRes = await twoFactorStatusEndpoint.handler({
      payload: makePayload(memberUser) as any,
      headers: new Headers({ cookie: `better-auth.multisites_sso=${memberBypass}` }),
    } as any)
    const memberJson = await memberRes.json()
    expect(memberJson.ssoBypass).toBe(false)
    expect(memberJson.needsSetup).toBe(true)
  })

  it('uses Hub request loopback port (3040) instead of 3030 in asaasProxy so Hub enforces its own 2FA policy', async () => {
    const prevPort = process.env.PORT
    delete process.env.PORT
    const origFetch = globalThis.fetch
    const fetchSpy = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          maintenance: false,
          signedIn: true,
          userRole: 'admin',
          mustResetPassword: false,
          needsTwoFactorSetup: true,
          twoFactorPath: '/two-factor',
          twoFactorSetupPath: '/two-factor/setup',
          authExemptSlugs: ['login', 'register'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    globalThis.fetch = fetchSpy

    try {
      const res = await asaasProxy(
        new NextRequest('http://localhost:3040/admin', {
          headers: { cookie: 'better-auth-hub.session_token=hub-sess-123' },
        }),
      )
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe('http://127.0.0.1:3040/api/maintenance-status')
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toBe(
        'http://localhost:3040/admin/account?redirect=%2Fadmin',
      )
    } finally {
      globalThis.fetch = origFetch
      if (prevPort !== undefined) {
        process.env.PORT = prevPort
      }
    }
  })
})

describe('Member 2FA Select Mode, Moderator Exemption & Frontend Application Enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.locale = 'en'
    mocks.dir = 'ltr'
    mocks.themeMode = 'light'
    mocks.editModeActive = false
    mocks.sessionUser = null
  })

  it('replaces checkbox fields in AuthSettings with memberTwoFactorMode 3-option select, removes staffTwoFactor section, includes forceAdminPanelTwoFactor, and hydrates legacy docs', () => {
    const fieldNames = AuthSettings.fields.map((f: any) => f.name).filter(Boolean)
    expect(fieldNames).not.toContain('enableTwoFactor')
    expect(fieldNames).not.toContain('requireTwoFactor')
    expect(fieldNames).not.toContain('staffTwoFactor')
    expect(fieldNames).not.toContain('personalTwoFactorControl')
    expect(fieldNames).not.toContain('enableForAdminsAndEditors')
    expect(fieldNames).not.toContain('requireForAdmins')
    expect(fieldNames).not.toContain('requireForEditors')
    expect(fieldNames).toContain('memberTwoFactorMode')
    expect(fieldNames).toContain('forceAdminPanelTwoFactor')

    const forceAdminField = AuthSettings.fields.find(
      (f: any) => f.name === 'forceAdminPanelTwoFactor',
    ) as any
    expect(forceAdminField.type).toBe('checkbox')
    expect(forceAdminField.defaultValue).toBe(false)

    const memberModeField = AuthSettings.fields.find(
      (f: any) => f.name === 'memberTwoFactorMode',
    ) as any
    expect(memberModeField.type).toBe('select')
    expect(memberModeField.defaultValue).toBe('disabled')
    expect(memberModeField.options.map((o: any) => o.value)).toEqual([
      'disabled',
      'optional',
      'required',
    ])

    const afterRead = AuthSettings.hooks?.afterRead?.[0]
    expect(afterRead).toBeTypeOf('function')
    const hydrated = afterRead!({
      doc: { enableTwoFactor: true, requireTwoFactor: true },
    } as any)
    expect(hydrated.memberTwoFactorMode).toBe('required')

    expect(resolveMemberTwoFactorMode({ memberTwoFactorMode: 'optional' })).toBe('optional')
    expect(resolveMemberTwoFactorMode({ enableTwoFactor: true, requireTwoFactor: false })).toBe(
      'optional',
    )
    expect(resolveMemberTwoFactorMode({})).toBe('disabled')
  })

  it('applies memberTwoFactorMode only to members and exempts Admins, Editors, and Moderators', async () => {
    const memberRequiredSettings = {
      memberTwoFactorMode: 'required' as const,
      staffTwoFactor: {
        enableForAdminsAndEditors: true,
        requireForAdmins: false,
        requireForEditors: false,
      },
    }

    const memberPolicy = evaluateUserTwoFactorPolicy({
      user: { id: 'm1', role: 'member', twoFactorEnabled: false },
      authSettings: memberRequiredSettings,
    })
    expect(memberPolicy.isStaff).toBe(false)
    expect(memberPolicy.allowedForUser).toBe(true)
    expect(memberPolicy.requiredForUser).toBe(true)
    expect(memberPolicy.needsSetup).toBe(true)

    for (const staffRole of ['admin', 'editor', 'moderator'] as const) {
      const staffUser = { id: `u-${staffRole}`, role: staffRole, twoFactorEnabled: false }
      expect(isStaffTwoFactorRole(staffUser)).toBe(true)
      const staffPolicy = evaluateUserTwoFactorPolicy({
        user: staffUser,
        authSettings: memberRequiredSettings,
      })
      expect(staffPolicy.isStaff).toBe(true)
      expect(staffPolicy.requiredForUser).toBe(false)
      expect(staffPolicy.needsSetup).toBe(false)
      expect(staffPolicy.reason).toBe('staff_policy')
    }

    // Also when member 2FA is disabled, moderators keep independent staff 2FA access and are not wiped
    const updatedUsers: any[] = []
    const payload: any = {
      find: vi.fn(async () => ({
        docs: [
          { id: 'admin-1', role: 'admin', twoFactorEnabled: true },
          { id: 'editor-1', role: 'editor', twoFactorEnabled: true },
          { id: 'mod-1', role: 'moderator', twoFactorEnabled: true },
          { id: 'member-1', role: 'member', twoFactorEnabled: true },
        ],
      })),
      update: vi.fn(async (args: any) => updatedUsers.push(args)),
      delete: vi.fn(async () => ({})),
    }

    await AuthSettings.hooks!.afterChange![0]({
      doc: { memberTwoFactorMode: 'disabled', staffTwoFactor: { enableForAdminsAndEditors: true } },
      previousDoc: {
        memberTwoFactorMode: 'required',
        staffTwoFactor: { enableForAdminsAndEditors: true },
      },
      req: { payload } as any,
      global: AuthSettings,
      context: {},
      data: {},
    } as any)

    expect(updatedUsers).toHaveLength(1)
    expect(updatedUsers[0].id).toBe('member-1')
  })

  it('enforces memberTwoFactorMode in twoFactorAccessGuard and resolvePostAuthDestination', async () => {
    const guard = twoFactorAccessGuard()
    const beforeHandler = guard.hooks!.before![0].handler

    mocks.getSessionFromCtx.mockResolvedValue({ user: { id: 'mod-1' } })
    mocks.findGlobal.mockResolvedValue({
      memberTwoFactorMode: 'disabled',
      staffTwoFactor: { enableForAdminsAndEditors: true },
    })
    mocks.findByID.mockResolvedValue({ id: 'mod-1', role: 'moderator', twoFactorEnabled: false })

    // Moderator can still enable/generate backup codes even when member 2FA is disabled
    await expect(
      beforeHandler({ path: '/two-factor/generate-backup-codes', context: {} } as any),
    ).resolves.toBeUndefined()

    // Regular member is blocked when disabled
    mocks.getSessionFromCtx.mockResolvedValue({ user: { id: 'mem-1' } })
    mocks.findByID.mockResolvedValue({ id: 'mem-1', role: 'member', twoFactorEnabled: false })
    await expect(
      beforeHandler({ path: '/two-factor/generate-backup-codes', context: {} } as any),
    ).rejects.toMatchObject({
      body: expect.objectContaining({ code: 'TWO_FACTOR_DISABLED_BY_ADMIN' }),
    })

    // Mandatory post-auth redirect resolves to twoFactorSetup when member needs setup
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          signedIn: true,
          needsSetup: true,
          setupPath: '/setup-2fa',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    try {
      const dest = await resolvePostAuthDestination({ redirectUrl: '/account' })
      expect(dest.needsSetup).toBe(true)
      expect(dest.destination).toBe('/setup-2fa?redirect=%2Faccount')
    } finally {
      globalThis.fetch = origFetch
    }
  })

  it('applies memberTwoFactorMode to UserDashboard visibility and TwoFactorSetupBlock fallback UI', () => {
    const renderDashboard = (user: any, memberTwoFactorMode: 'disabled' | 'optional' | 'required') => {
      mocks.sessionUser = user
      return renderToStaticMarkup(
        React.createElement(AuthSettingsProvider, {
          children: React.createElement(UserDashboard, {}),
          settings: {
            enableRegistration: true,
            enableMagicLink: false,
            enableMagicLinkSignUp: false,
            enablePhoneNumberAuth: false,
            requireEmailVerification: false,
            requireUserApproval: false,
            memberTwoFactorMode,
            forceAdminPanelTwoFactor: false,
            enableTwoFactor: memberTwoFactorMode !== 'disabled',
            requireTwoFactor: memberTwoFactorMode === 'required',
            enableStaffTwoFactor: true,
            googleOAuth: { enabled: false },
            githubOAuth: { enabled: false },
            twitterOAuth: { enabled: false },
            linkedinOAuth: { enabled: false },
          },
        }),
      )
    }

    // Disabled -> hidden for member, still visible for Moderator/Editor/Admin
    const memberDisabledHtml = renderDashboard({ id: 'm1', role: 'member' }, 'disabled')
    expect(memberDisabledHtml).not.toContain('/account/custom-security')

    const moderatorDisabledHtml = renderDashboard({ id: 'mod1', role: 'moderator' }, 'disabled')
    expect(moderatorDisabledHtml).toContain('/account/custom-security')

    const memberOptionalHtml = renderDashboard({ id: 'm1', role: 'member' }, 'optional')
    expect(memberOptionalHtml).toContain('/account/custom-security')

    const memberRequiredHtml = renderDashboard({ id: 'm1', role: 'member' }, 'required')
    expect(memberRequiredHtml).toContain('/account/custom-security')

    const optionalSecurityHtml = renderToStaticMarkup(
      React.createElement(AccountSecurityBlock, {
        initialStatus: {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: true,
          requiredForUser: false,
          twoFactorEnabled: false,
          needsSetup: false,
          signedIn: true,
        },
      }),
    )
    expect(optionalSecurityHtml).toContain('rounded-3xl')
    expect(optionalSecurityHtml).toContain('p-6 sm:p-8 space-y-6')
    expect(optionalSecurityHtml).toContain('data-slot="account-security-feedback-slot"')
    expect(optionalSecurityHtml).toContain('Enable Authenticator App')

    // TwoFactorSetupBlock shows policy notice instead of infinite loading when disabled
    const disabledSetupHtml = renderToStaticMarkup(
      React.createElement(TwoFactorSetupBlock, {
        initialStatus: {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: false,
          requiredForUser: false,
          twoFactorEnabled: false,
          needsSetup: false,
        },
      }),
    )
    expect(disabledSetupHtml).toContain('Two-factor authentication is currently disabled by site policy')
  })

  it('enforces forceAdminPanelTwoFactor for Admin, Editor, Moderator, and any custom role with Admin Panel access while leaving members unaffected', () => {
    const forceAdminOnly = {
      memberTwoFactorMode: 'disabled' as const,
      forceAdminPanelTwoFactor: true,
    }

    configureRoleChecks({
      roles: {
        Moderator: 'moderator',
        SupportManager: 'support_manager',
        CustomerVip: 'customer_vip',
      },
      canAccessAdminRoles: ['moderator', 'support_manager'],
    })

    try {
      for (const adminRole of ['admin', 'editor', 'moderator', 'support_manager'] as const) {
        const policy = evaluateUserTwoFactorPolicy({
          user: { id: `u-${adminRole}`, role: adminRole, twoFactorEnabled: false },
          authSettings: forceAdminOnly,
        })
        expect(policy.canAccessAdminPanel).toBe(true)
        expect(policy.isStaff).toBe(true)
        expect(policy.allowedForUser).toBe(true)
        expect(policy.requiredForUser).toBe(true)
        expect(policy.needsSetup).toBe(true)
      }

      // Roles without Admin Panel access are not forced by forceAdminPanelTwoFactor
      for (const nonAdminRole of ['member', 'customer_vip'] as const) {
        const policy = evaluateUserTwoFactorPolicy({
          user: { id: `u-${nonAdminRole}`, role: nonAdminRole, twoFactorEnabled: false },
          authSettings: forceAdminOnly,
        })
        expect(policy.canAccessAdminPanel).toBe(false)
        expect(policy.requiredForUser).toBe(false)
        expect(policy.needsSetup).toBe(false)
      }

      // Also works seamlessly with custom canAccessAdmin predicate
      configureRoleChecks({
        canAccessAdmin: (user: any) => user?.role === 'billing_ops' || user?.role === 'admin',
      })
      const billingPolicy = evaluateUserTwoFactorPolicy({
        user: { id: 'u-bill', role: 'billing_ops', twoFactorEnabled: false },
        authSettings: forceAdminOnly,
      })
      expect(billingPolicy.canAccessAdminPanel).toBe(true)
      expect(billingPolicy.isStaff).toBe(true)
      expect(billingPolicy.requiredForUser).toBe(true)
      expect(billingPolicy.needsSetup).toBe(true)

      // When unchecked, admin-panel roles manage optional personal 2FA from their User Account without being forced
      const optionalStaff = evaluateUserTwoFactorPolicy({
        user: { id: 'u-bill', role: 'billing_ops', twoFactorEnabled: false },
        authSettings: { memberTwoFactorMode: 'disabled', forceAdminPanelTwoFactor: false },
      })
      expect(optionalStaff.allowedForUser).toBe(true)
      expect(optionalStaff.requiredForUser).toBe(false)
      expect(optionalStaff.needsSetup).toBe(false)
    } finally {
      configureRoleChecks({})
    }
  })

  it('renders forced 2FA onboarding and optional management inside Admin Account TwoFactorUserFieldClient', async () => {
    const forcedAccountFieldHtml = renderToStaticMarkup(
      React.createElement(TwoFactorUserFieldClient, {
        initialTargetUserId: 'admin-1',
        initialIsSelf: true,
        initialViewerIsAdmin: true,
        initialRedirectTo: '/admin/collections/orders',
        initialStatus: {
          isAdmin: true,
          isEditor: false,
          isStaff: true,
          allowedForUser: true,
          requiredForUser: true,
          twoFactorEnabled: false,
          needsSetup: true,
        },
      }),
    )
    expect(forcedAccountFieldHtml).toContain('Required Security Setup')
    expect(forcedAccountFieldHtml).toContain(
      'Two-factor authentication is required before accessing the Admin Panel',
    )
    expect(forcedAccountFieldHtml).toContain('Sign out')

    const optionalAccountFieldHtml = renderToStaticMarkup(
      React.createElement(TwoFactorUserFieldClient, {
        initialTargetUserId: 'admin-1',
        initialIsSelf: true,
        initialViewerIsAdmin: true,
        initialStatus: {
          isAdmin: true,
          isEditor: false,
          isStaff: true,
          allowedForUser: true,
          requiredForUser: false,
          twoFactorEnabled: false,
          needsSetup: false,
        },
      }),
    )
    expect(optionalAccountFieldHtml).not.toContain('Required Security Setup')
    expect(optionalAccountFieldHtml).toContain('Two-Factor Authentication')

    const enrolledOnboardingHtml = renderToStaticMarkup(
      React.createElement(TwoFactorSelfService, {
        initialStatus: {
          isAdmin: true,
          isEditor: false,
          isStaff: true,
          allowedForUser: true,
          requiredForUser: true,
          twoFactorEnabled: true,
          needsSetup: false,
        },
        redirectTo: '/admin/collections/orders',
        showSignOut: true,
      }),
    )
    expect(enrolledOnboardingHtml).toContain('Continue to Admin Panel')
    expect(enrolledOnboardingHtml).toContain('/admin/collections/orders')
    expect(enrolledOnboardingHtml).toContain('Sign out')
  })
})

describe('End-to-End Frontend Login, Signup, API, Action & Page 2FA Enforcement', () => {
  beforeEach(() => {
    mocks.findByID.mockReset()
    mocks.findGlobal.mockReset()
    mocks.getSessionFromCtx.mockReset()
    mocks.deleteSessionCookie.mockReset()
    mocks.payloadAuth.mockReset()
    mocks.payloadAuth.mockResolvedValue({ user: null })
    mocks.requestHeaders = new Headers()
    mocks.appSettingsCache.mockResolvedValue({
      loginSlug: 'login',
      registerSlug: 'register',
      forgotPasswordSlug: 'forgot-password',
      passwordResetSlug: 'password-reset',
      twoFactorSlug: 'two-factor',
      twoFactorSetupSlug: 'two-factor/setup',
    })
  })

  it('safely extracts ?redirect and ?redirectTo while rejecting open redirects', () => {
    expect(extractSafeRedirectFromSearch('?redirectTo=%2Fcheckout%3Fstep%3D2')).toBe(
      '/checkout?step=2',
    )
    expect(extractSafeRedirectFromSearch('?redirect=%2Faccount&redirectTo=%2Forders')).toBe(
      '/account',
    )
    expect(extractSafeRedirectFromSearch('?redirect=//evil.com', '/fallback')).toBe('/fallback')
    expect(normalizeToSafeInternalRedirect('https://example.com/cart?a=1', 'https://example.com')).toBe(
      '/cart?a=1',
    )
    expect(normalizeToSafeInternalRedirect('https://evil.com/phish', 'https://example.com')).toBe('')

    const resolved = resolveTwoFactorPathsFromSettings({
      loginSlug: 'signin',
      registerSlug: 'signup',
      twoFactorSlug: 'mfa/verify',
      twoFactorSetupSlug: 'mfa/setup',
    })
    expect(resolved.twoFactorPath).toBe('/mfa/verify')
    expect(resolved.twoFactorSetupPath).toBe('/mfa/setup')
    expect(isTwoFactorFrontendExemptPath('/signin', resolved.authExemptSlugs)).toBe(true)
    expect(isTwoFactorFrontendExemptPath('/mfa/setup', resolved.authExemptSlugs)).toBe(true)
    expect(isTwoFactorFrontendExemptPath('/checkout', resolved.authExemptSlugs)).toBe(false)
    expect(
      buildTwoFactorSetupRedirectPath({
        currentPath: '/checkout',
        currentSearch: '?step=2',
        setupPath: resolved.twoFactorSetupPath,
        twoFactorPath: resolved.twoFactorPath,
      }),
    ).toBe('/mfa/setup?redirect=%2Fcheckout%3Fstep%3D2')
  })

  it('blocks sensitive Better Auth mutations in twoFactorAccessGuard while needsSetup is true and preserves redirect on passwordless 2FA callbacks', async () => {
    mocks.findGlobal.mockResolvedValue({ memberTwoFactorMode: 'required' })
    mocks.findByID.mockResolvedValue({ id: 'member-1', role: 'member', twoFactorEnabled: false })
    mocks.getSessionFromCtx.mockResolvedValue({ user: { id: 'member-1' }, session: { token: 't1' } })

    const accessPlugin = twoFactorAccessGuard() as any
    const setupLockHook = accessPlugin.hooks.before[1]
    expect(setupLockHook.matcher({ path: '/change-password' })).toBe(true)
    expect(setupLockHook.matcher({ path: '/update-user' })).toBe(true)
    expect(setupLockHook.matcher({ path: '/two-factor/enable' })).toBe(false)

    await expect(
      setupLockHook.handler({ path: '/change-password', context: {} }),
    ).rejects.toThrow('Two-factor authentication setup is required')

    // Preserves callbackURL redirect on /magic-link/verify & /callback/* when already 2FA-enabled
    mocks.findByID.mockResolvedValue({ id: 'member-2', role: 'member', twoFactorEnabled: true })
    mocks.findGlobal.mockImplementation(async ({ slug }: any) =>
      slug === 'settings'
        ? { twoFactorSlug: 'verify-2fa' }
        : { memberTwoFactorMode: 'required' },
    )
    const gatePlugin = twoFactorGate() as any
    const gateHook = gatePlugin.hooks.after[0]
    const deleteSession = vi.fn().mockResolvedValue(undefined)
    const setSignedCookie = vi.fn().mockResolvedValue(undefined)

    await expect(
      gateHook.handler({
        path: '/magic-link/verify',
        request: { url: 'http://localhost:3030/api/auth/magic-link/verify?token=abc&callbackURL=%2Fcheckout' },
        context: {
          baseURL: 'http://localhost:3030/api/auth',
          secret: 'sec',
          newSession: { user: { id: 'member-2', twoFactorEnabled: true }, session: { token: 's2' } },
          internalAdapter: {
            deleteSession,
            createVerificationValue: vi.fn().mockResolvedValue(undefined),
          },
          createAuthCookie: () => ({ name: 'two_factor', attributes: {} }),
        },
        setSignedCookie,
        redirect: (url: string) => new Error(`GATE_REDIRECT:${url}`),
      }),
    ).rejects.toThrow('GATE_REDIRECT:http://localhost:3030/verify-2fa?redirect=%2Fcheckout')
  })

  it('blocks protected /api/* requests and server actions when needsTwoFactorSetup is true, while allowing setup & auth routes', async () => {
    __resetProxyStatusCacheForTests()
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          maintenance: false,
          signedIn: true,
          needsTwoFactorSetup: true,
          twoFactorPath: '/two-factor',
          twoFactorSetupPath: '/two-factor/setup',
          authExemptSlugs: ['/login', '/register'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    try {
      // Protected API blocked with 403
      const ordersRes = await asaasProxy(
        new NextRequest('http://localhost:3030/api/orders', {
          headers: { cookie: 'better-auth.session_token=abc' },
        }),
      )
      expect(ordersRes.status).toBe(403)
      const ordersJson = await ordersRes.json()
      expect(ordersJson.code).toBe('TWO_FACTOR_SETUP_REQUIRED')
      expect(ordersJson.setupPath).toBe('/two-factor/setup')

      // Exempt setup / auth / public catalog GET routes allowed
      const statusPass = await asaasProxy(
        new NextRequest('http://localhost:3030/api/two-factor-status', {
          headers: { cookie: 'better-auth.session_token=abc' },
        }),
      )
      expect(statusPass.status).toBe(200)

      const authEnablePass = await asaasProxy(
        new NextRequest('http://localhost:3030/api/auth/two-factor/enable', {
          method: 'POST',
          headers: { cookie: 'better-auth.session_token=abc' },
        }),
      )
      expect(authEnablePass.status).toBe(200)

      const publicProductsPass = await asaasProxy(
        new NextRequest('http://localhost:3030/api/products', {
          method: 'GET',
          headers: { cookie: 'better-auth.session_token=abc' },
        }),
      )
      expect(publicProductsPass.status).toBe(200)
    } finally {
      globalThis.fetch = origFetch
    }

    // Server action guard blocks un-enrolled member but exempts mustResetPassword & enrolled users
    mocks.findGlobal.mockImplementation(async ({ slug }: any) =>
      slug === 'settings'
        ? { twoFactorSetupSlug: 'custom-setup' }
        : { memberTwoFactorMode: 'required' },
    )
    const unEnrolledMember = {
      id: 'm1',
      role: 'member',
      twoFactorEnabled: false,
      mustResetPassword: false,
    }
    mocks.payloadAuth.mockResolvedValue({ user: unEnrolledMember })
    mocks.findByID.mockResolvedValue(unEnrolledMember)
    const blockedAction = await enforceActionTwoFactorSetup(
      { auth: mocks.payloadAuth, findByID: mocks.findByID, findGlobal: mocks.findGlobal },
      new Headers({ cookie: 'better-auth.session_token=t1' }),
    )
    expect(blockedAction.blocked).toBe(true)
    if (blockedAction.blocked) {
      expect(blockedAction.code).toBe('TWO_FACTOR_SETUP_REQUIRED')
      expect(blockedAction.setupPath).toBe('/custom-setup')
    }

    const mustResetMember = { ...unEnrolledMember, mustResetPassword: true }
    mocks.payloadAuth.mockResolvedValue({ user: mustResetMember })
    mocks.findByID.mockResolvedValue(mustResetMember)
    const allowedDuringReset = await enforceActionTwoFactorSetup(
      { auth: mocks.payloadAuth, findByID: mocks.findByID, findGlobal: mocks.findGlobal },
      new Headers({ cookie: 'better-auth.session_token=t1' }),
    )
    expect(allowedDuringReset.blocked).toBe(false)
  })

  it('enforces mandatory 2FA setup on SSR frontend pages and in client TwoFactorSetupGuard', async () => {
    mocks.requestHeaders = new Headers({ cookie: 'better-auth.session_token=m1' })
    const unEnrolled = { id: 'm1', role: 'member', twoFactorEnabled: false, mustResetPassword: false }
    mocks.payloadAuth.mockResolvedValue({ user: unEnrolled })
    mocks.findByID.mockResolvedValue(unEnrolled)
    mocks.findGlobal.mockResolvedValue({ memberTwoFactorMode: 'required' })

    // Exempt routes do not redirect
    await expect(
      enforceFrontendTwoFactorSetup({ url: '/two-factor/setup' }),
    ).resolves.toBeUndefined()
    await expect(
      enforceFrontendTwoFactorSetup({ url: '/login' }),
    ).resolves.toBeUndefined()

    // Protected frontend route triggers NEXT_REDIRECT to /two-factor/setup with preserved query
    await expect(
      enforceFrontendTwoFactorSetup({
        url: '/checkout',
        searchParams: Promise.resolve({ step: '2' }),
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/two-factor/setup?redirect=%2Fcheckout%3Fstep%3D2')

    // Client guard skips exempt paths and redirects non-exempt routes when needsSetup is true
    const origFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          signedIn: true,
          needsSetup: true,
          twoFactorPath: '/two-factor',
          setupPath: '/two-factor/setup',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    try {
      const targetOnCheckout = await resolveTwoFactorSetupGuardTarget({
        userId: 'm1',
        pathname: '/checkout',
        currentSearch: '?coupon=save',
        authSettings: { memberTwoFactorMode: 'required', forceAdminPanelTwoFactor: false },
      })
      expect(targetOnCheckout).toBe('/two-factor/setup?redirect=%2Fcheckout%3Fcoupon%3Dsave')

      const targetOnExemptLogin = await resolveTwoFactorSetupGuardTarget({
        userId: 'm1',
        pathname: '/login',
        authSettings: { memberTwoFactorMode: 'required', forceAdminPanelTwoFactor: false },
      })
      expect(targetOnExemptLogin).toBeNull()
    } finally {
      globalThis.fetch = origFetch
    }
  })

  it('keeps Admin Panel and Frontend 2FA status and permissions identical across toggles and protects users.twoFactorEnabled', async () => {
    // 1. Users.twoFactorEnabled cannot be overwritten by stale Admin UI form saves
    const twoFactorField = Users.fields.find((f: any) => f.name === 'twoFactorEnabled') as any
    expect(twoFactorField?.access?.update?.({ req: { user: { id: 'a1', role: 'admin' } } })).toBe(
      false,
    )

    // 2. When an admin-panel user enables 2FA in Admin Panel, Frontend endpoints & blocks see the exact same state and vice versa
    const editorEnrolled = {
      id: 'ed-sync-1',
      role: 'editor',
      twoFactorEnabled: true,
      mustResetPassword: false,
    }
    const findByID = vi.fn(async () => editorEnrolled)
    const findGlobal = vi.fn(async ({ slug }: any) => {
      if (slug === 'settings') return {}
      return { memberTwoFactorMode: 'disabled', forceAdminPanelTwoFactor: true }
    })
    const fakeReq: any = {
      url: 'http://localhost:3030/api/two-factor/policy-status',
      headers: new Headers(),
      user: { ...editorEnrolled, twoFactorEnabled: false }, // deliberately stale session user
      payload: { findByID, findGlobal },
    }

    const frontendRes = await twoFactorStatusEndpoint.handler(fakeReq)
    const frontendJson = await frontendRes.json()

    const adminEndpoint = twoFactorAdminEndpoints.find(
      (e) => e.path === '/two-factor/policy-status',
    )!
    const adminRes = await adminEndpoint.handler(fakeReq)
    const adminJson = await adminRes.json()

    expect(frontendJson.twoFactorEnabled).toBe(true)
    expect(adminJson.twoFactorEnabled).toBe(true)
    expect(frontendJson.requiredForUser).toBe(true)
    expect(adminJson.requiredForUser).toBe(true)
    expect(frontendJson.allowedForUser).toBe(true)
    expect(adminJson.allowedForUser).toBe(true)
    expect(frontendJson.needsSetup).toBe(false)
    expect(adminJson.needsSetup).toBe(false)

    // AccountSecurityBlock & TwoFactorSelfService both lock disable when requiredForUser: true & show Enabled
    const frontendSecurityHtml = renderToStaticMarkup(
      React.createElement(AccountSecurityBlock, {
        initialStatus: frontendJson,
      }),
    )
    const adminSelfServiceHtml = renderToStaticMarkup(
      React.createElement(TwoFactorSelfService, {
        initialStatus: adminJson,
      }),
    )
    expect(frontendSecurityHtml).toContain('Enabled')
    expect(adminSelfServiceHtml).toContain('Enabled')
    expect(frontendSecurityHtml).toContain('Required by policy')
    expect(adminSelfServiceHtml).toContain('Required by policy')
    expect(frontendSecurityHtml).not.toContain('Disable 2FA')
    expect(adminSelfServiceHtml).not.toContain('Disable 2FA')

    // 3. Custom admin-panel roles remain allowed for Security tile on Frontend UserDashboard even when memberTwoFactorMode === 'disabled'
    configureRoleChecks({
      canAccessAdminRoles: ['operations_lead'],
    })
    try {
      mocks.sessionUser = { id: 'ops-1', role: 'operations_lead' }
      const dashboardHtml = renderToStaticMarkup(
        React.createElement(AuthSettingsProvider, {
          children: React.createElement(UserDashboard, {}),
          settings: {
            enableRegistration: true,
            enableMagicLink: false,
            enableMagicLinkSignUp: false,
            enablePhoneNumberAuth: false,
            requireEmailVerification: false,
            requireUserApproval: false,
            memberTwoFactorMode: 'disabled',
            forceAdminPanelTwoFactor: false,
            enableTwoFactor: false,
            requireTwoFactor: false,
            enableStaffTwoFactor: true,
            googleOAuth: { enabled: false },
            githubOAuth: { enabled: false },
            twitterOAuth: { enabled: false },
            linkedinOAuth: { enabled: false },
          },
        }),
      )
      expect(dashboardHtml).toContain('/account/custom-security')
    } finally {
      configureRoleChecks({})
    }
  })

  it('formats and downloads 2FA recovery codes as a newline-separated .txt file across Frontend and Admin UI', async () => {
    const sampleCodes = [' a1b2c-3d4e5 ', '', 'f6g7h-8i9j0']
    expect(formatTwoFactorBackupCodesText(sampleCodes)).toBe('a1b2c-3d4e5\nf6g7h-8i9j0')

    const backupCardHtml = renderToStaticMarkup(
      React.createElement(TwoFactorBackupCodesCard, {
        dir: 'ltr',
        codes: ['a1b2c-3d4e5', 'f6g7h-8i9j0'],
        title: 'Save Your Recovery Backup Codes',
        warning: 'Store safely',
        copyAllLabel: 'Copy All Codes',
        copiedLabel: 'Copied',
        copiedCodes: false,
        onCopyCodes: vi.fn(),
        downloadLabel: 'Download (.txt)',
        downloadedLabel: 'Downloaded',
        downloadedCodes: false,
        onDownloadCodes: vi.fn(),
      }),
    )
    expect(backupCardHtml).toContain('Copy All Codes')
    expect(backupCardHtml).toContain('Download (.txt)')

    const clickSpy = vi.fn()
    const appendSpy = vi.fn()
    const removeSpy = vi.fn()
    const createdAnchors: Array<{ href: string; download: string }> = []
    const origDoc = (globalThis as any).document
    const origCreateUrl = URL.createObjectURL
    const origRevokeUrl = URL.revokeObjectURL
    let capturedBlob: Blob | null = null

    URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob
      return 'blob:asaas-backup-codes'
    }) as any
    URL.revokeObjectURL = vi.fn() as any
    ;(globalThis as any).document = {
      createElement: vi.fn(() => {
        const anchor = { href: '', download: '', style: {}, click: clickSpy }
        createdAnchors.push(anchor)
        return anchor
      }),
      body: {
        appendChild: appendSpy,
        removeChild: removeSpy,
      },
    }

    try {
      const ok = downloadTwoFactorBackupCodes(sampleCodes)
      expect(ok).toBe(true)
      expect(createdAnchors).toHaveLength(1)
      expect(createdAnchors[0].download).toBe('2fa-recovery-codes.txt')
      expect(createdAnchors[0].href).toBe('blob:asaas-backup-codes')
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(appendSpy).toHaveBeenCalledTimes(1)
      expect(removeSpy).toHaveBeenCalledTimes(1)
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:asaas-backup-codes')
      expect(capturedBlob).not.toBeNull()
      expect(await capturedBlob!.text()).toBe('a1b2c-3d4e5\nf6g7h-8i9j0')
    } finally {
      ;(globalThis as any).document = origDoc
      URL.createObjectURL = origCreateUrl
      URL.revokeObjectURL = origRevokeUrl
    }
  })

  it('keeps Admin Panel login 2FA inline while routing Frontend login 2FA to the Frontend challenge page', () => {
    // Admin login route skips global redirect so LoginForm displays its inline Admin 2FA step
    expect(
      resolveClientTwoFactorRedirectUrl({
        pathname: '/admin/login',
        search: '?redirect=%2Fadmin%2Fcollections%2Fpages',
      }),
    ).toBeNull()

    // Custom Admin route via data-asaas-admin-login marker or custom adminRoute also stays inline
    expect(
      resolveClientTwoFactorRedirectUrl({
        pathname: '/studio/login',
        adminLoginActive: true,
        twoFactorPath: '/two-factor',
      }),
    ).toBeNull()
    expect(
      resolveClientTwoFactorRedirectUrl({
        pathname: '/studio/login',
        adminRoute: '/studio',
      }),
    ).toBeNull()

    // Frontend login (even by an admin account) redirects cleanly to the Frontend 2FA block
    expect(
      resolveClientTwoFactorRedirectUrl({
        pathname: '/login',
        search: '',
        twoFactorPath: '/two-factor',
        defaultFrontendRedirect: '/account',
      }),
    ).toBe('/two-factor?redirect=%2Faccount')

    // Explicit ?redirect= and custom twoFactorSlug are preserved on Frontend login
    expect(
      resolveClientTwoFactorRedirectUrl({
        pathname: '/signin',
        search: '?redirect=%2Fcheckout',
        twoFactorPath: '/verify-2fa',
        defaultFrontendRedirect: '/account',
      }),
    ).toBe('/verify-2fa?redirect=%2Fcheckout')
  })

  it('does not render nested <form> tags inside TwoFactorSelfService (Payload admin form compatibility)', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const filePath = path.resolve(__dirname, 'admin/TwoFactorSelfService.client.tsx')
    const source = fs.readFileSync(filePath, 'utf8')
    expect(source).not.toMatch(/<form[\s>]/)
    expect(source).not.toMatch(/type="submit"/)
  })

  it('keeps shared two-factor message and redirect helpers free of "use client" directive (RSC compatibility)', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const messagesSource = fs.readFileSync(
      path.resolve(__dirname, 'twoFactorMessages.ts'),
      'utf8',
    )
    const redirectSafetySource = fs.readFileSync(
      path.resolve(__dirname, 'redirectSafety.ts'),
      'utf8',
    )

    expect(messagesSource.trimStart().startsWith("'use client'")).toBe(false)
    expect(messagesSource.trimStart().startsWith('"use client"')).toBe(false)
    expect(redirectSafetySource.trimStart().startsWith("'use client'")).toBe(false)
    expect(redirectSafetySource.trimStart().startsWith('"use client"')).toBe(false)
  })
})
