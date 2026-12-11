import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  requireEmailVerification: true,
  requireUserApproval: false,
  push: vi.fn(),
  replace: vi.fn(),
  signUpEmail: vi.fn(),
  signInEmail: vi.fn(),
  signOut: vi.fn(),
  sendVerificationOtp: vi.fn(),
  verifyEmail: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: state.push,
    replace: state.replace,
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
    locale: 'en',
    dir: 'ltr',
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
  signUp: { email: state.signUpEmail },
  signIn: { email: state.signInEmail, magicLink: vi.fn(), social: vi.fn() },
  signOut: state.signOut,
  useSession: () => ({ data: null, isPending: false }),
  authClient: {
    phoneNumber: { sendOtp: vi.fn(), verify: vi.fn() },
    emailOtp: {
      sendVerificationOtp: state.sendVerificationOtp,
      verifyEmail: state.verifyEmail,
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
    locale: 'en',
  }),
  EditableText: ({ value, placeholder }: any) =>
    React.createElement('span', null, value || placeholder || ''),
  EditableImage: ({ alt, className }: any) =>
    React.createElement('img', { src: '/media/auth-bg.jpg', alt, className }),
}))

vi.mock('@bunyaan/payload-marketing/client', () => ({
  CountdownTimer: () => React.createElement('span', null, '05:00'),
}))

import { RegisterBlock } from '../../../../plugins/asaas/src/accounts/blocks/register/RegisterBlock'
import { LoginBlock } from '../../../../plugins/asaas/src/accounts/blocks/login/LoginBlock'

describe('Email verification OTP interactive user flows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.requireEmailVerification = true
    state.requireUserApproval = false
    state.signOut.mockResolvedValue(undefined)
    state.signUpEmail.mockResolvedValue({
      data: { token: null, user: { id: 'u1', email: 'awad@talaween.net' } },
      error: null,
    })
    state.sendVerificationOtp.mockResolvedValue({ data: { success: true }, error: null })
    state.verifyEmail.mockResolvedValue({ data: { status: true, token: null }, error: null })
    state.signInEmail.mockResolvedValue({ data: { twoFactorRedirect: false }, error: null })

    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as any
    }
    if (typeof document !== 'undefined' && typeof document.elementFromPoint !== 'function') {
      document.elementFromPoint = () => null
    }
  })

  afterEach(() => {
    cleanup()
  })

  it('replaces RegisterBlock form with verification code view after registration and completes login upon OTP verify', async () => {
    const { container } = render(
      React.createElement(RegisterBlock, {
        title: 'Create Account',
        submitButton: 'Create Account',
        blockType: 'register',
      }),
    )

    fireEvent.input(container.querySelector('#firstName')!, { target: { value: 'Mahmoud' } })
    fireEvent.input(container.querySelector('#lastName')!, { target: { value: 'Awad' } })
    fireEvent.input(container.querySelector('#email')!, { target: { value: 'awad@talaween.net' } })
    fireEvent.input(container.querySelector('#password')!, { target: { value: 'M4hm0ud32?!' } })
    fireEvent.input(container.querySelector('#confirmPassword')!, {
      target: { value: 'M4hm0ud32?!' },
    })
    fireEvent.click(container.querySelector('#agreed')!)

    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(container.querySelector('[data-slot="email-verification-panel"]')).not.toBeNull()
    })

    // Registration inputs must no longer be visible
    expect(container.querySelector('#firstName')).toBeNull()
    expect(container.querySelector('#confirmPassword')).toBeNull()
    expect(screen.getByText('awad@talaween.net')).toBeTruthy()
    expect(screen.getByText('auth.verifyEmailInstructions')).toBeTruthy()
    expect(state.signOut).toHaveBeenCalledTimes(1)

    const otpInput = container.querySelector('#email-verification-otp') as HTMLInputElement
    expect(otpInput).not.toBeNull()
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(state.verifyEmail).toHaveBeenCalledWith({
        email: 'awad@talaween.net',
        otp: '123456',
      })
      expect(state.signInEmail).toHaveBeenCalledWith({
        email: 'awad@talaween.net',
        password: 'M4hm0ud32?!',
      })
      expect(state.push).toHaveBeenCalledWith('/account')
    })
  })

  it('shows verified pending-approval state when both email verification and admin approval are required', async () => {
    state.requireEmailVerification = true
    state.requireUserApproval = true

    const { container } = render(
      React.createElement(RegisterBlock, {
        title: 'Create Account',
        submitButton: 'Create Account',
        blockType: 'register',
      }),
    )

    fireEvent.input(container.querySelector('#firstName')!, { target: { value: 'Mahmoud' } })
    fireEvent.input(container.querySelector('#lastName')!, { target: { value: 'Awad' } })
    fireEvent.input(container.querySelector('#email')!, { target: { value: 'awad@talaween.net' } })
    fireEvent.input(container.querySelector('#password')!, { target: { value: 'M4hm0ud32?!' } })
    fireEvent.input(container.querySelector('#confirmPassword')!, {
      target: { value: 'M4hm0ud32?!' },
    })
    fireEvent.click(container.querySelector('#agreed')!)
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(container.querySelector('[data-slot="email-verification-panel"]')).not.toBeNull()
    })
    expect(screen.getByText('auth.emailVerificationNoticePendingApproval')).toBeTruthy()

    const otpInput = container.querySelector('#email-verification-otp') as HTMLInputElement
    fireEvent.change(otpInput, { target: { value: '654321' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(container.querySelector('[data-slot="email-verification-approved-wait"]')).not.toBeNull()
    })
    expect(state.signInEmail).not.toHaveBeenCalled()
    expect(state.push).not.toHaveBeenCalled()
  })

  it('transitions LoginBlock directly to verification code view when unverified user logs in, auto-sends OTP, and signs in after verify', async () => {
    state.signInEmail
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'emailNotVerified', message: 'Please verify your email' },
      })
      .mockResolvedValueOnce({
        data: { twoFactorRedirect: false },
        error: null,
      })

    state.verifyEmail
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'INVALID_OTP', message: 'Invalid OTP' },
      })
      .mockResolvedValueOnce({
        data: { status: true, token: null },
        error: null,
      })

    const { container } = render(
      React.createElement(LoginBlock, {
        title: 'Sign In',
        submitButton: 'Sign In',
        blockType: 'login',
      }),
    )

    fireEvent.input(container.querySelector('#email')!, { target: { value: 'awad@talaween.net' } })
    fireEvent.input(container.querySelector('#password')!, { target: { value: 'M4hm0ud32?!' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(container.querySelector('[data-slot="email-verification-panel"]')).not.toBeNull()
    })

    // Login password input is replaced by the verification code form
    expect(container.querySelector('#password')).toBeNull()
    expect(state.sendVerificationOtp).toHaveBeenCalledWith({
      email: 'awad@talaween.net',
      type: 'email-verification',
    })

    // Wrong OTP displays localized error and keeps user unauthenticated
    const otpInput = container.querySelector('#email-verification-otp') as HTMLInputElement
    fireEvent.change(otpInput, { target: { value: '000000' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Invalid OTP')
    })
    expect(state.signInEmail).toHaveBeenCalledTimes(1)

    // Correct OTP verifies and completes sign-in
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.submit(container.querySelector('form')!)

    await waitFor(() => {
      expect(state.signInEmail).toHaveBeenCalledTimes(2)
      expect(state.push).toHaveBeenCalledWith('/account')
    })
  })
})
