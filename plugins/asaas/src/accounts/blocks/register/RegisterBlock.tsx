'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Mail, Phone, UserPlus } from 'lucide-react'
import { CountdownTimer } from '@bunyaan/payload-marketing/client'
import { EditableImage, EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import type { RegisterBlockProps } from '@/payload-types'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAuthSettings } from '@/auth/AuthSettings.provider'
import { authClient, signOut, signUp, useSession } from '@/auth/client'
import {
  fetchClientTwoFactorStatus,
  getTwoFactorMessages,
  resolvePostAuthDestination,
} from '@/auth/twoFactorClientHelpers'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { cn, resolveAuthErrorMessage, resolveLink } from '@/core'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'
import { PasswordRequirements } from '@/accounts/components/auth/PasswordRequirements'
import { SocialAuthButtons } from '@/accounts/components/auth/SocialAuthButtons'
import { EmailVerificationCodeForm } from '@/accounts/components/auth/EmailVerificationCodeForm'
import {
  AsaasButton,
  AsaasInput,
  Button,
  Field,
  FieldError,
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  Label,
} from '@/ui'

const getOtpExpiryDate = (): Date => {
  return new Date(Date.now() + 5 * 60 * 1000)
}

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]).{8,}$/

export const RegisterBlock: React.FC<RegisterBlockProps> = (props) => {
  const { title, description, submitButton, backgroundImage, agreementLabel, termsLink } = props
  const { t, locale, dir } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''
  const redirectUrl = useRedirectAfterLogin()

  const registerSchema = useMemo(
    () =>
      z
        .object({
          firstName: z.string().min(1, { message: t('auth.required') }),
          lastName: z.string().min(1, { message: t('auth.required') }),
          email: z
            .string()
            .min(1, { message: t('auth.requiredEmail') })
            .email({ message: t('auth.invalidEmail') }),
          password: z
            .string()
            .min(1, { message: t('auth.required') })
            .min(8, { message: t('auth.passwordMinLength') })
            .regex(passwordRegex, {
              message: t('auth.invalidPassword'),
            }),
          confirmPassword: z.string().min(1, { message: t('auth.required') }),
          agreed: z.literal(true, { message: t('auth.required') }),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t('auth.confirmPasswordMatch'),
          path: ['confirmPassword'],
        }),
    [t],
  )

  const router = useRouter()
  const searchParams = useSearchParams()
  const pageUrls = useOptionalPageUrls()
  const signInUrl = pageUrls?.signIn || '/login'
  const twoFactorBaseUrl = pageUrls?.twoFactor || '/two-factor'
  const twoFactorSetupBaseUrl = pageUrls?.twoFactorSetup || '/two-factor/setup'
  const [pendingTwoFactorSetupUrl, setPendingTwoFactorSetupUrl] = useState<string | null>(null)
  const { settings: authSettings } = useAuthSettings()
  const resolvedTermsLink = resolveLink(termsLink)
  const { data: session } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [registerMethod, setRegisterMethod] = useState<'email' | 'phone'>('email')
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

  const socialErrorParam = searchParams.get('error')
  const socialErrorDescParam = searchParams.get('error_description')
  const socialErrorMessage = socialErrorDescParam
    ? socialErrorDescParam
    : socialErrorParam
      ? resolveAuthErrorMessage(socialErrorParam, t, 'auth.socialAuthFailed')
      : null

  const resolvedAgreementText =
    !agreementLabel || agreementLabel === 'I agreed with terms and conditions'
      ? t('auth.agreeToTerms')
      : t(`auth.${agreementLabel}`) !== `auth.${agreementLabel}`
        ? t(`auth.${agreementLabel}`)
        : t(agreementLabel)

  const resolvedSubmitText =
    !submitButton ||
    ['Register', 'Sign Up', 'Sign up', 'Create Account', 'Submit'].includes(submitButton)
      ? t('auth.createAccount')
      : t(`auth.${submitButton}`) !== `auth.${submitButton}`
        ? t(`auth.${submitButton}`)
        : t(submitButton)

  const {
    register,
    control,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema as any),
    mode: 'onChange',
  })

  const passwordValue = useWatch({ control, name: 'password' }) || ''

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
    const isValid = await trigger(['firstName', 'lastName', 'agreed'])
    if (!isValid) return
    if (!phoneNumber) return

    setLoading(true)
    setError(null)
    setInfoMessage(null)

    const { error: err } = await authClient.phoneNumber.sendOtp({ phoneNumber })
    if (err) {
      setError(resolveAuthErrorMessage(err, t, 'auth.otpSendFailed'))
    } else {
      setPhoneOTPStep(true)
      setIsOtpExpired(false)
      setOtpExpiresAt(getOtpExpiryDate())
      setInfoMessage(t('auth.otpSent') || 'OTP code sent.')
    }
    setLoading(false)
  }

  const handleVerifyOTP = async () => {
    if (!otpCode) return
    setLoading(true)
    setError(null)
    setInfoMessage(null)

    const { firstName, lastName } = getValues()

    const { data, error: verifyError } = await authClient.phoneNumber.verify({
      phoneNumber,
      code: otpCode,
      name: `${firstName} ${lastName}`,
      agreed: true,
      ...(pageId ? { registrationPageId: pageId } : {}),
      ...(blockId ? { registrationBlockId: blockId } : {}),
    } as any)

    if (verifyError) {
      setError(resolveAuthErrorMessage(verifyError, t, 'auth.registrationFailed'))
      setLoading(false)
      return
    }

    if (authSettings?.requireUserApproval) {
      await signOut().catch(() => null)
      setInfoMessage(t('auth.registrationPendingApproval'))
      setLoading(false)
      return
    }

    if ((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      router.push(`${twoFactorBaseUrl}?redirect=${encodeURIComponent(redirectUrl)}`)
      setLoading(false)
      return
    }

    const { destination } = await resolvePostAuthDestination({
      redirectUrl,
      defaultTwoFactorSetupPath: twoFactorSetupBaseUrl,
    })
    router.push(destination)
    setLoading(false)
  }

  const onSubmit = async (data: z.infer<typeof registerSchema>) => {
    setError(null)
    setInfoMessage(null)
    if (authSettings?.enableRegistration === false) {
      return setError(t('auth.registrationDisabled'))
    }
    setLoading(true)
    const result = await signUp.email({
      email: data.email,
      password: data.password,
      name: `${data.firstName} ${data.lastName}`,
      callbackURL: `${signInUrl}?verified=1&redirect=${encodeURIComponent(redirectUrl)}`,
      agreed: true,
      ...(pageId ? { registrationPageId: pageId } : {}),
      ...(blockId ? { registrationBlockId: blockId } : {}),
    } as any)
    if (result?.error) {
      const errorMessage = resolveAuthErrorMessage(result.error, t, 'auth.registrationFailed')
      setError(errorMessage)
      setLoading(false)
      return
    }
    const needsApproval = Boolean(authSettings?.requireUserApproval)
    const needsEmailVerification = Boolean(authSettings?.requireEmailVerification)

    if (needsEmailVerification) {
      await signOut().catch(() => null)
      setPendingEmailVerification({
        email: data.email.trim(),
        password: data.password,
        requiresApprovalAfterVerification: needsApproval,
      })
      setLoading(false)
      return
    }

    if (needsApproval) {
      await signOut().catch(() => null)
      setInfoMessage(t('auth.registrationPendingApproval'))
      setLoading(false)
      return
    }

    const { destination } = await resolvePostAuthDestination({
      redirectUrl,
      defaultTwoFactorSetupPath: twoFactorSetupBaseUrl,
    })
    router.push(destination)
    setLoading(false)
  }

  if (session) {
    const twoFactorText = getTwoFactorMessages(locale === 'ar' ? 'ar' : 'en')
    if (pendingTwoFactorSetupUrl) {
      return (
        <div dir={dir} className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 sm:p-8 text-center space-y-4 shadow-sm">
            <p className="text-lg font-semibold text-card-foreground">
              {twoFactorText.setupRequiredToContinue}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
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
      <div dir={dir} className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <p className="text-xl font-semibold text-primary">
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

  if (authSettings?.enableRegistration === false) {
    return (
      <div dir={dir} className="flex min-h-[50vh] items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 sm:p-8 text-center shadow-sm">
          <p className="text-sm sm:text-base text-muted-foreground">{t('auth.registrationDisabled')}</p>
        </div>
      </div>
    )
  }

  const activeAlertError = error || (!infoMessage ? socialErrorMessage : null)
  const eyebrowLabel = t('auth.getStarted') !== 'auth.getStarted' ? t('auth.getStarted') : t('auth.createAccount')
  const alreadyHaveAccountLabel =
    t('auth.alreadyHaveAccount') !== 'auth.alreadyHaveAccount'
      ? t('auth.alreadyHaveAccount')
      : locale === 'ar'
        ? 'لديك حساب بالفعل؟'
        : 'Already have an account?'

  return (
    <div dir={dir} className="w-full bg-background py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl rounded-3xl border border-border/80 bg-card shadow-lg overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Visual column: anchored inside absolute inset-0 so form validation/alerts never shift or resize the image */}
        <div
          data-slot="register-media-panel"
          className="relative h-56 sm:h-64 md:h-full md:min-h-[680px] w-full overflow-hidden bg-muted"
        >
          <div className="absolute inset-0 h-full w-full">
            <EditableImage
              value={backgroundImage}
              pageId={pageId}
              blockId={blockId}
              field="backgroundImage"
              locale={locale}
              className="h-full w-full object-cover"
              alt="Register background"
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/30 via-black/10 to-transparent"
          />
        </div>

        {/* Form column */}
        <div
          data-slot="register-form-panel"
          className="flex flex-col justify-center bg-card px-6 py-8 sm:px-10 sm:py-10"
        >
          <div className="mx-auto w-full max-w-md">
            {pendingEmailVerification ? (
              <EmailVerificationCodeForm
                email={pendingEmailVerification.email}
                password={pendingEmailVerification.password}
                requiresApprovalAfterVerification={
                  pendingEmailVerification.requiresApprovalAfterVerification
                }
                autoSendOnMount={false}
                signInUrl={signInUrl}
                redirectUrl={redirectUrl}
                twoFactorBaseUrl={twoFactorBaseUrl}
                twoFactorSetupBaseUrl={twoFactorSetupBaseUrl}
                backLabel={t('auth.changeEmailOrBackToRegister')}
                onBack={() => {
                  setPendingEmailVerification(null)
                  setError(null)
                  setInfoMessage(null)
                }}
              />
            ) : (
              <>
            <div className="mb-6">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <UserPlus className="size-3.5" aria-hidden="true" />
                <span>{eyebrowLabel}</span>
              </span>

              {((canEdit && editModeActive) || title) && (
                <h2 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-foreground">
                  <EditableText
                    value={title}
                    pageId={pageId}
                    blockId={blockId}
                    field="title"
                    locale={locale}
                  />
                </h2>
              )}

              {((canEdit && editModeActive) || description) && (
                <div className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                  <EditableText
                    value={description}
                    pageId={pageId}
                    blockId={blockId}
                    field="description"
                    locale={locale}
                    multiline
                  />
                </div>
              )}
            </div>

            {authSettings?.enablePhoneNumberAuth && (
              <div
                role="tablist"
                aria-label={t('auth.registrationMethod') || 'Registration method'}
                className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={registerMethod === 'email'}
                  onClick={() => {
                    setRegisterMethod('email')
                    setPhoneOTPStep(false)
                    setError(null)
                    setInfoMessage(null)
                  }}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
                    registerMethod === 'email'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>{t('auth.email') || 'Email'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={registerMethod === 'phone'}
                  onClick={() => {
                    setRegisterMethod('phone')
                    setPhoneOTPStep(false)
                    setError(null)
                    setInfoMessage(null)
                  }}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
                    registerMethod === 'phone'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Phone className="size-3.5" aria-hidden="true" />
                  <span>{t('auth.phoneNumber') || 'Phone Number'}</span>
                </button>
              </div>
            )}

            <form
              noValidate
              onSubmit={
                registerMethod === 'email' ? handleSubmit(onSubmit) : (e) => e.preventDefault()
              }
              className="space-y-2.5"
            >
              {/* First & Last Name side-by-side row with fixed validation height */}
              <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                <Field data-invalid={!!errors.firstName} className="gap-1">
                  <Label htmlFor="firstName" className="text-sm font-medium text-foreground">
                    {t('auth.firstName')}
                  </Label>
                  <AsaasInput
                    type="text"
                    id="firstName"
                    autoComplete="given-name"
                    aria-invalid={!!errors.firstName}
                    aria-describedby="firstName-error"
                    {...register('firstName')}
                  />
                  <div id="firstName-error" className="min-h-[1.25rem]">
                    {errors.firstName && (
                      <FieldError className="text-xs leading-tight">
                        {errors.firstName.message}
                      </FieldError>
                    )}
                  </div>
                </Field>

                <Field data-invalid={!!errors.lastName} className="gap-1">
                  <Label htmlFor="lastName" className="text-sm font-medium text-foreground">
                    {t('auth.lastName')}
                  </Label>
                  <AsaasInput
                    type="text"
                    id="lastName"
                    autoComplete="family-name"
                    aria-invalid={!!errors.lastName}
                    aria-describedby="lastName-error"
                    {...register('lastName')}
                  />
                  <div id="lastName-error" className="min-h-[1.25rem]">
                    {errors.lastName && (
                      <FieldError className="text-xs leading-tight">
                        {errors.lastName.message}
                      </FieldError>
                    )}
                  </div>
                </Field>
              </div>

              {registerMethod === 'email' ? (
                <>
                  <Field data-invalid={!!errors.email} className="gap-1">
                    <Label htmlFor="email" className="text-sm font-medium text-foreground">
                      {t('auth.email')}
                    </Label>
                    <AsaasInput
                      type="email"
                      id="email"
                      autoComplete="email"
                      aria-invalid={!!errors.email}
                      aria-describedby="email-error"
                      {...register('email')}
                    />
                    <div id="email-error" className="min-h-[1.25rem]">
                      {errors.email && (
                        <FieldError className="text-xs leading-tight">
                          {errors.email.message}
                        </FieldError>
                      )}
                    </div>
                  </Field>

                  <Field data-invalid={!!errors.password} className="gap-1">
                    <Label htmlFor="password" className="text-sm font-medium text-foreground">
                      {t('auth.password')}
                    </Label>
                    <div className="relative">
                      <AsaasInput
                        className="pe-10 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        autoComplete="new-password"
                        aria-invalid={!!errors.password}
                        aria-describedby="password-error"
                        {...register('password')}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <PasswordRequirements password={passwordValue} />
                    <div id="password-error" className="min-h-[2.25rem]">
                      {errors.password && (
                        <FieldError className="text-xs leading-tight">
                          {errors.password.message}
                        </FieldError>
                      )}
                    </div>
                  </Field>

                  <Field data-invalid={!!errors.confirmPassword} className="gap-1">
                    <Label
                      htmlFor="confirmPassword"
                      className="text-sm font-medium text-foreground"
                    >
                      {t('auth.confirmPassword')}
                    </Label>
                    <div className="relative">
                      <AsaasInput
                        className="pe-10 [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="confirmPassword"
                        autoComplete="new-password"
                        aria-invalid={!!errors.confirmPassword}
                        aria-describedby="confirmPassword-error"
                        {...register('confirmPassword')}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={
                          showConfirmPassword ? t('auth.hidePassword') : t('auth.showPassword')
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Eye className="size-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div id="confirmPassword-error" className="min-h-[1.25rem]">
                      {errors.confirmPassword && (
                        <FieldError className="text-xs leading-tight">
                          {errors.confirmPassword.message}
                        </FieldError>
                      )}
                    </div>
                  </Field>
                </>
              ) : (
                <div className="space-y-3 py-1">
                  {!phoneOTPStep ? (
                    <Field className="gap-1.5">
                      <Label htmlFor="phoneNumber" className="text-sm font-medium text-foreground">
                        {t('auth.phoneNumber') || 'Phone Number'}
                      </Label>
                      <AsaasInput
                        type="tel"
                        id="phoneNumber"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+1234567890"
                      />
                    </Field>
                  ) : (
                    <>
                      <Field className="gap-2">
                        <Label htmlFor="otpCode" className="text-sm font-medium text-foreground">
                          {t('auth.otpCode') || 'OTP Code'}
                        </Label>
                        <div className="flex justify-center">
                          <InputOTP
                            maxLength={6}
                            value={otpCode}
                            onChange={setOtpCode}
                            id="otpCode"
                          >
                            <InputOTPGroup className="w-full justify-center">
                              <InputOTPSlot index={0} className="w-11 h-11 text-base" />
                              <InputOTPSlot index={1} className="w-11 h-11 text-base" />
                              <InputOTPSlot index={2} className="w-11 h-11 text-base" />
                              <InputOTPSlot index={3} className="w-11 h-11 text-base" />
                              <InputOTPSlot index={4} className="w-11 h-11 text-base" />
                              <InputOTPSlot index={5} className="w-11 h-11 text-base" />
                            </InputOTPGroup>
                          </InputOTP>
                        </div>
                      </Field>
                      <div className="min-h-[2rem] flex flex-col items-center justify-center text-center">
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
                          <p className="text-xs text-destructive mt-1">
                            {t('auth.otpExpired') ||
                              'OTP code has expired. Please click Resend OTP for a new code.'}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              <Field data-invalid={!!errors.agreed} className="gap-1">
                <div className="flex items-start gap-2.5">
                  <input
                    className={cn(
                      'mt-1 size-4 rounded border border-border accent-primary transition-all focus:ring-2 focus:ring-primary/20 cursor-pointer shrink-0',
                      errors.agreed && 'border-destructive',
                    )}
                    type="checkbox"
                    id="agreed"
                    aria-invalid={!!errors.agreed}
                    aria-describedby="agreed-error"
                    {...register('agreed')}
                  />
                  <Label htmlFor="agreed" className="text-sm leading-6 text-foreground">
                    {resolvedTermsLink?.href ? (
                      <a
                        href={resolvedTermsLink.href}
                        {...(resolvedTermsLink.newTab
                          ? { target: '_blank', rel: 'noopener noreferrer' }
                          : {})}
                        className="text-primary underline underline-offset-2 hover:text-primary/80"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <EditableText
                          value={agreementLabel || resolvedAgreementText}
                          pageId={pageId}
                          blockId={blockId}
                          field="agreementLabel"
                          locale={locale}
                        />
                      </a>
                    ) : (
                      <EditableText
                        value={agreementLabel || resolvedAgreementText}
                        pageId={pageId}
                        blockId={blockId}
                        field="agreementLabel"
                        locale={locale}
                      />
                    )}
                  </Label>
                </div>
                <div id="agreed-error" className="min-h-[1.25rem]">
                  {errors.agreed && (
                    <FieldError className="text-xs leading-tight">{errors.agreed.message}</FieldError>
                  )}
                </div>
              </Field>

              {/* Reserved feedback slot so submit/OAuth alerts do not shift buttons or image */}
              <div
                data-slot="register-feedback-slot"
                className="min-h-[2.75rem] flex items-center"
                aria-live="polite"
              >
                {activeAlertError && (
                  <div
                    role="alert"
                    className="w-full flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs sm:text-sm text-destructive"
                  >
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span className="leading-snug">{activeAlertError}</span>
                  </div>
                )}
                {!activeAlertError && infoMessage && (
                  <div
                    role="status"
                    className="w-full flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs sm:text-sm text-primary"
                  >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span className="leading-snug">{infoMessage}</span>
                  </div>
                )}
              </div>

              {registerMethod === 'email' ? (
                <>
                  <AsaasButton
                    type="submit"
                    className="w-full"
                    loading={loading || isSubmitting}
                    label={resolvedSubmitText}
                  />
                  {canEdit && editModeActive && pageId && blockId && (
                    <div className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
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
                </>
              ) : (
                <>
                  {!phoneOTPStep ? (
                    <AsaasButton
                      type="button"
                      className="w-full"
                      loading={loading}
                      label={t('auth.sendOtp') || 'Send OTP'}
                      onClick={handleSendOTP}
                      disabled={!phoneNumber}
                    />
                  ) : (
                    <>
                      <AsaasButton
                        type="button"
                        className="w-full"
                        loading={loading}
                        label={t('auth.verifyOtp') || 'Verify OTP'}
                        onClick={handleVerifyOTP}
                        disabled={!otpCode}
                      />
                      <div className="flex flex-col gap-2 w-full mt-2">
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
                </>
              )}

              <SocialAuthButtons
                mode="signUp"
                redirectTo={redirectUrl}
                registrationPageId={pageId || undefined}
                registrationBlockId={blockId || undefined}
                className="pt-2"
              />

              <div className="pt-3 text-center text-sm text-muted-foreground">
                <span>{alreadyHaveAccountLabel} </span>
                <Link
                  href={signInUrl}
                  className="font-semibold text-primary hover:text-primary/80 underline-offset-4 hover:underline transition-colors"
                >
                  {t('auth.signIn')}
                </Link>
              </div>
            </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
