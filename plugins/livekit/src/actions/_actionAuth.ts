import { headers } from 'next/headers'
import { getPayload, type BasePayload } from 'payload'
import { resolveRuntimeLiveKitConfig, type ResolvedLiveKitConfig } from '../config'
import type { LiveKitRoleUser } from '../types'

export interface AuthenticatedActionContext {
  payload: BasePayload
  user: LiveKitRoleUser | null
  config: ResolvedLiveKitConfig
  ipAddress: string | null
  userAgent: string | null
}

/**
 * Resolves Payload, the currently authenticated user (from Next.js request headers),
 * and the runtime LiveKit configuration for Server Actions.
 */
export async function getAuthenticatedActionContext(): Promise<AuthenticatedActionContext> {
  const configModule = await import('@payload-config')
  const payload = await getPayload({ config: configModule.default as any })
  const reqHeaders = await headers()
  const authResult = await payload.auth({ headers: reqHeaders })
  const config = await resolveRuntimeLiveKitConfig(payload)

  const forwarded = reqHeaders.get('x-forwarded-for')
  const ipAddress = forwarded
    ? forwarded.split(',')[0]?.trim() || null
    : reqHeaders.get('x-real-ip')
  const userAgent = reqHeaders.get('user-agent')

  return {
    payload,
    user: (authResult?.user as LiveKitRoleUser | null) ?? null,
    config,
    ipAddress,
    userAgent,
  }
}
