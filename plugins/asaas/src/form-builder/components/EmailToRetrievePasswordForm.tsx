'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react'
import { AsaasInput } from '@/ui'
import { AsaasButton } from '@/ui'
import { Field, FieldLabel, FieldError } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { requestPasswordReset, useSession } from '@/auth/client'
import { resolveAuthErrorMessage } from '@/core'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'

interface EmailToRetrievePasswordFormProps {
  title?: React.ReactNode
}

const EmailToRetrievePasswordForm: React.FC<EmailToRetrievePasswordFormProps> = ({ title }) => {
  const { t, dir } = useLocale()
  const router = useRouter()
  const { data: session } = useSession()
  const pageUrls = useOptionalPageUrls()
  const appSettings = useOptionalAppSettings()
  const signInUrl = pageUrls?.signIn || (appSettings?.loginSlug ? `/${appSettings.loginSlug}` : '/login')
  const redirectUrl = useRedirectAfterLogin()

  useEffect(() => {
    if (session) {
      router.push(redirectUrl)
    }
  }, [session, router, redirectUrl])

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
  type FormData = z.infer<typeof forgotPasswordSchema>

  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(forgotPasswordSchema as any),
    mode: 'onSubmit',
  })

  const onSubmit = async (data: FormData) => {
    setResult(null)
    const response = await requestPasswordReset({
      email: data.email,
      redirectTo:
        typeof window !== 'undefined' ? `${window.location.origin}/password-reset` : undefined,
    })
    if (response?.error) {
      const message = resolveAuthErrorMessage(response.error, t, 'auth.resetLinkFailed')
      setResult({ success: false, message })
    } else if (response?.data?.status) {
      setResult({ success: true, message: t('auth.resetLinkSent') })
      reset()
    } else {
      setResult({ success: false, message: t('auth.resetLinkFailed') })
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
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('auth.passwordRecoveryBadge') || 'Password Recovery'}</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title || t('auth.forgotPasswordTitle')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t('auth.forgotPasswordDescription')}
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email" className="text-sm font-medium text-foreground">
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
            {/* Reserved error slot keeps button & card height stable when validation fires */}
            <div className="min-h-[1.25rem]">
              {errors.email && <FieldError>{errors.email.message}</FieldError>}
            </div>
          </Field>

          <AsaasButton
            type="submit"
            className="w-full"
            loading={isSubmitting}
            label={isSubmitting ? t('auth.sending') : t('auth.sendResetLink')}
          />

          <div
            data-slot="forgot-password-feedback-slot"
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

export default EmailToRetrievePasswordForm
