'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { requestPasswordReset } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'

interface ForgotPasswordFormProps {
  onBack: () => void
}

function ForgotPasswordForm({ onBack }: ForgotPasswordFormProps) {
  const { t, dir } = useLocale()
  const { themeMode } = useTheme()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const forgotSchema = z.object({
    email: z.email({ message: t('auth.invalidEmail') }),
  })

  type ForgotFormData = z.infer<typeof forgotSchema>

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ForgotFormData>({ resolver: zodResolver(forgotSchema as any) })

  const onSubmit = async (data: ForgotFormData) => {
    setError(null)
    setSuccess(null)
    const res = await requestPasswordReset({ email: data.email })
    if (res?.error) {
      setError(t('auth.resetLinkFailed'))
    } else {
      setSuccess(t('auth.resetLinkSent'))
      reset()
    }
  }

  return (
    <div dir={dir} data-theme={themeMode}>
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
          {t('auth.forgotPasswordTitle')}
        </h1>
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--theme-elevation-500)' }}>
          {t('auth.forgotPasswordDescription')}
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
      {success && (
        <div
          style={{
            marginBottom: '1.25rem',
            background: 'rgba(34,197,94,0.08)',
            color: 'var(--theme-success-500, #22c55e)',
            borderRadius: 'var(--radius-m, 8px)',
            fontSize: '0.875rem',
            padding: '0.75rem 1rem',
            textAlign: 'center',
          }}
        >
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        <div className="field-type email">
          <label
            className="field-label"
            htmlFor="forgot-email"
            style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
          >
            {t('auth.email')}
          </label>
          <input
            id="forgot-email"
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn--style-primary btn--size-large"
          style={{ width: '100%' }}
        >
          {isSubmitting ? t('auth.sending') : t('auth.sendResetLink')}
        </button>

        <button
          type="button"
          onClick={onBack}
          className="btn btn--style-secondary btn--size-large"
          style={{ width: '100%' }}
        >
          ← {t('auth.backToSignIn')}
        </button>
      </form>
    </div>
  )
}

export { ForgotPasswordForm }
export default ForgotPasswordForm
