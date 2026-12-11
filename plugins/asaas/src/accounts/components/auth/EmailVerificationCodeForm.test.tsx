import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  locale: 'en' as 'en' | 'ar',
  dir: 'ltr' as 'ltr' | 'rtl',
  requireEmailVerification: true,
  requireUserApproval: false,
  session: null as Record<string, any> | null,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/login',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: any) =>
    React.createElement('a', { href, ...rest }, children),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: state.locale,
    dir: state.dir,
    t: (key: string) => key,
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useOptionalAppSettings: () => ({
    loginSlug: 'login',
    registerSlug: 'register',
    forgotPasswordSlug: 'forgot-password',
  }),
}))

vi.mock('@/auth/AuthSettings.provider', () => ({
  useAuthSettings: () => ({
    settings: {
      enableRegistration: true,
      enablePhoneNumberAuth: false,
      requireEmailVerification: state.requireEmailVerification,
      requireUserApproval: state.requireUserApproval,
      googleOAuth: { enabled: false },
    },
  }),
}))

vi.mock('@/accounts/actions/checkSmtp', () => ({
  isSmtpActivated: vi.fn().mockResolvedValue(false),
}))

vi.mock('@/auth/client', () => ({
  signIn: { email: vi.fn(), magicLink: vi.fn(), social: vi.fn() },
  signOut: vi.fn(),
  useSession: () => ({ data: state.session, isPending: false }),
  authClient: {
    phoneNumber: { sendOtp: vi.fn(), verify: vi.fn() },
    emailOtp: {
      sendVerificationOtp: vi.fn().mockResolvedValue({ data: { success: true } }),
      verifyEmail: vi.fn().mockResolvedValue({ data: { status: true } }),
    },
  },
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  useOptionalPageUrls: () => ({
    home: '/',
    signIn: '/login',
    twoFactor: '/two-factor',
    twoFactorSetup: '/two-factor/setup',
  }),
}))

vi.mock('@/accounts/utils/redirect', () => ({
  useRedirectAfterLogin: () => '/account',
}))

vi.mock('@/auth/twoFactorClientHelpers', () => ({
  fetchClientTwoFactorStatus: vi.fn().mockResolvedValue({ signedIn: false, needsSetup: false }),
  resolvePostAuthDestination: vi.fn().mockResolvedValue({ destination: '/account' }),
  getTwoFactorMessages: () => ({
    setupRequiredToContinue: 'setupRequiredToContinue',
    completeSetupButton: 'completeSetupButton',
  }),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({
    canEdit: false,
    editModeActive: false,
    locale: state.locale,
  }),
  EditableText: ({ value, placeholder }: any) =>
    React.createElement('span', null, value || placeholder || ''),
  EditableImage: ({ alt, className }: any) =>
    React.createElement('img', { src: '/media/auth-bg.jpg', alt, className }),
}))

vi.mock('@bunyaan/payload-marketing/client', () => ({
  CountdownTimer: () => React.createElement('span', null, '05:00'),
}))

import { EmailVerificationCodeForm } from './EmailVerificationCodeForm'
import { LoginBlock } from '../../blocks/login/LoginBlock'

describe('EmailVerificationCodeForm', () => {
  beforeEach(() => {
    state.locale = 'en'
    state.dir = 'ltr'
    state.requireEmailVerification = true
    state.requireUserApproval = false
    state.session = null
  })

  it('renders clear instructions, target email, 6-digit OTP input, countdown, and action controls', () => {
    const html = renderToStaticMarkup(
      <EmailVerificationCodeForm
        email="awad@talaween.net"
        requiresApprovalAfterVerification={true}
        backLabel="Back to registration"
        onBack={vi.fn()}
      />,
    )

    expect(html).toContain('data-slot="email-verification-panel"')
    expect(html).toContain('data-slot="email-verification-instructions"')
    expect(html).toContain('awad@talaween.net')
    expect(html).toContain('auth.verifyEmailBadge')
    expect(html).toContain('auth.verifyEmailTitle')
    expect(html).toContain('auth.verifyEmailInstructions')
    expect(html).toContain('auth.emailVerificationNoticePendingApproval')
    expect(html).toContain('data-slot="input-otp"')
    expect(html).toContain('05:00')
    expect(html).toContain('data-slot="email-verification-feedback-slot"')
    expect(html).toContain('auth.verifyEmailButton')
    expect(html).toContain('auth.resendVerificationCode')
    expect(html).toContain('Back to registration')
  })

  it('keeps OTP digit slots LTR even inside RTL Arabic UI', () => {
    state.locale = 'ar'
    state.dir = 'rtl'

    const html = renderToStaticMarkup(
      <EmailVerificationCodeForm email="user@example.com" />,
    )

    expect(html).toContain('dir="rtl"')
    expect(html).toContain('dir="ltr"')
    expect(html).toContain('user@example.com')
  })

  it('blocks unverified non-admin sessions in LoginBlock and renders the verification code form first', () => {
    state.requireEmailVerification = true
    state.session = {
      user: {
        id: 'user-1',
        email: 'unverified@example.com',
        role: 'member',
        emailVerified: false,
      },
    }

    const html = renderToStaticMarkup(
      <LoginBlock title="Sign In" submitButton="Sign In" blockType="login" />,
    )

    expect(html).toContain('data-slot="email-verification-panel"')
    expect(html).toContain('unverified@example.com')
    expect(html).not.toContain('auth.alreadyLoggedIn')
  })

  it('allows admin sessions without showing member email verification wall', () => {
    state.requireEmailVerification = true
    state.session = {
      user: {
        id: 'admin-1',
        email: 'admin@example.com',
        role: 'admin',
        emailVerified: false,
      },
    }

    const html = renderToStaticMarkup(
      <LoginBlock title="Sign In" submitButton="Sign In" blockType="login" />,
    )

    expect(html).toContain('auth.alreadyLoggedIn')
    expect(html).not.toContain('data-slot="email-verification-panel"')
  })
})
