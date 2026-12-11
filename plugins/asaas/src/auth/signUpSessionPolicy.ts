import { getRoleChecks } from '@/auth/roleChecks'

export interface SignUpSessionUserShape {
  role?: string | null
  approveStatus?: string | null
  email?: string | null
  emailVerified?: boolean | null
}

export interface SignUpSessionAuthSettingsShape {
  requireUserApproval?: boolean | null
  requireEmailVerification?: boolean | null
}

/**
 * Checks whether a Better Auth route path corresponds to a sign-up flow.
 */
export function isSignUpAuthPath(path?: string | null): boolean {
  return path === '/sign-up/email' || Boolean(path?.startsWith('/sign-up'))
}

/**
 * Determines whether a transient session created during sign-up must be
 * revoked immediately (when admin approval or email verification is required).
 */
export function shouldRevokeSignUpSession(
  user: SignUpSessionUserShape | null | undefined,
  authSettings: SignUpSessionAuthSettingsShape | null | undefined,
): boolean {
  const requiresApproval = Boolean(authSettings?.requireUserApproval)
  const requiresEmailVerification = Boolean(authSettings?.requireEmailVerification)

  if (!requiresApproval && !requiresEmailVerification) {
    return false
  }

  if (!user) {
    return true
  }

  if (getRoleChecks().isAdmin(user)) {
    return false
  }

  if (requiresApproval && user.approveStatus !== 'approved') {
    return true
  }

  const isTempPhoneEmail =
    typeof user.email === 'string' && user.email.endsWith('@temp-phone-auth.com')
  if (requiresEmailVerification && !isTempPhoneEmail && !user.emailVerified) {
    return true
  }

  return false
}
