import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  locale: 'en' as 'en' | 'ar',
  dir: 'ltr' as 'ltr' | 'rtl',
  enableRegistration: true,
  enablePhoneNumberAuth: false,
  googleOAuthEnabled: false,
  session: null as Record<string, any> | null,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/register',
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

vi.mock('@/auth/AuthSettings.provider', () => ({
  useAuthSettings: () => ({
    settings: {
      enableRegistration: state.enableRegistration,
      enablePhoneNumberAuth: state.enablePhoneNumberAuth,
      googleOAuth: { enabled: state.googleOAuthEnabled },
    },
  }),
}))

vi.mock('@/auth/client', () => ({
  signUp: { email: vi.fn() },
  signIn: { email: vi.fn(), social: vi.fn() },
  signOut: vi.fn(),
  useSession: () => ({ data: state.session, isPending: false }),
  authClient: {
    phoneNumber: { sendOtp: vi.fn(), verify: vi.fn() },
    emailOtp: { sendVerificationOtp: vi.fn(), verifyEmail: vi.fn() },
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

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({
    canEdit: false,
    editModeActive: false,
    locale: state.locale,
  }),
  EditableText: ({ value, placeholder }: any) => React.createElement('span', null, value || placeholder || ''),
  EditableImage: ({ alt, className }: any) =>
    React.createElement('img', { src: '/media/register.jpg', alt, className }),
}))

vi.mock('@bunyaan/payload-marketing/client', () => ({
  CountdownTimer: () => React.createElement('span', null, '05:00'),
}))

import { RegisterBlock } from './RegisterBlock'

describe('RegisterBlock Layout Stability & Design', () => {
  beforeEach(() => {
    state.locale = 'en'
    state.dir = 'ltr'
    state.enableRegistration = true
    state.enablePhoneNumberAuth = false
    state.googleOAuthEnabled = false
    state.session = null
  })

  it('isolates media image inside absolute inset-0 panel and reserves fixed error/feedback heights', () => {
    const html = renderToStaticMarkup(
      <RegisterBlock
        title="Create Your Account"
        description="Start building with Asaas"
        submitButton="Create Account"
        blockType="register"
      />,
    )

    expect(html).toContain('grid grid-cols-1 md:grid-cols-2')
    expect(html).toContain('data-slot="register-media-panel"')
    expect(html).toContain('absolute inset-0 h-full w-full')
    expect(html).toContain('data-slot="register-form-panel"')
    expect(html).toContain('data-slot="register-feedback-slot"')

    // Reserved error slots prevent sibling fields and image half from shifting
    for (const id of [
      'firstName-error',
      'lastName-error',
      'email-error',
      'password-error',
      'confirmPassword-error',
      'agreed-error',
    ]) {
      expect(html).toContain(`id="${id}"`)
    }
    expect(html).toContain('min-h-[1.25rem]')
    expect(html).toContain('min-h-[2.25rem]')
    expect(html).toContain('min-h-[2.75rem]')

    // Side-by-side First Name & Last Name row and Sign In link
    expect(html).toContain('sm:grid-cols-2')
    expect(html).toContain('href="/login"')
  })

  it('supports RTL Arabic direction and logical trailing password toggle placement', () => {
    state.locale = 'ar'
    state.dir = 'rtl'

    const html = renderToStaticMarkup(
      <RegisterBlock
        title="إنشاء حساب جديد"
        description="أدخل بياناتك للمتابعة"
        blockType="register"
      />,
    )

    expect(html).toContain('dir="rtl"')
    expect(html).toContain('end-0')
    expect(html).not.toContain('right-0')
    expect(html).toContain('إنشاء حساب جديد')
  })

  it('renders email/phone segmented switcher and social auth divider cleanly when enabled', () => {
    state.enablePhoneNumberAuth = true
    state.googleOAuthEnabled = true

    const html = renderToStaticMarkup(
      <RegisterBlock title="Join Us" blockType="register" />,
    )

    expect(html).toContain('role="tablist"')
    expect(html).toContain('role="tab"')
    expect(html).toContain('bg-card')
    expect(html).toContain('auth.signUpWithGoogle')
  })

  it('renders disabled notice card when enableRegistration is false', () => {
    state.enableRegistration = false

    const html = renderToStaticMarkup(
      <RegisterBlock title="Join Us" blockType="register" />,
    )

    expect(html).toContain('auth.registrationDisabled')
    expect(html).not.toContain('data-slot="register-media-panel"')
  })
})
