import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { validatePasswordStrength } from '../../core/utils/validatePassword'
import { verifyPassword } from 'better-auth/crypto'
import { notifyMultisitesFailedLogin } from '../../multisites/securityDetectorsBridge'
import { shouldRevokeSignUpSession } from '../signUpSessionPolicy'
import { canAccessAdmin, getRoleChecks } from '../roleChecks'
import {
  buildClearRegistrationContextCookieHeader,
  buildRegistrationContextSetCookieHeader,
  createSignedResolvedRoleHeader,
  RESOLVED_REGISTRATION_ROLE_HEADER,
  resolveRegistrationRoleForBlock,
} from '../services/registrationRole.service'

/**
 * Handles all Asaas authentication requests, applying business logic gates:
 * - Server-side validation for email sign-up and password reset (password strength, terms, email regex)
 * - Dynamic admin `auth-settings` checks (registration toggle, user approval, email verification)
 * - Rejection and pending approval gates
 * - Session cookie stripping for users requiring approval or email verification
 * - Forwards to Better Auth handler
 */
export async function handleAsaasAuthRequest(
  req: Request | PayloadRequest,
  payloadInstance?: Payload,
): Promise<Response> {
  const payload = payloadInstance || (req as PayloadRequest).payload
  if (!payload) {
    return Response.json({ error: 'Payload instance not available' }, { status: 500 })
  }

  const betterAuth = (payload as any).betterAuth
  if (!betterAuth) {
    return Response.json({ error: 'Better Auth not initialized' }, { status: 500 })
  }

  let requestUrl = req.url || ''
  if (requestUrl.startsWith('/')) {
    const protocol = req.headers?.get?.('x-forwarded-proto') || 'http'
    const host = req.headers?.get?.('host') || 'localhost:3030'
    requestUrl = `${protocol}://${host}${requestUrl}`
  }

  const { pathname } = new URL(requestUrl, 'http://localhost:3030')
  const method = (req.method || 'GET').toUpperCase()

  // For non-POST methods, strip untrusted internal role headers and pass through to Better Auth
  if (method !== 'POST') {
    let body: any = undefined
    if (!['GET', 'HEAD'].includes(method)) {
      try {
        if (typeof (req as any).text === 'function') {
          body = await (req as any).text()
        } else if ((req as any).data) {
          body = JSON.stringify((req as any).data)
        }
      } catch {
        // ignore
      }
    }

    const sanitizedHeaders = new Headers(req.headers)
    sanitizedHeaders.delete(RESOLVED_REGISTRATION_ROLE_HEADER)

    const authReq = new Request(requestUrl, {
      method,
      headers: sanitizedHeaders,
      ...(body ? { body } : {}),
    })

    const authResponse = await betterAuth.handler(authReq)
    if (pathname.includes('/callback/') || pathname.includes('/magic-link/verify')) {
      const nextHeaders = new Headers(authResponse.headers)
      nextHeaders.append(
        'Set-Cookie',
        buildClearRegistrationContextCookieHeader({
          payload,
          isSecure: requestUrl.startsWith('https://'),
        }),
      )
      return new Response(authResponse.body, {
        status: authResponse.status,
        statusText: authResponse.statusText,
        headers: nextHeaders,
      })
    }
    return authResponse
  }

  // --- POST requests: apply Asaas security & workflow validations ---
  const authConfig = await payload.findGlobal({ slug: 'auth-settings' })

  let body: any = null
  try {
    if (typeof (req as any).clone === 'function') {
      body = await (req as any)
        .clone()
        .json()
        .catch(() => null)
    } else if (typeof (req as any).text === 'function') {
      const text = await (req as any).text()
      body = JSON.parse(text)
    } else if ((req as any).data) {
      body = (req as any).data
    }
  } catch {
    body = null
  }

  const submittedEmail =
    body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
      ? body.email.trim()
      : undefined

  const isEmailSignIn = pathname.endsWith('/sign-in/email')
  const isEmailSignUp = pathname.endsWith('/sign-up/email')
  const isMagicLinkSignIn = pathname.endsWith('/sign-in/magic-link')
  const isResetPassword = pathname.endsWith('/reset-password')
  const isSendEmailOtp = pathname.endsWith('/email-otp/send-verification-otp')
  const isVerifyEmailOtp = pathname.endsWith('/email-otp/verify-email')
  const isUnsupportedEmailOtpRoute =
    pathname.endsWith('/sign-in/email-otp') ||
    pathname.endsWith('/email-otp/request-password-reset') ||
    pathname.endsWith('/forget-password/email-otp') ||
    pathname.endsWith('/email-otp/reset-password') ||
    pathname.endsWith('/email-otp/request-email-change') ||
    pathname.endsWith('/email-otp/change-email') ||
    pathname.endsWith('/email-otp/check-verification-otp')

  if (isUnsupportedEmailOtpRoute) {
    return Response.json(
      {
        code: 'FORBIDDEN',
        message: 'This authentication endpoint is disabled.',
      },
      { status: 403 },
    )
  }

  if (isSendEmailOtp) {
    if (!authConfig?.requireEmailVerification) {
      return Response.json(
        {
          code: 'FORBIDDEN',
          message: 'Email verification is currently disabled.',
        },
        { status: 403 },
      )
    }

    const otpType = body && typeof body === 'object' ? (body as any).type : undefined
    if (otpType !== 'email-verification') {
      return Response.json(
        {
          code: 'FORBIDDEN',
          message: 'Only email-verification OTP requests are supported.',
        },
        { status: 403 },
      )
    }
  }

  // Server-side validation for email sign-up
  if (isEmailSignUp) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!submittedEmail || !emailRegex.test(submittedEmail)) {
      return Response.json(
        {
          code: 'INVALID_EMAIL',
          message: 'A valid email address is required.',
        },
        { status: 400 },
      )
    }

    const submittedName =
      body && typeof body === 'object' && 'name' in body && typeof body.name === 'string'
        ? body.name.trim()
        : undefined
    if (!submittedName) {
      return Response.json(
        {
          code: 'INVALID_NAME',
          message: 'Name is required.',
        },
        { status: 400 },
      )
    }

    const submittedPassword =
      body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
        ? body.password
        : undefined
    const passwordValidation = validatePasswordStrength(submittedPassword)
    if (!passwordValidation.isValid) {
      return Response.json(
        {
          code: 'INVALID_PASSWORD',
          message:
            'Password must contain at least 8 characters, 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.',
        },
        { status: 400 },
      )
    }

    if (body && typeof body === 'object' && body.agreed !== true) {
      return Response.json(
        {
          code: 'TERMS_REQUIRED',
          message: 'You must agree to the terms and conditions.',
        },
        { status: 400 },
      )
    }
  }

  // Server-side validation for password reset
  if (isResetPassword && body && typeof body === 'object') {
    const newPassword =
      typeof body.newPassword === 'string'
        ? body.newPassword
        : typeof body.password === 'string'
          ? body.password
          : undefined
    if (newPassword) {
      const resetValidation = validatePasswordStrength(newPassword)
      if (!resetValidation.isValid) {
        return Response.json(
          {
            code: 'INVALID_PASSWORD',
            message:
              'Password must contain at least 8 characters, 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.',
          },
          { status: 400 },
        )
      }

      const resetToken =
        typeof body.token === 'string'
          ? body.token.trim()
          : undefined

      if (resetToken) {
        try {
          const verifications = await payload.find({
            collection: 'verifications',
            where: {
              value: { equals: resetToken },
            },
            limit: 1,
            overrideAccess: true,
          })

          const verification = verifications.docs?.[0] as any
          if (verification?.identifier) {
            const userQuery = await payload.find({
              collection: 'users',
              where: {
                or: [
                  { id: { equals: verification.identifier } },
                  { email: { equals: verification.identifier } },
                ],
              },
              limit: 1,
              overrideAccess: true,
            })

            const targetUser = userQuery.docs?.[0]
            if (targetUser) {
              const accountQuery = await payload.find({
                collection: 'accounts',
                where: {
                  and: [
                    { user: { equals: String(targetUser.id) } },
                    { providerId: { equals: 'credential' } },
                  ],
                },
                limit: 1,
                overrideAccess: true,
              })

              const existingAccount = accountQuery.docs?.[0] as any
              if (existingAccount?.password) {
                const isSamePassword = await verifyPassword({
                  hash: existingAccount.password,
                  password: newPassword,
                })

                if (isSamePassword) {
                  return Response.json(
                    {
                      code: 'PASSWORD_SAME_AS_OLD',
                      message: 'New password cannot be the same as your old password.',
                    },
                    { status: 400 },
                  )
                }
              }
            }
          }
        } catch (error) {
          payload.logger.error(`[authEndpoint] Error checking old password during reset: ${error}`)
        }
      }
    }
  }

  const user = submittedEmail
    ? (
        await payload.find({
          collection: 'users',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          pagination: false,
          where: {
            or: [
              {
                email: {
                  equals: submittedEmail.toLowerCase(),
                },
              },
              {
                email: {
                  equals: submittedEmail,
                },
              },
            ],
          },
        })
      ).docs[0]
    : undefined

  if (!authConfig?.enableRegistration) {
    if (isEmailSignUp) {
      const { docs: users } = await payload.find({
        collection: 'users',
        overrideAccess: true,
      })

      if (users.length > 0) {
        return Response.json(
          {
            code: 'FORBIDDEN',
            message: 'Registration is only allowed before the first user is created.',
          },
          { status: 403 },
        )
      }
    }

    if (isEmailSignIn || isMagicLinkSignIn) {
      if (!user || !canAccessAdmin(user)) {
        return Response.json(
          {
            code: 'FORBIDDEN',
            message: 'Only Admin Panel authorized users can sign in when registration is disabled.',
          },
          { status: 403 },
        )
      }
    }
  }

  if (isMagicLinkSignIn) {
    if (!authConfig?.enableMagicLink) {
      return Response.json(
        {
          code: 'FORBIDDEN',
          message: 'Magic link sign-in is disabled.',
        },
        { status: 403 },
      )
    }
  }

  const isPhoneNumberAuth = pathname.includes('/phone-number')
  const isPhoneNumberEnabled = Boolean(
    (authConfig as any)?.enablePhoneNumberAuth ||
      (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM),
  )

  if (!isPhoneNumberEnabled && isPhoneNumberAuth) {
    return Response.json(
      {
        code: 'FORBIDDEN',
        message: 'Phone number authentication is disabled.',
      },
      { status: 403 },
    )
  }

  if (
    isPhoneNumberAuth &&
    body &&
    typeof body === 'object' &&
    'phoneNumber' in body &&
    typeof body.phoneNumber === 'string'
  ) {
    const phoneUser = (
      await payload.find({
        collection: 'users',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where: {
          phoneNumber: { equals: body.phoneNumber.trim() },
        },
      })
    ).docs[0]

    if (
      authConfig?.requireUserApproval &&
      phoneUser &&
      !getRoleChecks().isAdmin(phoneUser) &&
      phoneUser.approveStatus === 'rejected'
    ) {
      return Response.json(
        {
          code: 'accountRejected',
          message:
            'Your account registration has been rejected. Please contact the administrator.',
        },
        { status: 403 },
      )
    }
  }

  if (isEmailSignUp && user) {
    return Response.json(
      {
        code: 'emailAlreadyExists',
        message: 'An account with this email address already exists. Please sign in instead.',
      },
      { status: 400 },
    )
  }

  const submittedRegistrationPageId =
    body && typeof body === 'object' && typeof body.registrationPageId === 'string'
      ? body.registrationPageId.trim()
      : undefined
  const submittedRegistrationBlockId =
    body && typeof body === 'object' && typeof body.registrationBlockId === 'string'
      ? body.registrationBlockId.trim()
      : undefined

  let finalBody = body
  if (finalBody && typeof finalBody === 'object' && !Array.isArray(finalBody)) {
    // Strip untrusted client role claims and internal registration routing keys before Better Auth
    const {
      role: _strippedRole,
      roles: _strippedRoles,
      assignedRole: _strippedAssignedRole,
      registrationPageId: _strippedPageId,
      registrationBlockId: _strippedBlockId,
      ...restBody
    } = finalBody as Record<string, any>
    finalBody = restBody
  }

  if (authConfig?.enableRegistration && isEmailSignUp) {
    if (finalBody && typeof finalBody === 'object') {
      finalBody = {
        ...finalBody,
        approveStatus: authConfig.requireUserApproval ? 'pending' : 'approved',
      }
    }
  }

  if (!user && isEmailSignIn) {
    return Response.json(
      {
        code: 'loginFailed',
        message: 'Invalid email or password.',
      },
      { status: 403 },
    )
  }

  if (!user && isMagicLinkSignIn) {
    if (!authConfig?.enableMagicLinkSignUp || !authConfig?.enableRegistration) {
      return Response.json(
        {
          code: 'USER_NOT_FOUND',
          message: 'No registered user account found in Payload User collection.',
        },
        { status: 403 },
      )
    }
  }

  if ((isSendEmailOtp || isVerifyEmailOtp) && user?.approveStatus === 'rejected') {
    return Response.json(
      {
        code: 'accountRejected',
        message: 'Your account registration has been rejected. Please contact the administrator.',
      },
      { status: 403 },
    )
  }

  // Pre-gate magic link requests before Better Auth sends a login email.
  // Credential sign-in (`isEmailSignIn`) lets Better Auth validate the password first
  // so invalid passwords always return INVALID_EMAIL_OR_PASSWORD instead of leaking
  // verification/approval status, while `session.create.before` enforces these exact
  // gates before any session or 2FA challenge is created.
  if (isMagicLinkSignIn && user) {
    if (user.approveStatus === 'rejected') {
      return Response.json(
        {
          code: 'accountRejected',
          message: 'Your account registration has been rejected. Please contact the administrator.',
        },
        { status: 403 },
      )
    }

    const isPendingApproval =
      Boolean(authConfig?.requireUserApproval) &&
      !getRoleChecks().isAdmin(user) &&
      user.approveStatus !== 'approved'

    const isEmailUnverified =
      Boolean(authConfig?.requireEmailVerification) &&
      !getRoleChecks().isAdmin(user) &&
      !user.emailVerified

    if (isPendingApproval && isEmailUnverified) {
      return Response.json(
        {
          code: 'accountPendingApprovalAndEmailUnverified',
          message:
            'Your account is pending approval by the administrator and your email address must be verified. Please check your inbox for the verification email.',
        },
        { status: 403 },
      )
    }

    if (isPendingApproval) {
      return Response.json(
        {
          code: 'accountNotApproved',
          message:
            'Your account is pending approval by the administrator. You will receive an email notification when it is activated.',
        },
        { status: 403 },
      )
    }

    if (isEmailUnverified) {
      return Response.json(
        {
          code: 'emailNotVerified',
          message:
            'Your email is not verified. Please check your inbox for the verification email.',
        },
        { status: 403 },
      )
    }
  }

  const isPhoneNumberVerify = pathname.endsWith('/phone-number/verify')
  const forwardedHeaders = new Headers(req.headers)
  // Always strip client-supplied internal registration role headers to prevent spoofing
  forwardedHeaders.delete(RESOLVED_REGISTRATION_ROLE_HEADER)

  if (isEmailSignUp || isPhoneNumberVerify) {
    const resolvedRegistrationRole = await resolveRegistrationRoleForBlock({
      payload,
      registrationPageId: submittedRegistrationPageId,
      registrationBlockId: submittedRegistrationBlockId,
    })
    forwardedHeaders.set(
      RESOLVED_REGISTRATION_ROLE_HEADER,
      createSignedResolvedRoleHeader({
        payload,
        role: resolvedRegistrationRole,
      }),
    )
  }

  const authRequest = new Request(requestUrl, {
    method: 'POST',
    headers: forwardedHeaders,
    body: finalBody ? JSON.stringify(finalBody) : undefined,
  })

  const rawAuthResponse = await betterAuth.handler(authRequest)
  let authResponse: Response = rawAuthResponse

  // For magic link requests from a Register block, attach the signed registration context cookie
  // so clicking the verification link later preserves the Register block's configured role.
  if (isMagicLinkSignIn && submittedRegistrationPageId && rawAuthResponse.ok) {
    const nextHeaders = new Headers(rawAuthResponse.headers)
    nextHeaders.append(
      'Set-Cookie',
      buildRegistrationContextSetCookieHeader({
        payload,
        registrationPageId: submittedRegistrationPageId,
        registrationBlockId: submittedRegistrationBlockId,
        isSecure: requestUrl.startsWith('https://'),
      }),
    )
    authResponse = new Response(rawAuthResponse.body, {
      status: rawAuthResponse.status,
      statusText: rawAuthResponse.statusText,
      headers: nextHeaders,
    })
  }

  // Report failed sign-in attempts to Multisites incident detector (no-op if disabled)
  if (isEmailSignIn && (authResponse.status === 401 || authResponse.status === 403)) {
    const clientIp =
      req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers?.get?.('x-real-ip')?.trim() ||
      req.headers?.get?.('cf-connecting-ip')?.trim() ||
      undefined
    let isAdminAccount = false
    if (submittedEmail) {
      try {
        const matched = await payload.find({
          collection: 'users',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          pagination: false,
          where: { email: { equals: submittedEmail.toLowerCase() } },
        })
        const doc: any = matched?.docs?.[0]
        isAdminAccount = Boolean(
          doc && (getRoleChecks().isAdmin(doc) || canAccessAdmin(doc)),
        )
      } catch {
        isAdminAccount = false
      }
    }
    notifyMultisitesFailedLogin(payload, {
      ip: clientIp,
      email: submittedEmail,
      isAdminAccount,
    })
  }

  // If user approval or email verification is required, do NOT set session cookies for the newly registered/unapproved user.
  let shouldStripUnapprovedPhoneSession = false
  if (isPhoneNumberVerify && authResponse.ok && authConfig?.requireUserApproval) {
    const verifiedPhone =
      finalBody && typeof finalBody === 'object' && typeof (finalBody as any).phoneNumber === 'string'
        ? (finalBody as any).phoneNumber.trim()
        : ''
    if (verifiedPhone) {
      const matchedPhoneUser = (
        await payload
          .find({
            collection: 'users',
            depth: 0,
            limit: 1,
            overrideAccess: true,
            pagination: false,
            where: { phoneNumber: { equals: verifiedPhone } },
          })
          .catch(() => ({ docs: [] as any[] }))
      ).docs?.[0]
      if (
        !matchedPhoneUser ||
        (!getRoleChecks().isAdmin(matchedPhoneUser) && matchedPhoneUser.approveStatus !== 'approved')
      ) {
        shouldStripUnapprovedPhoneSession = true
      }
    }
  }

  if (
    (isEmailSignUp &&
      authResponse.ok &&
      (authConfig?.requireUserApproval || authConfig?.requireEmailVerification)) ||
    shouldStripUnapprovedPhoneSession
  ) {
    let createdUserDoc: Record<string, any> | undefined
    try {
      const lookupEmail = submittedEmail?.toLowerCase()
      const lookupPhone =
        finalBody && typeof finalBody === 'object' && typeof (finalBody as any).phoneNumber === 'string'
          ? (finalBody as any).phoneNumber.trim()
          : ''
      if (lookupEmail || lookupPhone) {
        const createdUser = await payload.find({
          collection: 'users',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          pagination: false,
          where: lookupEmail
            ? {
                email: { equals: lookupEmail },
              }
            : {
                phoneNumber: { equals: lookupPhone },
              },
        })
        createdUserDoc = createdUser.docs[0] as Record<string, any> | undefined
      }
    } catch {
      createdUserDoc = undefined
    }

    const shouldStripSession =
      shouldStripUnapprovedPhoneSession ||
      shouldRevokeSignUpSession(createdUserDoc, authConfig as any)

    if (!shouldStripSession) {
      return authResponse
    }

    const headers = new Headers(authResponse.headers)
    headers.delete('set-cookie')
    headers.delete('content-length')

    const rawBody = await authResponse.text().catch(() => '')
    let responseBody: string = rawBody
    let responseSessionToken: string | undefined

    if (rawBody) {
      try {
        const parsed = JSON.parse(rawBody)
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.token === 'string') {
            responseSessionToken = parsed.token
          }
          if ('token' in parsed && parsed.token !== null) {
            parsed.token = null
            responseBody = JSON.stringify(parsed)
          }
        }
      } catch {
        // Leave non-JSON bodies untouched
      }
    }

    const userId = createdUserDoc?.id
    const deleteWhereClauses: Record<string, any>[] = []
    if (userId) {
      // @delmaredigital/payload-better-auth maps Better Auth `userId` to Payload `user`.
      deleteWhereClauses.push({ user: { equals: userId } })
    }
    if (responseSessionToken) {
      deleteWhereClauses.push({ token: { equals: responseSessionToken } })
    }

    if (deleteWhereClauses.length > 0) {
      await payload
        .delete({
          collection: 'sessions' as any,
          where:
            deleteWhereClauses.length === 1 ? deleteWhereClauses[0] : { or: deleteWhereClauses },
          overrideAccess: true,
        })
        .catch(() => null)
    }

    return new Response(responseBody, {
      status: authResponse.status,
      statusText: authResponse.statusText,
      headers,
    })
  }

  return authResponse
}

const authEndpointHandler = async (req: PayloadRequest): Promise<Response> => {
  return handleAsaasAuthRequest(req, req.payload)
}

/**
 * Payload endpoints registering the Asaas Better Auth bridge under `/auth/:path*`
 * Catching all Better Auth requests with Asaas validation and lifecycle guards.
 */
export const authEndpoints: Omit<Endpoint, 'root'>[] = [
  { path: '/auth/:path*', method: 'get', handler: authEndpointHandler },
  { path: '/auth/:path*', method: 'post', handler: authEndpointHandler },
  { path: '/auth/:path*', method: 'patch', handler: authEndpointHandler },
  { path: '/auth/:path*', method: 'put', handler: authEndpointHandler },
  { path: '/auth/:path*', method: 'delete', handler: authEndpointHandler },
]
