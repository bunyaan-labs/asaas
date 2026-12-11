'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useAuth, useConfig, useDocumentInfo, useField, useTranslation } from '@payloadcms/ui'
import {
  adminDisableUserTwoFactor,
  fetchTwoFactorPolicyStatus,
  getTwoFactorMessages,
  isSafeInternalRedirectPath,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '../twoFactorClientHelpers'
import { TwoFactorSelfService } from './TwoFactorSelfService.client'

export interface TwoFactorUserFieldClientProps {
  initialStatus?: ClientTwoFactorPolicyStatus | null
  initialTargetUserId?: string | null
  initialIsSelf?: boolean
  initialViewerIsAdmin?: boolean
  initialRedirectTo?: string | null
}

export const TwoFactorUserFieldClient: React.FC<TwoFactorUserFieldClientProps> = ({
  initialStatus = null,
  initialTargetUserId = null,
  initialIsSelf,
  initialViewerIsAdmin = false,
  initialRedirectTo = null,
}) => {
  const { user: currentUser } = useAuth()
  const { id: documentId } = useDocumentInfo()
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const twoFactorEnabledField = useField<boolean>({ path: 'twoFactorEnabled' })

  const lang: 'en' | 'ar' = i18n?.language === 'ar' ? 'ar' : 'en'
  const isRtl = lang === 'ar'
  const t = getTwoFactorMessages(lang)
  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = (config?.routes?.admin || '/admin').replace(/\/+$/, '') || '/admin'

  const effectiveTargetId =
    documentId !== undefined && documentId !== null && String(documentId).trim() !== ''
      ? String(documentId)
      : initialTargetUserId

  const effectiveIsSelf =
    typeof initialIsSelf === 'boolean'
      ? initialIsSelf
      : Boolean(
          currentUser?.id &&
            (!effectiveTargetId || String(currentUser.id) === String(effectiveTargetId)),
        )

  const viewerIsAdmin =
    initialViewerIsAdmin ||
    (currentUser as any)?.role === 'admin' ||
    (Array.isArray((currentUser as any)?.roles) && (currentUser as any).roles.includes('admin'))

  const [status, setStatus] = useState<ClientTwoFactorPolicyStatus | null>(initialStatus)
  const [wasForcedOnboarding, setWasForcedOnboarding] = useState(
    Boolean(initialStatus?.needsSetup),
  )
  const [clientRedirectTo, setClientRedirectTo] = useState<string | null>(initialRedirectTo)
  const [loading, setLoading] = useState(!initialStatus && Boolean(effectiveTargetId))
  const [disabling, setDisabling] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )
  const setTwoFactorFieldValueRef = useRef(twoFactorEnabledField?.setValue)
  setTwoFactorFieldValueRef.current = twoFactorEnabledField?.setValue

  useEffect(() => {
    if (status?.needsSetup) {
      setWasForcedOnboarding(true)
    }
  }, [status?.needsSetup])

  useEffect(() => {
    if (initialRedirectTo || typeof window === 'undefined') return
    const rawRedirect = new URLSearchParams(window.location.search).get('redirect')
    if (rawRedirect && rawRedirect.startsWith(adminRoute)) {
      const safe = isSafeInternalRedirectPath(rawRedirect, adminRoute)
      if (safe) setClientRedirectTo(safe)
    }
  }, [adminRoute, initialRedirectTo])

  useEffect(() => {
    if (!effectiveTargetId) {
      setLoading(false)
      return
    }
    let cancelled = false
    const syncFieldStatus = () => {
      void fetchTwoFactorPolicyStatus(apiRoute, effectiveIsSelf ? undefined : effectiveTargetId)
        .then((res) => {
          if (!cancelled && res) {
            setStatus(res)
            setTwoFactorFieldValueRef.current?.(Boolean(res.twoFactorEnabled))
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    syncFieldStatus()

    const unsubscribe = subscribeTwoFactorStateChange((detail) => {
      if (detail?.userId && String(detail.userId) !== String(effectiveTargetId)) {
        return
      }
      syncFieldStatus()
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [apiRoute, effectiveIsSelf, effectiveTargetId])

  if (!effectiveTargetId) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--style-radius-m, 8px)',
          border: '1px solid var(--theme-border-color, #cbd5e1)',
          background: 'var(--theme-elevation-50, #f8fafc)',
          fontSize: '0.825rem',
          color: 'var(--theme-elevation-600, #64748b)',
        }}
      >
        {isRtl
          ? 'احفظ المستخدم أولاً لإدارة المصادقة الثنائية.'
          : 'Save this user first to manage two-factor authentication.'}
      </div>
    )
  }

  if (effectiveIsSelf) {
    const needsSetupNow = Boolean(status?.needsSetup)
    const showOnboardingContext = needsSetupNow || wasForcedOnboarding
    const effectiveRedirect = showOnboardingContext ? clientRedirectTo || adminRoute : null

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
      >
        {needsSetupNow ? (
          <div
            role="alert"
            style={{
              padding: '0.85rem 1rem',
              borderRadius: 'var(--style-radius-m, 8px)',
              border: '1px solid var(--theme-warning-300, #fcd34d)',
              background: 'var(--theme-warning-50, #fffbeb)',
              color: 'var(--theme-warning-900, #78350f)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
            }}
          >
            <span
              style={{
                alignSelf: 'flex-start',
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.15rem 0.55rem',
                borderRadius: '999px',
                background: 'var(--theme-warning-200, #fde68a)',
                color: 'var(--theme-warning-900, #78350f)',
              }}
            >
              {t.requiredSetupBadge}
            </span>
            <p style={{ margin: 0, fontSize: '0.825rem', lineHeight: 1.45 }}>
              {t.adminOnboardingSubtitle}
            </p>
          </div>
        ) : null}

        <TwoFactorSelfService
          initialStatus={status}
          locale={lang}
          compact={!needsSetupNow}
          autoStartSetup={needsSetupNow}
          redirectTo={effectiveRedirect}
          showSignOut={needsSetupNow}
          onStatusChange={(nextEnabled) => {
            twoFactorEnabledField?.setValue?.(nextEnabled)
          }}
        />
      </div>
    )
  }

  if (loading && !status) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--style-radius-m, 8px)',
          border: '1px solid var(--theme-border-color, #cbd5e1)',
          background: 'var(--theme-elevation-50, #f8fafc)',
          fontSize: '0.825rem',
        }}
      >
        {isRtl ? 'جارٍ تحميل حالة المصادقة الثنائية...' : 'Loading two-factor status...'}
      </div>
    )
  }

  const handleAdminDisable = async () => {
    if (!effectiveTargetId) return
    setDisabling(true)
    setFeedback(null)

    const result = await adminDisableUserTwoFactor(effectiveTargetId, apiRoute)
    if (!result.ok) {
      setFeedback({
        type: 'error',
        message: result.error || t.loadError,
      })
      setDisabling(false)
      return
    }

    if (result.policy) {
      setStatus(result.policy)
    } else {
      setStatus((prev) => (prev ? { ...prev, twoFactorEnabled: false } : prev))
    }
    twoFactorEnabledField?.setValue?.(false)
    setFeedback({
      type: 'success',
      message: isRtl
        ? 'تم تعطيل وإعادة ضبط المصادقة الثنائية لهذا المستخدم بنجاح.'
        : 'User authenticator 2FA has been disabled and reset.',
    })
    setDisabling(false)
  }

  const enabled = Boolean(status?.twoFactorEnabled)
  const reasonLabels: Record<string, string> = {
    staff_policy: isRtl
      ? 'سياسة الوصول للوحة التحكم'
      : 'Admin Panel / Staff policy',
    user_policy: isRtl ? 'سياسة المصادقة للأعضاء' : 'Members two-factor policy',
    multisites_hub_sso: isRtl
      ? 'تسجيل دخول موحّد من المنصة الرئيسية'
      : 'Hub Super-Admin SSO',
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        padding: '1rem',
        borderRadius: 'var(--style-radius-m, 8px)',
        border: '1px solid var(--theme-border-color, #cbd5e1)',
        background: 'var(--theme-elevation-50, #ffffff)',
        fontSize: '0.85rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <strong>{t.title}</strong>
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '0.2rem 0.55rem',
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
      </div>

      {status ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.8rem' }}>
          <div>
            <strong>{isRtl ? 'مسموح للمستخدم:' : 'Allowed for user:'}</strong>{' '}
            {status.allowedForUser ? (isRtl ? 'نعم' : 'Yes') : isRtl ? 'لا' : 'No'}
          </div>
          <div>
            <strong>{isRtl ? 'إلزامي:' : 'Required:'}</strong>{' '}
            {status.requiredForUser ? (isRtl ? 'نعم' : 'Yes') : isRtl ? 'لا' : 'No'}
          </div>
          {status.reason ? (
            <div>
              <strong>{isRtl ? 'المصدر:' : 'Policy source:'}</strong>{' '}
              {reasonLabels[status.reason] || status.reason}
            </div>
          ) : null}
        </div>
      ) : null}

      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          style={{
            padding: '0.55rem 0.7rem',
            borderRadius: '5px',
            fontSize: '0.8rem',
            background:
              feedback.type === 'error'
                ? 'var(--theme-error-50, #fef2f2)'
                : 'var(--theme-success-50, #f0fdf4)',
            color:
              feedback.type === 'error'
                ? 'var(--theme-error-700, #b91c1c)'
                : 'var(--theme-success-700, #15803d)',
            border: `1px solid ${
              feedback.type === 'error'
                ? 'var(--theme-error-300, #fca5a5)'
                : 'var(--theme-success-300, #86efac)'
            }`,
          }}
        >
          {feedback.message}
        </div>
      ) : null}

      {viewerIsAdmin ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <button
            type="button"
            disabled={disabling || !enabled}
            onClick={() => void handleAdminDisable()}
            className="btn btn--style-secondary btn--size-small"
            style={{
              borderColor: enabled ? 'var(--theme-error-400, #f87171)' : undefined,
              color: enabled ? 'var(--theme-error-600, #dc2626)' : undefined,
            }}
          >
            {disabling
              ? t.disabling
              : isRtl
                ? 'تعطيل / إعادة ضبط المصادقة للمستخدم'
                : 'Disable / Reset User 2FA'}
          </button>
          <span style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-600, #64748b)' }}>
            {isRtl
              ? 'يزيل ارتباط تطبيق المصادقة ورموز الاسترداد الحالية لهذا الحساب.'
              : 'Removes the active authenticator enrollment and backup codes for this account.'}
          </span>
        </div>
      ) : null}
    </div>
  )
}
