import 'only-server'

import { sendEmailForAdmins as sendEmailForAdminsBase } from '@bunyaan/payload-realtime'
import type { EmailType } from '@bunyaan/payload-realtime'
import type { Payload } from 'payload'

export const sendEmailForAdmins = async (
  type: EmailType,
  data?: any,
  payload?: Payload,
) => {
  let resolvedPayload = payload
  if (!resolvedPayload || typeof resolvedPayload.find !== 'function') {
    try {
      const { getPayload } = await import('payload')
      const configModule = await import('@payload-config' as any)
      const config = configModule.default || configModule
      resolvedPayload = await getPayload({ config })
    } catch {
      // payload config could not be resolved automatically
    }
  }
  return sendEmailForAdminsBase(type, data, resolvedPayload)
}
