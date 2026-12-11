'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { signIn, signOut } from '@/auth/client'
import {
  confirmTwoFactorBackupCode,
  confirmTwoFactorTotp,
  fetchClientTwoFactorStatus,
  getTwoFactorMessages,
} from '@/auth/twoFactorClientHelpers'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { ForgotPasswordForm } from './ForgotPasswordForm'

import { resolveAuthErrorMessage } from '@/core'

function LoginForm({ adminRoute = '/admin' }: { adminRoute?: string } = {}) {
  const resolvedAdminRoute = adminRoute.replace(/\/+$/, '') || '/admin'
  const router = useRouter()
  const { t, dir, locale } = useLocale()
  const { themeMode } = useTheme()
  const twoFactorText = getTwoFactorMessages(locale === 'ar' ? 'ar' : 'en')
  const [showForgot, setShowForgot] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [twoFactorStep, setTwoFactorStep] = useState(false)
  const [twoFactorTargetUrl, setTwoFactorTargetUrl] = useState(resolvedAdminRoute)
  const [challengeMode, setChallengeMode] = useState<'totp' | 'backup'>('totp')
  const [challengeCode, setChallengeCode] = useState('')
  const [trustDevice, setTrustDevice] = useState(false)
  const [verifyingTwoFactor, setVerifyingTwoFactor] = useState(false)

  const loginSchema = z.object({
    email: z
      .string()
      .min(1, { message: t('auth.requiredEmail') || t('common.required') })
      .email({ message: t('auth.invalidEmail') }),
    password: z.string().min(1, { message: t('common.required') }),
  })

  type LoginFormData = z.infer<typeof loginSchema>

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema as any) })

  const onSubmit = async (data: LoginFormData) => {
    setError(null)
    let targetUrl = resolvedAdminRoute
    if (typeof window !== 'undefined' && window.location?.search) {
      const rawRedirect = new URLSearchParams(window.location.search).get('redirect')
      if (
        rawRedirect &&
        rawRedirect.startsWith(resolvedAdminRoute) &&
        !rawRedirect.startsWith('//') &&
        !rawRedirect.includes('\\')
      ) {
        targetUrl = rawRedirect
      }
    }
    const res = await signIn.email({
      email: data.email,
      password: data.password,
      callbackURL: targetUrl,
    })
    if (res?.error) {
      const errorMessage = resolveAuthErrorMessage(res.error, t, 'auth.signInFailed')
      setError(errorMessage)
    } else if ((res?.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      setTwoFactorTargetUrl(targetUrl)
      setChallengeMode('totp')
      setChallengeCode('')
      setTwoFactorStep(true)
    } else {
      const status = await fetchClientTwoFactorStatus()
      if (status?.signedIn && status?.canAccessAdminPanel === false) {
        await signOut().catch(() => null)
        setError(
          locale === 'ar'
            ? 'ليس لديك صلاحية للوصول إلى لوحة التحكم.'
            : 'Your account does not have permission to access the Admin Panel.',
        )
        return
      }
      if (status?.signedIn && status?.needsSetup) {
        const setupUrl = `${resolvedAdminRoute}/account?redirect=${encodeURIComponent(targetUrl)}`
        if (typeof window !== 'undefined') {
          window.location.assign(setupUrl)
        } else {
          router.push(setupUrl)
        }
        return
      }
      router.push(targetUrl)
    }
  }

  const onVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = challengeCode.trim()
    if (!trimmed) return

    setVerifyingTwoFactor(true)
    setError(null)
    const result =
      challengeMode === 'totp'
        ? await confirmTwoFactorTotp({ code: trimmed, trustDevice })
        : await confirmTwoFactorBackupCode({ code: trimmed, trustDevice })

    if (!result.ok) {
      setError(result.errorMessage || twoFactorText.invalidCodeError)
      setVerifyingTwoFactor(false)
      return
    }

    const status = await fetchClientTwoFactorStatus()
    if (status?.signedIn && status?.canAccessAdminPanel === false) {
      await signOut().catch(() => null)
      setError(
        locale === 'ar'
          ? 'ليس لديك صلاحية للوصول إلى لوحة التحكم.'
          : 'Your account does not have permission to access the Admin Panel.',
      )
      setVerifyingTwoFactor(false)
      return
    }
    const finalDest =
      status?.signedIn && status?.needsSetup
        ? `${resolvedAdminRoute}/account?redirect=${encodeURIComponent(twoFactorTargetUrl)}`
        : twoFactorTargetUrl

    if (typeof window !== 'undefined') {
      window.location.assign(finalDest)
    } else {
      router.push(finalDest)
    }
  }

  if (showForgot) {
    return (
      <ForgotPasswordForm
        onBack={() => {
          setError(null)
          setShowForgot(false)
        }}
      />
    )
  }

  if (twoFactorStep) {
    return (
      <div dir={dir} data-theme={themeMode} data-asaas-admin-login="true">
        <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
          <h1
            style={{
              fontSize: '1.45rem',
              fontWeight: 700,
              color: 'var(--theme-text)',
              margin: '0 0 0.375rem 0',
              lineHeight: 1.2,
            }}
          >
            {twoFactorText.title}
          </h1>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
            {twoFactorText.subtitle}
          </p>
        </div>

        {error && (
          <div
            style={{
              marginBottom: '1.25rem',
              background: 'rgba(239,68,68,0.08)',
              color: 'var(--theme-error-500, #ef4444)',
              borderRadius: 'var(--radius-m, 8px)',
              fontSize: '0.875rem',
              padding: '0.75rem 1rem',
            }}
          >
            {error}
          </div>
        )}

        <form
          onSubmit={onVerifyTwoFactor}
          style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
        >
          <div className="field-type text">
            <label
              className="field-label"
              htmlFor="adminTwoFactorCode"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
            >
              {challengeMode === 'totp' ? twoFactorText.totpCodeLabel : twoFactorText.backupCodeLabel}
            </label>
            <input
              id="adminTwoFactorCode"
              type="text"
              dir="ltr"
              inputMode={challengeMode === 'totp' ? 'numeric' : 'text'}
              autoComplete="one-time-code"
              maxLength={challengeMode === 'totp' ? 6 : 32}
              value={challengeCode}
              onChange={(e) =>
                setChallengeCode(
                  challengeMode === 'totp'
                    ? e.target.value.replace(/\D/g, '').slice(0, 6)
                    : e.target.value,
                )
              }
              placeholder={
                challengeMode === 'totp'
                  ? twoFactorText.totpCodePlaceholder
                  : twoFactorText.backupCodePlaceholder
              }
              disabled={verifyingTwoFactor}
              style={
                challengeMode === 'totp'
                  ? { textAlign: 'center', letterSpacing: '0.25em', fontSize: '1.1rem' }
                  : undefined
              }
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.85rem',
              color: 'var(--theme-elevation-600)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              disabled={verifyingTwoFactor}
            />
            <span>{twoFactorText.trustDevice}</span>
          </label>

          <button
            type="submit"
            disabled={
              verifyingTwoFactor ||
              (challengeMode === 'totp' ? challengeCode.length < 6 : !challengeCode.trim())
            }
            className="btn btn--style-primary btn--size-large"
            style={{ width: '100%' }}
          >
            {verifyingTwoFactor ? twoFactorText.verifying : twoFactorText.verifyButton}
          </button>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.825rem',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setChallengeMode((prev) => (prev === 'totp' ? 'backup' : 'totp'))
                setChallengeCode('')
                setError(null)
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--brand-600, #4f46e5)',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              {challengeMode === 'totp'
                ? twoFactorText.useBackupCode
                : twoFactorText.useAuthenticatorCode}
            </button>

            <button
              type="button"
              onClick={() => {
                setTwoFactorStep(false)
                setChallengeCode('')
                setError(null)
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--theme-elevation-500)',
                cursor: 'pointer',
              }}
            >
              {twoFactorText.backToLogin}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div dir={dir} data-theme={themeMode} data-asaas-admin-login="true">
      <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'var(--theme-text)',
            margin: '0 0 0.375rem 0',
            lineHeight: 1.2,
          }}
        >
          {t('auth.signIn')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
          {t('auth.adminPanelDescription')}
        </p>
      </div>

      {error && (
        <div
          style={{
            marginBottom: '1.25rem',
            background: 'rgba(239,68,68,0.08)',
            color: 'var(--theme-error-500, #ef4444)',
            borderRadius: 'var(--radius-m, 8px)',
            fontSize: '0.875rem',
            padding: '0.75rem 1rem',
          }}
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        <div className="field-type email">
          <label
            className="field-label"
            htmlFor="email"
            style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
          >
            {t('auth.email')}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={isSubmitting}
            {...register('email')}
          />
          {errors.email && (
            <p
              className="field-error"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="field-type text">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: '0.375rem',
            }}
          >
            <label
              className="field-label"
              htmlFor="password"
              style={{ margin: 0, textAlign: dir === 'rtl' ? 'right' : 'left' }}
            >
              {t('auth.password')}
            </label>
            <button
              type="button"
              onClick={() => setShowForgot(true)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: '0.8125rem',
                color: 'var(--brand-600, #4f46e5)',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              {t('auth.forgotPasswordTitle')}
            </button>
          </div>
          <div className="password-input-wrapper">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              disabled={isSubmitting}
              {...register('password')}
            />
            <button
              type="button"
              tabIndex={-1}
              className="password-toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? t('auth.hidePassword') || 'Hide password'
                  : t('auth.showPassword') || 'Show password'
              }
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && (
            <p
              className="field-error"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn--style-primary btn--size-large"
          style={{ width: '100%' }}
        >
          {isSubmitting ? t('common.loading') : t('auth.signIn')}
        </button>
      </form>
    </div>
  )
}

export { LoginForm }
export default LoginForm
