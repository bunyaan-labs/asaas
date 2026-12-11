import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findByID: vi.fn(),
  findGlobal: vi.fn(),
  find: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('payload', () => ({
  getPayload: vi.fn().mockResolvedValue({
    findByID: mocks.findByID,
    findGlobal: mocks.findGlobal,
    find: mocks.find,
    count: mocks.count,
    update: mocks.update,
    delete: mocks.delete,
  }),
}))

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

vi.mock('@/core', () => ({
  getServerSideURL: () => 'http://localhost:3030',
}))

vi.mock('@/core/utils/validatePassword', () => ({
  validatePasswordStrength: (password?: string) => ({
    isValid: Boolean(password && password.length >= 8),
  }),
}))

vi.mock('../../multisites/securityDetectorsBridge', () => ({
  notifyMultisitesFailedLogin: vi.fn(),
}))

import { betterAuthOptions } from '../betterAuthOptions'
import { handleAsaasAuthRequest } from '../endpoints/authEndpoint'

const sessionHooks = (betterAuthOptions as any).databaseHooks.session.create

describe('sign-up session creation and revocation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.delete.mockResolvedValue({ docs: [] })
    mocks.findGlobal.mockResolvedValue({
      enableRegistration: true,
      requireUserApproval: false,
      requireEmailVerification: false,
    })
  })

  it('allows transient session creation on /sign-up/email when requireUserApproval is enabled (avoids 400 FAILED_TO_CREATE_SESSION)', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireUserApproval: true,
      requireEmailVerification: false,
    })
    mocks.findByID.mockResolvedValue({
      id: 'user-1',
      email: 'member@example.com',
      role: 'member',
      approveStatus: 'pending',
      emailVerified: false,
    })

    const result = await sessionHooks.before(
      { userId: 'user-1', token: 'transient-tok' },
      { path: '/sign-up/email' },
    )

    expect(result).toBeUndefined()
  })

  it('allows transient session creation on /sign-up/email when requireEmailVerification is enabled', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireUserApproval: false,
      requireEmailVerification: true,
    })
    mocks.findByID.mockResolvedValue({
      id: 'user-2',
      email: 'verify@example.com',
      role: 'member',
      approveStatus: 'approved',
      emailVerified: false,
    })

    const result = await sessionHooks.before(
      { userId: 'user-2', token: 'transient-tok-2' },
      { path: '/sign-up/email' },
    )

    expect(result).toBeUndefined()
  })

  it('still blocks /sign-in/email session creation when member is pending approval or unverified', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireUserApproval: true,
      requireEmailVerification: true,
    })
    mocks.findByID.mockResolvedValue({
      id: 'user-3',
      email: 'pending@example.com',
      role: 'member',
      approveStatus: 'pending',
      emailVerified: false,
    })

    await expect(
      sessionHooks.before({ userId: 'user-3', token: 'login-tok' }, { path: '/sign-in/email' }),
    ).rejects.toMatchObject({
      body: { code: 'accountPendingApprovalAndEmailUnverified' },
    })
  })

  it('revokes transient session after /sign-up/email when member requires approval or verification', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireUserApproval: true,
      requireEmailVerification: false,
    })
    mocks.findByID.mockResolvedValue({
      id: 'user-4',
      email: 'pending-after@example.com',
      role: 'member',
      approveStatus: 'pending',
      emailVerified: false,
    })

    await sessionHooks.after(
      { userId: 'user-4', token: 'transient-tok-4' },
      { path: '/sign-up/email' },
    )

    expect(mocks.delete).toHaveBeenCalledWith({
      collection: 'sessions',
      where: { token: { equals: 'transient-tok-4' } },
      overrideAccess: true,
    })
  })

  it('preserves session after /sign-up/email when created user is first admin or no restriction applies', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireUserApproval: true,
      requireEmailVerification: true,
    })
    mocks.findByID.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
      approveStatus: 'approved',
      emailVerified: true,
    })

    await sessionHooks.after(
      { userId: 'admin-1', token: 'admin-tok' },
      { path: '/sign-up/email' },
    )

    expect(mocks.delete).not.toHaveBeenCalled()
  })

  it('handleAsaasAuthRequest strips cookie, nullifies token, and deletes session using Payload `user` field on pending/unverified signup', async () => {
    const deleteMock = vi.fn().mockResolvedValue({ docs: [] })
    const payload = {
      findGlobal: vi.fn().mockResolvedValue({
        enableRegistration: true,
        requireUserApproval: true,
        requireEmailVerification: false,
      }),
      find: vi
        .fn()
        // Pre-signup user existence check -> not registered yet
        .mockResolvedValueOnce({ docs: [] })
        // Post-signup user lookup -> newly created pending member
        .mockResolvedValueOnce({
          docs: [
            {
              id: 'user-99',
              email: 'newmember@example.com',
              role: 'member',
              approveStatus: 'pending',
              emailVerified: false,
            },
          ],
        }),
      delete: deleteMock,
      betterAuth: {
        handler: vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              token: 'transient-session-token',
              user: { id: 'user-99', email: 'newmember@example.com' },
            }),
            {
              status: 200,
              headers: {
                'content-type': 'application/json',
                'set-cookie': 'better-auth.session_token=abc; Path=/; HttpOnly',
              },
            },
          ),
        ),
      },
      logger: { error: vi.fn(), info: vi.fn() },
    } as any

    const req = new Request('http://localhost:3030/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'New Member',
        email: 'newmember@example.com',
        password: 'Password123!',
        agreed: true,
      }),
    })

    const res = await handleAsaasAuthRequest(req, payload)
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toBeNull()

    const body = await res.json()
    expect(body).toEqual({
      token: null,
      user: { id: 'user-99', email: 'newmember@example.com' },
    })

    expect(deleteMock).toHaveBeenCalledWith({
      collection: 'sessions',
      where: {
        or: [
          { user: { equals: 'user-99' } },
          { token: { equals: 'transient-session-token' } },
        ],
      },
      overrideAccess: true,
    })
  })

  it('handleAsaasAuthRequest keeps session cookie and token when neither approval nor verification is required', async () => {
    const deleteMock = vi.fn().mockResolvedValue({ docs: [] })
    const payload = {
      findGlobal: vi.fn().mockResolvedValue({
        enableRegistration: true,
        requireUserApproval: false,
        requireEmailVerification: false,
      }),
      find: vi.fn().mockResolvedValueOnce({ docs: [] }),
      delete: deleteMock,
      betterAuth: {
        handler: vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              token: 'active-session-token',
              user: { id: 'user-100', email: 'instant@example.com' },
            }),
            {
              status: 200,
              headers: {
                'content-type': 'application/json',
                'set-cookie': 'better-auth.session_token=live; Path=/; HttpOnly',
              },
            },
          ),
        ),
      },
      logger: { error: vi.fn(), info: vi.fn() },
    } as any

    const req = new Request('http://localhost:3030/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Instant Member',
        email: 'instant@example.com',
        password: 'Password123!',
        agreed: true,
      }),
    })

    const res = await handleAsaasAuthRequest(req, payload)
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('better-auth.session_token=live')

    const body = await res.json()
    expect(body.token).toBe('active-session-token')
    expect(deleteMock).not.toHaveBeenCalled()
  })
})
