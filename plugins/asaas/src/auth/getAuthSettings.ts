'use server'

import { cache } from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { AuthSetting } from '@/payload-types'
import {
  resolveForceAdminPanelTwoFactor,
  resolveMemberTwoFactorMode,
  type MemberTwoFactorMode,
} from './twoFactorPolicy'

/**
 * Public shape of auth settings that is safe to pass to the client.
 * All OAuth client secrets are stripped — only boolean `enabled` flags
 * and non-sensitive public fields are forwarded.
 */
export interface PublicAuthSettings {
  enableRegistration: boolean
  enableMagicLink: boolean
  enableMagicLinkSignUp: boolean
  enablePhoneNumberAuth: boolean
  requireEmailVerification: boolean
  requireUserApproval: boolean
  memberTwoFactorMode: MemberTwoFactorMode
  forceAdminPanelTwoFactor: boolean
  enableTwoFactor: boolean
  requireTwoFactor: boolean
  enableStaffTwoFactor: boolean
  googleOAuth: { enabled: boolean }
  githubOAuth: { enabled: boolean }
  twitterOAuth: { enabled: boolean }
  linkedinOAuth: { enabled: boolean }
}

function sanitize(raw: AuthSetting): PublicAuthSettings {
  const memberTwoFactorMode = resolveMemberTwoFactorMode(raw as any)
  const forceAdminPanelTwoFactor = resolveForceAdminPanelTwoFactor(raw as any)
  return {
    enableRegistration: raw.enableRegistration ?? false,
    enableMagicLink: raw.enableMagicLink ?? false,
    enableMagicLinkSignUp: Boolean(raw.enableMagicLink && (raw as any).enableMagicLinkSignUp),
    enablePhoneNumberAuth: (raw as any).enablePhoneNumberAuth ?? false,
    requireEmailVerification: raw.requireEmailVerification ?? false,
    requireUserApproval: raw.requireUserApproval ?? false,
    memberTwoFactorMode,
    forceAdminPanelTwoFactor,
    enableTwoFactor: memberTwoFactorMode !== 'disabled',
    requireTwoFactor: memberTwoFactorMode === 'required',
    enableStaffTwoFactor: (raw as any).staffTwoFactor?.enableForAdminsAndEditors !== false,
    // A provider is "enabled" only when BOTH clientId AND secret are configured
    // (either via environment variables or in the Auth Settings CMS global).
    // The client secrets are intentionally never forwarded to the client.
    googleOAuth: {
      enabled: Boolean(
        (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) ||
          (raw.googleOAuthCredentials?.clientId && raw.googleOAuthCredentials?.secretId),
      ),
    },
    githubOAuth: {
      enabled: Boolean(
        (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) ||
          (raw.githubOAuthCredentials?.clientId && raw.githubOAuthCredentials?.secretId),
      ),
    },
    twitterOAuth: {
      enabled: Boolean(
        (process.env.TWITTER_CLIENT_ID && process.env.TWITTER_CLIENT_SECRET) ||
          (raw.twitterOAuthCredentials?.clientId && raw.twitterOAuthCredentials?.secretId),
      ),
    },
    linkedinOAuth: {
      enabled: Boolean(
        (process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET) ||
          (raw.linkedinOAuthCredentials?.clientId && raw.linkedinOAuthCredentials?.secretId),
      ),
    },
  }
}

export async function getAuthSettings(): Promise<PublicAuthSettings | null> {
  const payload = await getPayload({ config })

  const raw = await payload.findGlobal({ slug: 'auth-settings' })
  if (!raw) return null

  return sanitize(raw as AuthSetting)
}

/** React-cached — runs once per request */
export const authSettingsCache = cache(getAuthSettings)

/**
 * @deprecated Use `authSettingsCache` instead.
 * Kept for backwards-compatibility during migration.
 */
export const settingsCache = authSettingsCache
