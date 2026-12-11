'use client'

import React, { useCallback, useEffect, useState } from 'react'

export interface UseTelegramConnectionOptions {
  /** API base prefix. @default '/api/ws' */
  apiBase?: string
  /** Optional explicit user ID when not relying on session cookie alone. */
  userId?: string
}

export interface UseTelegramConnectionResult {
  connected: boolean
  telegramChatId: string | null
  telegramUsername: string | null
  connectUrl: string | null
  isLoading: boolean
  error: string | null
  refreshStatus: () => Promise<void>
  connect: () => Promise<string | null>
  disconnect: () => Promise<void>
}

export function useTelegramConnection(
  options: UseTelegramConnectionOptions = {},
): UseTelegramConnectionResult {
  const { apiBase = '/api/ws', userId } = options
  const base = apiBase.replace(/\/+$/, '')

  const [connected, setConnected] = useState(false)
  const [telegramChatId, setTelegramChatId] = useState<string | null>(null)
  const [telegramUsername, setTelegramUsername] = useState<string | null>(null)
  const [connectUrl, setConnectUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshStatus = useCallback(async () => {
    try {
      const qs = userId ? `?userId=${encodeURIComponent(userId)}` : ''
      const res = await fetch(`${base}/telegram/status${qs}`, {
        credentials: 'include',
      })
      if (!res.ok) return
      const data = (await res.json()) as {
        connected?: boolean
        telegramChatId?: string | null
        telegramUsername?: string | null
      }
      setConnected(Boolean(data.connected))
      setTelegramChatId(data.telegramChatId || null)
      setTelegramUsername(data.telegramUsername || null)
    } catch {
      // Non-fatal UI status polling
    }
  }, [base, userId])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  const connect = useCallback(async (): Promise<string | null> => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`${base}/telegram/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(userId ? { userId } : {}),
      })
      const data = (await res.json().catch(() => ({}))) as {
        connectUrl?: string
        error?: string
      }
      if (!res.ok || !data.connectUrl) {
        throw new Error(data.error || `Telegram connect failed (${res.status})`)
      }
      setConnectUrl(data.connectUrl)
      if (typeof window !== 'undefined') {
        window.open(data.connectUrl, '_blank', 'noopener,noreferrer')
        const onFocus = () => {
          void refreshStatus()
        }
        window.addEventListener('focus', onFocus, { once: true })
      }
      return data.connectUrl
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not initiate Telegram connection'
      setError(msg)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [base, userId, refreshStatus])

  const disconnect = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`${base}/telegram/disconnect`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(userId ? { userId } : {}),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error || `Disconnect failed (${res.status})`)
      }
      setConnected(false)
      setTelegramChatId(null)
      setTelegramUsername(null)
      setConnectUrl(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not disconnect Telegram'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [base, userId])

  return {
    connected,
    telegramChatId,
    telegramUsername,
    connectUrl,
    isLoading,
    error,
    refreshStatus,
    connect,
    disconnect,
  }
}

export interface ConnectTelegramButtonProps {
  /** API base prefix. @default '/api/ws' */
  apiBase?: string
  /** Optional explicit user ID override. */
  userId?: string
  connectLabel?: string
  connectedLabel?: string
  disconnectLabel?: string
  className?: string
}

/**
 * Zero-setup customer/admin Telegram deep-link onboarding button.
 * Opens the centralized SaaS Master Bot (or configured self-hosted bot) with
 * a signed tenant/user token and automatically reflects link state.
 */
export function ConnectTelegramButton({
  apiBase = '/api/ws',
  userId,
  connectLabel = 'Get Updates on Telegram',
  connectedLabel = 'Telegram Connected',
  disconnectLabel = 'Disconnect',
  className = '',
}: ConnectTelegramButtonProps) {
  const {
    connected,
    telegramUsername,
    connectUrl,
    isLoading,
    error,
    connect,
    disconnect,
    refreshStatus,
  } = useTelegramConnection({ apiBase, userId })

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.375rem' }}>
      {connected ? (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
              padding: '0.45rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid #16a34a',
              color: '#15803d',
              fontSize: '0.875rem',
              fontWeight: 500,
            }}
          >
            <span>✈️</span>
            <span>
              {connectedLabel}
              {telegramUsername ? ` (@${telegramUsername})` : ''}
            </span>
          </span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void disconnect()}
            style={{
              padding: '0.45rem 0.75rem',
              borderRadius: '0.5rem',
              border: '1px solid currentColor',
              background: 'transparent',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              fontSize: '0.8125rem',
            }}
          >
            {disconnectLabel}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void connect()}
          className={className}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            borderRadius: '0.5rem',
            border: '1px solid transparent',
            background: '#0088cc',
            color: '#ffffff',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            opacity: isLoading ? 0.65 : 1,
            fontSize: '0.875rem',
            fontWeight: 500,
          }}
        >
          <span>✈️</span>
          <span>{isLoading ? 'Connecting...' : connectLabel}</span>
        </button>
      )}

      {connectUrl && !connected && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
          <a href={connectUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#0088cc' }}>
            Open Telegram Bot Link
          </a>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            style={{
              border: 'none',
              background: 'transparent',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: '0.75rem',
            }}
          >
            Verify Connection
          </button>
        </div>
      )}

      {error && (
        <span role="alert" style={{ fontSize: '0.75rem', color: '#dc2626' }}>
          {error}
        </span>
      )}
    </div>
  )
}
