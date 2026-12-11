'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AsaasInput } from '@/ui'
import { Button } from '@/ui'
import { Field, FieldLabel, FieldDescription } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resetPassword, useSession } from '@/auth/client'
import { PASSWORD_REGEX, resolveAuthErrorMessage } from '@/core'
import { PasswordRequirements } from '@/accounts/components/auth/PasswordRequirements'
import { redirectToAfterLogin } from '@/accounts/constants'
import { setUserPasswordAction } from '@/accounts/actions/setUserPassword.action'

export default function PasswordResetForm({ token }: { token?: string }) {
  const { t, dir } = useLocale()
  const router = useRouter()
  const { data: session } = useSession()

  const mustReset = Boolean((session?.user as any)?.mustResetPassword)

  useEffect(() => {
    if (session?.user && !mustReset) {
      router.push(redirectToAfterLogin)
    }
  }, [session, mustReset, router])

  const passwordResetSchema = useMemo(
    () =>
      z
        .object({
          password: z
            .string()
            .min(1, { message: t('auth.required') || 'This field is required.' })
            .min(8, { message: t('auth.passwordMinLength') || 'Password must be at least 8 characters.' })
            .regex(PASSWORD_REGEX, {
              message: t('auth.invalidPassword') || 'Password does not meet complexity requirements.',
            }),
          confirmPassword: z
            .string()
            .min(1, { message: t('auth.required') || 'This field is required.' })
            .min(8, { message: t('auth.passwordMinLength') || 'Password must be at least 8 characters.' }),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t('auth.confirmPasswordMatch') || 'Passwords do not match.',
          path: ['confirmPassword'],
        }),
    [t],
  )

  type PasswordResetFormData = z.infer<typeof passwordResetSchema>

  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<PasswordResetFormData>({
    resolver: zodResolver(passwordResetSchema as any),
    mode: 'onChange',
  })

  const passwordValue = useWatch({ control, name: 'password' }) || ''

  const onSubmit = async (data: PasswordResetFormData) => {
    setResult(null)

    if (mustReset || !token) {
      const response = await setUserPasswordAction({ password: data.password })
      if (response?.success) {
        setResult({
          success: true,
          message: t('auth.resetPasswordSuccess') || 'Your password has been reset successfully.',
        })
        reset()
        setTimeout(() => {
          window.location.href = redirectToAfterLogin
        }, 1500)
      } else {
        setResult({
          success: false,
          message: response?.error || t('auth.resetPasswordError') || 'Failed to reset password. Please try again.',
        })
      }
      return
    }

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
        window.location.href = redirectToAfterLogin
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
      className="flex min-h-[60vh] items-center justify-center bg-background px-4 py-12"
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-sm">
        <h2 className="mb-2 text-2xl font-semibold text-card-foreground">
          {t('auth.resetPasswordTitle') || 'Reset Your Password'}
        </h2>
        <p className="mb-6 text-sm text-muted-foreground">
          {t('auth.resetPasswordDescription') || 'Enter a new password for your account.'}
        </p>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password" className="text-foreground">
              {t('auth.newPassword') || 'New Password'}
            </FieldLabel>
            <AsaasInput
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...register('password')}
              placeholder={t('auth.newPassword') || 'New Password'}
              disabled={isSubmitting}
            />
            <PasswordRequirements password={passwordValue} />
            {errors.password && (
              <FieldDescription className="text-destructive">
                {errors.password.message}
              </FieldDescription>
            )}
          </Field>
          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="confirmPassword" className="text-foreground">
              {t('auth.confirmPassword') || 'Confirm Password'}
            </FieldLabel>
            <AsaasInput
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              {...register('confirmPassword')}
              placeholder={t('auth.confirmPassword') || 'Confirm Password'}
              disabled={isSubmitting}
            />
            {errors.confirmPassword && (
              <FieldDescription className="text-destructive">
                {errors.confirmPassword.message}
              </FieldDescription>
            )}
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting
              ? t('auth.resetting') || 'Resetting…'
              : t('auth.reset') || 'Reset Password'}
          </Button>
          {result && (
            <div
              className={`mt-4 text-center rounded p-3 ${
                result.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {result.message}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
