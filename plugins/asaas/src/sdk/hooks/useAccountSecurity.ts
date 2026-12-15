'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../essentials/providers/Locale.provider'
import {
  confirmTwoFactorBackupCode,
  confirmTwoFactorTotp,
  downloadTwoFactorBackupCodes,
  fetchTwoFactorPolicyStatus,
  formatTwoFactorBackupCodesText,
  requestRegenerateBackupCodes,
  requestTwoFactorDisable,
  requestTwoFactorEnrollment,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '../../auth/twoFactorClientHelpers'
import { asaasClient } from '../client/createAsaasClient'

export type AccountSecurityPendingAction = 'enable' | 'disable' | 'regenerate' | null

export interface UseAccountSecurityOptions {
  /** Automatically fetch policy status & subscribe to cross-tab 2FA sync on mount. @default true */
  autoFetch?: boolean
  /** Optional initial status passed from SSR. */
  initialStatus?: (ClientTwoFactorPolicyStatus & { signedIn?: boolean }) | null
  /** Optional API prefix (defaults to `'/api'`). */
  apiRoute?: string
}

/**
 * Headless controller hook for building custom `/account/security`, `/two-factor`,
 * `/two-factor/setup`, and password/account-deletion settings UIs.
 */
export function useAccountSecurity(options: UseAccountSecurityOptions = {}) {
  const { autoFetch = true, initialStatus = null, apiRoute = '/api' } = options
  const { locale } = useLocale()
  const isAr = locale === 'ar'

  const [status, setStatus] = useState<
    (ClientTwoFactorPolicyStatus & { signedIn?: boolean }) | null
  >(initialStatus)
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(autoFetch && !initialStatus))
  const [signedOut, setSignedOut] = useState<boolean>(initialStatus?.signedIn === false)
  const [busy, setBusy] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [pendingAction, setPendingAction] = useState<AccountSecurityPendingAction>(null)
  const [requiresPassword, setRequiresPassword] = useState<boolean>(false)
  const [totpURI, setTotpURI] = useState<string>('')
  const [secretKey, setSecretKey] = useState<string>('')
  const [pendingBackupCodes, setPendingBackupCodes] = useState<string[]>([])
  const [backupCodes, setBackupCodes] = useState<string[]>([])

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetchTwoFactorPolicyStatus(apiRoute)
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
          setRequiresPassword(false)
          setPendingAction(null)
        }
      }
      return res
    } catch {
      return null
    } finally {
      setIsLoading(false)
    }
  }, [apiRoute])

  useEffect(() => {
    if (!autoFetch) {
      setIsLoading(false)
      return
    }
    if (!initialStatus) {
      void refreshStatus()
    }
    return subscribeTwoFactorStateChange(() => {
      void refreshStatus()
    })
  }, [autoFetch, initialStatus, refreshStatus])

  const startEnrollment = useCallback(
    async (params?: { password?: string; issuer?: string }) => {
      setBusy(true)
      setError(null)
      setSuccess(null)
      try {
        const res = await requestTwoFactorEnrollment({
          password: params?.password,
          issuer: params?.issuer,
        })
        if (!res.ok) {
          if (res.requiresPassword) {
            setPendingAction('enable')
            setRequiresPassword(true)
          } else {
            setError(
              res.errorMessage ||
                (isAr ? 'تعذر بدء تفعيل المصادقة الثنائية.' : 'Could not start 2FA enrollment.'),
            )
          }
          return res
        }
        setRequiresPassword(false)
        setPendingAction(null)
        setTotpURI(res.totpURI || '')
        setSecretKey(res.secret || '')
        setPendingBackupCodes(res.backupCodes || [])
        return res
      } finally {
        setBusy(false)
      }
    },
    [isAr],
  )

  const confirmEnrollment = useCallback(
    async (params: { code: string; trustDevice?: boolean }) => {
      setBusy(true)
      setError(null)
      try {
        const res = await confirmTwoFactorTotp({
          code: params.code,
          trustDevice: params.trustDevice ?? true,
        })
        if (!res.ok) {
          setError(
            res.errorMessage ||
              (isAr ? 'رمز التحقق غير صحيح.' : 'Invalid verification code.'),
          )
          return res
        }
        setBackupCodes(pendingBackupCodes)
        setPendingBackupCodes([])
        setTotpURI('')
        setSecretKey('')
        setSuccess(
          isAr
            ? 'تم تفعيل المصادقة الثنائية بنجاح.'
            : 'Two-factor authentication has been enabled.',
        )
        setStatus((prev) => (prev ? { ...prev, twoFactorEnabled: true, needsSetup: false } : prev))
        await refreshStatus()
        return res
      } finally {
        setBusy(false)
      }
    },
    [pendingBackupCodes, isAr, refreshStatus],
  )

  const verifyChallenge = useCallback(
    async (params: { code: string; trustDevice?: boolean; useBackupCode?: boolean }) => {
      setBusy(true)
      setError(null)
      try {
        const res = params.useBackupCode
          ? await confirmTwoFactorBackupCode({
              code: params.code,
              trustDevice: params.trustDevice,
            })
          : await confirmTwoFactorTotp({
              code: params.code,
              trustDevice: params.trustDevice,
            })
        if (!res.ok) {
          setError(
            res.errorMessage ||
              (isAr ? 'رمز التحقق غير صحيح.' : 'Invalid verification code.'),
          )
          return res
        }
        setSuccess(isAr ? 'تم التحقق بنجاح.' : 'Verification succeeded.')
        await refreshStatus()
        return res
      } finally {
        setBusy(false)
      }
    },
    [isAr, refreshStatus],
  )

  const disableTwoFactor = useCallback(
    async (params?: { password?: string }) => {
      setBusy(true)
      setError(null)
      setSuccess(null)
      try {
        const res = await requestTwoFactorDisable({ password: params?.password })
        if (!res.ok) {
          if (res.requiresPassword) {
            setPendingAction('disable')
            setRequiresPassword(true)
          } else {
            setError(
              res.errorMessage ||
                (isAr ? 'تعذر تعطيل المصادقة الثنائية.' : 'Failed to disable two-factor authentication.'),
            )
          }
          return res
        }
        setRequiresPassword(false)
        setPendingAction(null)
        setBackupCodes([])
        setSuccess(
          isAr
            ? 'تم تعطيل المصادقة الثنائية بنجاح.'
            : 'Two-factor authentication has been disabled.',
        )
        setStatus((prev) => (prev ? { ...prev, twoFactorEnabled: false } : prev))
        await refreshStatus()
        return res
      } finally {
        setBusy(false)
      }
    },
    [isAr, refreshStatus],
  )

  const regenerateBackupCodes = useCallback(
    async (params?: { password?: string }) => {
      setBusy(true)
      setError(null)
      setSuccess(null)
      try {
        const res = await requestRegenerateBackupCodes({ password: params?.password })
        if (!res.ok) {
          if (res.requiresPassword) {
            setPendingAction('regenerate')
            setRequiresPassword(true)
          } else {
            setError(
              res.errorMessage ||
                (isAr ? 'تعذر إعادة إنشاء رموز الاسترداد.' : 'Failed to regenerate backup codes.'),
            )
          }
          return res
        }
        setRequiresPassword(false)
        setPendingAction(null)
        setBackupCodes(res.backupCodes || [])
        setSuccess(
          isAr
            ? 'تم إنشاء رموز استرداد جديدة.'
            : 'New backup recovery codes generated.',
        )
        return res
      } finally {
        setBusy(false)
      }
    },
    [isAr],
  )

  const cancelEnrollment = useCallback(() => {
    setTotpURI('')
    setSecretKey('')
    setPendingBackupCodes([])
    setRequiresPassword(false)
    setPendingAction(null)
    setError(null)
  }, [])

  const downloadCodes = useCallback(
    (filename?: string) => downloadTwoFactorBackupCodes(backupCodes, filename),
    [backupCodes],
  )

  const formatCodesText = useCallback(
    () => formatTwoFactorBackupCodesText(backupCodes),
    [backupCodes],
  )

  const setPassword = useCallback(async (password: string) => {
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await asaasClient.account.setPassword(password)
      if (!res?.success) {
        setError((res as any)?.message || (res as any)?.error || 'Failed to update password.')
      } else {
        setSuccess(isAr ? 'تم تحديث كلمة المرور بنجاح.' : 'Password updated successfully.')
      }
      return res
    } finally {
      setBusy(false)
    }
  }, [isAr])

  const deleteAccount = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      return await asaasClient.account.deleteAccount()
    } finally {
      setBusy(false)
    }
  }, [])

  const enabled = Boolean(status?.twoFactorEnabled)
  const allowedForUser = status?.allowedForUser !== false
  const requiredForUser = Boolean(status?.requiredForUser)

  return {
    status,
    isLoading,
    signedOut,
    enabled,
    allowedForUser,
    requiredForUser,
    canEnable: Boolean(allowedForUser && !enabled),
    canDisable: Boolean(enabled && !requiredForUser),
    busy,
    error,
    setError,
    success,
    setSuccess,
    pendingAction,
    requiresPassword,
    totpURI,
    secretKey,
    pendingBackupCodes,
    backupCodes,
    refreshStatus,
    startEnrollment,
    confirmEnrollment,
    verifyChallenge,
    disableTwoFactor,
    regenerateBackupCodes,
    cancelEnrollment,
    downloadCodes,
    formatCodesText,
    setPassword,
    deleteAccount,
  }
}

export type UseAccountSecurityReturn = ReturnType<typeof useAccountSecurity>
