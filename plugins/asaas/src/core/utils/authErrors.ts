/**
 * Resolves auth errors from client or server response into a localized, human-readable error message.
 *
 * Handles:
 * - Better-Auth API error objects (`{ code, message, status }`)
 * - Payload custom endpoint error responses
 * - Known error codes (e.g. `INVALID_EMAIL_OR_PASSWORD`, `USER_ALREADY_EXISTS`, `emailNotVerified`)
 * - Fallbacks to raw server messages (if non-technical) or default localized error message
 */
export function resolveAuthErrorMessage(
  error: any,
  t: (key: string) => string,
  defaultKey: string = 'auth.loginFailed',
): string {
  if (!error) return ''

  // String error
  if (typeof error === 'string') {
    const keyCandidate = `auth.${error}`
    const translated = t(keyCandidate)
    if (translated && translated !== keyCandidate) {
      return translated
    }
    return error
  }

  const code = error?.code || error?.statusText
  const message = error?.message

  if (code && typeof code === 'string') {
    // 1. Direct key match: e.g. t('auth.INVALID_EMAIL_OR_PASSWORD') or t('auth.accountNotApproved')
    const keyCandidate = `auth.${code}`
    const translated = t(keyCandidate)
    if (translated && translated !== keyCandidate) {
      return translated
    }

    // 2. Normalized error code mapping
    const codeMap: Record<string, string> = {
      INVALID_EMAIL_OR_PASSWORD: 'auth.INVALID_EMAIL_OR_PASSWORD',
      INVALID_CREDENTIALS: 'auth.INVALID_EMAIL_OR_PASSWORD',
      USER_NOT_FOUND: 'auth.INVALID_EMAIL_OR_PASSWORD',
      INVALID_PASSWORD: 'auth.invalidPassword',
      PASSWORD_TOO_WEAK: 'auth.invalidPassword',
      INVALID_PASSWORD_STRENGTH: 'auth.invalidPassword',
      PASSWORD_MIN_LENGTH: 'auth.passwordMinLength',
      INVALID_EMAIL: 'auth.invalidEmail',
      INVALID_NAME: 'auth.required',
      EMAIL_NOT_VERIFIED: 'auth.emailNotVerified',
      emailNotVerified: 'auth.emailNotVerified',
      ACCOUNT_NOT_APPROVED: 'auth.accountNotApproved',
      accountNotApproved: 'auth.accountNotApproved',
      ACCOUNT_PENDING_APPROVAL_AND_EMAIL_UNVERIFIED: 'auth.accountPendingApprovalAndEmailUnverified',
      accountPendingApprovalAndEmailUnverified: 'auth.accountPendingApprovalAndEmailUnverified',
      ACCOUNT_REJECTED: 'auth.accountRejected',
      accountRejected: 'auth.accountRejected',
      USER_ALREADY_EXISTS: 'auth.emailAlreadyExists',
      EMAIL_ALREADY_EXISTS: 'auth.emailAlreadyExists',
      emailAlreadyExists: 'auth.emailAlreadyExists',
      USER_ALREADY_EXISTS_WITH_THIS_EMAIL: 'auth.emailAlreadyExists',
      ACCOUNT_ALREADY_LINKED: 'auth.emailAlreadyExists',
      accountAlreadyLinked: 'auth.emailAlreadyExists',
      account_already_linked: 'auth.emailAlreadyExists',
      ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL: 'auth.emailAlreadyExists',
      account_exists_with_different_credential: 'auth.emailAlreadyExists',
      registrationDisabled: 'auth.registrationDisabled',
      REGISTRATION_DISABLED: 'auth.registrationDisabled',
      PASSWORD_SAME_AS_OLD: 'auth.passwordSameAsOld',
      password_same_as_old: 'auth.passwordSameAsOld',
      INVALID_OTP: 'auth.INVALID_OTP',
      OTP_EXPIRED: 'auth.OTP_EXPIRED',
      TOO_MANY_ATTEMPTS: 'auth.TOO_MANY_ATTEMPTS',
    }

    if (codeMap[code]) {
      const mappedTrans = t(codeMap[code])
      if (mappedTrans && mappedTrans !== codeMap[code]) {
        return mappedTrans
      }
    }
  }

  // 3. Use server message if available and not generic technical codes
  if (
    message &&
    typeof message === 'string' &&
    !['FORBIDDEN', 'UNAUTHORIZED', 'BAD_REQUEST', 'INTERNAL_SERVER_ERROR'].includes(message)
  ) {
    return message
  }

  // 4. Default fallback
  return t(defaultKey)
}
