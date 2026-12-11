'use server'

import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import { setUserPasswordService, type SetUserPasswordResult } from '../services/setUserPassword.service'
import { enforceActionTwoFactorSetup } from '../../auth/endpoints/resolveRequestUser'

export async function setUserPasswordAction(data: { password: string }): Promise<SetUserPasswordResult> {
  const configPromise = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    return { success: false, error: 'Unauthorized: You must be logged in to set your password.' }
  }

  const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, headers)
  if (twoFactorGateCheck.blocked) {
    return { success: false, error: twoFactorGateCheck.error }
  }

  if (!data?.password) {
    return { success: false, error: 'Password is required.' }
  }

  return setUserPasswordService({
    payload,
    userId: String(user.id),
    password: data.password,
  })
}
