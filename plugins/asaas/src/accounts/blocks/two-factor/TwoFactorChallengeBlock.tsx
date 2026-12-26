'use client'

import React, { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { KeyRound, ShieldCheck } from 'lucide-react'
import {
  AsaasButton,
  AsaasField,
  AsaasFieldLabel,
  AsaasInput,
  CardContent,
  Checkbox,
} from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'
import {
  EditableImage,
  EditableText,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'
import {
  confirmTwoFactorBackupCode,
  confirmTwoFactorTotp,
  isSafeInternalRedirectPath,
} from '../../../auth/twoFactorClientHelpers'
import {
  TwoFactorFeedbackAlert,
  translateWithFallback,
} from '../../components/auth/TwoFactorBlockParts'

export interface TwoFactorChallengeBlockProps {
  id?: string | null
  blockId?: string
  blockType?: 'two-factor'
  pageId?: string
  locale?: string
  title?: string | null
  subtitle?: string | null
  verifyButtonLabel?: string | null
  variant?: 'centered' | 'split' | null
  backgroundImage?: any
  redirectTo?: string | null
}

export const TwoFactorChallengeBlock: React.FC<TwoFactorChallengeBlockProps> = (props) => {
  const {
    title,
    subtitle,
    verifyButtonLabel,
    variant = 'centered',
    backgroundImage,
    pageId = '',
    blockId: rawBlockId,
    id,
    locale: localeProp,
    redirectTo,
  } = props

  const blockId = rawBlockId || id || ''
  const { t, dir, locale } = useLocale()
  const activeLocale = (localeProp || locale || 'en') as 'en' | 'ar'
  const rtl = dir === 'rtl' ? 'rtl' : 'ltr'
  const { themeMode, palette } = useTheme()
  const pageUrls = useOptionalPageUrls()
  const defaultRedirect = useRedirectAfterLogin()
  const searchParams = useSearchParams()
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const queryRedirect = redirectTo ?? searchParams?.get('redirect') ?? null
  const safeRedirect = isSafeInternalRedirectPath(
    queryRedirect,
    pageUrls?.account || defaultRedirect || '/my-account',
  )
  const loginHref = safeRedirect.startsWith('/admin')
    ? '/admin/login'
    : pageUrls?.signIn || '/login'

  const [mode, setMode] = useState<'totp' | 'backup'>('totp')
  const [code, setCode] = useState('')
  const [trustDevice, setTrustDevice] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resolvedTitle =
    title || translateWithFallback(t, activeLocale, 'twoFactor.title', 'title')
  const resolvedSubtitle =
    subtitle || translateWithFallback(t, activeLocale, 'twoFactor.subtitle', 'subtitle')
  const resolvedVerifyLabel =
    verifyButtonLabel ||
    translateWithFallback(t, activeLocale, 'twoFactor.verifyButton', 'verifyButton')

  const isSplit = variant === 'split'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim()
    if (!trimmed) return

    setSubmitting(true)
    setError(null)

    const result =
      mode === 'totp'
        ? await confirmTwoFactorTotp({ code: trimmed, trustDevice })
        : await confirmTwoFactorBackupCode({ code: trimmed, trustDevice })

    if (!result.ok) {
      setError(
        result.errorMessage ||
          translateWithFallback(t, activeLocale, 'twoFactor.invalidCodeError', 'invalidCodeError'),
      )
      setSubmitting(false)
      return
    }

    let destination = safeRedirect
    try {
      const statusRes = await fetch('/api/two-factor-status', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (statusRes.ok) {
        const status = await statusRes.json()
        const dynamicSetupPath =
          typeof status?.setupPath === 'string' && status.setupPath.startsWith('/')
            ? status.setupPath
            : pageUrls?.twoFactorSetup || '/two-factor/setup'

        if (status?.needsSetup) {
          destination = `${dynamicSetupPath}?redirect=${encodeURIComponent(safeRedirect)}`
        } else if (!queryRedirect && status?.isStaff) {
          destination = '/admin'
        }
      }
    } catch {
      // Fall back cleanly to resolved destination
    }

    if (typeof window !== 'undefined') {
      window.location.href = destination
    }
  }

  const formContent = (
    <div className="w-full space-y-6">
      <div className="flex flex-col items-center text-center gap-2.5">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"
          style={palette?.primary ? { color: palette.primary } : undefined}
        >
          {mode === 'totp' ? <ShieldCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
        </div>

        {(title || editModeActive) && (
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
        )}

        {(subtitle || editModeActive) && (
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
        )}
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <AsaasField data-invalid={!!error}>
          <AsaasFieldLabel htmlFor="twoFactorChallengeCode">
            {mode === 'totp'
              ? translateWithFallback(t, activeLocale, 'twoFactor.totpCodeLabel', 'totpCodeLabel')
              : translateWithFallback(
                  t,
                  activeLocale,
                  'twoFactor.backupCodeLabel',
                  'backupCodeLabel',
                )}
          </AsaasFieldLabel>
          <AsaasInput
            id="twoFactorChallengeCode"
            type="text"
            dir="ltr"
            inputMode={mode === 'totp' ? 'numeric' : 'text'}
            autoComplete="one-time-code"
            aria-invalid={!!error}
            maxLength={mode === 'totp' ? 6 : 32}
            value={code}
            onChange={(e) =>
              setCode(
                mode === 'totp' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value,
              )
            }
            placeholder={
              mode === 'totp'
                ? translateWithFallback(
                    t,
                    activeLocale,
                    'twoFactor.totpCodePlaceholder',
                    'totpCodePlaceholder',
                  )
                : translateWithFallback(
                    t,
                    activeLocale,
                    'twoFactor.backupCodePlaceholder',
                    'backupCodePlaceholder',
                  )
            }
            disabled={submitting}
            className={
              mode === 'totp'
                ? 'h-11 text-center font-mono text-lg tracking-[0.25em]'
                : 'h-10 font-mono'
            }
            required
          />
        </AsaasField>

        <label className="flex items-center gap-2.5 text-sm text-muted-foreground cursor-pointer select-none">
          <Checkbox
            checked={trustDevice}
            onCheckedChange={(checked) => setTrustDevice(Boolean(checked))}
            disabled={submitting}
          />
          <span>
            {translateWithFallback(t, activeLocale, 'twoFactor.trustDevice', 'trustDevice')}
          </span>
        </label>

        {/* Reserved feedback slot prevents height jumps when invalid code alerts appear */}
        <div
          data-slot="two-factor-feedback-slot"
          className="flex min-h-[2.75rem] items-center"
          aria-live="polite"
        >
          {error ? <TwoFactorFeedbackAlert type="error" message={error} /> : null}
        </div>

        <AsaasButton
          type="submit"
          variant="primary"
          size="large"
          dir={rtl}
          className="w-full"
          loading={submitting}
          disabled={submitting || (mode === 'totp' ? code.length < 6 : !code.trim())}
          label={
            submitting
              ? translateWithFallback(t, activeLocale, 'twoFactor.verifying', 'verifying')
              : resolvedVerifyLabel
          }
        />

        {canEdit && editModeActive && pageId && blockId ? (
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span>{activeLocale === 'ar' ? 'نص الزر:' : 'Button label:'}</span>
            <EditableText
              value={verifyButtonLabel ?? ''}
              pageId={pageId}
              blockId={blockId}
              field="verifyButtonLabel"
              locale={activeLocale}
              placeholder={resolvedVerifyLabel}
            />
          </div>
        ) : null}
      </form>

      <div className="flex flex-col items-center gap-2 pt-1 text-sm">
        <AsaasButton
          type="button"
          variant="link"
          size="small"
          dir={rtl}
          onClick={() => {
            setMode((prev) => (prev === 'totp' ? 'backup' : 'totp'))
            setCode('')
            setError(null)
          }}
          label={
            mode === 'totp'
              ? translateWithFallback(t, activeLocale, 'twoFactor.useBackupCode', 'useBackupCode')
              : translateWithFallback(
                  t,
                  activeLocale,
                  'twoFactor.useAuthenticatorCode',
                  'useAuthenticatorCode',
                )
          }
        />

        <AsaasButton
          href={loginHref}
          variant="ghost"
          size="small"
          dir={rtl}
          label={translateWithFallback(t, activeLocale, 'twoFactor.backToLogin', 'backToLogin')}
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
      {isSplit ? (
        <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg md:grid-cols-2">
          <div
            data-slot="two-factor-media-panel"
            className="relative h-56 w-full overflow-hidden bg-muted sm:h-64 md:h-full md:min-h-[540px]"
          >
            <div className="absolute inset-0 h-full w-full">
              <EditableImage
                value={backgroundImage}
                pageId={pageId}
                blockId={blockId}
                field="backgroundImage"
                locale={activeLocale}
                className="h-full w-full object-cover"
                alt="Two-factor authentication"
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 md:bg-gradient-to-r md:from-transparent md:to-black/10"
            />
          </div>
          <CardContent className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="mx-auto w-full max-w-md">{formContent}</div>
          </CardContent>
        </div>
      ) : (
        <div className="w-full max-w-md rounded-3xl border border-border/80 bg-card text-card-foreground shadow-lg">
          <CardContent className="p-6 sm:p-8">{formContent}</CardContent>
        </div>
      )}
    </div>
  )
}

export default TwoFactorChallengeBlock
