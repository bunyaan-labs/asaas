'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Loader2, ShieldCheck, Smartphone } from 'lucide-react'
import { AsaasButton, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import {
  confirmTwoFactorTotp,
  fetchTwoFactorPolicyStatus,
  formatTwoFactorBackupCodesText,
  getAccountMessages,
  requestRegenerateBackupCodes,
  requestTwoFactorDisable,
  requestTwoFactorEnrollment,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '../../../auth/twoFactorClientHelpers'
import {
  TwoFactorBackupCodesCard,
  TwoFactorFeedbackAlert,
  TwoFactorPasswordPrompt,
  TwoFactorQrEnrollmentBox,
  TwoFactorStatusBadges,
  translateWithFallback,
  useTwoFactorCopyFeedback,
} from '../../components/auth/TwoFactorBlockParts'

export interface AccountSecurityBlockProps {
  id?: string | null
  blockId?: string
  blockType?: 'accountSecurity'
  pageId?: string
  locale?: string
  title?: string | null
  description?: string | null
  enableButtonLabel?: string | null
  showBackToAccount?: boolean | null
  allowBackupCodeRegeneration?: boolean | null
  initialStatus?: (ClientTwoFactorPolicyStatus & { signedIn?: boolean }) | null
}

type PendingAction = 'enable' | 'disable' | 'regenerate' | null

export const AccountSecurityBlock: React.FC<AccountSecurityBlockProps> = (props) => {
  const {
    title,
    description,
    enableButtonLabel,
    showBackToAccount = true,
    allowBackupCodeRegeneration = true,
    pageId = '',
    blockId: rawBlockId,
    id,
    locale: localeProp,
    initialStatus = null,
  } = props

  const blockId = rawBlockId || id || ''
  const { t, dir, locale } = useLocale()
  const activeLocale = (localeProp || locale || 'en') as 'en' | 'ar'
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'
  const isRtl = dir === 'rtl'
  const { themeMode, palette } = useTheme()
  const pageUrls = useOptionalPageUrls()
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const accountUrl = pageUrls?.account || '/my-account'
  const signInUrl = pageUrls?.signIn || '/login'
  const accountFallbackStrings = getAccountMessages(activeLocale)

  const translateAccount = (key: string, dictKey: string): string => {
    const res = t(key)
    return res && res !== key ? res : accountFallbackStrings[dictKey] || key
  }

  const [status, setStatus] = useState<
    (ClientTwoFactorPolicyStatus & { signedIn?: boolean }) | null
  >(initialStatus)
  const [loadingStatus, setLoadingStatus] = useState(!initialStatus && !editModeActive)
  const [signedOut, setSignedOut] = useState(initialStatus?.signedIn === false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false)
  const [passwordInput, setPasswordInput] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [pendingBackupCodes, setPendingBackupCodes] = useState<string[]>([])
  const [visibleBackupCodes, setVisibleBackupCodes] = useState<string[]>([])
  const [totpCode, setTotpCode] = useState('')
  const { copiedKey, copiedCodes, downloadedCodes, handleCopy, handleDownloadCodes } =
    useTwoFactorCopyFeedback()

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetchTwoFactorPolicyStatus('/api')
      if (!res) {
        setSignedOut(true)
        setStatus(null)
      } else {
        setSignedOut(false)
        setStatus(res)
        if (res.twoFactorEnabled) {
          setTotpURI('')
          setSecretKey('')
          setPendingBackupCodes([])
          setShowPasswordPrompt(false)
        }
      }
    } catch {
      // preserve prior state on transient error
    } finally {
      setLoadingStatus(false)
    }
  }, [])

  useEffect(() => {
    if (editModeActive) {
      setLoadingStatus(false)
      setSignedOut(false)
      setStatus((prev) =>
        prev ?? {
          isAdmin: false,
          isEditor: false,
          isStaff: false,
          allowedForUser: true,
          requiredForUser: false,
          twoFactorEnabled: false,
          needsSetup: false,
          signedIn: true,
        },
      )
      return
    }
    if (!initialStatus) {
      void refreshStatus()
    }
    return subscribeTwoFactorStateChange(() => {
      void refreshStatus()
    })
  }, [editModeActive, initialStatus, refreshStatus])

  const resolvedTitle = title || translateAccount('account.security', 'security')
  const resolvedDescription = description || translateAccount('account.securityDesc', 'securityDesc')
  const resolvedEnableLabel =
    enableButtonLabel ||
    translateWithFallback(t, activeLocale, 'twoFactor.startSetup', 'startSetup')

  const handleStartEnable = async (pwd?: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)
    const result = await requestTwoFactorEnrollment({ password: pwd })
    if (!result.ok) {
      if (result.requiresPassword) {
        setPendingAction('enable')
        setShowPasswordPrompt(true)
        setBusy(false)
        return
      }
      setError(
        result.errorMessage ||
          translateWithFallback(t, activeLocale, 'twoFactor.invalidCodeError', 'invalidCodeError'),
      )
      setBusy(false)
      return
    }
    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
    setTotpURI(result.totpURI || '')
    setSecretKey(result.secret || '')
    setPendingBackupCodes(result.backupCodes || [])
    setBusy(false)
  }

  const handleVerifyEnable = async (e: React.FormEvent) => {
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
    setSuccess(translateWithFallback(t, activeLocale, 'twoFactor.enableSuccess', 'enableSuccess'))
    setVisibleBackupCodes(pendingBackupCodes)
    setTotpURI('')
    setSecretKey('')
    setPendingBackupCodes([])
    setTotpCode('')
    setStatus((prev) => (prev ? { ...prev, twoFactorEnabled: true, needsSetup: false } : prev))
    await refreshStatus()
    setBusy(false)
  }

  const handleDisable = async (pwd?: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)
    const res = await requestTwoFactorDisable({ password: pwd })
    if (!res.ok) {
      if (res.requiresPassword) {
        setPendingAction('disable')
        setShowPasswordPrompt(true)
        setBusy(false)
        return
      }
      setError(
        res.errorMessage ||
          translateWithFallback(t, activeLocale, 'twoFactor.loadError', 'loadError'),
      )
      setBusy(false)
      return
    }
    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
    setVisibleBackupCodes([])
    setSuccess(translateWithFallback(t, activeLocale, 'twoFactor.disableSuccess', 'disableSuccess'))
    setStatus((prev) => (prev ? { ...prev, twoFactorEnabled: false } : prev))
    await refreshStatus()
    setBusy(false)
  }

  const handleRegenerate = async (pwd?: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)
    const res = await requestRegenerateBackupCodes({ password: pwd })
    if (!res.ok) {
      if (res.requiresPassword) {
        setPendingAction('regenerate')
        setShowPasswordPrompt(true)
        setBusy(false)
        return
      }
      setError(
        res.errorMessage ||
          translateWithFallback(t, activeLocale, 'twoFactor.loadError', 'loadError'),
      )
      setBusy(false)
      return
    }
    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
    setVisibleBackupCodes(res.backupCodes || [])
    setBusy(false)
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordInput) return
    if (pendingAction === 'enable') await handleStartEnable(passwordInput)
    else if (pendingAction === 'disable') await handleDisable(passwordInput)
    else if (pendingAction === 'regenerate') await handleRegenerate(passwordInput)
  }

  if (loadingStatus) {
    return (
      <div dir={dir} data-theme={themeMode} className="container max-w-3xl mx-auto px-4 py-12">
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>{translateWithFallback(t, activeLocale, 'twoFactor.startingSetup', 'startingSetup')}</span>
        </div>
      </div>
    )
  }

  if (signedOut && !editModeActive) {
    return (
      <div
        dir={dir}
        data-theme={themeMode}
        className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-background px-4 py-12 sm:px-6 sm:py-16"
      >
        <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg text-center">
          <CardHeader className="p-6 pb-3 sm:px-8 sm:pt-8">
            <CardTitle className="text-xl font-bold">{resolvedTitle}</CardTitle>
            <CardDescription>{resolvedDescription}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center px-6 pb-6 pt-3 sm:px-8 sm:pb-8">
            <AsaasButton
              href={`${signInUrl}?redirect=${encodeURIComponent(pageUrls?.accountSecurity || '/my-account/security')}`}
              variant="primary"
              size="medium"
              dir={rtl}
              label={activeLocale === 'ar' ? 'تسجيل الدخول للمتابعة' : 'Sign in to manage security'}
            />
          </CardContent>
        </div>
      </div>
    )
  }

  const enabled = Boolean(status?.twoFactorEnabled)
  const allowedForUser = status?.allowedForUser !== false
  const requiredForUser = Boolean(status?.requiredForUser)
  const canEnable = Boolean(allowedForUser && !enabled)
  const canDisable = Boolean(enabled && !requiredForUser)

  return (
    <div
      dir={dir}
      data-theme={themeMode}
      className="min-h-[calc(100vh-5rem)] w-full bg-background py-8 sm:py-12 lg:py-14 text-foreground transition-colors"
    >
      <div className="container max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        {showBackToAccount ? (
          <div>
            <AsaasButton
              href={accountUrl}
              variant="ghost"
              size="small"
              dir={rtl}
              icon={
                isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />
              }
              label={translateAccount('account.myAccount', 'myAccount')}
            />
          </div>
        ) : null}

        <div className="flex items-start gap-4">
          <div
            className="flex size-12 sm:size-14 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 shadow-xs"
            style={
              palette?.primary
                ? {
                    borderColor: `color-mix(in oklch, ${palette.primary} 25%, transparent)`,
                    backgroundColor: `color-mix(in oklch, ${palette.primary} 12%, transparent)`,
                  }
                : undefined
            }
          >
            <ShieldCheck
              className="h-6 w-6 sm:h-7 sm:w-7 text-primary"
              style={palette?.primary ? { color: palette.primary } : undefined}
            />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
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
                <span>{resolvedTitle}</span>
              )}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {pageId && blockId ? (
                <EditableText
                  value={description ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="description"
                  locale={activeLocale}
                  placeholder={resolvedDescription}
                  multiline
                  as="span"
                />
              ) : (
                resolvedDescription
              )}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg">
          <CardHeader className="flex flex-col gap-4 border-b border-border/70 bg-muted/20 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
            <div className="flex items-start gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-background text-primary shadow-2xs">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-lg font-semibold text-foreground">
                  {translateWithFallback(t, activeLocale, 'twoFactor.title', 'title')}
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  {enabled
                    ? translateWithFallback(t, activeLocale, 'twoFactor.alreadyEnabled', 'alreadyEnabled')
                    : translateWithFallback(t, activeLocale, 'twoFactor.notYetEnabled', 'notYetEnabled')}
                </CardDescription>
              </div>
            </div>
            <TwoFactorStatusBadges
              enabled={enabled}
              required={requiredForUser}
              enabledLabel={translateWithFallback(t, activeLocale, 'twoFactor.statusEnabled', 'statusEnabled')}
              disabledLabel={translateWithFallback(t, activeLocale, 'twoFactor.statusDisabled', 'statusDisabled')}
              requiredLabel={translateWithFallback(t, activeLocale, 'twoFactor.statusRequired', 'statusRequired')}
            />
          </CardHeader>

          <CardContent className="p-6 sm:p-8 space-y-6">
            {canEnable && !totpURI && !showPasswordPrompt ? (
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 sm:p-5 text-sm leading-relaxed text-muted-foreground">
                {translateWithFallback(
                  t,
                  activeLocale,
                  'twoFactor.setupOptionalSubtitle',
                  'setupOptionalSubtitle',
                )}
              </div>
            ) : null}

            {!allowedForUser ? (
              <TwoFactorFeedbackAlert
                type="info"
                message={translateWithFallback(
                  t,
                  activeLocale,
                  'twoFactor.disabledByPolicyNotice',
                  'disabledByPolicyNotice',
                )}
              />
            ) : null}

            {requiredForUser && allowedForUser ? (
              <TwoFactorFeedbackAlert
                type="warning"
                message={translateWithFallback(
                  t,
                  activeLocale,
                  enabled ? 'twoFactor.requiredByPolicyNotice' : 'twoFactor.setupSubtitle',
                  enabled ? 'requiredByPolicyNotice' : 'setupSubtitle',
                )}
              />
            ) : null}

            {/* Reserved feedback slot prevents layout jump when status/error alerts toggle */}
            <div
              data-slot="account-security-feedback-slot"
              className="flex min-h-[2.75rem] items-center"
              aria-live="polite"
            >
              {error ? (
                <TwoFactorFeedbackAlert type="error" message={error} />
              ) : success ? (
                <TwoFactorFeedbackAlert type="success" message={success} />
              ) : null}
            </div>

            {showPasswordPrompt ? (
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
                  'twoFactor.continueToApp',
                  'continueToApp',
                )}
                cancelLabel={translateWithFallback(t, activeLocale, 'twoFactor.cancel', 'cancel')}
                password={passwordInput}
                onPasswordChange={setPasswordInput}
                onSubmit={handlePasswordSubmit}
                onCancel={() => {
                  setShowPasswordPrompt(false)
                  setPasswordInput('')
                  setPendingAction(null)
                }}
                inputId="accountSecurityPasswordInput"
              />
            ) : null}

            {totpURI ? (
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
                cancelLabel={translateWithFallback(t, activeLocale, 'twoFactor.cancel', 'cancel')}
                onCodeChange={setTotpCode}
                onCopySecret={() => void handleCopy(secretKey, 'key')}
                onSubmit={handleVerifyEnable}
                onCancel={() => {
                  setTotpURI('')
                  setSecretKey('')
                  setPendingBackupCodes([])
                  setTotpCode('')
                }}
                inputId="accountSecurityTotpCode"
              />
            ) : null}

            <TwoFactorBackupCodesCard
              dir={rtl}
              codes={visibleBackupCodes}
              title={translateWithFallback(
                t,
                activeLocale,
                'twoFactor.backupCodesTitle',
                'backupCodesTitle',
              )}
              warning={translateWithFallback(
                t,
                activeLocale,
                'twoFactor.backupCodesWarning',
                'backupCodesWarning',
              )}
              copyAllLabel={translateWithFallback(
                t,
                activeLocale,
                'twoFactor.copyBackupCodes',
                'copyBackupCodes',
              )}
              copiedLabel={translateWithFallback(t, activeLocale, 'twoFactor.copied', 'copied')}
              copiedCodes={copiedCodes}
              onCopyCodes={() =>
                void handleCopy(formatTwoFactorBackupCodesText(visibleBackupCodes), 'codes')
              }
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
              onDownloadCodes={() => handleDownloadCodes(visibleBackupCodes)}
            />

            {!totpURI && !showPasswordPrompt ? (
              <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-6">
                {canEnable ? (
                  <AsaasButton
                    type="button"
                    variant="primary"
                    size="medium"
                    dir={rtl}
                    loading={busy}
                    disabled={busy}
                    onClick={() => void handleStartEnable()}
                    label={
                      busy
                        ? translateWithFallback(
                            t,
                            activeLocale,
                            'twoFactor.startingSetup',
                            'startingSetup',
                          )
                        : resolvedEnableLabel
                    }
                  />
                ) : null}

                {enabled && allowBackupCodeRegeneration ? (
                  <AsaasButton
                    type="button"
                    variant="outline"
                    size="medium"
                    dir={rtl}
                    disabled={busy}
                    onClick={() => void handleRegenerate()}
                    label={translateWithFallback(
                      t,
                      activeLocale,
                      'twoFactor.regenerateBackupCodes',
                      'regenerateBackupCodes',
                    )}
                  />
                ) : null}

                {canDisable ? (
                  <AsaasButton
                    type="button"
                    variant="destructive"
                    size="medium"
                    dir={rtl}
                    loading={busy}
                    disabled={busy}
                    onClick={() => void handleDisable()}
                    label={
                      busy
                        ? translateWithFallback(t, activeLocale, 'twoFactor.disabling', 'disabling')
                        : translateWithFallback(
                            t,
                            activeLocale,
                            'twoFactor.disableButton',
                            'disableButton',
                          )
                    }
                  />
                ) : null}
              </div>
            ) : null}

            {canEdit && editModeActive && pageId && blockId ? (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground border-t border-border pt-3">
                <span>{activeLocale === 'ar' ? 'نص زر التفعيل:' : 'Enable button label:'}</span>
                <EditableText
                  value={enableButtonLabel ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="enableButtonLabel"
                  locale={activeLocale}
                  placeholder={resolvedEnableLabel}
                />
              </div>
            ) : null}
          </CardContent>
        </div>
      </div>
    </div>
  )
}

export default AccountSecurityBlock
