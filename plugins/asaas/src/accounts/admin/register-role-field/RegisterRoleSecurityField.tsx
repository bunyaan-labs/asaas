'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useConfig, useField, useTranslation } from '@payloadcms/ui'

interface RoleMetaItem {
  value: string
  label: string | Record<string, string>
  adminAccess: boolean
  isDefaultRegistrationRole?: boolean
}

interface RoleMetadataResponse {
  roles: RoleMetaItem[]
  defaultRegistrationRole: string
  adminAccessRoles: string[]
}

let cachedRoleMetadata: RoleMetadataResponse | null = null

export interface RegisterRoleSecurityFieldProps {
  path?: string
}

const MESSAGES = {
  en: {
    defaultNotice: 'New registrations through this block use the global default role',
    frontendOnlyTitle: 'Frontend-only role',
    frontendOnlyDesc:
      'Users registering through this block cannot sign in to the Admin Panel (/admin).',
    adminWarningTitle: 'Security Warning: Admin Panel Role Selected',
    adminWarningDesc:
      'Anyone registering through this public Register block will receive this role and gain access to the Admin Panel (/admin). Confirm with your administrator password before saving.',
    confirmedBadge: 'Admin Panel role assignment confirmed for saving.',
    passwordLabel: 'Confirm with your Admin Password',
    passwordPlaceholder: 'Enter your current password',
    confirmButton: 'Confirm Role Assignment',
    confirmingButton: 'Verifying...',
    reconfirmButton: 'Re-confirm Password',
    missingPasswordError: 'Please enter your current administrator password.',
    genericError: 'Password confirmation failed. Please check your password and try again.',
    confirmSuccess: 'Admin role assignment confirmed. You can now save or publish this page.',
  },
  ar: {
    defaultNotice: 'التسجيلات الجديدة عبر هذا القسم تستخدم الدور الافتراضي للنظام',
    frontendOnlyTitle: 'دور للواجهة الأمامية فقط',
    frontendOnlyDesc:
      'المستخدمون المسجلون عبر هذا القسم لن يتمكنوا من تسجيل الدخول إلى لوحة التحكم (/admin).',
    adminWarningTitle: 'تحذير أمني: تم اختيار دور بصلاحية لوحة التحكم',
    adminWarningDesc:
      'أي زائر يسجل عبر نموذج التسجيل العام هذا سيحصل على هذا الدور ويمكنه الدخول إلى لوحة التحكم (/admin). يرجى التأكيد بكلمة مرور المدير قبل الحفظ.',
    confirmedBadge: 'تم تأكيد تعيين دور لوحة التحكم وجاهز للحفظ.',
    passwordLabel: 'تأكيد بكلمة مرور المدير الخاصة بك',
    passwordPlaceholder: 'أدخل كلمة المرور الحالية',
    confirmButton: 'تأكيد تعيين الدور',
    confirmingButton: 'جارٍ التحقق...',
    reconfirmButton: 'إعادة التأكيد',
    missingPasswordError: 'يرجى إدخال كلمة مرور المدير الحالية.',
    genericError: 'فشل تأكيد كلمة المرور. يرجى التحقق والمحاولة مرة أخرى.',
    confirmSuccess: 'تم تأكيد تعيين الدور بنجاح. يمكنك الآن حفظ أو نشر الصفحة.',
  },
}

export const RegisterRoleSecurityField: React.FC<RegisterRoleSecurityFieldProps> = ({ path }) => {
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const lang = i18n?.language === 'ar' ? 'ar' : 'en'
  const t = MESSAGES[lang]
  const isRtl = lang === 'ar'
  const apiRoute = config?.routes?.api || '/api'

  const prefix =
    typeof path === 'string' && path.includes('.')
      ? `${path.slice(0, path.lastIndexOf('.'))}.`
      : ''

  const assignedRoleField = useField<string>({ path: `${prefix}assignedRole` })
  const confirmedField = useField<boolean>({ path: `${prefix}assignedRoleConfirmed` })
  const tokenField = useField<string>({ path: `${prefix}assignedRoleConfirmationToken` })

  const assignedRole =
    typeof assignedRoleField?.value === 'string' ? assignedRoleField.value.trim() : ''
  const isConfirmed = Boolean(confirmedField?.value) || Boolean(tokenField?.value)

  const [metadata, setMetadata] = useState<RoleMetadataResponse | null>(cachedRoleMetadata)
  const [password, setPassword] = useState('')
  const [showReconfirm, setShowReconfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )

  const prevRoleRef = useRef<string>(assignedRole)
  const setConfirmedRef = useRef(confirmedField?.setValue)
  const setTokenRef = useRef(tokenField?.setValue)
  setConfirmedRef.current = confirmedField?.setValue
  setTokenRef.current = tokenField?.setValue

  useEffect(() => {
    let cancelled = false
    if (cachedRoleMetadata) {
      setMetadata(cachedRoleMetadata)
    }

    fetch(`${apiRoute}/auth-roles/metadata`, {
      method: 'GET',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) return null
        return (await res.json()) as RoleMetadataResponse
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.roles)) {
          cachedRoleMetadata = data
          setMetadata(data)
        }
      })
      .catch(() => null)

    return () => {
      cancelled = true
    }
  }, [apiRoute])

  useEffect(() => {
    if (prevRoleRef.current !== assignedRole) {
      prevRoleRef.current = assignedRole
      setConfirmedRef.current?.(false)
      setTokenRef.current?.('')
      setPassword('')
      setFeedback(null)
      setShowReconfirm(false)
    }
  }, [assignedRole])

  const selectedMeta = assignedRole
    ? metadata?.roles?.find((r) => r.value.toLowerCase() === assignedRole.toLowerCase())
    : undefined

  const defaultRoleName = metadata?.defaultRegistrationRole || 'member'
  const isAdminAccessRole = Boolean(
    selectedMeta?.adminAccess ??
      (assignedRole &&
        ['admin', 'editor'].includes(assignedRole.toLowerCase())),
  )

  const handleConfirm = async () => {
    if (!assignedRole) return
    if (!password) {
      setFeedback({ type: 'error', message: t.missingPasswordError })
      return
    }

    setSubmitting(true)
    setFeedback(null)

    try {
      const res = await fetch(`${apiRoute}/auth-roles/confirm-admin-assignment`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: assignedRole,
          password,
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success || !data?.token) {
        setFeedback({
          type: 'error',
          message: data?.error || t.genericError,
        })
        setSubmitting(false)
        return
      }

      setTokenRef.current?.(data.token)
      setConfirmedRef.current?.(true)
      setPassword('')
      setShowReconfirm(false)
      setFeedback({
        type: 'success',
        message: t.confirmSuccess,
      })
    } catch {
      setFeedback({
        type: 'error',
        message: t.genericError,
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (!assignedRole) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          marginTop: '0.5rem',
          padding: '0.75rem 1rem',
          borderRadius: '6px',
          border: '1px solid var(--theme-elevation-150)',
          background: 'var(--theme-elevation-50)',
          fontSize: '0.85rem',
          color: 'var(--theme-elevation-700)',
        }}
      >
        {t.defaultNotice}: <strong>{defaultRoleName}</strong>
      </div>
    )
  }

  if (!isAdminAccessRole) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        style={{
          marginTop: '0.5rem',
          padding: '0.75rem 1rem',
          borderRadius: '6px',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          background: 'rgba(16, 185, 129, 0.08)',
          fontSize: '0.85rem',
          color: 'var(--theme-elevation-800)',
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>
          {t.frontendOnlyTitle} ({assignedRole})
        </div>
        <div>{t.frontendOnlyDesc}</div>
      </div>
    )
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        marginTop: '0.65rem',
        padding: '1rem',
        borderRadius: '8px',
        border: '1px solid rgba(245, 158, 11, 0.6)',
        background: 'rgba(245, 158, 11, 0.1)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
          color: 'var(--theme-warning-700, #92400e)',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
          ⚠ {t.adminWarningTitle} ({assignedRole})
        </div>
        <div style={{ fontSize: '0.84rem', lineHeight: 1.45 }}>{t.adminWarningDesc}</div>
      </div>

      {isConfirmed && !showReconfirm ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            padding: '0.6rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            background: 'rgba(16, 185, 129, 0.12)',
            color: 'var(--theme-success-700, #065f46)',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          <span>✓ {t.confirmedBadge}</span>
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            onClick={() => setShowReconfirm(true)}
          >
            {t.reconfirmButton}
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            padding: '0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-200)',
            background: 'var(--theme-elevation-0, #fff)',
          }}
        >
          <label
            htmlFor={`register-role-confirm-${prefix || 'root'}`}
            style={{ fontSize: '0.84rem', fontWeight: 600 }}
          >
            {t.passwordLabel}
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              id={`register-role-confirm-${prefix || 'root'}`}
              type="password"
              autoComplete="current-password"
              value={password}
              disabled={submitting}
              placeholder={t.passwordPlaceholder}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  e.stopPropagation()
                  void handleConfirm()
                }
              }}
              style={{
                flex: '1 1 220px',
                minWidth: 0,
                padding: '0.5rem 0.75rem',
                borderRadius: '4px',
                border: '1px solid var(--theme-elevation-250)',
                background: 'var(--theme-input-bg, #fff)',
                fontSize: '0.88rem',
              }}
            />
            <button
              type="button"
              disabled={submitting || !password}
              onClick={() => void handleConfirm()}
              className="btn btn--style-primary btn--size-small"
            >
              {submitting ? t.confirmingButton : t.confirmButton}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          style={{
            fontSize: '0.83rem',
            padding: '0.55rem 0.75rem',
            borderRadius: '6px',
            background:
              feedback.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
            color:
              feedback.type === 'error'
                ? 'var(--theme-error-600, #dc2626)'
                : 'var(--theme-success-700, #065f46)',
          }}
        >
          {feedback.message}
        </div>
      )}
    </div>
  )
}

export default RegisterRoleSecurityField
