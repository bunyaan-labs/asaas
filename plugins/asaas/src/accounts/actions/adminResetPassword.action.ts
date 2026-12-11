'use server'

import { headers as getHeaders } from 'next/headers'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { adminResetPasswordService, type AdminResetPasswordResult } from '../services/adminResetPassword.service'
import { canAccessAdmin } from '@/auth/roleChecks'

export async function adminResetPasswordAction(data: { userId: string }): Promise<AdminResetPasswordResult> {
  const payload = await getResolvedPayload()

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user || !canAccessAdmin(user)) {
    return { success: false, error: 'Unauthorized: Admin privileges required to reset passwords.' }
  }

  if (!data?.userId) {
    return { success: false, error: 'Target user ID is required.' }
  }

  return adminResetPasswordService({
    payload,
    userId: String(data.userId),
  })
}
