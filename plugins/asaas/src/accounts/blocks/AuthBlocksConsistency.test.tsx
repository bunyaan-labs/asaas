import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  locale: 'en' as 'en' | 'ar',
  dir: 'ltr' as 'ltr' | 'rtl',
  enableRegistration: true,
  enablePhoneNumberAuth: false,
  googleOAuthEnabled: false,
  loginSlug: 'login',
  registerSlug: 'register',
  forgotPasswordSlug: 'forgot-password',
  search: '',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/login',
  useSearchParams: () => new URLSearchParams(state.search),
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
    loginSlug: state.loginSlug,
    registerSlug: state.registerSlug,
    forgotPasswordSlug: state.forgotPasswordSlug,
  }),
}))

vi.mock('@/auth/AuthSettings.provider', () => ({
  useAuthSettings: () => ({
    settings: {
      enableRegistration: state.enableRegistration,
      enablePhoneNumberAuth: state.enablePhoneNumberAuth,
      googleOAuth: { enabled: state.googleOAuthEnabled },
    },
  }),
}))

vi.mock('@/accounts/actions/checkSmtp', () => ({
  isSmtpActivated: vi.fn().mockResolvedValue(false),
}))

vi.mock('@/accounts/actions/setUserPassword.action', () => ({
  setUserPasswordAction: vi.fn(),
}))

vi.mock('@/auth/client', () => ({
  signIn: { email: vi.fn(), magicLink: vi.fn(), social: vi.fn() },
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  useSession: () => ({ data: null, isPending: false }),
  authClient: {
    phoneNumber: { sendOtp: vi.fn(), verify: vi.fn() },
    emailOtp: { sendVerificationOtp: vi.fn(), verifyEmail: vi.fn() },
  },
}))

vi.mock('@/core/hooks/usePageUrls', () => ({
  useOptionalPageUrls: () => ({
    home: '/',
    signIn: `/${state.loginSlug}`,
    twoFactor: '/two-factor',
    twoFactorSetup: '/two-factor/setup',
  }),
}))

vi.mock('@/accounts/utils/redirect', () => ({
  useRedirectAfterLogin: () => '/account',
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

import { LoginBlock } from './login/LoginBlock'
import EmailToRetrievePasswordForm from '../../form-builder/components/EmailToRetrievePasswordForm'
import PasswordResetForm from '../../form-builder/components/PasswordResetForm'

describe('Auth Blocks Consistency & Layout Stability', () => {
  beforeEach(() => {
    state.locale = 'en'
    state.dir = 'ltr'
    state.enableRegistration = true
    state.enablePhoneNumberAuth = false
    state.googleOAuthEnabled = false
    state.loginSlug = 'login'
    state.registerSlug = 'register'
    state.forgotPasswordSlug = 'forgot-password'
    state.search = ''
  })

  it('renders LoginBlock with split image isolation, reserved error/alert slots, RTL end-0 toggle, and configured links', () => {
    state.enablePhoneNumberAuth = true
    state.registerSlug = 'sign-up'
    state.forgotPasswordSlug = 'recover-password'

    const html = renderToStaticMarkup(
      <LoginBlock
        title="Sign In"
        description="Access your account"
        submitButton="Sign In"
        blockType="login"
      />,
    )

    expect(html).toContain('bg-card')
    expect(html).not.toContain('bg-white')
    expect(html).toContain('rounded-3xl')
    expect(html).toContain('md:grid-cols-2')
    expect(html).toContain('data-slot="login-media-panel"')
    expect(html).toContain('absolute inset-0 h-full w-full')
    expect(html).toContain('data-slot="login-feedback-slot"')
    expect(html).toContain('min-h-[1.25rem]')
    expect(html).toContain('min-h-[2.75rem]')
    expect(html).toContain('end-0')
    expect(html).not.toContain('right-0')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('href="/sign-up"')
    expect(html).toContain('href="/recover-password"')
  })

  it('renders EmailToRetrievePasswordForm dark-mode safe with reserved error/feedback slots and sign-in link', () => {
    state.locale = 'ar'
    state.dir = 'rtl'
    state.loginSlug = 'signin'

    const html = renderToStaticMarkup(<EmailToRetrievePasswordForm title="استعادة كلمة المرور" />)

    expect(html).toContain('dir="rtl"')
    expect(html).toContain('bg-card')
    expect(html).not.toContain('bg-white')
    expect(html).toContain('rounded-3xl')
    expect(html).toContain('min-h-[1.25rem]')
    expect(html).toContain('data-slot="forgot-password-feedback-slot"')
    expect(html).toContain('min-h-[2.75rem]')
    expect(html).toContain('href="/signin"')
  })

  it('renders PasswordResetForm dark-mode safe with PasswordRequirements, RTL end-0 eye toggles, and reserved error slots', () => {
    const html = renderToStaticMarkup(
      <PasswordResetForm token="reset-token-123" title="Reset Password" />,
    )

    expect(html).toContain('bg-card')
    expect(html).not.toContain('bg-white')
    expect(html).toContain('rounded-3xl')
    expect(html).toContain('end-0')
    expect(html).not.toContain('right-0')
    expect(html).toContain('min-h-[2.25rem]')
    expect(html).toContain('min-h-[1.25rem]')
    expect(html).toContain('data-slot="reset-password-feedback-slot"')
    expect(html).toContain('min-h-[2.75rem]')
    expect(html).toContain('auth.passwordRequirements')
    expect(html).toContain('href="/login"')
  })

  it('keeps LoginBlock accessible when registration is closed and displays verified-email notice', () => {
    state.enableRegistration = false
    state.search = 'verified=1'

    const html = renderToStaticMarkup(
      <LoginBlock title="Sign In" submitButton="Sign In" blockType="login" />,
    )

    expect(html).toContain('type="submit"')
    expect(html).not.toContain('href="/register"')
    expect(html).toContain('auth.emailVerifiedNotice')
  })
})
