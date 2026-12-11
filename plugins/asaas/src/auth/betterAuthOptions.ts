import type { BetterAuthOptions } from 'better-auth'
import { customSession, emailOTP, magicLink, phoneNumber, twoFactor } from 'better-auth/plugins'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { twoFactorAccessGuard, twoFactorGate } from '@/auth/twoFactorGate'
import { getPayload } from 'payload'
import { dispatchEmail, dispatchSMS } from '@bunyaan/payload-realtime'
import { BASE_ROLES, getDefaultRegistrationRole } from '@/auth/roles'
import { getRoleChecks } from '@/auth/roleChecks'
import { resolveRegistrationRoleDetailedFromContext } from '@/auth/services/registrationRole.service'
import { isSignUpAuthPath, shouldRevokeSignUpSession } from '@/auth/signUpSessionPolicy'
import { readEmailTemplate } from '@/notifications/emails/readEmailTemplate'
import { getEmailContent } from '@/notifications/emails/emailContent'
import { getServerSideURL } from '@/core'

const getPayloadClient = async () => {
  const config = await import('@payload-config').then((m) => m.default)
  return getPayload({ config })
}

const getUserById = async (id: string) => {
  const payload = await getPayloadClient()
  const user = await payload.findByID({
    collection: 'users',
    id,
    depth: 0,
    overrideAccess: true,
  })

  return { payload, user }
}

export const betterAuthOptions: Partial<BetterAuthOptions> = {
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          const payload = await getPayloadClient()
          const authSettings = await payload.findGlobal({
            slug: 'auth-settings',
            overrideAccess: true,
          })
          const path = context?.path ?? ''
          const isSocialCallback = path === '/callback/:id' || path.startsWith('/callback/')
          const isMagicLink = path.includes('/magic-link')

          const { totalDocs } = await payload.count({
            collection: 'users',
            overrideAccess: true,
          })
          const isFirstUser = totalDocs === 0

          if (!isFirstUser && authSettings?.enableRegistration === false) {
            throw new APIError('FORBIDDEN', {
              code: 'registrationDisabled',
              message: 'Registration is currently disabled.',
            })
          }

          if (!isFirstUser) {
            if (user.email) {
              const normalizedEmail = user.email.trim().toLowerCase()
              const existingUserByEmail = await payload.find({
                collection: 'users',
                where: {
                  or: [
                    { email: { equals: normalizedEmail } },
                    { email: { equals: user.email.trim() } },
                  ],
                },
                limit: 1,
                overrideAccess: true,
              })
              if (existingUserByEmail.docs.length > 0) {
                const existing = existingUserByEmail.docs[0]
                if (
                  authSettings?.requireUserApproval &&
                  !getRoleChecks().isAdmin(existing) &&
                  existing.approveStatus === 'rejected'
                ) {
                  throw new APIError('FORBIDDEN', {
                    code: 'accountRejected',
                    message:
                      'Your account registration has been rejected. Please contact the administrator.',
                  })
                }
                throw new APIError('BAD_REQUEST', {
                  code: 'emailAlreadyExists',
                  message: 'An account with this email address already exists.',
                })
              }
            }

            const rawPhone = (user as any).phoneNumber
            if (rawPhone && typeof rawPhone === 'string') {
              const normalizedPhone = rawPhone.trim()
              const existingUserByPhone = await payload.find({
                collection: 'users',
                where: {
                  phoneNumber: { equals: normalizedPhone },
                },
                limit: 1,
                overrideAccess: true,
              })
              if (existingUserByPhone.docs.length > 0) {
                const existing = existingUserByPhone.docs[0]
                if (
                  authSettings?.requireUserApproval &&
                  !getRoleChecks().isAdmin(existing) &&
                  existing.approveStatus === 'rejected'
                ) {
                  throw new APIError('FORBIDDEN', {
                    code: 'accountRejected',
                    message:
                      'Your account registration has been rejected. Please contact the administrator.',
                  })
                }
                throw new APIError('BAD_REQUEST', {
                  code: 'phoneNumberAlreadyExists',
                  message: 'An account with this phone number already exists.',
                })
              }
            }
          }

          let assignedRole: string = BASE_ROLES.Admin
          if (!isFirstUser) {
            const contextResolution = await resolveRegistrationRoleDetailedFromContext({
              payload,
              headers: (context as any)?.headers ?? (context as any)?.request?.headers,
            })
            if (contextResolution.hasExplicitContext) {
              assignedRole = contextResolution.role
            } else if (typeof user.role === 'string' && user.role.trim()) {
              assignedRole = user.role.trim()
            } else {
              assignedRole = getDefaultRegistrationRole()
            }
          }

          return {
            data: {
              ...user,
              role: assignedRole,
              approveStatus: isFirstUser
                ? 'approved'
                : (authSettings?.requireUserApproval ? 'pending' : 'approved'),
              emailVerified:
                isFirstUser || isSocialCallback || isMagicLink ? true : Boolean(user.emailVerified),
            },
          }
        },
      },
      update: {
        before: async (data) => {
          if (data && typeof data === 'object') {
            if ('approveStatus' in data) {
              const status = (data as any).approveStatus
              if (status !== 'approved' && status !== 'pending' && status !== 'rejected') {
                delete (data as any).approveStatus
              }
            }
          }
        },
      },
    },
    session: {
      create: {
        before: async (session, context) => {
          const { payload, user } = await getUserById(session.userId)

          if (!user) {
            throw new APIError('FORBIDDEN', {
              code: 'loginFailed',
              message: 'No registered user account found in Payload User collection.',
            })
          }

          const authSettings = await payload.findGlobal({
            slug: 'auth-settings',
            overrideAccess: true,
          })
          const approveStatus = user.approveStatus as
            | 'approved'
            | 'pending'
            | 'rejected'
            | undefined
          const role = user.role || getDefaultRegistrationRole()

          if (approveStatus === 'rejected') {
            throw new APIError('FORBIDDEN', {
              code: 'accountRejected',
              message:
                'Your account registration has been rejected. Please contact the administrator.',
            })
          }

          const path = context?.path ?? ''
          const isSignUp = isSignUpAuthPath(path)
          const isSocialCallback = path === '/callback/:id' || path.startsWith('/callback/')
          const isPhoneNumberAuth = path.includes('/phone-number')
          const isMagicLinkAuth = path.includes('/magic-link')

          // Allow transient session creation during sign-up so Better Auth can complete
          // user creation and verification email delivery without failing with 400
          // FAILED_TO_CREATE_SESSION; cleanup hooks revoke restricted sessions immediately.
          if (isSignUp) {
            return
          }

          if (authSettings?.requireUserApproval) {
            if (!getRoleChecks().isAdmin(user) && approveStatus !== 'approved') {
              const isEmailUnverified =
                Boolean(authSettings?.requireEmailVerification) &&
                !isSocialCallback &&
                !isPhoneNumberAuth &&
                !isMagicLinkAuth &&
                !user.email?.endsWith('@temp-phone-auth.com') &&
                !user.emailVerified

              if (isEmailUnverified) {
                throw new APIError('FORBIDDEN', {
                  code: 'accountPendingApprovalAndEmailUnverified',
                  message:
                    'Your account is pending approval by the administrator and your email address must be verified. Please check your inbox for the verification link.',
                })
              }

              throw new APIError('FORBIDDEN', {
                code: 'accountNotApproved',
                message:
                  'Your account is pending approval by the administrator. You will receive an email notification when it is activated.',
              })
            }
          } else {
            if (isSocialCallback && approveStatus !== 'approved') {
              await payload.update({
                collection: 'users',
                id: user.id,
                data: {
                  role,
                  agreed: typeof user.agreed === 'boolean' ? user.agreed : false,
                  approveStatus: 'approved',
                  emailVerified: true,
                },
                depth: 0,
                overrideAccess: true,
              })
            }
          }

          // Email verification is only required for standard credential sign-ins
          if (
            authSettings?.requireEmailVerification &&
            !getRoleChecks().isAdmin(user) &&
            !isSocialCallback &&
            !isPhoneNumberAuth &&
            !isMagicLinkAuth
          ) {
            const isTempPhoneEmail = user.email?.endsWith('@temp-phone-auth.com')
            if (!isTempPhoneEmail && !user.emailVerified) {
              throw new APIError('FORBIDDEN', {
                code: 'emailNotVerified',
                message:
                  'Your email is not verified. Please check your inbox for the verification email.',
              })
            }
          }
        },
        after: async (session, context) => {
          const sessionUserId =
            session?.userId ??
            (typeof (session as any)?.user === 'object'
              ? (session as any).user?.id
              : (session as any)?.user)
          if (!session?.token || !sessionUserId || !isSignUpAuthPath(context?.path)) {
            return
          }

          try {
            const { payload, user } = await getUserById(String(sessionUserId))
            const authSettings = await payload.findGlobal({
              slug: 'auth-settings',
              overrideAccess: true,
            })

            if (shouldRevokeSignUpSession(user as any, authSettings as any)) {
              await payload
                .delete({
                  collection: 'sessions' as any,
                  where: {
                    token: { equals: session.token },
                  },
                  overrideAccess: true,
                })
                .catch(() => null)
            }
          } catch {
            // Session stripping also runs at the HTTP boundary in handleAsaasAuthRequest.
          }
        },
      },
    },
    ...({
      verification: {
        create: {
          before: async (verification: any) => {
            const identifier = verification?.identifier
            if (typeof identifier === 'string' && identifier.startsWith('email-verification-otp-')) {
              // Payload `verifications.identifier` is non-unique, so clear any prior OTP record
              // before inserting a replacement code (ensures consumeVerificationValue reads the newest OTP).
              try {
                const payload = await getPayloadClient()
                await payload
                  .delete({
                    collection: 'verifications' as any,
                    where: {
                      identifier: { equals: identifier },
                    },
                    overrideAccess: true,
                  })
                  .catch(() => null)
              } catch {
                // Ignore cleanup errors and proceed with insertion
              }
            }
          },
        },
      },
    } as Record<string, any>),
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path ?? ''
      const isEmailSignIn = path === '/sign-in/email' || path.endsWith('/sign-in/email')
      const isPhoneAuth = path.includes('/phone-number')
      const isMagicLinkSignIn =
        path === '/sign-in/magic-link' || path.endsWith('/sign-in/magic-link')
      const isEmailSignUp = path === '/sign-up/email' || path.endsWith('/sign-up/email')

      if (!isEmailSignIn && !isPhoneAuth && !isMagicLinkSignIn && !isEmailSignUp) {
        return
      }

      const payload = await getPayloadClient()
      const authSettings = await payload.findGlobal({
        slug: 'auth-settings',
        overrideAccess: true,
      })

      if (!authSettings?.requireUserApproval) {
        return
      }

      const body =
        ctx.body && typeof ctx.body === 'object' ? (ctx.body as Record<string, any>) : {}
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined
      const rawPhone = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : undefined

      if (email) {
        const existingUsers = await payload.find({
          collection: 'users',
          where: {
            or: [
              { email: { equals: email } },
              { email: { equals: typeof body.email === 'string' ? body.email.trim() : email } },
            ],
          },
          limit: 1,
          overrideAccess: true,
        })
        const user = existingUsers.docs[0]
        if (user && !getRoleChecks().isAdmin(user) && user.approveStatus === 'rejected') {
          if (isEmailSignUp) {
            throw new APIError('BAD_REQUEST', {
              code: 'emailAlreadyExists',
              message:
                'An account with this email address already exists. Please sign in instead.',
            })
          }
          throw new APIError('FORBIDDEN', {
            code: 'accountRejected',
            message:
              'Your account registration has been rejected. Please contact the administrator.',
          })
        }
      }

      if (rawPhone) {
        const existingUsers = await payload.find({
          collection: 'users',
          where: {
            phoneNumber: { equals: rawPhone },
          },
          limit: 1,
          overrideAccess: true,
        })
        const user = existingUsers.docs[0]
        if (user && !getRoleChecks().isAdmin(user) && user.approveStatus === 'rejected') {
          throw new APIError('FORBIDDEN', {
            code: 'accountRejected',
            message:
              'Your account registration has been rejected. Please contact the administrator.',
          })
        }
      }
    }),
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        index: true,
        fieldName: 'role',
        returned: true,
        input: false,
      },
      approveStatus: {
        type: 'string',
        defaultValue: 'pending',
        index: true,
        fieldName: 'approveStatus',
        returned: true,
        input: false,
      },
      agreed: {
        type: 'boolean',
        defaultValue: false,
        fieldName: 'agreed',
        returned: true,
        input: true,
      },
      mustResetPassword: {
        type: 'boolean',
        defaultValue: false,
        fieldName: 'mustResetPassword',
        returned: true,
        input: true,
      },
      twoFactorPolicy: {
        type: 'string',
        defaultValue: 'inherit',
        fieldName: 'twoFactorPolicy',
        returned: true,
        input: false,
      },
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google', 'github', 'linkedin', 'twitter'],
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 day
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // Better Auth's native email verification gate.
    //
    // Set to `false` so sign-in is NOT blocked at the Better Auth level.
    // The admin-controllable `requireEmailVerification` setting in the
    // `auth-settings` Payload global controls whether the *route-level* gate
    // in `src/app/api/auth/[...all]/route.ts` enforces verification.
    // When the admin toggle is off, unverified users can sign in normally.
    //
    // NOTE: Setting this to `false` does NOT disable the verification flow
    // itself — verification emails are still sent on sign-up (controlled by
    // `emailVerification.sendOnSignUp` below), and the `/verify-email`
    // endpoint remains functional. It only stops Better Auth from rejecting
    // sign-in attempts for unverified accounts.
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url, token }) => {
      try {
        const payload = await getPayloadClient()

        if (!user?.email) return

        const existingUsers = await payload.find({
          collection: 'users',
          where: {
            email: {
              equals: user.email.trim(),
            },
          },
          limit: 1,
          overrideAccess: true,
        })

        if (!existingUsers.docs || existingUsers.docs.length === 0) {
          console.log(
            `Password reset skipped: user email ${user.email} not found in users collection.`,
          )
          return
        }

        const existingUser = existingUsers.docs[0]
        const authSettings = await payload.findGlobal({
          slug: 'auth-settings',
          overrideAccess: true,
        })
        if (
          authSettings?.requireUserApproval &&
          !getRoleChecks().isAdmin(existingUser) &&
          existingUser.approveStatus === 'rejected'
        ) {
          console.log(
            `Password reset skipped: user email ${user.email} account registration is rejected.`,
          )
          return
        }

        const baseUrl = getServerSideURL()
        const resetUrl = `${baseUrl}/password-reset?token=${token}`
        const emailContent = getEmailContent('en')['FORGOT-PASSWORD']

        const html = await readEmailTemplate(
          {
            headline: emailContent.title,
            content: `<p>${emailContent.content}</p><p style="margin-top: 16px; font-size: 14px; color: #666666;">Note: This password reset link will expire in 1 hour.</p>`,
            cta: {
              url: resetUrl,
              buttonLabel: emailContent.cta.buttonLabel,
            },
          },
          payload,
        )

        await dispatchEmail({
          payload,
          to: user.email,
          subject: emailContent.title,
          html,
        })
      } catch (error) {
        console.error('Failed to send reset password email:', error)
      }
    },
  },
  emailVerification: {
    // Delivery is overridden by `emailOTP({ overrideDefaultEmailVerification: true })` below
    // so sign-ups dispatch a 6-digit verification OTP when `requireEmailVerification` is enabled.
    sendOnSignUp: true,
    sendOnSignIn: false,
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      disableSignUp: true,
      overrideDefaultEmailVerification: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        if (type !== 'email-verification') {
          return
        }

        try {
          const payload = await getPayloadClient()
          const authSettings = await payload.findGlobal({
            slug: 'auth-settings',
            overrideAccess: true,
          })

          if (!authSettings?.requireEmailVerification) {
            return
          }

          const normalizedEmail = email.trim().toLowerCase()
          const existingUsers = await payload.find({
            collection: 'users',
            where: {
              or: [
                { email: { equals: normalizedEmail } },
                { email: { equals: email.trim() } },
              ],
            },
            limit: 1,
            overrideAccess: true,
          })
          const existingUser = existingUsers.docs?.[0]

          if (
            existingUser &&
            (existingUser.approveStatus === 'rejected' || existingUser.emailVerified)
          ) {
            return
          }

          const userName = existingUser?.name ? ` ${existingUser.name}` : ''
          const html = await readEmailTemplate(
            {
              headline: 'Verify your email address',
              content: `
                <p>Hello${userName},</p>
                <p>Thank you for registering! Enter the following 6-digit verification code to verify your email address:</p>
                <div style="margin: 24px 0; padding: 16px 24px; text-align: center; background-color: #f4f4f5; border-radius: 10px; border: 1px solid #e4e4e7;">
                  <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #111827;">${otp}</span>
                </div>
                <p style="margin-top: 16px; font-size: 14px; color: #666666;">Note: This verification code will expire in 5 minutes.</p>
                <p style="margin-top: 8px; font-size: 13px; color: #888888;">If you did not create an account, you can safely ignore this email.</p>
              `,
            },
            payload,
          )

          await dispatchEmail({
            payload,
            to: email,
            subject: 'Your Email Verification Code',
            html,
          })
        } catch (error) {
          // Non-fatal: user can request another verification code from the login/verification form.
          console.error('[better-auth] Failed to send email verification OTP:', error)
        }
      },
    }),
    magicLink({
      disableSignUp: false,
      sendMagicLink: async ({ email, token, url }) => {
        try {
          const payload = await getPayloadClient()

          if (!email) return

          const normalizedEmail = email.trim().toLowerCase()

          const existingUsers = await payload.find({
            collection: 'users',
            where: {
              or: [
                {
                  email: {
                    equals: normalizedEmail,
                  },
                },
                {
                  email: {
                    equals: email.trim(),
                  },
                },
              ],
            },
            limit: 1,
            overrideAccess: true,
          })

          const authSettings = await payload.findGlobal({
            slug: 'auth-settings',
            overrideAccess: true,
          })

          if (!authSettings?.enableMagicLink) {
            console.log(`[better-auth] Magic link skipped: enableMagicLink is false.`)
            return
          }

          if (!existingUsers.docs || existingUsers.docs.length === 0) {
            if (!authSettings?.enableMagicLinkSignUp || !authSettings?.enableRegistration) {
              console.log(
                `[better-auth] Magic link skipped: user email ${email} is not registered and magic link sign-up is disabled.`,
              )
              return
            }
          } else {
            const user = existingUsers.docs[0]
            if (user.approveStatus === 'rejected') {
              console.log(
                `[better-auth] Magic link skipped: user email ${email} account registration is rejected.`,
              )
              throw new APIError('FORBIDDEN', {
                code: 'accountRejected',
                message:
                  'Your account registration has been rejected. Please contact the administrator.',
              })
            }

            if (
              authSettings?.requireUserApproval &&
              !getRoleChecks().isAdmin(user) &&
              user.approveStatus !== 'approved'
            ) {
              console.log(
                `[better-auth] Magic link skipped: user email ${email} account is pending approval.`,
              )
              return
            }
          }

          const html = await readEmailTemplate(
            {
              headline: 'Login to your account',
              content: `
                <p>Hello,</p>
                <p>Please click the button below to log in to your account:</p>
                <p style="margin-top: 16px; font-size: 14px; color: #666666;">This link will expire soon.</p>
                <p style="margin-top: 8px; font-size: 13px; color: #888888;">If you did not request a magic link, you can safely ignore this email.</p>
              `,
              cta: {
                url,
                buttonLabel: 'Login to Your Account',
              },
            },
            payload,
          )

          await dispatchEmail({
            payload,
            to: email,
            subject: 'Login to your account',
            html,
          })
        } catch (error) {
          if (error instanceof APIError) {
            throw error
          }
          console.error('[better-auth] Failed to send magic link:', error)
        }
      },
    }),
    phoneNumber({
      sendOTP: async ({ phoneNumber, code }, ctx) => {
        try {
          const payload = await getPayloadClient()

          if (phoneNumber) {
            const existingUsers = await payload.find({
              collection: 'users',
              where: {
                phoneNumber: { equals: phoneNumber.trim() },
              },
              limit: 1,
              overrideAccess: true,
            })
            const existingUser = existingUsers.docs[0]
            if (existingUser) {
              const authSettings = await payload.findGlobal({
                slug: 'auth-settings',
                overrideAccess: true,
              })
              if (
                authSettings?.requireUserApproval &&
                !getRoleChecks().isAdmin(existingUser) &&
                existingUser.approveStatus === 'rejected'
              ) {
                throw new APIError('FORBIDDEN', {
                  code: 'accountRejected',
                  message:
                    'Your account registration has been rejected. Please contact the administrator.',
                })
              }
            }
          }

          const smsRes = await dispatchSMS({
            payload,
            to: phoneNumber,
            body: `Your verification code is: ${code}`,
          })
          if (!smsRes.success) {
            payload.logger.info(`[better-auth] OTP for ${phoneNumber} is ${code}`)
          }
        } catch (error) {
          if (error instanceof APIError) {
            throw error
          }
          console.error('[better-auth] Failed to send OTP SMS:', error)
        }
      },
      signUpOnVerification: {
        getTempEmail: (phoneNum) => {
          return `${phoneNum}@temp-phone-auth.com`
        },
        getTempName: (phoneNum) => {
          return phoneNum
        },
      },
    }) as any,
    twoFactorAccessGuard(),
    twoFactor({
      issuer: process.env.NEXT_PUBLIC_APP_NAME?.trim() || 'Asaas',
      // Social/phone/magic-link sign-in users may not have a password configured.
      allowPasswordless: true,
      totpOptions: {
        digits: 6,
        period: 30,
      },
      // Leave otpOptions unset so TOTP authenticator app is the sole 2FA challenge method.
      skipVerificationOnEnable: false,
      backupCodeOptions: {
        amount: 10,
        length: 10,
      },
      twoFactorCookieMaxAge: 60 * 5,
    }),
    twoFactorGate(),
    customSession(async ({ user, session }) => {
      const payload = await getPayloadClient()
      const authSettings = await payload.findGlobal({
        slug: 'auth-settings',
        overrideAccess: true,
      })

      if (
        authSettings?.requireUserApproval &&
        !getRoleChecks().isAdmin(user as any) &&
        (user as any).approveStatus === 'rejected'
      ) {
        try {
          await payload.delete({
            collection: 'sessions' as any,
            where: {
              token: { equals: session.token },
            },
            overrideAccess: true,
          })
        } catch {
          // ignore
        }
        return null as any
      }

      return {
        user: { ...user },
        session,
      }
    }),
  ],
  socialProviders: {
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
    ...(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET
      ? {
          linkedin: {
            clientId: process.env.LINKEDIN_CLIENT_ID,
            clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
          },
        }
      : {}),
    ...(process.env.TWITTER_CLIENT_ID && process.env.TWITTER_CLIENT_SECRET
      ? {
          twitter: {
            clientId: process.env.TWITTER_CLIENT_ID,
            clientSecret: process.env.TWITTER_CLIENT_SECRET,
          },
        }
      : {}),
  },
}
