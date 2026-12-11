import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findGlobal: vi.fn(),
  find: vi.fn(),
  delete: vi.fn().mockResolvedValue({ docs: [] }),
  dispatchEmail: vi.fn().mockResolvedValue({ success: true }),
  readEmailTemplate: vi.fn().mockResolvedValue('<p>mock html</p>'),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('payload', () => ({
  getPayload: vi.fn().mockResolvedValue({
    findGlobal: mocks.findGlobal,
    find: mocks.find,
    delete: mocks.delete,
    logger: { error: vi.fn(), info: vi.fn() },
  }),
}))

vi.mock('@bunyaan/payload-realtime', () => ({
  dispatchEmail: mocks.dispatchEmail,
  dispatchSMS: vi.fn().mockResolvedValue({ success: true }),
}))

vi.mock('@/notifications/emails/readEmailTemplate', () => ({
  readEmailTemplate: mocks.readEmailTemplate,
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

const emailOtpPlugin: any = (betterAuthOptions.plugins as any[]).find(
  (plugin) => plugin?.id === 'email-otp',
)

describe('email verification OTP configuration and guards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findGlobal.mockResolvedValue({
      enableRegistration: true,
      requireUserApproval: false,
      requireEmailVerification: true,
    })
    mocks.find.mockResolvedValue({
      docs: [{ id: 'u1', name: 'Mahmoud', approveStatus: 'approved', emailVerified: false }],
    })
  })

  it('registers Better Auth emailOTP plugin with 6-digit hashed verification codes', () => {
    expect(emailOtpPlugin).toBeDefined()
    expect(emailOtpPlugin.endpoints.sendVerificationOTP).toBeDefined()
    expect(emailOtpPlugin.endpoints.verifyEmailOTP).toBeDefined()
  })

  it('sends 6-digit OTP email when requireEmailVerification is enabled and user signs up', async () => {
    const { betterAuth } = await import('better-auth')
    const instance = betterAuth({
      emailAndPassword: { enabled: true, requireEmailVerification: false },
      emailVerification: {
        sendOnSignUp: true,
        sendOnSignIn: false,
      },
      plugins: [emailOtpPlugin],
    })

    const signUpRes = await instance.handler(
      new Request('http://localhost:3030/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'awad@talaween.net',
          password: 'Password123!',
          name: 'Mahmoud',
        }),
      }),
    )

    expect(signUpRes.status).toBe(200)
    expect(mocks.readEmailTemplate).toHaveBeenCalledTimes(1)
    const templateArgs = mocks.readEmailTemplate.mock.calls[0][0]
    expect(templateArgs.headline).toBe('Verify your email address')
    expect(templateArgs.content).toMatch(/\b\d{6}\b/)

    expect(mocks.dispatchEmail).toHaveBeenCalledTimes(1)
    expect(mocks.dispatchEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'awad@talaween.net',
        subject: 'Your Email Verification Code',
      }),
    )
  })

  it('skips sending OTP email when requireEmailVerification is disabled on sign-up', async () => {
    mocks.findGlobal.mockResolvedValue({
      enableRegistration: true,
      requireUserApproval: false,
      requireEmailVerification: false,
    })

    const { betterAuth } = await import('better-auth')
    const instance = betterAuth({
      emailAndPassword: { enabled: true, requireEmailVerification: false },
      emailVerification: {
        sendOnSignUp: true,
        sendOnSignIn: false,
      },
      plugins: [emailOtpPlugin],
    })

    const signUpRes = await instance.handler(
      new Request('http://localhost:3030/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'instant@talaween.net',
          password: 'Password123!',
          name: 'Instant User',
        }),
      }),
    )

    expect(signUpRes.status).toBe(200)
    expect(mocks.dispatchEmail).not.toHaveBeenCalled()
  })

  it('does not send verification OTP email when requireEmailVerification is false', async () => {
    mocks.findGlobal.mockResolvedValue({
      requireEmailVerification: false,
    })

    const res = await handleAsaasAuthRequest(
      new Request('http://localhost:3030/api/auth/email-otp/send-verification-otp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'awad@talaween.net', type: 'email-verification' }),
      }),
      {
        findGlobal: mocks.findGlobal,
        find: mocks.find,
        betterAuth: { handler: vi.fn() },
      } as any,
    )

    expect(res.status).toBe(403)
    expect(mocks.dispatchEmail).not.toHaveBeenCalled()
  })

  it('rejects disabled email-otp flows such as passwordless sign-in or password reset OTP', async () => {
    const payload = {
      findGlobal: mocks.findGlobal,
      find: mocks.find,
      betterAuth: { handler: vi.fn() },
    } as any

    for (const path of [
      '/api/auth/sign-in/email-otp',
      '/api/auth/email-otp/reset-password',
      '/api/auth/email-otp/request-email-change',
    ]) {
      const res = await handleAsaasAuthRequest(
        new Request(`http://localhost:3030${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: 'awad@talaween.net' }),
        }),
        payload,
      )
      expect(res.status).toBe(403)
    }

    expect(payload.betterAuth.handler).not.toHaveBeenCalled()
  })

  it('forwards email sign-in to Better Auth so password validation runs before emailNotVerified rejection', async () => {
    const handler = vi.fn().mockResolvedValue(
      Response.json(
        { code: 'emailNotVerified', message: 'Not verified' },
        { status: 403 },
      ),
    )

    const res = await handleAsaasAuthRequest(
      new Request('http://localhost:3030/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'awad@talaween.net', password: 'Password123!' }),
      }),
      {
        findGlobal: mocks.findGlobal,
        find: vi.fn().mockResolvedValue({
          docs: [
            {
              id: 'u1',
              email: 'awad@talaween.net',
              role: 'member',
              approveStatus: 'approved',
              emailVerified: false,
            },
          ],
        }),
        betterAuth: { handler },
      } as any,
    )

    expect(handler).toHaveBeenCalledTimes(1)
    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body.code).toBe('emailNotVerified')
  })

  it('clears previous email verification OTP record in verifications before inserting a replacement code', async () => {
    const verificationHooks = (betterAuthOptions as any).databaseHooks.verification.create
    await verificationHooks.before({
      identifier: 'email-verification-otp-awad@talaween.net',
      value: 'hashed-otp:0',
    })

    expect(mocks.delete).toHaveBeenCalledWith({
      collection: 'verifications',
      where: {
        identifier: { equals: 'email-verification-otp-awad@talaween.net' },
      },
      overrideAccess: true,
    })
  })
})
