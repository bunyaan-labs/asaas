'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

const HANDSHAKE_KEY_PARAM = 'saas_api_key'
const HANDSHAKE_SECRET_PARAM = 'saas_secret_key'
const HANDSHAKE_TENANT_PARAM = 'tenant_id'
const HANDSHAKE_PLAN_PARAM = 'plan'

interface UseHandshakeOptions {
  /**
   * Called after the handshake keys have been successfully saved
   * to the database. Use this to refresh the settings state.
   */
  onKeysReceived: (apiKey: string, tenantId: string) => void
}

interface UseHandshakeReturn {
  /** `true` while the handshake save is in-flight. */
  isProcessing: boolean
  /** Error message if the handshake save failed. */
  error: string | null
}

/**
 * Custom hook that handles the OAuth callback handshake from `https://bunyaan.io/connect`.
 *
 * When the billing portal redirects back to the CMS with
 * `?saas_api_key=...&tenant_id=...(&saas_secret_key=...&plan=...)` in the URL, this hook:
 *
 * 1. **Immediately** strips all credential params from the URL via `replaceState`
 * 2. Saves and verifies the keys via `POST /api/ws/billing/connect` (falling back to `PATCH /api/globals/notification-settings`)
 * 3. Calls `onKeysReceived` so the parent dashboard transitions to `ConnectedView`
 */
export function useHandshake({ onKeysReceived }: UseHandshakeOptions): UseHandshakeReturn {
  const searchParams = useSearchParams()
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasRun = useRef(false)

  const stableOnKeysReceived = useCallback(onKeysReceived, [onKeysReceived])

  useEffect(() => {
    if (hasRun.current) return

    const apiKey = searchParams.get(HANDSHAKE_KEY_PARAM)
    const secretKey = searchParams.get(HANDSHAKE_SECRET_PARAM) || undefined
    const tenantId = searchParams.get(HANDSHAKE_TENANT_PARAM)
    const plan = searchParams.get(HANDSHAKE_PLAN_PARAM) || undefined

    if (!apiKey || !tenantId) return

    hasRun.current = true

    // Strip all keys synchronously before any network call
    const cleanUrl = new URL(window.location.href)
    cleanUrl.searchParams.delete(HANDSHAKE_KEY_PARAM)
    cleanUrl.searchParams.delete(HANDSHAKE_SECRET_PARAM)
    cleanUrl.searchParams.delete(HANDSHAKE_TENANT_PARAM)
    cleanUrl.searchParams.delete(HANDSHAKE_PLAN_PARAM)
    window.history.replaceState({}, '', cleanUrl.toString())

    setIsProcessing(true)
    setError(null)

    const saveViaBillingConnect = async () => {
      const connectRes = await fetch('/api/ws/billing/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          tenantId,
          saasApiKey: apiKey,
          ...(secretKey ? { saasSecretKey: secretKey } : {}),
          ...(plan ? { saasPlan: plan } : {}),
        }),
      })

      if (connectRes.ok) {
        return
      }

      if (connectRes.status === 404) {
        const patchRes = await fetch('/api/globals/notification-settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            enabled: true,
            mode: 'saas',
            saasApiKey: apiKey,
            tenantId,
            ...(secretKey ? { saasSecretKey: secretKey } : {}),
            ...(plan ? { saasPlan: plan } : {}),
            saasStatus: 'active',
          }),
        })
        if (!patchRes.ok) {
          throw new Error(`Failed to save settings: ${patchRes.status}`)
        }
        return
      }

      const errBody = (await connectRes.json().catch(() => ({}))) as { error?: string }
      throw new Error(errBody?.error || `Failed to verify subscription keys: ${connectRes.status}`)
    }

    saveViaBillingConnect()
      .then(() => {
        stableOnKeysReceived(apiKey, tenantId)
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Unknown error saving handshake keys'
        setError(message)
        // eslint-disable-next-line no-console
        console.error('[notifications] handshake save failed:', message)
      })
      .finally(() => {
        setIsProcessing(false)
      })
  }, [searchParams, stableOnKeysReceived])

  return { isProcessing, error }
}
