'use server'

import { headers } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getPayload } from 'payload'
import { handleUserDeletionData } from '../../../auth/userDeletionPolicy'
import { enforceActionTwoFactorSetup } from '../../../auth/endpoints/resolveRequestUser'
import { RateLimiters } from '../../../core/middleware'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

type DeleteAccountResult = { success: true; message: string } | { success: false; message: string }

export const deleteAccount = async (): Promise<DeleteAccountResult> => {
  const payload = await getResolvedPayload()
  const requestHeaders = await headers()
  const session = await getServerSession(payload, requestHeaders)
  const userId = session?.user?.id

  if (!userId) {
    return { success: false, message: 'You must be signed in to delete your account.' }
  }

  const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
  if (twoFactorGateCheck.blocked) {
    return { success: false, message: twoFactorGateCheck.error }
  }

  // Rate limit: 3 deletion attempts per hour per user
  try {
    await RateLimiters.auth.consume(`delete_account:${userId}`)
  } catch (error: any) {
    if (error?.code === 'ASAAS_6001') {
      return {
        success: false,
        message: 'Too many deletion attempts. Please try again later.',
      }
    }
    // Don't block on rate limit errors, just log
    console.warn('[deleteAccount] Rate limit check failed:', error)
  }

  try {
    await handleUserDeletionData({
      payload,
      userId: String(userId),
    })

    await payload.delete({
      collection: 'users',
      where: {
        id: {
          equals: String(userId),
        },
      },
      overrideAccess: true,
      context: {
        skipUserDeletionCleanup: true,
      },
    })

    return { success: true, message: 'Your account has been deleted successfully.' }
  } catch (error) {
    console.log('Error deleting user account:', error)

    return {
      success: false,
      message: error instanceof Error ? error.message : 'Failed to delete account.',
    }
  }
}
