'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Eye, EyeOff } from 'lucide-react'
import { signUp } from '@/auth/client'
import { fetchClientTwoFactorStatus } from '@/auth/twoFactorClientHelpers'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { resolveAuthErrorMessage } from '@/core'
import { PASSWORD_REGEX } from '@/core'
import { PasswordRequirements } from '@/accounts/components/auth/PasswordRequirements'

function RegisterForm() {
  const router = useRouter()
  const { t, dir } = useLocale()
  const { themeMode } = useTheme()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const registerSchema = z
    .object({
      firstName: z.string().min(1, { message: t('common.required') }),
      lastName: z.string().min(1, { message: t('common.required') }),
      email: z
        .string()
        .min(1, { message: t('auth.requiredEmail') || t('common.required') })
        .email({ message: t('auth.invalidEmail') }),
      password: z
        .string()
        .min(8, { message: t('auth.passwordMinLength') })
        .regex(PASSWORD_REGEX, { message: t('auth.invalidPassword') }),
      confirmPassword: z.string().min(1, { message: t('common.required') }),
      agreed: z.boolean().refine((val) => val === true, {
        message: t('auth.agreeToTerms') || 'You must agree to the terms and conditions',
      }),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t('auth.confirmPasswordMatch'),
      path: ['confirmPassword'],
    })

  type RegisterFormData = z.infer<typeof registerSchema>

  const customZodResolver = async (values: RegisterFormData) => {
    const result = await registerSchema.safeParseAsync(values)
    if (result.success) {
      return {
        values: result.data,
        errors: {},
      }
    }

    const fieldErrors: Record<string, { type: string; message: string }> = {}
    const issues = (result.error as any).issues || (result.error as any).errors || []
    for (const issue of issues) {
      const fieldName = (issue.path?.[0] || 'root') as string
      if (!fieldErrors[fieldName]) {
        fieldErrors[fieldName] = {
          type: issue.code || 'custom',
          message: issue.message,
        }
      }
    }

    return {
      values: {},
      errors: fieldErrors,
    }
  }

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: customZodResolver as any,
    mode: 'onTouched',
  })

  const passwordValue = useWatch({ control, name: 'password' }) || ''

  const onSubmit = async (data: RegisterFormData) => {
    setError(null)
    const res = await signUp.email({
      email: data.email,
      password: data.password,
      name: `${data.firstName} ${data.lastName}`,
      agreed: data.agreed,
      // Additional fields are server-assigned via the `user.additionalFields`
      // in `src/auth/betterAuthOptions.ts` (`role`, `approveStatus`). Do NOT
      // pass a `role` here — the server assigns it authoritatively (see
      // payload-better-auth 0.8.0 security note).
    } as any)
    if (res?.error) {
      const errorMessage = resolveAuthErrorMessage(res.error, t, 'auth.createAccountError')
      setError(errorMessage)
    } else {
      const status = await fetchClientTwoFactorStatus()
      const dest =
        status?.signedIn && status?.needsSetup
          ? '/admin/account?redirect=%2Fadmin'
          : '/admin'
      if (typeof window !== 'undefined') {
        window.location.assign(dest)
      } else {
        router.push(dest)
      }
    }
  }

  return (
    <div dir={dir} data-theme={themeMode}>
      <div style={{ marginBottom: '1.75rem', textAlign: 'center' }}>
        <h1
          style={{
            fontSize: '1.5rem',
            fontWeight: 700,
            color: 'var(--theme-text)',
            margin: '0 0 0.375rem 0',
            lineHeight: 1.2,
          }}
        >
          {t('auth.createFirstAdminTitle')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
          {t('auth.createFirstAdminDescription')}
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
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div className="field-type text" style={{ flex: 1 }}>
            <label
              className="field-label"
              htmlFor="firstName"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
            >
              {t('auth.firstName')}
            </label>
            <input
              id="firstName"
              type="text"
              autoComplete="given-name"
              disabled={isSubmitting}
              {...register('firstName')}
            />
            {errors.firstName && (
              <p
                className="field-error"
                style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
              >
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div className="field-type text" style={{ flex: 1 }}>
            <label
              className="field-label"
              htmlFor="lastName"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
            >
              {t('auth.lastName')}
            </label>
            <input
              id="lastName"
              type="text"
              autoComplete="family-name"
              disabled={isSubmitting}
              {...register('lastName')}
            />
            {errors.lastName && (
              <p
                className="field-error"
                style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
              >
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        <div className="field-type email">
          <label
            className="field-label"
            htmlFor="reg-email"
            style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
          >
            {t('auth.email')}
          </label>
          <input
            id="reg-email"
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
          <label
            className="field-label"
            htmlFor="reg-password"
            style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
          >
            {t('auth.password')}
          </label>
          <div className="password-input-wrapper">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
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

        <div className="field-type text">
          <label
            className="field-label"
            htmlFor="reg-confirm-password"
            style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
          >
            {t('auth.confirmPassword')}
          </label>
          <div className="password-input-wrapper">
            <input
              id="reg-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              disabled={isSubmitting}
              {...register('confirmPassword')}
            />
            <button
              type="button"
              tabIndex={-1}
              className="password-toggle-btn"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? t('auth.hidePassword') || 'Hide password'
                  : t('auth.showPassword') || 'Show password'
              }
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p
              className="field-error"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
            >
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <PasswordRequirements password={passwordValue} />

        <div
          className="field-type checkbox"
          style={{ marginTop: '0.25rem', marginBottom: '0.25rem' }}
        >
          <label
            htmlFor="reg-agreed"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.625rem',
              cursor: 'pointer',
              fontSize: '0.875rem',
              color: 'var(--theme-text)',
              userSelect: 'none',
              textAlign: dir === 'rtl' ? 'right' : 'left',
            }}
          >
            <input
              id="reg-agreed"
              type="checkbox"
              disabled={isSubmitting}
              style={{
                width: '1.125rem',
                height: '1.125rem',
                cursor: 'pointer',
                accentColor: 'var(--theme-elevation-900, #4f46e5)',
              }}
              {...register('agreed')}
            />
            <span>{t('auth.agreeToTerms') || 'I agree to the terms and conditions'}</span>
          </label>
          {errors.agreed && (
            <p
              className="field-error"
              style={{ textAlign: dir === 'rtl' ? 'right' : 'left', marginTop: '0.25rem' }}
            >
              {errors.agreed.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn--style-primary btn--size-large"
          style={{ width: '100%' }}
        >
          {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
        </button>
      </form>
    </div>
  )
}

export { RegisterForm }
export default RegisterForm
