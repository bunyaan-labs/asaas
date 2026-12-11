'use client'

import { useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AsaasInput } from '@/ui'
import { Button } from '@/ui'
import { Field, FieldLabel, FieldDescription, FieldError } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { requestPasswordReset } from '@/auth/client'

const EmailToRetrievePasswordForm: React.FC = () => {
  const { t, dir } = useLocale()
  const forgotPasswordSchema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .min(1, { message: t('auth.requiredEmail') })
          .email({ message: t('auth.invalidEmail') }),
      }),
    [t],
  )
  type EmailToRetrievePasswordForm = z.infer<typeof forgotPasswordSchema>

  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<EmailToRetrievePasswordForm>({
    resolver: zodResolver(forgotPasswordSchema as any),
    mode: 'onSubmit',
  })

  const onSubmit = async (data: EmailToRetrievePasswordForm) => {
    setResult(null)
    const response = await requestPasswordReset({
      email: data.email,
    })
    if (response?.data?.status) {
      setResult({ success: true, message: t('auth.resetLinkSent') })
      reset()
    } else {
      setResult({ success: false, message: t('auth.resetLinkFailed') })
    }
  }

  return (
    <div
      dir={dir}
      className="flex min-h-[60vh] items-center justify-center bg-background px-4 py-12"
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-sm">
        <h2 className="mb-2 text-2xl font-semibold text-card-foreground">
          {t('auth.forgotPasswordTitle')}
        </h2>
        <p className="mb-6 text-sm text-muted-foreground">{t('auth.forgotPasswordDescription')}</p>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email" className="text-foreground">
              {t('auth.email')}
            </FieldLabel>
            <AsaasInput
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={!!errors.email}
              {...register('email')}
              placeholder="you@example.com"
              disabled={isSubmitting}
            />
            {errors.email && (
              <FieldDescription className="text-destructive">
                {errors.email.message}
              </FieldDescription>
            )}
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t('auth.sending') : t('auth.sendResetLink')}
          </Button>
          {result && (
            <div
              className={`mt-4 text-center rounded p-3 ${
                result.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {result?.message}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}

export default EmailToRetrievePasswordForm
