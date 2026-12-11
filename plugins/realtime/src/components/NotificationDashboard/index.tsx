'use client'

import React, { useCallback, useEffect, useState } from 'react'

import type { NotificationSettingsData } from '../../types'
import { ConnectedView } from './ConnectedView'
import { DisconnectedView } from './DisconnectedView'
import styles from './NotificationDashboard.module.css'
import { useHandshake } from './useHandshake'

let cachedNotificationSettings: NotificationSettingsData | null = null

/**
 * The main orchestrator component for the Notification Settings dashboard.
 * Replaces the default Payload Global edit view for `notification-settings`.
 *
 * Responsibilities:
 * 1. Fetch the current settings from the Payload REST API
 * 2. Run the OAuth handshake hook (detect & save callback params from bunyaan.io)
 * 3. Render either `DisconnectedView` or `ConnectedView` based on state
 */
export function NotificationDashboard() {
  const [settings, setSettings] = useState<NotificationSettingsData | null>(
    cachedNotificationSettings,
  )
  const [isLoading, setIsLoading] = useState(!cachedNotificationSettings)

  const fetchSettings = useCallback(() => {
    if (!cachedNotificationSettings) {
      setIsLoading(true)
    }

    fetch('/api/globals/notification-settings', {
      credentials: 'include',
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Settings fetch failed: ${res.status}`)
        return res.json() as Promise<NotificationSettingsData>
      })
      .then((data) => {
        cachedNotificationSettings = data
        setSettings(data)
      })
      .catch((err: unknown) => {
        // eslint-disable-next-line no-console
        console.error(
          '[notifications] could not load settings:',
          err instanceof Error ? err.message : err,
        )
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleKeysReceived = useCallback(
    (_apiKey: string, _tenantId: string) => {
      cachedNotificationSettings = null
      fetchSettings()
    },
    [fetchSettings],
  )

  const { isProcessing: isHandshaking, error: handshakeError } = useHandshake({
    onKeysReceived: handleKeysReceived,
  })

  const handleDisconnect = useCallback(() => {
    cachedNotificationSettings = null
    fetchSettings()
  }, [fetchSettings])

  const isConnected = Boolean(settings?.saasApiKey)
  const effectiveTenantId = settings?.tenantId || 'default-tenant'

  return (
    <div className={styles.dashboard}>
      {isLoading && (
        <div className={styles.loadingContainer}>
          <p>Loading notification settings…</p>
        </div>
      )}

      {isHandshaking && (
        <div className={styles.handshakeBanner}>Connecting your bunyaan.io subscription…</div>
      )}

      {handshakeError && (
        <div className={styles.errorBanner}>
          <p>Connection failed: {handshakeError}</p>
        </div>
      )}

      {!isLoading && !isHandshaking && (
        <>
          {isConnected && settings?.saasApiKey ? (
            <ConnectedView
              apiKey={settings.saasApiKey}
              tenantId={effectiveTenantId}
              plan={settings.saasPlan}
              status={settings.saasStatus}
              onUpdated={fetchSettings}
              onDisconnect={handleDisconnect}
            />
          ) : (
            <DisconnectedView onConnected={fetchSettings} />
          )}
        </>
      )}
    </div>
  )
}
