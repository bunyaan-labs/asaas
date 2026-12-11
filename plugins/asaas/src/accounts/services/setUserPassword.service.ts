import 'only-server'
import type { Payload } from 'payload'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { validatePasswordStrength } from '@/core'

export interface SetUserPasswordServiceArgs {
  payload: Payload
  userId: string
  password: string
}

export interface SetUserPasswordResult {
  success: boolean
  error?: string
}

export async function setUserPasswordService({
  payload,
  userId,
  password,
}: SetUserPasswordServiceArgs): Promise<SetUserPasswordResult> {
  try {
    const passwordValidation = validatePasswordStrength(password)
    if (!passwordValidation.isValid) {
      return {
        success: false,
        error:
          'Password must contain at least 8 characters, 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.',
      }
    }

    // Check if an existing credential account exists in `accounts` collection
    // Note: In Payload CMS with Better Auth, the relationship field to users is `user`
    const existingAccounts = await payload.find({
      collection: 'accounts' as any,
      where: {
        and: [
          { user: { equals: String(userId) } },
          { providerId: { equals: 'credential' } },
        ],
      },
      limit: 1,
      overrideAccess: true,
    })

    if (existingAccounts.docs.length > 0) {
      const existingAccount = existingAccounts.docs[0]
      if (existingAccount?.password) {
        try {
          const isSamePassword = await verifyPassword({
            hash: existingAccount.password,
            password,
          })
          if (isSamePassword) {
            return {
              success: false,
              error: 'New password cannot be the same as your old password.',
            }
          }
        } catch {
          // If existing hash format is unparseable or mock string, allow setting password
        }
      }

      const hashedPassword = await hashPassword(password)
      await payload.update({
        collection: 'accounts' as any,
        id: existingAccount.id,
        data: {
          password: hashedPassword,
          updatedAt: new Date(),
        },
        overrideAccess: true,
      })
    } else {
      const hashedPassword = await hashPassword(password)
      await payload.create({
        collection: 'accounts' as any,
        data: {
          user: String(userId),
          userId: String(userId),
          accountId: String(userId),
          providerId: 'credential',
          password: hashedPassword,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        overrideAccess: true,
      })
    }

    // Clear mustResetPassword flag so the user can freely access their account
    await payload.update({
      collection: 'users' as any,
      id: userId,
      data: {
        mustResetPassword: false,
      } as any,
      overrideAccess: true,
    })

    // Dispatch password changed security confirmation email to the user
    try {
      const user = await payload.findByID({
        collection: 'users' as any,
        id: userId,
        depth: 0,
        overrideAccess: true,
      })
      if (user?.email) {
        const { notifyPasswordChanged } = await import('../../export/notifications')
        await notifyPasswordChanged({
          payload,
          userId: String(userId),
          userName: user.name || null,
          userEmail: user.email,
          changedAt: new Date(),
        })
      }
    } catch (notifyErr) {
      payload.logger?.warn?.(
        `[setUserPasswordService] Failed to dispatch password change notification: ${notifyErr}`,
      )
    }

    return { success: true }
  } catch (err: any) {
    payload.logger.error(`[setUserPasswordService] Error: ${err?.message || err}`)
    return { success: false, error: err?.message || 'Failed to update user password.' }
  }
}
