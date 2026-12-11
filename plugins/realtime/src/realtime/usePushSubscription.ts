'use client'

import { useCallback, useEffect, useState } from 'react'

export interface UsePushSubscriptionOptions {
  /** Base API prefix for plugin endpoints. @default '/api/ws' */
  apiBase?: string
  /** Optional Service Worker script URL. @default '/sw.js' */
  serviceWorkerPath?: string
  /** Optional human-readable device label stored in `push-subscriptions`. */
  deviceLabel?: string
}

export interface UsePushSubscriptionResult {
  isSupported: boolean
  permission: NotificationPermission | 'unsupported'
  isSubscribed: boolean
  isLoading: boolean
  error: string | null
  subscribe: () => Promise<boolean>
  unsubscribe: () => Promise<boolean>
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

/**
 * React hook for managing W3C Web Push API subscriptions against
 * `@bunyaan/payload-realtime` (`/api/ws/push/vapid-public-key`,
 * `/api/ws/push/subscribe`, `/api/ws/push/unsubscribe`).
 */
export function usePushSubscription(
  options: UsePushSubscriptionOptions = {},
): UsePushSubscriptionResult {
  const { apiBase = '/api/ws', serviceWorkerPath = '/sw.js', deviceLabel } = options
  const normalizedBase = apiBase.replace(/\/+$/, '')

  const [isSupported, setIsSupported] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window

    setIsSupported(supported)
    if (!supported) {
      setPermission('unsupported')
      return
    }

    setPermission(Notification.permission)

    navigator.serviceWorker
      .getRegistration(serviceWorkerPath)
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setIsSubscribed(Boolean(sub)))
      .catch(() => {})
  }, [serviceWorkerPath])

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setError('Web Push is not supported in this browser.')
      return false
    }

    setIsLoading(true)
    setError(null)
    try {
      const permResult = await Notification.requestPermission()
      setPermission(permResult)
      if (permResult !== 'granted') {
        setError('Notification permission denied.')
        return false
      }

      const keyRes = await fetch(`${normalizedBase}/push/vapid-public-key`, {
        credentials: 'include',
      })
      const keyJson = (await keyRes.json().catch(() => ({}))) as { publicKey?: string | null }
      if (!keyJson?.publicKey) {
        setError('Push notifications are not yet configured by the site administrator.')
        return false
      }

      const registration = await navigator.serviceWorker.register(serviceWorkerPath)
      await navigator.serviceWorker.ready

      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
        })
      }

      const json = subscription.toJSON()
      const saveRes = await fetch(`${normalizedBase}/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
          deviceLabel,
        }),
      })

      if (!saveRes.ok) {
        throw new Error(`Failed to register push subscription (${saveRes.status})`)
      }

      setIsSubscribed(true)
      return true
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to enable push notifications')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [isSupported, normalizedBase, serviceWorkerPath, deviceLabel])

  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false
    setIsLoading(true)
    setError(null)
    try {
      const registration = await navigator.serviceWorker.getRegistration(serviceWorkerPath)
      const subscription = await registration?.pushManager.getSubscription()
      const endpoint = subscription?.endpoint

      if (subscription) {
        await subscription.unsubscribe().catch(() => {})
      }

      await fetch(`${normalizedBase}/push/unsubscribe`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ endpoint }),
      })

      setIsSubscribed(false)
      return true
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to unsubscribe push notifications')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [isSupported, normalizedBase, serviceWorkerPath])

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  }
}
