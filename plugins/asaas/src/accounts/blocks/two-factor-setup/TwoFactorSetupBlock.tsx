'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, LogOut, ShieldCheck } from 'lucide-react'
import { AsaasButton, CardContent } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'
import {
  EditableImage,
  EditableText,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'
import { signOut } from '../../../auth/client'
import {
  confirmTwoFactorTotp,
  formatTwoFactorBackupCodesText,
  isSafeInternalRedirectPath,
  requestTwoFactorEnrollment,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '../../../auth/twoFactorClientHelpers'
import {
  TwoFactorBackupCodesCard,
  TwoFactorFeedbackAlert,
  TwoFactorPasswordPrompt,
  TwoFactorQrEnrollmentBox,
  translateWithFallback,
  useTwoFactorCopyFeedback,
} from '../../components/auth/TwoFactorBlockParts'

export interface TwoFactorSetupBlockProps {
  id?: string | null
  blockId?: string
  blockType?: 'two-factor-setup'
  pageId?: string
  locale?: string
  title?: string | null
  subtitle?: string | null
  continueButtonLabel?: string | null
  variant?: 'centered' | 'split' | null
  backgroundImage?: any
  showBackupCodesWarning?: boolean | null
  initialStatus?: ClientTwoFactorPolicyStatus | null
  redirectTo?: string | null
}

export const TwoFactorSetupBlock: React.FC<TwoFactorSetupBlockProps> = (props) => {
  const {
    title,
    subtitle,
    continueButtonLabel,
    variant = 'centered',
    backgroundImage,
    showBackupCodesWarning = true,
    pageId = '',
    blockId: rawBlockId,
    id,
    locale: localeProp,
    initialStatus = null,
    redirectTo,
  } = props

  const blockId = rawBlockId || id || ''
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, dir, locale } = useLocale()
  const activeLocale = (localeProp || locale || 'en') as 'en' | 'ar'
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'
  const { themeMode, palette } = useTheme()
  const pageUrls = useOptionalPageUrls()
  const defaultAccountRedirect = useRedirectAfterLogin()
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const [status, setStatus] = useState<
    (ClientTwoFactorPolicyStatus & { signedIn?: boolean }) | null
  >(initialStatus)
  const [checkingStatus, setCheckingStatus] = useState(!initialStatus && !editModeActive)

  const [busy, setBusy] = useState(false)
  const [needsPassword, setNeedsPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [totpCode, setTotpCode] = useState('')
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { copiedKey, copiedCodes, downloadedCodes, handleCopy, handleDownloadCodes } =
    useTwoFactorCopyFeedback()
  const enrollmentStartedRef = useRef(false)

  const queryRedirect = redirectTo ?? searchParams?.get('redirect') ?? null
  const defaultDest = status?.canAccessAdminPanel ? '/admin' : pageUrls?.account || defaultAccountRedirect
  const safeRedirect = isSafeInternalRedirectPath(queryRedirect, defaultDest || '/my-account')
  const loginHref = status?.canAccessAdminPanel ? '/admin/login' : pageUrls?.signIn || '/login'
  const securityHref = pageUrls?.accountSecurity || '/my-account/security'

  const startEnrollment = useCallback(
    async (pwd?: string) => {
      setBusy(true)
      setError(null)
      const res = await requestTwoFactorEnrollment({ password: pwd })
      if (!res.ok) {
        if (res.requiresPassword) {
          setNeedsPassword(true)
          setBusy(false)
          return
        }
        setError(
          res.errorMessage ||
            translateWithFallback(t, activeLocale, 'twoFactor.invalidCodeError', 'invalidCodeError'),
        )
        setBusy(false)
        return
      }
      setNeedsPassword(false)
      setTotpURI(res.totpURI || '')
      setSecretKey(res.secret || '')
      setBackupCodes(res.backupCodes || [])
      setBusy(false)
    },
    [activeLocale, t],
  )

  useEffect(() => {
    if (editModeActive) {
      setCheckingStatus(false)
      return
    }
    if (initialStatus) {
      setCheckingStatus(false)
      if (!initialStatus.allowedForUser || (initialStatus.twoFactorEnabled && !completed)) {
        const dest = isSafeInternalRedirectPath(
          queryRedirect,
          initialStatus.canAccessAdminPanel
            ? '/admin'
            : pageUrls?.account || defaultAccountRedirect || '/my-account',
        )
        router.replace(dest)
        return
      }
      if (!enrollmentStartedRef.current && initialStatus.allowedForUser && !initialStatus.twoFactorEnabled) {
        enrollmentStartedRef.current = true
        void startEnrollment()
      }
    }

    const checkAndSyncStatus = () => {
      if (typeof fetch !== 'function') return
      fetch('/api/two-factor-status', { credentials: 'include', cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled) return
          if (!data || data.signedIn === false) {
            const setupSlug = data?.setupPath || pageUrls?.twoFactorSetup || '/two-factor/setup'
            const returnTarget = queryRedirect
              ? `${setupSlug}?redirect=${encodeURIComponent(queryRedirect)}`
              : setupSlug
            router.replace(`${loginHref}?redirect=${encodeURIComponent(returnTarget)}`)
            return
          }

          setStatus(data)
          setCheckingStatus(false)

          if (!data.allowedForUser || (data.twoFactorEnabled && !completed)) {
            const dest = isSafeInternalRedirectPath(
              queryRedirect,
              data.canAccessAdminPanel
                ? '/admin'
                : pageUrls?.account || defaultAccountRedirect || '/my-account',
            )
            router.replace(dest)
            return
          }

          if (!enrollmentStartedRef.current) {
            enrollmentStartedRef.current = true
            void startEnrollment()
          }
        })
        .catch(() => {
          if (!cancelled) setCheckingStatus(false)
        })
    }

    let cancelled = false
    if (!initialStatus) {
      checkAndSyncStatus()
    }

    const unsubscribe = subscribeTwoFactorStateChange(() => {
      if (!completed) {
        checkAndSyncStatus()
      }
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [
    completed,
    defaultAccountRedirect,
    editModeActive,
    initialStatus,
    loginHref,
    pageUrls?.account,
    pageUrls?.twoFactorSetup,
    queryRedirect,
    router,
    startEnrollment,
  ])

  const resolvedTitle =
    title || translateWithFallback(t, activeLocale, 'twoFactor.setupTitle', 'setupTitle')
  const defaultSubKey = status?.requiredForUser ? 'setupSubtitle' : 'setupOptionalSubtitle'
  const resolvedSubtitle =
    subtitle ||
    translateWithFallback(t, activeLocale, `twoFactor.${defaultSubKey}`, defaultSubKey)
  const resolvedContinue =
    continueButtonLabel ||
    translateWithFallback(t, activeLocale, 'twoFactor.continueToApp', 'continueToApp')

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) return
    await startEnrollment(password)
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (totpCode.trim().length < 6) return
    setBusy(true)
    setError(null)
    const res = await confirmTwoFactorTotp({ code: totpCode.trim(), trustDevice: true })
    if (!res.ok) {
      setError(
        res.errorMessage ||
          translateWithFallback(t, activeLocale, 'twoFactor.invalidCodeError', 'invalidCodeError'),
      )
      setBusy(false)
      return
    }
    setCompleted(true)
    setBusy(false)
  }

  const handleSignOut = async () => {
    try {
      await signOut()
    } catch {
      // continue redirecting to login
    }
    if (typeof window !== 'undefined') {
      window.location.href = loginHref
    }
  }

  const bodyContent = (
    <div className="w-full space-y-6">
      <div className="flex flex-col items-center text-center gap-2.5">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"
          style={palette?.primary ? { color: palette.primary } : undefined}
        >
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-card-foreground">
          {pageId && blockId ? (
            <EditableText
              value={title ?? ''}
              pageId={pageId}
              blockId={blockId}
              field="title"
              locale={activeLocale}
              placeholder={resolvedTitle}
              as="span"
            />
          ) : (
            resolvedTitle
          )}
        </h1>
        <p className="text-sm text-muted-foreground">
          {pageId && blockId ? (
            <EditableText
              value={subtitle ?? ''}
              pageId={pageId}
              blockId={blockId}
              field="subtitle"
              locale={activeLocale}
              placeholder={resolvedSubtitle}
              multiline
              as="span"
            />
          ) : (
            resolvedSubtitle
          )}
        </p>
      </div>

      {editModeActive && !totpURI && !completed ? (
        <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-center text-sm text-muted-foreground">
          <p>{translateWithFallback(t, activeLocale, 'twoFactor.step1ScanQr', 'step1ScanQr')}</p>
          <p>{translateWithFallback(t, activeLocale, 'twoFactor.step2VerifyCode', 'step2VerifyCode')}</p>
        </div>
      ) : checkingStatus ? (
        <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span>{translateWithFallback(t, activeLocale, 'twoFactor.startingSetup', 'startingSetup')}</span>
        </div>
      ) : !status?.allowedForUser && !completed ? (
        <div className="space-y-4">
          <TwoFactorFeedbackAlert
            type="info"
            message={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.disabledByPolicyNotice',
              'disabledByPolicyNotice',
            )}
          />
          <AsaasButton
            href={safeRedirect}
            variant="primary"
            size="large"
            dir={rtl}
            className="w-full"
            label={resolvedContinue}
          />
        </div>
      ) : status?.twoFactorEnabled && !completed ? (
        <div className="space-y-4">
          <TwoFactorFeedbackAlert
            type="success"
            message={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.alreadyEnabled',
              'alreadyEnabled',
            )}
          />
          <AsaasButton
            href={safeRedirect}
            variant="primary"
            size="large"
            dir={rtl}
            className="w-full"
            label={resolvedContinue}
          />
        </div>
      ) : completed ? (
        <div className="space-y-4">
          <TwoFactorBackupCodesCard
            dir={rtl}
            codes={backupCodes}
            title={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.backupCodesTitle',
              'backupCodesTitle',
            )}
            warning={
              showBackupCodesWarning
                ? translateWithFallback(
                    t,
                    activeLocale,
                    'twoFactor.backupCodesWarning',
                    'backupCodesWarning',
                  )
                : undefined
            }
            copyAllLabel={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.copyBackupCodes',
              'copyBackupCodes',
            )}
            copiedLabel={translateWithFallback(t, activeLocale, 'twoFactor.copied', 'copied')}
            copiedCodes={copiedCodes}
            onCopyCodes={() => void handleCopy(formatTwoFactorBackupCodesText(backupCodes), 'codes')}
            downloadLabel={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.downloadBackupCodes',
              'downloadBackupCodes',
            )}
            downloadedLabel={translateWithFallback(
              t,
              activeLocale,
              'twoFactor.downloaded',
              'downloaded',
            )}
            downloadedCodes={downloadedCodes}
            onDownloadCodes={() => handleDownloadCodes(backupCodes)}
          />

          <AsaasButton
            type="button"
            variant="primary"
            size="large"
            dir={rtl}
            className="w-full"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = safeRedirect
              }
            }}
            label={resolvedContinue}
          />
          {!status?.isStaff ? (
            <AsaasButton
              href={securityHref}
              variant="ghost"
              size="small"
              dir={rtl}
              className="w-full"
              label={translateWithFallback(t, activeLocale, 'account.security', 'title')}
            />
          ) : null}
          {canEdit && editModeActive && pageId && blockId ? (
            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <span>{activeLocale === 'ar' ? 'نص الزر:' : 'Continue label:'}</span>
              <EditableText
                value={continueButtonLabel ?? ''}
                pageId={pageId}
                blockId={blockId}
                field="continueButtonLabel"
                locale={activeLocale}
                placeholder={resolvedContinue}
              />
            </div>
          ) : null}
        </div>
      ) : needsPassword ? (
        <TwoFactorPasswordPrompt
          dir={rtl}
          busy={busy}
          hintText={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.passwordConfirmHint',
            'passwordConfirmHint',
          )}
          passwordLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.passwordLabel',
            'passwordLabel',
          )}
          passwordPlaceholder={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.passwordPlaceholder',
            'passwordPlaceholder',
          )}
          submitLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.startSetup',
            'startSetup',
          )}
          cancelLabel={translateWithFallback(t, activeLocale, 'twoFactor.cancel', 'cancel')}
          password={password}
          onPasswordChange={setPassword}
          onSubmit={handlePasswordSubmit}
          onCancel={() => {
            setNeedsPassword(false)
            setPassword('')
          }}
        />
      ) : totpURI ? (
        <TwoFactorQrEnrollmentBox
          dir={rtl}
          totpURI={totpURI}
          secretKey={secretKey}
          totpCode={totpCode}
          busy={busy}
          copiedKey={copiedKey}
          step1Label={translateWithFallback(t, activeLocale, 'twoFactor.step1ScanQr', 'step1ScanQr')}
          manualKeyLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.manualKeyLabel',
            'manualKeyLabel',
          )}
          copySecretLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.copySecret',
            'copySecret',
          )}
          copiedLabel={translateWithFallback(t, activeLocale, 'twoFactor.copied', 'copied')}
          step2Label={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.step2VerifyCode',
            'step2VerifyCode',
          )}
          codeLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.totpCodeLabel',
            'totpCodeLabel',
          )}
          codePlaceholder={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.totpCodePlaceholder',
            'totpCodePlaceholder',
          )}
          confirmLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.confirmAndEnable',
            'confirmAndEnable',
          )}
          verifyingLabel={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.verifying',
            'verifying',
          )}
          onCodeChange={setTotpCode}
          onCopySecret={() => void handleCopy(secretKey, 'key')}
          onSubmit={handleVerify}
        />
      ) : busy ? (
        <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span>{translateWithFallback(t, activeLocale, 'twoFactor.startingSetup', 'startingSetup')}</span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-4">
          <AsaasButton
            type="button"
            variant="primary"
            size="medium"
            dir={rtl}
            onClick={() => void startEnrollment()}
            label={translateWithFallback(t, activeLocale, 'twoFactor.retrySetup', 'retrySetup')}
          />
        </div>
      )}

      {/* Reserved feedback slot prevents height shifts when verification or enrollment errors appear */}
      <div
        data-slot="two-factor-setup-feedback-slot"
        className="flex min-h-[2.75rem] items-center"
        aria-live="polite"
      >
        {error ? <TwoFactorFeedbackAlert type="error" message={error} /> : null}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-4">
        {!status?.requiredForUser ? (
          <AsaasButton
            href={securityHref}
            variant="ghost"
            size="small"
            dir={rtl}
            label={translateWithFallback(t, activeLocale, 'twoFactor.cancel', 'cancel')}
          />
        ) : (
          <span />
        )}
        <AsaasButton
          type="button"
          variant="ghost"
          size="small"
          dir={rtl}
          icon={<LogOut className="h-3.5 w-3.5" />}
          onClick={() => void handleSignOut()}
          label={translateWithFallback(
            t,
            activeLocale,
            'twoFactor.signOutAndSwitch',
            'signOutAndSwitch',
          )}
        />
      </div>
    </div>
  )

  return (
    <div
      dir={dir}
      data-theme={themeMode}
      className="flex min-h-[calc(100vh-5rem)] w-full items-center justify-center bg-background px-4 py-8 text-foreground transition-colors sm:px-6 md:py-14 lg:px-8"
    >
      {variant === 'split' ? (
        <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg md:grid-cols-2">
          <div
            data-slot="two-factor-setup-media-panel"
            className="relative h-56 w-full overflow-hidden bg-muted sm:h-64 md:h-full md:min-h-[580px]"
          >
            <div className="absolute inset-0 h-full w-full">
              <EditableImage
                value={backgroundImage}
                pageId={pageId}
                blockId={blockId}
                field="backgroundImage"
                locale={activeLocale}
                className="h-full w-full object-cover"
                alt="Set up two-factor authentication"
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 md:bg-gradient-to-r md:from-transparent md:to-black/10"
            />
          </div>
          <CardContent className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="mx-auto w-full max-w-md">{bodyContent}</div>
          </CardContent>
        </div>
      ) : (
        <div className="w-full max-w-lg rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg">
          <CardContent className="p-6 sm:p-8">{bodyContent}</CardContent>
        </div>
      )}
    </div>
  )
}

export default TwoFactorSetupBlock
