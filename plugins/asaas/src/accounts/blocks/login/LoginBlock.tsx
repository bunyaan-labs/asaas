'use client'

import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AsaasInput } from '@/ui'
import { Button } from '@/ui'
import { AsaasButton } from '@/ui'
import { Field, FieldError } from '@/ui'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/ui'
import { CountdownTimer } from '@bunyaan/payload-marketing/client'
import { LoginBlockProps } from '@/payload-types'
import React, { useState, useMemo, useEffect } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  Mail,
  Phone,
  Sparkles,
} from 'lucide-react'
import { isSmtpActivated } from '@/accounts/actions/checkSmtp'
import { useAuthSettings } from '@/auth/AuthSettings.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import Link from 'next/link'
import { Label } from '@/ui'
import { signIn, signOut, useSession, authClient } from '@/auth/client'
import {
  fetchClientTwoFactorStatus,
  resolvePostAuthDestination,
  getTwoFactorMessages,
} from '@/auth/twoFactorClientHelpers'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { resolveAuthErrorMessage } from '@/core'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { SocialAuthButtons } from '@/accounts/components/auth/SocialAuthButtons'
import { EmailVerificationCodeForm } from '@/accounts/components/auth/EmailVerificationCodeForm'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'
import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'

const getOtpExpiryDate = (): Date => {
  return new Date(Date.now() + 5 * 60 * 1000)
}

export const LoginBlock: React.FC<LoginBlockProps> = (props) => {
  const { title, description, submitButton, backgroundImage } = props
  const { t, locale, dir } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''

  const { data: session } = useSession()

  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const pageUrls = useOptionalPageUrls()
  const appSettings = useOptionalAppSettings()
  const twoFactorBaseUrl = pageUrls?.twoFactor || '/two-factor'
  const twoFactorSetupBaseUrl = pageUrls?.twoFactorSetup || '/two-factor/setup'
  const registerUrl = appSettings?.registerSlug ? `/${appSettings.registerSlug}` : '/register'
  const forgotPasswordUrl = appSettings?.forgotPasswordSlug
    ? `/${appSettings.forgotPasswordSlug}`
    : '/forgot-password'
  const redirectUrl = useRedirectAfterLogin()
  const [pendingTwoFactorSetupUrl, setPendingTwoFactorSetupUrl] = useState<string | null>(null)

  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const [magicLinkEnabled, setMagicLinkEnabled] = useState(false)
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email')
  const [phoneOTPStep, setPhoneOTPStep] = useState(false)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpExpiresAt, setOtpExpiresAt] = useState<Date | null>(null)
  const [isOtpExpired, setIsOtpExpired] = useState(false)
  const [pendingEmailVerification, setPendingEmailVerification] = useState<{
    email: string
    password: string
    requiresApprovalAfterVerification: boolean
  } | null>(null)

  useEffect(() => {
    isSmtpActivated().then(setMagicLinkEnabled)
  }, [])

  useEffect(() => {
    const userId = (session?.user as { id?: string } | undefined)?.id
    if (!userId || editModeActive) {
      setPendingTwoFactorSetupUrl(null)
      return
    }
    let cancelled = false
    void fetchClientTwoFactorStatus().then((status) => {
      if (cancelled) return
      if (status?.signedIn && status?.needsSetup) {
        const setupBase =
          typeof status.setupPath === 'string' && status.setupPath.startsWith('/')
            ? status.setupPath
            : twoFactorSetupBaseUrl
        const target = `${setupBase}?redirect=${encodeURIComponent(redirectUrl)}`
        setPendingTwoFactorSetupUrl(target)
        router.replace(target)
      } else {
        setPendingTwoFactorSetupUrl(null)
      }
    })
    return () => {
      cancelled = true
    }
  }, [editModeActive, redirectUrl, router, (session?.user as { id?: string } | undefined)?.id, twoFactorSetupBaseUrl])

  const handleSendOTP = async () => {
    if (!phoneNumber) return
    setLoading(true)
    setResult(null)
    const { data, error } = await authClient.phoneNumber.sendOtp({ phoneNumber })
    if (error) {
      setResult({ success: false, message: resolveAuthErrorMessage(error, t, 'auth.loginFailed') })
    } else {
      setPhoneOTPStep(true)
      setIsOtpExpired(false)
      setOtpExpiresAt(getOtpExpiryDate())
      setResult({ success: true, message: t('auth.otpSent') || 'OTP code sent.' })
    }
    setLoading(false)
  }

  const handleVerifyOTP = async () => {
    if (!otpCode) return
    setLoading(true)
    setResult(null)
    const { data, error } = await authClient.phoneNumber.verify({ phoneNumber, code: otpCode })
    if (error) {
      setResult({ success: false, message: resolveAuthErrorMessage(error, t, 'auth.loginFailed') })
      setLoading(false)
    } else if ((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      router.push(`${twoFactorBaseUrl}?redirect=${encodeURIComponent(redirectUrl)}`)
    } else {
      const { destination } = await resolvePostAuthDestination({
        redirectUrl,
        defaultTwoFactorSetupPath: twoFactorSetupBaseUrl,
      })
      router.push(destination)
    }
  }

  const [showPassword, setShowPassword] = useState(false)
  const loginSchema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .min(1, { message: t('auth.requiredEmail') })
          .email({ message: t('auth.invalidEmail') }),
        password: z.string().min(1, { message: t('auth.required') }),
      }),
    [t],
  )
  const { settings: authSettings } = useAuthSettings()
  const [loading, setLoading] = useState(false)

  const socialErrorParam = searchParams.get('error')
  const socialErrorDescParam = searchParams.get('error_description')
  const socialErrorMessage = socialErrorDescParam
    ? socialErrorDescParam
    : socialErrorParam
      ? resolveAuthErrorMessage(socialErrorParam, t, 'auth.socialAuthFailed')
      : null
  const verifiedNotice =
    searchParams.get('verified') === '1'
      ? t('auth.emailVerifiedNotice') || 'Your email has been verified. Please sign in to continue.'
      : null

  const resolvedSubmitText =
    !submitButton || ['Log In', 'Login', 'Submit', 'Sign In'].includes(submitButton)
      ? t('auth.signIn')
      : t(`auth.${submitButton}`) !== `auth.${submitButton}`
        ? t(`auth.${submitButton}`)
        : t(submitButton)

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema as any),
    mode: 'onSubmit',
  })

  const onSubmit = async (data: z.infer<typeof loginSchema>) => {
    setLoading(true)
    setResult(null)
    const response = await signIn.email({
      email: data.email,
      password: data.password,
    })
    if (response.error) {
      const errorCode = (response.error as { code?: string } | null)?.code
      if (
        errorCode === 'emailNotVerified' ||
        errorCode === 'EMAIL_NOT_VERIFIED' ||
        errorCode === 'accountPendingApprovalAndEmailUnverified' ||
        errorCode === 'ACCOUNT_PENDING_APPROVAL_AND_EMAIL_UNVERIFIED'
      ) {
        setResult(null)
        setPendingEmailVerification({
          email: data.email.trim(),
          password: data.password,
          requiresApprovalAfterVerification:
            errorCode === 'accountPendingApprovalAndEmailUnverified' ||
            errorCode === 'ACCOUNT_PENDING_APPROVAL_AND_EMAIL_UNVERIFIED',
        })
        setLoading(false)
        return
      }
      const message = resolveAuthErrorMessage(response.error, t, 'auth.loginFailed')
      setResult({ success: false, message })
      setLoading(false)
      return
    }

    if ((response.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      router.push(`${twoFactorBaseUrl}?redirect=${encodeURIComponent(redirectUrl)}`)
      return
    }

    const { destination } = await resolvePostAuthDestination({
      redirectUrl,
      defaultTwoFactorSetupPath: twoFactorSetupBaseUrl,
    })
    router.push(destination)
  }

  const onMagicLink = async () => {
    const isValid = await trigger('email')
    if (!isValid) return
    const email = getValues('email')

    setLoading(true)
    setResult(null)
    const response = await signIn.magicLink({
      email,
      callbackURL: redirectUrl,
    })

    if (response.error) {
      const message = resolveAuthErrorMessage(response.error, t, 'auth.magicLinkFailed')
      setResult({ success: false, message })
      setLoading(false)
      return
    }

    setResult({
      success: true,
      message: t('auth.magicLinkSent') || 'Magic link sent to your email.',
    })
    setLoading(false)
  }

  if (session) {
    const twoFactorText = getTwoFactorMessages(locale === 'ar' ? 'ar' : 'en')
    const sessionUser = session.user as
      | { id?: string; email?: string; role?: string; emailVerified?: boolean; name?: string }
      | undefined
    if (
      authSettings?.requireEmailVerification &&
      sessionUser?.role !== 'admin' &&
      sessionUser?.emailVerified === false &&
      sessionUser?.email
    ) {
      return (
        <div
          dir={dir}
          className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-12"
        >
          <div className="w-full max-w-md rounded-3xl border border-border/80 bg-card p-6 sm:p-8 text-card-foreground shadow-lg">
            <EmailVerificationCodeForm
              email={sessionUser.email}
              autoSendOnMount
              requiresApprovalAfterVerification={Boolean(authSettings?.requireUserApproval)}
              redirectUrl={redirectUrl}
              twoFactorBaseUrl={twoFactorBaseUrl}
              twoFactorSetupBaseUrl={twoFactorSetupBaseUrl}
              backLabel={t('auth.signOut')}
              onBack={() => signOut()}
            />
          </div>
        </div>
      )
    }
    if (pendingTwoFactorSetupUrl) {
      return (
        <div
          dir={dir}
          className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-12"
        >
          <div className="w-full max-w-md space-y-5 rounded-3xl border border-border/80 bg-card p-8 text-center text-card-foreground shadow-lg">
            <p className="text-lg font-semibold text-card-foreground">
              {twoFactorText.setupRequiredToContinue}
            </p>
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
              <AsaasButton
                href={pendingTwoFactorSetupUrl}
                variant="primary"
                size="medium"
                label={twoFactorText.completeSetupButton}
              />
              <AsaasButton
                type="button"
                variant="outline"
                size="medium"
                onClick={() => signOut()}
                label={t('auth.signOut')}
              />
            </div>
          </div>
        </div>
      )
    }
    return (
      <div
        dir={dir}
        className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-12"
      >
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-border/80 bg-card p-8 text-center text-card-foreground shadow-lg">
          <p className="text-xl font-semibold text-foreground">
            {t('auth.welcome')}, {session.user?.name || session.user?.email}
          </p>
          <p className="text-sm text-muted-foreground">{t('auth.alreadyLoggedIn')}</p>
          <Button variant="outline" onClick={() => signOut()}>
            {t('auth.signOut')}
          </Button>
        </div>
      </div>
    )
  }

  const activeAlert: { success: boolean; message: string } | null = result
    ? result
    : socialErrorMessage
      ? { success: false, message: socialErrorMessage }
      : verifiedNotice
        ? { success: true, message: verifiedNotice }
        : null

  return (
    <div
      dir={dir}
      className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-8 sm:px-6 md:py-14 lg:px-8"
    >
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg md:grid-cols-2">
        {/* Left column: Isolated full-bleed cover image — immune to form height shifts */}
        <div
          data-slot="login-media-panel"
          className="relative h-56 w-full overflow-hidden bg-muted sm:h-64 md:h-full md:min-h-[600px]"
        >
          <div className="absolute inset-0 h-full w-full">
            <EditableImage
              value={backgroundImage}
              pageId={pageId}
              blockId={blockId}
              field="backgroundImage"
              locale={locale}
              className="h-full w-full object-cover"
              alt="Login background"
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 md:bg-gradient-to-r md:from-transparent md:to-black/10"
          />
        </div>

        {/* Right column: Auth form */}
        <div className="flex flex-col justify-center bg-card p-6 sm:p-8 lg:p-10">
          <div className="mx-auto w-full max-w-md">
            {pendingEmailVerification ? (
              <EmailVerificationCodeForm
                email={pendingEmailVerification.email}
                password={pendingEmailVerification.password}
                requiresApprovalAfterVerification={
                  pendingEmailVerification.requiresApprovalAfterVerification
                }
                autoSendOnMount
                redirectUrl={redirectUrl}
                twoFactorBaseUrl={twoFactorBaseUrl}
                twoFactorSetupBaseUrl={twoFactorSetupBaseUrl}
                backLabel={t('auth.backToSignIn')}
                onBack={() => {
                  setPendingEmailVerification(null)
                  setResult(null)
                }}
              />
            ) : (
              <>
            {/* Eyebrow badge & heading */}
            <div className="mb-6">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('auth.welcomeBackBadge') || 'Welcome Back'}</span>
              </div>

              {(canEdit && editModeActive) || title ? (
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  <EditableText
                    value={title}
                    pageId={pageId}
                    blockId={blockId}
                    field="title"
                    locale={locale}
                  />
                </h2>
              ) : (
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t('auth.signIn')}
                </h2>
              )}

              {(canEdit && editModeActive) || description ? (
                <div className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  <EditableText
                    value={description}
                    pageId={pageId}
                    blockId={blockId}
                    field="description"
                    locale={locale}
                    multiline
                  />
                </div>
              ) : (
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {t('auth.signInDescription') || 'Sign in to access your account.'}
                </p>
              )}
            </div>

            {authSettings?.enablePhoneNumberAuth && (
              <div
                role="tablist"
                aria-label={t('auth.signIn') || 'Sign in method'}
                className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMethod === 'email'}
                  onClick={() => {
                    setLoginMethod('email')
                    setPhoneOTPStep(false)
                    setResult(null)
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    loginMethod === 'email'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>{t('auth.email') || 'Email'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMethod === 'phone'}
                  onClick={() => {
                    setLoginMethod('phone')
                    setPhoneOTPStep(false)
                    setResult(null)
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    loginMethod === 'phone'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>{t('auth.phoneNumber') || 'Phone Number'}</span>
                </button>
              </div>
            )}

            {loginMethod === 'email' ? (
              <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
                <Field data-invalid={!!errors.email}>
                  <Label htmlFor="email" className="text-sm font-medium text-foreground">
                    {t('auth.email')}
                  </Label>
                  <AsaasInput
                    type="email"
                    id="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-invalid={!!errors.email}
                    {...register('email')}
                  />
                  {/* Reserved fixed-height error container prevents vertical layout shift */}
                  <div className="min-h-[1.25rem]">
                    {errors.email && <FieldError>{errors.email.message}</FieldError>}
                  </div>
                </Field>

                <Field data-invalid={!!errors.password}>
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="password" className="text-sm font-medium text-foreground">
                      {t('auth.password')}
                    </Label>
                    <Link
                      href={forgotPasswordUrl}
                      className="text-xs font-medium text-primary transition-colors hover:text-primary/80 hover:underline underline-offset-4"
                    >
                      {t('auth.forgotPasswordTitle')}
                    </Link>
                  </div>
                  <div className="relative">
                    <AsaasInput
                      className="pe-10 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      autoComplete="current-password"
                      placeholder="••••••••"
                      aria-invalid={!!errors.password}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                      onClick={() => setShowPassword((v: boolean) => !v)}
                      aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {/* Reserved fixed-height error container prevents vertical layout shift */}
                  <div className="min-h-[1.25rem]">
                    {errors.password && <FieldError>{errors.password.message}</FieldError>}
                  </div>
                </Field>

                <div className="space-y-2 pt-1">
                  <AsaasButton
                    type="submit"
                    className="w-full"
                    loading={loading || isSubmitting}
                    label={resolvedSubmitText}
                  />
                  {canEdit && editModeActive && pageId && blockId && (
                    <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <span>{locale === 'ar' ? 'نص الزر:' : 'Submit label:'}</span>
                      <EditableText
                        value={submitButton ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="submitButton"
                        locale={locale}
                        placeholder={resolvedSubmitText}
                      />
                    </div>
                  )}
                  {magicLinkEnabled && authSettings?.enableMagicLink && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={onMagicLink}
                      disabled={loading || isSubmitting}
                    >
                      <Sparkles className="me-2 h-4 w-4" aria-hidden="true" />
                      {t('auth.magicLinkButton') || 'Send Magic Link'}
                    </Button>
                  )}
                </div>

                {/* Reserved feedback slot prevents vertical jump when login alerts appear */}
                <div
                  data-slot="login-feedback-slot"
                  className="flex min-h-[2.75rem] items-center"
                  aria-live="polite"
                >
                  {activeAlert && (
                    <div
                      role="alert"
                      className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                        activeAlert.success
                          ? 'border-primary/30 bg-primary/10 text-primary'
                          : 'border-destructive/30 bg-destructive/10 text-destructive'
                      }`}
                    >
                      {activeAlert.success ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{activeAlert.message}</span>
                    </div>
                  )}
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                {!phoneOTPStep ? (
                  <>
                    <Field>
                      <Label htmlFor="phoneNumber" className="text-sm font-medium text-foreground">
                        {t('auth.phoneNumber') || 'Phone Number'}
                      </Label>
                      <AsaasInput
                        type="tel"
                        id="phoneNumber"
                        autoComplete="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+1234567890"
                      />
                    </Field>
                    <AsaasButton
                      type="button"
                      className="w-full"
                      loading={loading}
                      label={t('auth.sendOtp') || 'Send OTP'}
                      onClick={handleSendOTP}
                      disabled={!phoneNumber}
                    />
                  </>
                ) : (
                  <>
                    <Field>
                      <Label htmlFor="otpCode" className="text-sm font-medium text-foreground">
                        {t('auth.otpCode') || 'OTP Code'}
                      </Label>
                      <div className="flex justify-center pt-1">
                        <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} id="otpCode">
                          <InputOTPGroup className="w-full justify-center">
                            <InputOTPSlot index={0} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                            <InputOTPSlot index={1} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                            <InputOTPSlot index={2} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                            <InputOTPSlot index={3} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                            <InputOTPSlot index={4} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                            <InputOTPSlot index={5} className="h-11 w-11 text-base sm:h-12 sm:w-12 sm:text-lg" />
                          </InputOTPGroup>
                        </InputOTP>
                      </div>
                    </Field>
                    {otpExpiresAt && (
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                        <span>{t('auth.otpExpiresIn') || 'OTP code expires in:'}</span>
                        <CountdownTimer
                          dueDate={otpExpiresAt}
                          className="font-mono font-semibold text-primary"
                          onExpire={() => setIsOtpExpired(true)}
                        />
                      </div>
                    )}
                    {isOtpExpired && (
                      <p className="text-center text-xs text-destructive">
                        {t('auth.otpExpired') ||
                          'OTP code has expired. Please click Resend OTP for a new code.'}
                      </p>
                    )}
                    <AsaasButton
                      type="button"
                      className="w-full"
                      loading={loading}
                      label={t('auth.verifyOtp') || 'Verify OTP'}
                      onClick={handleVerifyOTP}
                      disabled={!otpCode}
                    />
                    <div className="flex flex-col gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleSendOTP}
                        disabled={loading}
                        className="w-full"
                      >
                        {t('auth.resendOtp') || 'Resend OTP'}
                      </Button>
                      <Button
                        type="button"
                        variant="link"
                        onClick={() => setPhoneOTPStep(false)}
                        className="w-full"
                      >
                        {t('auth.changePhoneNumber') || 'Change Phone Number'}
                      </Button>
                    </div>
                  </>
                )}

                <div
                  data-slot="login-feedback-slot"
                  className="flex min-h-[2.75rem] items-center"
                  aria-live="polite"
                >
                  {activeAlert && (
                    <div
                      role="alert"
                      className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                        activeAlert.success
                          ? 'border-primary/30 bg-primary/10 text-primary'
                          : 'border-destructive/30 bg-destructive/10 text-destructive'
                      }`}
                    >
                      {activeAlert.success ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{activeAlert.message}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <SocialAuthButtons mode="signIn" redirectTo={redirectUrl} className="mt-4" />

            {authSettings?.enableRegistration !== false && (
              <div className="mt-6 border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
                <span>{t('auth.dontHaveAccount') || "Don't have an account?"}</span>{' '}
                <Link
                  href={registerUrl}
                  className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:text-primary/80 hover:underline underline-offset-4"
                >
                  <span>{t('auth.getStarted') || t('auth.signUp') || 'Create Account'}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
