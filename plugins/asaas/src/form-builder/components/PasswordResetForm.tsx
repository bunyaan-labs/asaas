'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { AsaasInput } from '@/ui'
import { AsaasButton } from '@/ui'
import { Field, FieldLabel, FieldError } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { resetPassword, useSession } from '@/auth/client'
import { resolveAuthErrorMessage } from '@/core'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { setUserPasswordAction } from '@/accounts/actions/setUserPassword.action'
import { PasswordRequirements } from '@/accounts/components/auth/PasswordRequirements'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]).{8,}$/

export default function PasswordResetForm({
  token,
  title,
}: {
  token?: string
  title?: React.ReactNode
}) {
  const { t, dir } = useLocale()
  const router = useRouter()
  const { data: session } = useSession()
  const pageUrls = useOptionalPageUrls()
  const appSettings = useOptionalAppSettings()
  const signInUrl = pageUrls?.signIn || (appSettings?.loginSlug ? `/${appSettings.loginSlug}` : '/login')
  const redirectUrl = useRedirectAfterLogin()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const mustReset = Boolean((session?.user as any)?.mustResetPassword)

  useEffect(() => {
    // Only redirect if user is authenticated and has already completed their password reset
    if (session?.user && !mustReset) {
      router.push(redirectUrl)
    }
  }, [session, mustReset, router, redirectUrl])

  const passwordResetSchema = useMemo(
    () =>
      z
        .object({
          password: z
            .string()
            .min(1, { message: t('auth.required') || 'This field is required.' })
            .min(8, {
              message: t('auth.passwordMinLength') || 'Password must be at least 8 characters.',
            })
            .regex(passwordRegex, {
              message:
                t('auth.invalidPassword') || 'Password does not meet complexity requirements.',
            }),
          confirmPassword: z
            .string()
            .min(1, { message: t('auth.required') || 'This field is required.' })
            .min(8, {
              message: t('auth.passwordMinLength') || 'Password must be at least 8 characters.',
            }),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t('auth.confirmPasswordMatch') || 'Passwords do not match.',
          path: ['confirmPassword'],
        }),
    [t],
  )

  type FormData = z.infer<typeof passwordResetSchema>

  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(passwordResetSchema as any),
    mode: 'onChange',
  })

  const passwordValue = useWatch({ control, name: 'password' }) || ''

  const onSubmit = async (data: FormData) => {
    setResult(null)

    if (mustReset || !token) {
      // Authenticated temporary login session flow
      const response = await setUserPasswordAction({ password: data.password })
      if (response?.success) {
        setResult({
          success: true,
          message: t('auth.resetPasswordSuccess') || 'Your password has been reset successfully.',
        })
        reset()
        setTimeout(() => {
          router.push(redirectUrl)
        }, 1500)
      } else {
        setResult({
          success: false,
          message:
            response?.error ||
            t('auth.resetPasswordError') ||
            'Failed to reset password. Please try again.',
        })
      }
      return
    }

    // Standard unauthenticated token reset flow
    const response = await resetPassword({
      newPassword: data.password,
      token,
    })

    if (response?.error) {
      const message = resolveAuthErrorMessage(response.error, t, 'auth.resetPasswordError')
      setResult({ success: false, message })
    } else if (response?.data?.status) {
      setResult({
        success: true,
        message: t('auth.resetPasswordSuccess') || 'Your password has been reset successfully.',
      })
      reset()
      setTimeout(() => {
        router.push(redirectUrl)
      }, 1500)
    } else {
      setResult({
        success: false,
        message: t('auth.resetPasswordError') || 'Failed to reset password. Please try again.',
      })
    }
  }

  return (
    <div
      dir={dir}
      className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="w-full max-w-md rounded-3xl border border-border/80 bg-card p-6 text-card-foreground shadow-lg sm:p-8">
        <div className="mb-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('auth.passwordRecoveryBadge') || 'Password Recovery'}</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title || t('auth.resetPasswordTitle') || 'Reset Your Password'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t('auth.resetPasswordDescription') || 'Enter a new password for your account.'}
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password" className="text-sm font-medium text-foreground">
              {t('auth.newPassword') || 'New Password'}
            </FieldLabel>
            <div className="relative">
              <AsaasInput
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="pe-10 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                {...register('password')}
                placeholder="••••••••"
                disabled={isSubmitting}
              />
              <button
                type="button"
                tabIndex={-1}
                className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {/* Reserved 2-line error slot prevents layout shift on complexity messages */}
            <div className="min-h-[2.25rem]">
              {errors.password && <FieldError>{errors.password.message}</FieldError>}
            </div>
            <PasswordRequirements password={passwordValue} />
          </Field>

          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="confirmPassword" className="text-sm font-medium text-foreground">
              {t('auth.confirmPassword') || 'Confirm Password'}
            </FieldLabel>
            <div className="relative">
              <AsaasInput
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                className="pe-10 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmPassword}
                {...register('confirmPassword')}
                placeholder="••••••••"
                disabled={isSubmitting}
              />
              <button
                type="button"
                tabIndex={-1}
                className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {/* Reserved fixed-height error slot prevents layout shift */}
            <div className="min-h-[1.25rem]">
              {errors.confirmPassword && (
                <FieldError>{errors.confirmPassword.message}</FieldError>
              )}
            </div>
          </Field>

          <AsaasButton
            type="submit"
            className="w-full"
            loading={isSubmitting}
            label={
              isSubmitting
                ? t('auth.resetting') || 'Resetting…'
                : t('auth.reset') || 'Reset Password'
            }
          />

          <div
            data-slot="reset-password-feedback-slot"
            className="flex min-h-[2.75rem] items-center"
            aria-live="polite"
          >
            {result && (
              <div
                role="alert"
                className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                  result.success
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-destructive/30 bg-destructive/10 text-destructive'
                }`}
              >
                {result.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{result.message}</span>
              </div>
            )}
          </div>
        </form>

        <div className="mt-4 border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
          <Link
            href={signInUrl}
            className="inline-flex items-center gap-1.5 font-semibold text-primary transition-colors hover:text-primary/80 hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t('auth.backToSignIn') || t('auth.signIn') || 'Back to Sign In'}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
