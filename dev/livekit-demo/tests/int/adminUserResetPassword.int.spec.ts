// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { adminResetPasswordService } from '../../../../plugins/asaas/src/accounts/services/adminResetPassword.service'
import { setUserPasswordService } from '../../../../plugins/asaas/src/accounts/services/setUserPassword.service'
import { magicResetEndpoint } from '../../../../plugins/asaas/src/auth/endpoints/magicResetEndpoint'
import { Users, userFields } from '../../../../plugins/asaas/src/accounts/collections/users'
import { hashPassword, verifyPassword } from 'better-auth/crypto'

describe('Admin User Creation & Password Reset Architecture', () => {
  describe('Users Collection Schema & Hooks', () => {
    it('includes phoneNumber field in userFields', () => {
      const phoneField = userFields.find((f: any) => f.name === 'phoneNumber')
      expect(phoneField).toBeDefined()
      expect((phoneField as any).type).toBe('text')
      expect((phoneField as any).unique).toBe(true)
    })

    it('includes mustResetPassword field with sidebar placement', () => {
      const resetField = userFields.find((f: any) => f.name === 'mustResetPassword')
      expect(resetField).toBeDefined()
      expect((resetField as any).type).toBe('checkbox')
      expect((resetField as any).defaultValue).toBe(false)
      expect((resetField as any).admin?.position).toBe('sidebar')
    })

    it('includes resetPasswordAction UI field with ResetPasswordButton component', () => {
      const actionField = userFields.find((f: any) => f.name === 'resetPasswordAction')
      expect(actionField).toBeDefined()
      expect((actionField as any).type).toBe('ui')
      expect((actionField as any).admin?.components?.Field).toBe(
        '@bunyaan/asaas/admin/ResetPasswordButton#ResetPasswordButton',
      )
    })

    it('includes hidden resetPasswordToken and resetPasswordTokenExpires fields', () => {
      const tokenField = userFields.find((f: any) => f.name === 'resetPasswordToken')
      expect(tokenField).toBeDefined()
      expect((tokenField as any).admin?.hidden).toBe(true)

      const expiryField = userFields.find((f: any) => f.name === 'resetPasswordTokenExpires')
      expect(expiryField).toBeDefined()
      expect((expiryField as any).admin?.hidden).toBe(true)
    })

    it('beforeValidate hook defaults agreed to true and assigns temp email for phone-only creations', async () => {
      const beforeValidateHook = Users.hooks?.beforeValidate?.[1] as any
      expect(typeof beforeValidateHook).toBe('function')

      // Case 1: Admin creating user without checking agreed
      const data1: any = { phoneNumber: '+966500000000' }
      const res1 = await beforeValidateHook({ data: data1, operation: 'create' })
      expect(res1.agreed).toBe(true)
      expect(res1.email).toBe('966500000000@temp-phone-auth.com')

      // Case 2: Admin creating standard email user
      const data2: any = { email: 'client@example.com' }
      const res2 = await beforeValidateHook({ data: data2, operation: 'create' })
      expect(res2.agreed).toBe(true)
      expect(res2.email).toBe('client@example.com')
    })

    it('beforeChange hook defaults mustResetPassword to true on user creation', async () => {
      const beforeChangeHook = Users.hooks?.beforeChange?.[0] as any
      expect(typeof beforeChangeHook).toBe('function')

      const data: any = { name: 'New User' }
      const res = await beforeChangeHook({ data, operation: 'create' })
      expect(res.mustResetPassword).toBe(true)
      expect(res.role).toBe('member')
      expect(res.approveStatus).toBe('approved')
    })
  })

  describe('adminResetPasswordService', () => {
    it('returns error when user is not found', async () => {
      const mockPayload: any = {
        findByID: vi.fn().mockResolvedValue(null),
        logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
      }

      const result = await adminResetPasswordService({
        payload: mockPayload,
        userId: 'non-existent',
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('User not found.')
    })

    it('dispatches via SMS when user primary registration is mobile phone', async () => {
      let updatedUserDoc: any = null
      const mockPayload: any = {
        findByID: vi.fn().mockResolvedValue({
          id: 'user-phone-1',
          name: 'Ahmed',
          phoneNumber: '+966512345678',
          email: '966512345678@temp-phone-auth.com',
        }),
        update: vi.fn().mockImplementation(async ({ data }) => {
          updatedUserDoc = data
          return { id: 'user-phone-1', ...data }
        }),
        sendSMS: vi.fn().mockResolvedValue({ success: true }),
        logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
      }

      const result = await adminResetPasswordService({
        payload: mockPayload,
        userId: 'user-phone-1',
      })

      expect(result.success).toBe(true)
      expect(result.channel).toBe('SMS')
      expect(result.recipient).toBe('+966512345678')
      expect(updatedUserDoc).toBeDefined()
      expect(updatedUserDoc.mustResetPassword).toBe(true)
      expect(typeof updatedUserDoc.resetPasswordToken).toBe('string')
      expect(updatedUserDoc.resetPasswordToken.length).toBe(64) // 32 bytes hex
      expect(updatedUserDoc.resetPasswordTokenExpires).toBeDefined()
    })

    it('dispatches via Email when user registration is standard or social', async () => {
      let sentEmail: any = null
      let updatedUserDoc: any = null

      const mockPayload: any = {
        findByID: vi.fn().mockResolvedValue({
          id: 'user-email-1',
          name: 'Sarah',
          email: 'sarah@example.com',
        }),
        update: vi.fn().mockImplementation(async ({ data }) => {
          updatedUserDoc = data
          return { id: 'user-email-1', ...data }
        }),
        sendEmail: vi.fn().mockImplementation(async (emailArgs) => {
          sentEmail = emailArgs
          return true
        }),
        logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
      }

      const result = await adminResetPasswordService({
        payload: mockPayload,
        userId: 'user-email-1',
      })

      expect(result.success).toBe(true)
      expect(result.channel).toBe('Email')
      expect(result.recipient).toBe('sarah@example.com')
      expect(sentEmail).toBeDefined()
      expect(sentEmail.to).toBe('sarah@example.com')
      expect(sentEmail.subject).toBe('Set Your Account Password')
      expect(sentEmail.html).toContain('/api/auth/magic-reset?token=')
      expect(updatedUserDoc.mustResetPassword).toBe(true)
    })
  })

  describe('setUserPasswordService', () => {
    it('rejects passwords shorter than 8 characters', async () => {
      const mockPayload: any = {
        logger: { error: vi.fn() },
      }

      const res = await setUserPasswordService({
        payload: mockPayload,
        userId: 'user-1',
        password: '123',
      })

      expect(res.success).toBe(false)
      expect(res.error).toContain('at least 8 characters')
    })

    it('rejects passwords failing complexity regex', async () => {
      const mockPayload: any = {
        logger: { error: vi.fn() },
      }

      const res = await setUserPasswordService({
        payload: mockPayload,
        userId: 'user-1',
        password: 'alllowercase123',
      })

      expect(res.success).toBe(false)
      expect(res.error).toContain('special character')
    })

    it('creates credential account and clears mustResetPassword on user', async () => {
      let createdAccount: any = null
      let updatedUser: any = null

      const mockPayload: any = {
        find: vi.fn().mockResolvedValue({ docs: [] }), // no existing credential account
        create: vi.fn().mockImplementation(async ({ data }) => {
          createdAccount = data
          return { id: 'acc-1', ...data }
        }),
        update: vi.fn().mockImplementation(async ({ data }) => {
          updatedUser = data
          return { id: 'user-1', ...data }
        }),
        logger: { error: vi.fn() },
      }

      const testPassword = 'StrongPassword123!'
      const res = await setUserPasswordService({
        payload: mockPayload,
        userId: 'user-1',
        password: testPassword,
      })

      expect(res.success).toBe(true)
      expect(createdAccount).toBeDefined()
      expect(createdAccount.user).toBe('user-1')
      expect(createdAccount.userId).toBe('user-1')
      expect(createdAccount.providerId).toBe('credential')
      expect(typeof createdAccount.password).toBe('string')

      // Verify the hashed password with Better Auth's verifyPassword
      const isValid = await verifyPassword({
        hash: createdAccount.password,
        password: testPassword,
      })
      expect(isValid).toBe(true)

      // Verify mustResetPassword was cleared to false
      expect(updatedUser.mustResetPassword).toBe(false)
    })

    it('updates existing credential account when present', async () => {
      let updatedAccount: any = null

      const mockPayload: any = {
        find: vi.fn().mockResolvedValue({
          docs: [{ id: 'existing-acc-id', providerId: 'credential', password: 'old-hash' }],
        }),
        update: vi.fn().mockImplementation(async ({ collection, data }) => {
          if (collection === 'accounts') {
            updatedAccount = data
          }
          return { id: 'doc-id', ...data }
        }),
        logger: { error: vi.fn() },
      }

      const testPassword = 'NewSecretPassword999#'
      const res = await setUserPasswordService({
        payload: mockPayload,
        userId: 'user-1',
        password: testPassword,
      })

      expect(res.success).toBe(true)
      expect(updatedAccount).toBeDefined()
      const isValid = await verifyPassword({
        hash: updatedAccount.password,
        password: testPassword,
      })
      expect(isValid).toBe(true)
    })

    it('rejects password if it matches the existing old password', async () => {
      const oldPassword = 'OldPassword123!'
      const oldHash = await hashPassword(oldPassword)

      const mockPayload: any = {
        find: vi.fn().mockResolvedValue({
          docs: [{ id: 'existing-acc-id', providerId: 'credential', password: oldHash }],
        }),
        update: vi.fn(),
        logger: { error: vi.fn() },
      }

      const res = await setUserPasswordService({
        payload: mockPayload,
        userId: 'user-1',
        password: oldPassword,
      })

      expect(res.success).toBe(false)
      expect(res.error).toBe('New password cannot be the same as your old password.')
      expect(mockPayload.update).not.toHaveBeenCalled()
    })
  })

  describe('magicResetEndpoint', () => {
    it('redirects with error if token is missing', async () => {
      const mockReq: any = {
        url: 'http://localhost:3030/api/auth/magic-reset',
        payload: { logger: { error: vi.fn() } },
      }

      const response = await (magicResetEndpoint.handler as any)(mockReq)
      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toContain('error=missing_token')
    })

    it('redirects with error if token is invalid or expired', async () => {
      const mockReq: any = {
        url: 'http://localhost:3030/api/auth/magic-reset?token=invalid-tok',
        payload: {
          find: vi.fn().mockResolvedValue({ docs: [] }),
          logger: { error: vi.fn() },
        },
      }

      const response = await (magicResetEndpoint.handler as any)(mockReq)
      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toContain('error=invalid_or_expired')
    })

    it('authenticates user, sets session cookie and redirects to /password-reset when token is valid', async () => {
      let sessionCreated: any = null
      let userUpdated: any = null

      const mockReq: any = {
        url: 'http://localhost:3030/api/auth/magic-reset?token=valid-secret-token',
        payload: {
          find: vi.fn().mockResolvedValue({
            docs: [{ id: 'user-valid', email: 'test@example.com' }],
          }),
          update: vi.fn().mockImplementation(async ({ data }) => {
            userUpdated = data
            return { id: 'user-valid', ...data }
          }),
          create: vi.fn().mockImplementation(async ({ data }) => {
            sessionCreated = data
            return { id: 'session-id', ...data }
          }),
          logger: { error: vi.fn() },
        },
      }

      const response = await (magicResetEndpoint.handler as any)(mockReq)

      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toBe('http://localhost:3030/password-reset')

      // Verifies cookie is set
      const cookieHeader = response.headers.get('Set-Cookie')
      expect(cookieHeader).toContain('better-auth.session_token=')

      // Verifies token is invalidated
      expect(userUpdated.resetPasswordToken).toBeNull()
      expect(userUpdated.mustResetPassword).toBe(true)

      // Verifies session is created
      expect(sessionCreated).toBeDefined()
      expect(sessionCreated.user).toBe('user-valid')
    })
  })
})
