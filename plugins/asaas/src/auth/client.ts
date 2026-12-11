// src/lib/auth/client.ts
'use client'

import { createAuthClient, twoFactorClient } from '@delmaredigital/payload-better-auth/client'
import {
  customSessionClient,
  emailOTPClient,
  magicLinkClient,
  phoneNumberClient,
} from 'better-auth/client/plugins'

// 1. Import the type strictly (DO NOT import the 'auth' value)
import type { AuthType } from './server'
import { resolveClientTwoFactorRedirectUrl } from './twoFactorPaths'

// 2. Pass the imported type to your customSessionClient
export const authClient: any = createAuthClient({
  plugins: [
    customSessionClient<AuthType>(),
    twoFactorClient({
      onTwoFactorRedirect() {
        if (typeof window === 'undefined') return
        const adminLoginActive =
          typeof document !== 'undefined' &&
          Boolean(document.querySelector('[data-asaas-admin-login="true"]'))
        const adminRoute =
          typeof (window as any).__ASAAS_ADMIN_PATH__ === 'string' &&
          (window as any).__ASAAS_ADMIN_PATH__.startsWith('/')
            ? (window as any).__ASAAS_ADMIN_PATH__
            : '/admin'
        const twoFactorPath =
          typeof (window as any).__ASAAS_TWO_FACTOR_PATH__ === 'string' &&
          (window as any).__ASAAS_TWO_FACTOR_PATH__.startsWith('/')
            ? (window as any).__ASAAS_TWO_FACTOR_PATH__
            : '/two-factor'
        const defaultFrontendRedirect =
          typeof (window as any).__ASAAS_ACCOUNT_PATH__ === 'string' &&
          (window as any).__ASAAS_ACCOUNT_PATH__.startsWith('/')
            ? (window as any).__ASAAS_ACCOUNT_PATH__
            : ''

        const nextUrl = resolveClientTwoFactorRedirectUrl({
          pathname: window.location.pathname,
          search: window.location.search,
          adminLoginActive,
          adminRoute,
          twoFactorPath,
          defaultFrontendRedirect,
        })
        if (!nextUrl) return
        window.location.href = nextUrl
      },
    }),
    magicLinkClient(),
    phoneNumberClient(),
    emailOTPClient(),
  ],
})

export const {
  useSession,
  signIn,
  signUp,
  signOut,
  twoFactor,
  requestPasswordReset,
  resetPassword,
  phoneNumber,
  emailOtp,
  sendVerificationEmail,
}: any = authClient

