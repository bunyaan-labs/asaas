'use client'

import { authClient } from './client'
import { isSafeInternalRedirectPath } from './redirectSafety'

export { isSafeInternalRedirectPath } from './redirectSafety'
export { getTwoFactorMessages, getAccountMessages } from './twoFactorMessages'

export interface ClientTwoFactorPolicyStatus {
  isSelf?: boolean
  userId?: string | null
  role?: string | null
  isAdmin: boolean
  isEditor: boolean
  isModerator?: boolean
  isStaff: boolean
  canAccessAdminPanel?: boolean
  memberTwoFactorMode?: 'disabled' | 'optional' | 'required'
  forceAdminPanelTwoFactor?: boolean
  allowedForUser: boolean
  requiredForUser: boolean
  twoFactorEnabled: boolean
  needsSetup: boolean
  ssoBypass?: boolean
  reason?: string
}

export function extractSecretFromTotpUri(totpURI: string): string {
  if (!totpURI) return ''
  try {
    const parsed = new URL(totpURI)
    return parsed.searchParams.get('secret') || ''
  } catch {
    const match = totpURI.match(/[?&]secret=([^&]+)/i)
    return match?.[1] ? decodeURIComponent(match[1]) : ''
  }
}

/**
 * Formats 2FA recovery codes cleanly with one code per line.
 */
export function formatTwoFactorBackupCodesText(codes: string[]): string {
  return codes
    .map((code) => String(code ?? '').trim())
    .filter(Boolean)
    .join('\n')
}

/**
 * Triggers a plain-text (`.txt`) file download containing one backup recovery code per line.
 */
export function downloadTwoFactorBackupCodes(
  codes: string[],
  filename = '2fa-recovery-codes.txt',
): boolean {
  const content = formatTwoFactorBackupCodesText(codes)
  if (!content || typeof document === 'undefined' || typeof URL === 'undefined') {
    return false
  }
  if (typeof URL.createObjectURL !== 'function') {
    return false
  }

  let objectUrl = ''
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    return true
  } catch {
    return false
  } finally {
    if (objectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl)
    }
  }
}

export function extractAuthErrorInfo(err: any): { code?: string; message?: string } {
  if (!err || typeof err !== 'object') return {}
  return {
    code: typeof err.code === 'string' ? err.code : undefined,
    message: typeof err.message === 'string' ? err.message : undefined,
  }
}

export function isInvalidPasswordAuthError(err: any): boolean {
  const { code, message } = extractAuthErrorInfo(err)
  if (code === 'INVALID_PASSWORD' || code === 'PASSWORD_REQUIRED') return true
  if (message && /invalid password|password required/i.test(message)) return true
  return false
}

export function normalizeApiBase(apiRoute?: string): string {
  const raw = (apiRoute || '/api').trim()
  if (!raw || raw === '/') return '/api'
  return raw.endsWith('/') ? raw.slice(0, -1) : raw
}

export const TWO_FACTOR_SYNC_EVENT = 'asaas:two-factor-sync'
export const TWO_FACTOR_SYNC_CHANNEL = 'asaas-two-factor-sync'

export interface TwoFactorSyncDetail {
  userId?: string
  twoFactorEnabled?: boolean
  timestamp?: number
}

/**
 * Broadcasts 2FA enrollment/disable changes across the current tab, open tabs
 * (Admin Panel <-> Frontend), and Better Auth's client session store.
 */
export function notifyTwoFactorStateChanged(detail?: TwoFactorSyncDetail): void {
  if (typeof window === 'undefined') return

  const payload: TwoFactorSyncDetail = {
    ...detail,
    timestamp: detail?.timestamp ?? Date.now(),
  }

  try {
    const getSession = (authClient as any)?.getSession
    if (typeof getSession === 'function') {
      void Promise.resolve(getSession({ query: { disableCookieCache: true } })).catch(() => null)
    }
    ;(authClient as any)?.$store?.notify?.('$sessionSignal')
  } catch {
    // ignore client session refresh errors in restricted/mocked contexts
  }

  try {
    window.dispatchEvent(new CustomEvent(TWO_FACTOR_SYNC_EVENT, { detail: payload }))
  } catch {
    // ignore
  }

  try {
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(TWO_FACTOR_SYNC_CHANNEL)
      channel.postMessage(payload)
      channel.close()
    }
  } catch {
    // ignore BroadcastChannel failures
  }

  try {
    window.localStorage?.setItem(TWO_FACTOR_SYNC_CHANNEL, JSON.stringify(payload))
  } catch {
    // ignore storage quota/privacy restrictions
  }
}

/**
 * Subscribes a UI surface to cross-surface 2FA state changes (Admin Panel <-> Frontend)
 * as well as tab focus / visibility restoration so status badges stay fresh without reload.
 */
export function subscribeTwoFactorStateChange(
  onSync: (detail?: TwoFactorSyncDetail) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const handleCustomEvent = (event: Event) => {
    const detail = (event as CustomEvent<TwoFactorSyncDetail> | undefined)?.detail
    onSync(detail)
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== TWO_FACTOR_SYNC_CHANNEL) return
    try {
      const parsed = event.newValue ? (JSON.parse(event.newValue) as TwoFactorSyncDetail) : undefined
      onSync(parsed)
    } catch {
      onSync()
    }
  }

  const handleWindowFocus = () => {
    onSync()
  }

  const handleVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      onSync()
    }
  }

  window.addEventListener(TWO_FACTOR_SYNC_EVENT, handleCustomEvent as EventListener)
  window.addEventListener('storage', handleStorage)
  window.addEventListener('focus', handleWindowFocus)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility)
  }

  let channel: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel === 'function') {
      channel = new BroadcastChannel(TWO_FACTOR_SYNC_CHANNEL)
      channel.onmessage = (msg) => {
        onSync((msg?.data as TwoFactorSyncDetail | undefined) ?? undefined)
      }
    }
  } catch {
    channel = null
  }

  return () => {
    window.removeEventListener(TWO_FACTOR_SYNC_EVENT, handleCustomEvent as EventListener)
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener('focus', handleWindowFocus)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
    try {
      channel?.close()
    } catch {
      // ignore
    }
  }
}

export async function fetchClientTwoFactorStatus(): Promise<
  | (ClientTwoFactorPolicyStatus & {
      signedIn?: boolean
      twoFactorPath?: string
      setupPath?: string
    })
  | null
> {
  if (typeof fetch !== 'function') return null
  try {
    const res = await fetch('/api/two-factor-status', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export async function resolvePostAuthDestination({
  redirectUrl,
  defaultTwoFactorSetupPath = '/two-factor/setup',
}: {
  redirectUrl: string
  defaultTwoFactorSetupPath?: string
}): Promise<{ destination: string; needsSetup: boolean; twoFactorSetupUrl: string }> {
  const safeDest = isSafeInternalRedirectPath(redirectUrl, '/my-account')
  const status = await fetchClientTwoFactorStatus()
  const setupBase =
    typeof status?.setupPath === 'string' && status.setupPath.startsWith('/')
      ? status.setupPath
      : defaultTwoFactorSetupPath
  const twoFactorSetupUrl = `${setupBase}?redirect=${encodeURIComponent(safeDest)}`
  if (status?.signedIn && status?.needsSetup) {
    return { destination: twoFactorSetupUrl, needsSetup: true, twoFactorSetupUrl }
  }
  return { destination: safeDest, needsSetup: false, twoFactorSetupUrl }
}

export async function fetchTwoFactorPolicyStatus(
  apiRoute?: string,
  userId?: string | number | null,
): Promise<ClientTwoFactorPolicyStatus | null> {
  const base = normalizeApiBase(apiRoute)
  const qs =
    userId !== undefined && userId !== null && String(userId).trim() !== ''
      ? `?userId=${encodeURIComponent(String(userId))}`
      : ''
  const res = await fetch(`${base}/two-factor/policy-status${qs}`, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null
  return res.json()
}

export async function adminDisableUserTwoFactor(
  userId: string | number,
  apiRoute?: string,
): Promise<{
  ok: boolean
  clearedCount?: number
  policy?: ClientTwoFactorPolicyStatus
  error?: string
}> {
  const base = normalizeApiBase(apiRoute)
  const res = await fetch(`${base}/two-factor/admin-disable`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ userId: String(userId) }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return { ok: false, error: data?.error || 'Failed to disable user two-factor authentication' }
  }
  notifyTwoFactorStateChanged({ userId: String(userId), twoFactorEnabled: false })
  return data
}

export async function requestTwoFactorEnrollment({
  issuer,
  password,
}: {
  issuer?: string
  password?: string
}): Promise<{
  ok: boolean
  totpURI?: string
  secret?: string
  backupCodes?: string[]
  requiresPassword?: boolean
  errorCode?: string
  errorMessage?: string
}> {
  const payload: Record<string, string> = {}
  if (password && password.length > 0) payload.password = password
  if (issuer && issuer.trim()) payload.issuer = issuer.trim()

  const { data, error } = await authClient.twoFactor.enable(payload)
  if (error) {
    const info = extractAuthErrorInfo(error)
    return {
      ok: false,
      requiresPassword: isInvalidPasswordAuthError(error) && !password,
      errorCode: info.code,
      errorMessage: info.message,
    }
  }

  const totpURI = typeof data?.totpURI === 'string' ? data.totpURI : ''
  const secret = extractSecretFromTotpUri(totpURI)
  const backupCodes = Array.isArray(data?.backupCodes)
    ? data.backupCodes.map((c: unknown) => String(c))
    : []

  return { ok: true, totpURI, secret, backupCodes }
}

export async function confirmTwoFactorTotp({
  code,
  trustDevice,
}: {
  code: string
  trustDevice?: boolean
}): Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }> {
  const { error } = await authClient.twoFactor.verifyTotp({
    code: code.trim(),
    ...(typeof trustDevice === 'boolean' ? { trustDevice } : {}),
  })
  if (error) {
    const info = extractAuthErrorInfo(error)
    return { ok: false, errorCode: info.code, errorMessage: info.message }
  }
  notifyTwoFactorStateChanged({ twoFactorEnabled: true })
  return { ok: true }
}

export async function confirmTwoFactorBackupCode({
  code,
  trustDevice,
}: {
  code: string
  trustDevice?: boolean
}): Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }> {
  const { error } = await authClient.twoFactor.verifyBackupCode({
    code: code.trim(),
    ...(typeof trustDevice === 'boolean' ? { trustDevice } : {}),
  })
  if (error) {
    const info = extractAuthErrorInfo(error)
    return { ok: false, errorCode: info.code, errorMessage: info.message }
  }
  notifyTwoFactorStateChanged({ twoFactorEnabled: true })
  return { ok: true }
}

export async function requestTwoFactorDisable({
  password,
}: {
  password?: string
}): Promise<{
  ok: boolean
  requiresPassword?: boolean
  errorCode?: string
  errorMessage?: string
}> {
  const payload: Record<string, string> = {}
  if (password && password.length > 0) payload.password = password

  const { error } = await authClient.twoFactor.disable(payload)
  if (error) {
    const info = extractAuthErrorInfo(error)
    return {
      ok: false,
      requiresPassword: isInvalidPasswordAuthError(error) && !password,
      errorCode: info.code,
      errorMessage: info.message,
    }
  }
  notifyTwoFactorStateChanged({ twoFactorEnabled: false })
  return { ok: true }
}

export async function requestRegenerateBackupCodes({
  password,
}: {
  password?: string
}): Promise<{
  ok: boolean
  backupCodes?: string[]
  requiresPassword?: boolean
  errorCode?: string
  errorMessage?: string
}> {
  const payload: Record<string, string> = {}
  if (password && password.length > 0) payload.password = password

  const { data, error } = await authClient.twoFactor.generateBackupCodes(payload)
  if (error) {
    const info = extractAuthErrorInfo(error)
    return {
      ok: false,
      requiresPassword: isInvalidPasswordAuthError(error) && !password,
      errorCode: info.code,
      errorMessage: info.message,
    }
  }
  return {
    ok: true,
    backupCodes: Array.isArray(data?.backupCodes)
      ? data.backupCodes.map((c: unknown) => String(c))
      : [],
  }
}
