'use client'

import React from 'react'
import { usePushSubscription } from '../realtime/usePushSubscription'

export interface PushNotificationToggleProps {
  apiBase?: string
  serviceWorkerPath?: string
  deviceLabel?: string
  enableLabel?: string
  disableLabel?: string
  unsupportedLabel?: string
  className?: string
}

/**
 * Accessible, RTL-safe toggle button that subscribes or unsubscribes
 * the user's browser for W3C Web Push notifications.
 */
export function PushNotificationToggle({
  apiBase = '/api/ws',
  serviceWorkerPath = '/sw.js',
  deviceLabel,
  enableLabel = 'Enable Push Notifications',
  disableLabel = 'Disable Push Notifications',
  unsupportedLabel = 'Browser Push Unsupported',
  className = '',
}: PushNotificationToggleProps) {
  const { isSupported, permission, isSubscribed, isLoading, error, subscribe, unsubscribe } =
    usePushSubscription({ apiBase, serviceWorkerPath, deviceLabel })

  if (!isSupported) {
    return (
      <span
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.875rem',
          opacity: 0.7,
        }}
      >
        {unsupportedLabel}
      </span>
    )
  }

  const handleClick = () => {
    if (isSubscribed) {
      void unsubscribe()
    } else {
      void subscribe()
    }
  }

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.375rem' }}>
      <button
        type="button"
        disabled={isLoading || permission === 'denied'}
        onClick={handleClick}
        aria-pressed={isSubscribed}
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
          padding: '0.5rem 1rem',
          borderRadius: '0.5rem',
          border: '1px solid currentColor',
          background: isSubscribed ? 'transparent' : 'var(--color-primary, #2563eb)',
          color: isSubscribed ? 'inherit' : '#ffffff',
          cursor: isLoading || permission === 'denied' ? 'not-allowed' : 'pointer',
          opacity: isLoading ? 0.65 : 1,
          fontSize: '0.875rem',
          fontWeight: 500,
        }}
      >
        <span>{isSubscribed ? '🔔' : '🔕'}</span>
        <span>
          {isLoading
            ? 'Updating...'
            : permission === 'denied'
              ? 'Browser Permission Blocked'
              : isSubscribed
                ? disableLabel
                : enableLabel}
        </span>
      </button>
      {error && (
        <span role="alert" style={{ fontSize: '0.75rem', color: '#dc2626' }}>
          {error}
        </span>
      )}
    </div>
  )
}
