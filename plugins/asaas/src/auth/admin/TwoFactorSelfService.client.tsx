'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useConfig, useTranslation } from '@payloadcms/ui'
import { QRCodeSVG } from 'qrcode.react'
import { signOut } from '../client'
import {
  confirmTwoFactorTotp,
  downloadTwoFactorBackupCodes,
  fetchTwoFactorPolicyStatus,
  formatTwoFactorBackupCodesText,
  getTwoFactorMessages,
  isSafeInternalRedirectPath,
  requestRegenerateBackupCodes,
  requestTwoFactorDisable,
  requestTwoFactorEnrollment,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '../twoFactorClientHelpers'

export interface TwoFactorSelfServiceProps {
  initialStatus?: ClientTwoFactorPolicyStatus | null
  locale?: 'en' | 'ar'
  compact?: boolean
  issuer?: string
  onStatusChange?: (twoFactorEnabled: boolean) => void
  twoFactorRouteHref?: string
  autoStartSetup?: boolean
  redirectTo?: string | null
  showSignOut?: boolean
}

type PendingAction = 'enable' | 'disable' | 'regenerate' | null

export const TwoFactorSelfService: React.FC<TwoFactorSelfServiceProps> = ({
  initialStatus = null,
  locale: localeProp,
  compact = false,
  issuer,
  onStatusChange,
  autoStartSetup = false,
  redirectTo = null,
  showSignOut = false,
}) => {
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const lang: 'en' | 'ar' =
    i18n?.language === 'ar' || localeProp === 'ar' ? 'ar' : 'en'
  const isRtl = lang === 'ar'
  const t = getTwoFactorMessages(lang)
  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '')
  const safeRedirectTo = redirectTo
    ? isSafeInternalRedirectPath(redirectTo, adminRoute)
    : null

  const [status, setStatus] = useState<ClientTwoFactorPolicyStatus | null>(initialStatus)
  const [loadingStatus, setLoadingStatus] = useState(!initialStatus)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [passwordInput, setPasswordInput] = useState('')
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false)

  const [totpURI, setTotpURI] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [pendingBackupCodes, setPendingBackupCodes] = useState<string[]>([])
  const [visibleBackupCodes, setVisibleBackupCodes] = useState<string[]>([])
  const [totpCode, setTotpCode] = useState('')
  const [copiedKey, setCopiedKey] = useState(false)
  const [copiedCodes, setCopiedCodes] = useState(false)
  const [downloadedCodes, setDownloadedCodes] = useState(false)
  const downloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [completedOnboarding, setCompletedOnboarding] = useState(false)
  const autoStartedRef = useRef(false)
  const onStatusChangeRef = useRef(onStatusChange)
  onStatusChangeRef.current = onStatusChange

  const refreshStatus = useCallback(async () => {
    try {
      const fresh = await fetchTwoFactorPolicyStatus(apiRoute)
      if (fresh) {
        setStatus(fresh)
        onStatusChangeRef.current?.(Boolean(fresh.twoFactorEnabled))
      }
    } catch {
      // keep existing status
    } finally {
      setLoadingStatus(false)
    }
  }, [apiRoute])

  useEffect(() => {
    if (!initialStatus) {
      void refreshStatus()
    }
    return subscribeTwoFactorStateChange(() => {
      void refreshStatus()
    })
  }, [initialStatus, refreshStatus])

  useEffect(() => {
    if (initialStatus) {
      setStatus(initialStatus)
      setLoadingStatus(false)
    }
  }, [initialStatus])

  const resetEnrollmentFlow = () => {
    setTotpURI('')
    setSecretKey('')
    setPendingBackupCodes([])
    setTotpCode('')
    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
  }

  const handleStartEnable = useCallback(
    async (passwordOverride?: string) => {
      setBusy(true)
      setError(null)
      setSuccess(null)

      const result = await requestTwoFactorEnrollment({
        issuer,
        password: passwordOverride,
      })

      if (!result.ok) {
        if (result.requiresPassword) {
          setPendingAction('enable')
          setShowPasswordPrompt(true)
          setBusy(false)
          return
        }
        setError(result.errorMessage || t.invalidCodeError)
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
    },
    [issuer, t.invalidCodeError],
  )

  useEffect(() => {
    if (
      autoStartSetup &&
      !autoStartedRef.current &&
      !loadingStatus &&
      status?.allowedForUser &&
      !status?.twoFactorEnabled &&
      !totpURI &&
      !showPasswordPrompt
    ) {
      autoStartedRef.current = true
      void handleStartEnable()
    }
  }, [
    autoStartSetup,
    handleStartEnable,
    loadingStatus,
    showPasswordPrompt,
    status?.allowedForUser,
    status?.twoFactorEnabled,
    totpURI,
  ])

  const handleVerifyEnableCode = async (e?: React.SyntheticEvent) => {
    e?.preventDefault?.()
    if (!totpCode.trim()) return

    setBusy(true)
    setError(null)
    const res = await confirmTwoFactorTotp({ code: totpCode })
    if (!res.ok) {
      setError(res.errorMessage || t.invalidCodeError)
      setBusy(false)
      return
    }

    setSuccess(t.enableSuccess)
    setVisibleBackupCodes(pendingBackupCodes)
    setCompletedOnboarding(true)
    resetEnrollmentFlow()
    setStatus((prev) =>
      prev
        ? { ...prev, twoFactorEnabled: true, needsSetup: false }
        : prev,
    )
    onStatusChange?.(true)
    await refreshStatus()
    setBusy(false)
  }

  const handleDisable = async (passwordOverride?: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)

    const res = await requestTwoFactorDisable({ password: passwordOverride })
    if (!res.ok) {
      if (res.requiresPassword) {
        setPendingAction('disable')
        setShowPasswordPrompt(true)
        setBusy(false)
        return
      }
      setError(res.errorMessage || t.loadError)
      setBusy(false)
      return
    }

    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
    setVisibleBackupCodes([])
    setSuccess(t.disableSuccess)
    setStatus((prev) =>
      prev
        ? { ...prev, twoFactorEnabled: false }
        : prev,
    )
    onStatusChange?.(false)
    await refreshStatus()
    setBusy(false)
  }

  const handleRegenerateCodes = async (passwordOverride?: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)

    const res = await requestRegenerateBackupCodes({ password: passwordOverride })
    if (!res.ok) {
      if (res.requiresPassword) {
        setPendingAction('regenerate')
        setShowPasswordPrompt(true)
        setBusy(false)
        return
      }
      setError(res.errorMessage || t.loadError)
      setBusy(false)
      return
    }

    setShowPasswordPrompt(false)
    setPasswordInput('')
    setPendingAction(null)
    setVisibleBackupCodes(res.backupCodes || [])
    setBusy(false)
  }

  const handlePasswordSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault?.()
    if (!passwordInput) return
    if (pendingAction === 'enable') {
      await handleStartEnable(passwordInput)
    } else if (pendingAction === 'disable') {
      await handleDisable(passwordInput)
    } else if (pendingAction === 'regenerate') {
      await handleRegenerateCodes(passwordInput)
    }
  }

  const handleCopyText = async (value: string, type: 'key' | 'codes') => {
    try {
      await navigator.clipboard.writeText(value)
      if (type === 'key') {
        setCopiedKey(true)
        setTimeout(() => setCopiedKey(false), 2000)
      } else {
        setCopiedCodes(true)
        setTimeout(() => setCopiedCodes(false), 2000)
      }
    } catch {
      // Clipboard API unavailable in restricted environments
    }
  }

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
    }
  }, [])

  const handleDownloadBackupCodes = () => {
    if (downloadTwoFactorBackupCodes(visibleBackupCodes)) {
      setDownloadedCodes(true)
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
      downloadTimerRef.current = setTimeout(() => setDownloadedCodes(false), 2000)
    }
  }

  if (loadingStatus) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          padding: compact ? '0.875rem' : '1.25rem',
          borderRadius: 'var(--style-radius-m, 8px)',
          border: '1px solid var(--theme-border-color, #e2e8f0)',
          background: 'var(--theme-elevation-50, #f8fafc)',
          fontSize: '0.875rem',
          color: 'var(--theme-elevation-600, #64748b)',
        }}
      >
        {isRtl ? 'جارٍ تحميل إعدادات المصادقة الثنائية...' : 'Loading two-factor settings...'}
      </div>
    )
  }

  if (!status) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          padding: compact ? '0.875rem' : '1.25rem',
          borderRadius: 'var(--style-radius-m, 8px)',
          border: '1px solid var(--theme-border-color, #e2e8f0)',
          background: 'var(--theme-elevation-50, #f8fafc)',
          fontSize: '0.875rem',
          color: 'var(--theme-error-500, #dc2626)',
        }}
      >
        {t.loadError}
      </div>
    )
  }

  const enabled = Boolean(status.twoFactorEnabled)
  const canEnable = Boolean(status.allowedForUser && !enabled)
  const canDisable = Boolean(enabled && !status.requiredForUser)

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.875rem',
        padding: compact ? '1rem' : '1.25rem',
        borderRadius: 'var(--style-radius-m, 8px)',
        border: '1px solid var(--theme-border-color, #cbd5e1)',
        background: 'var(--theme-elevation-50, #ffffff)',
        color: 'var(--theme-text, #0f172a)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <strong style={{ fontSize: compact ? '0.95rem' : '1.05rem' }}>{t.title}</strong>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '0.2rem 0.6rem',
              borderRadius: '999px',
              background: enabled
                ? 'var(--theme-success-100, #dcfce7)'
                : 'var(--theme-elevation-150, #e2e8f0)',
              color: enabled
                ? 'var(--theme-success-700, #15803d)'
                : 'var(--theme-elevation-700, #334155)',
            }}
          >
            {enabled ? t.statusEnabled : t.statusDisabled}
          </span>
          {status.requiredForUser ? (
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                background: 'var(--theme-warning-100, #fef3c7)',
                color: 'var(--theme-warning-700, #b45309)',
              }}
            >
              {t.statusRequired}
            </span>
          ) : null}
        </div>
      </div>

      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--theme-elevation-650, #475569)' }}>
        {enabled
          ? t.alreadyEnabled
          : status.requiredForUser
            ? t.setupSubtitle
            : t.setupOptionalSubtitle}
      </p>

      {error ? (
        <div
          role="alert"
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-error-300, #fca5a5)',
            background: 'var(--theme-error-50, #fef2f2)',
            color: 'var(--theme-error-700, #b91c1c)',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div
          role="status"
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-success-300, #86efac)',
            background: 'var(--theme-success-50, #f0fdf4)',
            color: 'var(--theme-success-700, #15803d)',
            fontSize: '0.85rem',
          }}
        >
          {success}
        </div>
      ) : null}

      {!status.allowedForUser ? (
        <div
          style={{
            padding: '0.7rem 0.85rem',
            borderRadius: '6px',
            background: 'var(--theme-elevation-100, #f1f5f9)',
            fontSize: '0.825rem',
            color: 'var(--theme-elevation-700, #334155)',
          }}
        >
          {t.disabledByPolicyNotice}
        </div>
      ) : null}

      {status.requiredForUser && enabled ? (
        <div
          style={{
            padding: '0.7rem 0.85rem',
            borderRadius: '6px',
            background: 'var(--theme-warning-50, #fffbeb)',
            border: '1px solid var(--theme-warning-200, #fde68a)',
            fontSize: '0.825rem',
            color: 'var(--theme-warning-800, #92400e)',
          }}
        >
          {t.requiredByPolicyNotice}
        </div>
      ) : null}

      {showPasswordPrompt ? (
        <div
          role="group"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.stopPropagation()
              if (passwordInput && !busy) {
                void handlePasswordSubmit()
              }
            }
          }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            padding: '0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-border-color, #cbd5e1)',
            background: 'var(--theme-elevation-100, #f8fafc)',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.825rem' }}>{t.passwordConfirmHint}</p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.825rem' }}>
            <span>{t.passwordLabel}</span>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={t.passwordPlaceholder}
              autoComplete="current-password"
              style={{
                padding: '0.5rem 0.7rem',
                borderRadius: '5px',
                border: '1px solid var(--theme-border-color, #cbd5e1)',
                background: 'var(--theme-input-bg, #ffffff)',
                color: 'var(--theme-text, #0f172a)',
              }}
            />
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={busy || !passwordInput}
              onClick={() => void handlePasswordSubmit()}
              className="btn btn--style-primary btn--size-small"
            >
              {busy ? t.verifying : t.continueToApp}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPasswordPrompt(false)
                setPasswordInput('')
                setPendingAction(null)
              }}
              className="btn btn--style-secondary btn--size-small"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      ) : null}

      {totpURI ? (
        <div
          role="group"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.stopPropagation()
              if (totpCode.length >= 6 && !busy) {
                void handleVerifyEnableCode()
              }
            }
          }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            padding: '1rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-border-color, #cbd5e1)',
            background: 'var(--theme-elevation-0, #ffffff)',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 500 }}>{t.step1ScanQr}</p>
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              padding: '0.85rem',
              background: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              alignSelf: 'center',
            }}
          >
            <QRCodeSVG value={totpURI} size={176} />
          </div>

          {secretKey ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--theme-elevation-600, #64748b)' }}>
                {t.manualKeyLabel}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <code
                  style={{
                    fontSize: '0.8rem',
                    padding: '0.3rem 0.55rem',
                    borderRadius: '4px',
                    background: 'var(--theme-elevation-100, #f1f5f9)',
                    wordBreak: 'break-all',
                  }}
                >
                  {secretKey}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText(secretKey, 'key')}
                  className="btn btn--style-secondary btn--size-small"
                >
                  {copiedKey ? t.copied : t.copySecret}
                </button>
              </div>
            </div>
          ) : null}

          <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 500 }}>{t.step2VerifyCode}</p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.825rem' }}>
            <span>{t.totpCodeLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={t.totpCodePlaceholder}
              style={{
                padding: '0.55rem 0.75rem',
                borderRadius: '5px',
                border: '1px solid var(--theme-border-color, #cbd5e1)',
                background: 'var(--theme-input-bg, #ffffff)',
                color: 'var(--theme-text, #0f172a)',
                letterSpacing: '0.25em',
                fontSize: '1rem',
                maxWidth: '180px',
              }}
            />
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={busy || totpCode.length < 6}
              onClick={() => void handleVerifyEnableCode()}
              className="btn btn--style-primary btn--size-small"
            >
              {busy ? t.verifying : t.confirmAndEnable}
            </button>
            <button
              type="button"
              onClick={resetEnrollmentFlow}
              className="btn btn--style-secondary btn--size-small"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      ) : null}

      {visibleBackupCodes.length > 0 ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            padding: '0.9rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-warning-300, #fcd34d)',
            background: 'var(--theme-warning-50, #fffbeb)',
          }}
        >
          <strong style={{ fontSize: '0.9rem' }}>{t.backupCodesTitle}</strong>
          <p style={{ margin: 0, fontSize: '0.8rem' }}>{t.backupCodesWarning}</p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
              gap: '0.4rem',
            }}
          >
            {visibleBackupCodes.map((code) => (
              <code
                key={code}
                style={{
                  fontSize: '0.8rem',
                  padding: '0.25rem 0.45rem',
                  borderRadius: '4px',
                  background: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #e2e8f0',
                  textAlign: 'center',
                }}
              >
                {code}
              </code>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => void handleCopyText(formatTwoFactorBackupCodesText(visibleBackupCodes), 'codes')}
              className="btn btn--style-secondary btn--size-small"
            >
              {copiedCodes ? t.copied : t.copyBackupCodes}
            </button>
            <button
              type="button"
              onClick={handleDownloadBackupCodes}
              className="btn btn--style-secondary btn--size-small"
            >
              {downloadedCodes ? t.downloaded || 'Downloaded' : t.downloadBackupCodes || 'Download (.txt)'}
            </button>
          </div>
        </div>
      ) : null}

      {!totpURI && !showPasswordPrompt ? (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {canEnable ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleStartEnable()}
              className="btn btn--style-primary btn--size-small"
            >
              {busy ? t.startingSetup : t.startSetup}
            </button>
          ) : null}

          {enabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRegenerateCodes()}
              className="btn btn--style-secondary btn--size-small"
            >
              {t.regenerateBackupCodes}
            </button>
          ) : null}

          {canDisable ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDisable()}
              className="btn btn--style-secondary btn--size-small"
              style={{
                borderColor: 'var(--theme-error-400, #f87171)',
                color: 'var(--theme-error-600, #dc2626)',
              }}
            >
              {busy ? t.disabling : t.disableButton}
            </button>
          ) : null}

          {safeRedirectTo && enabled && (completedOnboarding || !autoStartSetup) ? (
            <a
              href={safeRedirectTo}
              className="btn btn--style-primary btn--size-small"
              style={{ textDecoration: 'none' }}
            >
              {t.continueToAdmin || t.continueToApp}
            </a>
          ) : null}
        </div>
      ) : null}

      {showSignOut ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            borderTop: '1px solid var(--theme-border-color, #e2e8f0)',
            paddingTop: '0.75rem',
            marginTop: '0.25rem',
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void signOut()
                .catch(() => null)
                .finally(() => {
                  if (typeof window !== 'undefined') {
                    window.location.assign(`${adminRoute}/login`)
                  }
                })
            }}
            className="btn btn--style-secondary btn--size-small"
          >
            {t.signOutAndSwitch}
          </button>
        </div>
      ) : null}
    </div>
  )
}
