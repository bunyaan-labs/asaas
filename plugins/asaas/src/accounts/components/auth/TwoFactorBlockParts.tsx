'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Alert,
  AlertDescription,
  AsaasButton,
  AsaasField,
  AsaasFieldDescription,
  AsaasFieldLabel,
  AsaasInput,
  Badge,
} from '@/ui'
import { useTheme } from '@/theme/providers/Theme.provider'
import {
  downloadTwoFactorBackupCodes,
  getTwoFactorMessages,
} from '../../../auth/twoFactorClientHelpers'

export function translateWithFallback(
  t: (key: string, fallback?: string) => string,
  locale: string,
  key: string,
  dictKey: string,
): string {
  const translated = t(key)
  if (translated && translated !== key) {
    return translated
  }
  const lang: 'en' | 'ar' = locale === 'ar' ? 'ar' : 'en'
  const dict = getTwoFactorMessages(lang)
  return dict[dictKey] || key
}

/**
 * Reusable clipboard feedback hook shared across 2FA setup & account security blocks.
 */
export function useTwoFactorCopyFeedback(durationMs = 2000) {
  const [copiedKey, setCopiedKey] = useState(false)
  const [copiedCodes, setCopiedCodes] = useState(false)
  const [downloadedCodes, setDownloadedCodes] = useState(false)
  const timersRef = useRef<{
    key?: ReturnType<typeof setTimeout>
    codes?: ReturnType<typeof setTimeout>
    download?: ReturnType<typeof setTimeout>
  }>({})

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      if (timers.key) clearTimeout(timers.key)
      if (timers.codes) clearTimeout(timers.codes)
      if (timers.download) clearTimeout(timers.download)
    }
  }, [])

  const handleCopy = useCallback(
    async (value: string, type: 'key' | 'codes') => {
      try {
        await navigator.clipboard.writeText(value)
        if (type === 'key') {
          setCopiedKey(true)
          if (timersRef.current.key) clearTimeout(timersRef.current.key)
          timersRef.current.key = setTimeout(() => setCopiedKey(false), durationMs)
        } else {
          setCopiedCodes(true)
          if (timersRef.current.codes) clearTimeout(timersRef.current.codes)
          timersRef.current.codes = setTimeout(() => setCopiedCodes(false), durationMs)
        }
      } catch {
        // Clipboard unavailable in SSR or restricted browser contexts
      }
    },
    [durationMs],
  )

  const handleDownloadCodes = useCallback(
    (codes: string[], filename?: string) => {
      if (downloadTwoFactorBackupCodes(codes, filename)) {
        setDownloadedCodes(true)
        if (timersRef.current.download) clearTimeout(timersRef.current.download)
        timersRef.current.download = setTimeout(() => setDownloadedCodes(false), durationMs)
      }
    },
    [durationMs],
  )

  return { copiedKey, copiedCodes, downloadedCodes, handleCopy, handleDownloadCodes }
}

export const TwoFactorFeedbackAlert: React.FC<{
  type: 'error' | 'success' | 'info' | 'warning'
  message: string
}> = ({ type, message }) => {
  const { palette } = useTheme()

  const toneClass =
    type === 'error'
      ? 'border-destructive/40 bg-destructive/10 text-destructive'
      : type === 'success'
        ? 'border-primary/40 bg-primary/10 text-primary'
        : type === 'warning'
          ? 'border-accent/40 bg-accent/10 text-foreground'
          : 'border-border bg-muted/60 text-muted-foreground'

  return (
    <Alert
      role={type === 'error' ? 'alert' : 'status'}
      className={toneClass}
      style={
        type === 'warning' && palette?.accent
          ? { borderColor: palette.accent }
          : undefined
      }
    >
      <AlertDescription className="text-sm text-inherit">{message}</AlertDescription>
    </Alert>
  )
}

export const TwoFactorStatusBadges: React.FC<{
  enabled: boolean
  required: boolean
  enabledLabel: string
  disabledLabel: string
  requiredLabel: string
}> = ({ enabled, required, enabledLabel, disabledLabel, requiredLabel }) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        variant={enabled ? 'default' : 'secondary'}
        className={
          enabled
            ? 'border border-primary/30 bg-primary/15 text-primary hover:bg-primary/20'
            : 'border border-border bg-muted text-muted-foreground'
        }
      >
        {enabled ? enabledLabel : disabledLabel}
      </Badge>
      {required ? (
        <Badge
          variant="outline"
          className="border-accent/50 bg-accent/15 text-foreground"
        >
          {requiredLabel}
        </Badge>
      ) : null}
    </div>
  )
}

export const TwoFactorPasswordPrompt: React.FC<{
  dir: 'ltr' | 'rtl'
  busy: boolean
  hintText: string
  passwordLabel: string
  passwordPlaceholder: string
  submitLabel: string
  cancelLabel: string
  password: string
  onPasswordChange: (val: string) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
  inputId?: string
}> = ({
  dir,
  busy,
  hintText,
  passwordLabel,
  passwordPlaceholder,
  submitLabel,
  cancelLabel,
  password,
  onPasswordChange,
  onSubmit,
  onCancel,
  inputId = 'twoFactorConfirmPassword',
}) => {
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-xl border border-border bg-muted/40 p-4 sm:p-5"
    >
      <AsaasFieldDescription>{hintText}</AsaasFieldDescription>
      <AsaasField>
        <AsaasFieldLabel htmlFor={inputId}>{passwordLabel}</AsaasFieldLabel>
        <AsaasInput
          id={inputId}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          placeholder={passwordPlaceholder}
          disabled={busy}
          required
        />
      </AsaasField>
      <div className="flex flex-wrap items-center gap-2.5">
        <AsaasButton
          type="submit"
          variant="primary"
          size="small"
          dir={rtl}
          loading={busy}
          disabled={busy || !password}
          label={submitLabel}
        />
        <AsaasButton
          type="button"
          variant="outline"
          size="small"
          dir={rtl}
          disabled={busy}
          onClick={onCancel}
          label={cancelLabel}
        />
      </div>
    </form>
  )
}

export const TwoFactorQrEnrollmentBox: React.FC<{
  dir: 'ltr' | 'rtl'
  totpURI: string
  secretKey: string
  totpCode: string
  busy: boolean
  copiedKey: boolean
  step1Label: string
  manualKeyLabel: string
  copySecretLabel: string
  copiedLabel: string
  step2Label: string
  codeLabel: string
  codePlaceholder: string
  confirmLabel: string
  verifyingLabel: string
  cancelLabel?: string
  onCodeChange: (nextCode: string) => void
  onCopySecret: () => void
  onSubmit: (e: React.FormEvent) => void
  onCancel?: () => void
  inputId?: string
}> = ({
  dir,
  totpURI,
  secretKey,
  totpCode,
  busy,
  copiedKey,
  step1Label,
  manualKeyLabel,
  copySecretLabel,
  copiedLabel,
  step2Label,
  codeLabel,
  codePlaceholder,
  confirmLabel,
  verifyingLabel,
  cancelLabel,
  onCodeChange,
  onCopySecret,
  onSubmit,
  onCancel,
  inputId = 'totpEnrollmentCode',
}) => {
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <p className="text-sm font-medium text-foreground">{step1Label}</p>

      <div className="flex justify-center">
        {/* Quiet zone requires dark QR modules over bright white surface even in dark mode */}
        <div className="rounded-xl border border-border bg-white p-4 shadow-xs">
          <QRCodeSVG value={totpURI} size={184} />
        </div>
      </div>

      {secretKey ? (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">{manualKeyLabel}</p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              dir="ltr"
              className="flex-1 rounded-lg border border-border bg-muted px-3 py-1.5 font-mono text-xs text-foreground break-all text-left"
            >
              {secretKey}
            </code>
            <AsaasButton
              type="button"
              variant="outline"
              size="small"
              dir={rtl}
              icon={copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              onClick={onCopySecret}
              label={copiedKey ? copiedLabel : copySecretLabel}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-3 border-t border-border pt-4">
        <p className="text-sm font-medium text-foreground">{step2Label}</p>
        <AsaasField>
          <AsaasFieldLabel htmlFor={inputId}>{codeLabel}</AsaasFieldLabel>
          <AsaasInput
            id={inputId}
            type="text"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={totpCode}
            onChange={(e) => onCodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder={codePlaceholder}
            disabled={busy}
            className="max-w-[220px] text-center font-mono text-lg tracking-[0.25em]"
            required
          />
        </AsaasField>
        <div className="flex flex-wrap items-center gap-2.5">
          <AsaasButton
            type="submit"
            variant="primary"
            size="medium"
            dir={rtl}
            loading={busy}
            disabled={busy || totpCode.length < 6}
            label={busy ? verifyingLabel : confirmLabel}
          />
          {onCancel && cancelLabel ? (
            <AsaasButton
              type="button"
              variant="outline"
              size="medium"
              dir={rtl}
              disabled={busy}
              onClick={onCancel}
              label={cancelLabel}
            />
          ) : null}
        </div>
      </div>
    </form>
  )
}

export const TwoFactorBackupCodesCard: React.FC<{
  dir: 'ltr' | 'rtl'
  codes: string[]
  title: string
  warning?: string
  copyAllLabel: string
  copiedLabel: string
  copiedCodes: boolean
  onCopyCodes: () => void
  downloadLabel?: string
  downloadedLabel?: string
  downloadedCodes?: boolean
  onDownloadCodes?: () => void
}> = ({
  dir,
  codes,
  title,
  warning,
  copyAllLabel,
  copiedLabel,
  copiedCodes,
  onCopyCodes,
  downloadLabel,
  downloadedLabel,
  downloadedCodes = false,
  onDownloadCodes,
}) => {
  const { palette } = useTheme()
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'
  const fallbackLabels = getTwoFactorMessages(rtl === 'rtl' ? 'ar' : 'en')
  const resolvedDownloadLabel = downloadLabel || fallbackLabels.downloadBackupCodes || 'Download (.txt)'
  const resolvedDownloadedLabel = downloadedLabel || fallbackLabels.downloaded || 'Downloaded'

  if (!codes.length) return null

  return (
    <div
      className="space-y-3 rounded-xl border border-accent/40 bg-accent/10 p-4 sm:p-5 text-foreground"
      style={palette?.accent ? { borderColor: palette.accent } : undefined}
    >
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {warning ? <p className="text-xs sm:text-sm text-muted-foreground">{warning}</p> : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
        {codes.map((code) => (
          <code
            key={code}
            dir="ltr"
            className="rounded-md border border-border bg-background px-2.5 py-1.5 text-center font-mono text-xs text-foreground"
          >
            {code}
          </code>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <AsaasButton
          type="button"
          variant="outline"
          size="small"
          dir={rtl}
          icon={copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          onClick={onCopyCodes}
          label={copiedCodes ? copiedLabel : copyAllLabel}
        />
        <AsaasButton
          type="button"
          variant="outline"
          size="small"
          dir={rtl}
          icon={
            downloadedCodes ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )
          }
          onClick={
            onDownloadCodes ? onDownloadCodes : () => void downloadTwoFactorBackupCodes(codes)
          }
          label={downloadedCodes ? resolvedDownloadedLabel : resolvedDownloadLabel}
        />
      </div>
    </div>
  )
}
