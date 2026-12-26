'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MailCheck,
  RefreshCw,
} from 'lucide-react'
import { CountdownTimer } from '@bunyaan/payload-marketing/client'
import {
  AsaasButton,
  Button,
  Field,
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  Label,
} from '@/ui'
import { authClient, signIn } from '@/auth/client'
import { resolvePostAuthDestination } from '@/auth/twoFactorClientHelpers'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resolveAuthErrorMessage } from '@/core'

const EMAIL_OTP_EXPIRY_MS = 5 * 60 * 1000
const RESEND_COOLDOWN_SECONDS = 30

export interface EmailVerificationCodeFormProps {
  email: string
  password?: string
  requiresApprovalAfterVerification?: boolean
  autoSendOnMount?: boolean
  backLabel?: string
  signInUrl?: string
  redirectUrl?: string
  twoFactorBaseUrl?: string
  twoFactorSetupBaseUrl?: string
  onBack?: () => void
  onVerifiedSignInSuccess?: (response: { twoFactorRedirect?: boolean }) => Promise<void> | void
}

/**
 * Reusable 6-digit email verification code form shared by registration and sign-in blocks.
 */
export const EmailVerificationCodeForm: React.FC<EmailVerificationCodeFormProps> = ({
  email,
  password,
  requiresApprovalAfterVerification = false,
  autoSendOnMount = false,
  backLabel,
  signInUrl = '/login',
  redirectUrl = '/my-account',
  twoFactorBaseUrl = '/two-factor',
  twoFactorSetupBaseUrl = '/two-factor/setup',
  onBack,
  onVerifiedSignInSuccess,
}) => {
  const router = useRouter()
  const { t, dir } = useLocale()
  const [otp, setOtp] = useState('')
  const [expiresAt, setExpiresAt] = useState<Date>(() => new Date(Date.now() + EMAIL_OTP_EXPIRY_MS))
  const [isExpired, setIsExpired] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [verifiedPendingApproval, setVerifiedPendingApproval] = useState(false)
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null)
  const autoSentEmailRef = useRef<string | null>(null)

  useEffect(() => {
    if (!autoSendOnMount || !email) return
    if (autoSentEmailRef.current === email) return
    const sendVerificationOtp = authClient.emailOtp?.sendVerificationOtp
    if (typeof sendVerificationOtp !== 'function') return

    autoSentEmailRef.current = email
    let cancelled = false
    setResending(true)

    void Promise.resolve(
      sendVerificationOtp({
        email,
        type: 'email-verification',
      }),
    )
      .then((res: { error?: any } | undefined) => {
        if (cancelled) return
        if (res?.error) {
          setFeedback({
            success: false,
            message: resolveAuthErrorMessage(res.error, t, 'auth.resetLinkError'),
          })
        } else {
          setExpiresAt(new Date(Date.now() + EMAIL_OTP_EXPIRY_MS))
          setIsExpired(false)
          setResendCooldown(RESEND_COOLDOWN_SECONDS)
        }
      })
      .catch(() => {
        // Keep verification form usable even if auto-dispatch hits a transient error
      })
      .finally(() => {
        if (!cancelled) {
          setResending(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [autoSendOnMount, email, t])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  const handleOtpChange = (nextValue: string) => {
    const digitsOnly = nextValue.replace(/\D/g, '').slice(0, 6)
    setOtp(digitsOnly)
    if (feedback && !feedback.success) {
      setFeedback(null)
    }
  }

  const handleResend = async () => {
    if (!email || resending || verifying || resendCooldown > 0) return
    setResending(true)
    setFeedback(null)

    try {
      const response = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: 'email-verification',
      })

      if (response?.error) {
        setFeedback({
          success: false,
          message: resolveAuthErrorMessage(response.error, t, 'auth.resetLinkError'),
        })
      } else {
        setOtp('')
        setExpiresAt(new Date(Date.now() + EMAIL_OTP_EXPIRY_MS))
        setIsExpired(false)
        setResendCooldown(RESEND_COOLDOWN_SECONDS)
        setFeedback({
          success: true,
          message: t('auth.verificationCodeSent'),
        })
      }
    } catch {
      setFeedback({
        success: false,
        message: t('auth.resetLinkError'),
      })
    } finally {
      setResending(false)
    }
  }

  const handleVerifySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (verifying) return

    const trimmedOtp = otp.trim()
    if (trimmedOtp.length !== 6) {
      setFeedback({
        success: false,
        message: t('auth.verificationCodeRequired'),
      })
      return
    }

    setVerifying(true)
    setFeedback(null)

    try {
      const verifyResponse = await authClient.emailOtp.verifyEmail({
        email,
        otp: trimmedOtp,
      })

      if (verifyResponse?.error) {
        setFeedback({
          success: false,
          message: resolveAuthErrorMessage(verifyResponse.error, t, 'auth.INVALID_OTP'),
        })
        setVerifying(false)
        return
      }

      if (requiresApprovalAfterVerification) {
        setVerifiedPendingApproval(true)
        setVerifying(false)
        return
      }

      setFeedback({
        success: true,
        message: t('auth.verificationSuccessSigningIn'),
      })

      if (password) {
        const signInResponse = await signIn.email({
          email,
          password,
        })

        if (signInResponse?.error) {
          const signInCode = signInResponse.error?.code
          if (
            signInCode === 'accountNotApproved' ||
            signInCode === 'ACCOUNT_NOT_APPROVED' ||
            signInCode === 'accountPendingApprovalAndEmailUnverified'
          ) {
            setVerifiedPendingApproval(true)
            setVerifying(false)
            return
          }

          setFeedback({
            success: false,
            message: resolveAuthErrorMessage(signInResponse.error, t, 'auth.loginFailed'),
          })
          setVerifying(false)
          return
        }

        const twoFactorRedirect = Boolean(
          (signInResponse?.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect,
        )
        if (onVerifiedSignInSuccess) {
          await onVerifiedSignInSuccess({ twoFactorRedirect })
          return
        }
        if (twoFactorRedirect) {
          router.push(`${twoFactorBaseUrl}?redirect=${encodeURIComponent(redirectUrl)}`)
          return
        }
        const { destination } = await resolvePostAuthDestination({
          redirectUrl,
          defaultTwoFactorSetupPath: twoFactorSetupBaseUrl,
        })
        router.push(destination)
        return
      }

      if (onVerifiedSignInSuccess) {
        await onVerifiedSignInSuccess({ twoFactorRedirect: false })
        return
      }
      router.push(`${signInUrl}?verified=1&redirect=${encodeURIComponent(redirectUrl)}`)
    } catch {
      setFeedback({
        success: false,
        message: t('auth.INVALID_OTP'),
      })
    } finally {
      setVerifying(false)
    }
  }

  if (verifiedPendingApproval) {
    return (
      <div
        data-slot="email-verification-approved-wait"
        dir={dir}
        className="space-y-5 py-2"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          <span>{t('auth.verifyEmailBadge')}</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-foreground">
          {t('auth.verifyEmailTitle')}
        </h2>

        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/10 p-4 text-sm leading-relaxed text-foreground"
        >
          <Clock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>{t('auth.emailVerifiedPendingApproval')}</span>
        </div>

        <div className="pt-2">
          {onBack ? (
            <AsaasButton
              type="button"
              variant="outline"
              className="w-full"
              onClick={onBack}
              label={backLabel || t('auth.backToSignIn')}
            />
          ) : (
            <AsaasButton
              href={signInUrl}
              variant="outline"
              className="w-full"
              label={t('auth.backToSignIn')}
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div data-slot="email-verification-panel" dir={dir} className="space-y-5">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <MailCheck className="size-3.5" aria-hidden="true" />
          <span>{t('auth.verifyEmailBadge')}</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-foreground">
          {t('auth.verifyEmailTitle')}
        </h2>
      </div>

      <div
        data-slot="email-verification-instructions"
        className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed text-foreground space-y-2"
      >
        <p className="text-muted-foreground">{t('auth.verifyEmailInstructions')}</p>
        <p className="text-xs sm:text-sm font-medium text-foreground">
          <span>{t('auth.verifyEmailSentTo')} </span>
          <span className="font-semibold text-primary break-all" dir="ltr">
            {email}
          </span>
        </p>
        {requiresApprovalAfterVerification && (
          <p className="border-t border-primary/15 pt-2 text-xs text-muted-foreground">
            {t('auth.emailVerificationNoticePendingApproval')}
          </p>
        )}
      </div>

      <form noValidate onSubmit={handleVerifySubmit} className="space-y-3">
        <Field className="gap-2">
          <Label htmlFor="email-verification-otp" className="text-sm font-medium text-foreground">
            {t('auth.verificationCodeLabel')}
          </Label>
          <div dir="ltr" className="flex justify-center pt-1">
            <InputOTP
              id="email-verification-otp"
              maxLength={6}
              value={otp}
              onChange={handleOtpChange}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              disabled={verifying}
            >
              <InputOTPGroup className="w-full justify-center">
                <InputOTPSlot index={0} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
                <InputOTPSlot index={1} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
                <InputOTPSlot index={2} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
                <InputOTPSlot index={3} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
                <InputOTPSlot index={4} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
                <InputOTPSlot index={5} className="h-11 w-10 text-base sm:h-12 sm:w-12 sm:text-lg" />
              </InputOTPGroup>
            </InputOTP>
          </div>
        </Field>

        <div className="min-h-[2rem] flex flex-col items-center justify-center text-center">
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span>{t('auth.verificationCodeExpiresIn')}</span>
            <CountdownTimer
              key={expiresAt.getTime()}
              dueDate={expiresAt}
              className="font-mono font-semibold text-primary"
              onExpire={() => setIsExpired(true)}
            />
          </div>
          {isExpired && (
            <p className="mt-1 text-xs text-destructive">{t('auth.verificationCodeExpired')}</p>
          )}
        </div>

        <div
          data-slot="email-verification-feedback-slot"
          className="flex min-h-[2.75rem] items-center"
          aria-live="polite"
        >
          {feedback && (
            <div
              role={feedback.success ? 'status' : 'alert'}
              className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                feedback.success
                  ? 'border-primary/30 bg-primary/10 text-primary'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
              }`}
            >
              {feedback.success ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="leading-snug">{feedback.message}</span>
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <AsaasButton
            type="submit"
            className="w-full"
            loading={verifying}
            disabled={otp.length !== 6}
            label={verifying ? t('auth.verifyingEmail') : t('auth.verifyEmailButton')}
          />

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleResend}
            disabled={resending || verifying || resendCooldown > 0}
          >
            <RefreshCw
              className={`me-2 size-4 ${resending ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {resending
                ? t('auth.resendingVerificationCode')
                : resendCooldown > 0
                  ? `${t('auth.resendVerificationCode')} (${resendCooldown}s)`
                  : t('auth.resendVerificationCode')}
            </span>
          </Button>

          {onBack ? (
            <Button
              type="button"
              variant="link"
              onClick={onBack}
              disabled={verifying}
              className="w-full text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="me-1.5 size-4 rtl:rotate-180" aria-hidden="true" />
              <span>{backLabel || t('auth.backToSignIn')}</span>
            </Button>
          ) : (
            <div className="pt-1 text-center text-sm text-muted-foreground">
              <Link
                href={signInUrl}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {t('auth.backToSignIn')}
              </Link>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}
