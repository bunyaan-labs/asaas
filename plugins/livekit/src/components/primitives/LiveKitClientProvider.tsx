'use client'
import React, { createContext, useContext, useMemo } from 'react'
import {
  createLiveKitClient,
  type LiveKitApiClient,
  type LiveKitClientConfig,
} from '../../sdk/client'

const LiveKitClientContext = createContext<LiveKitApiClient | null>(null)
const defaultClient = createLiveKitClient()

export interface LiveKitClientProviderProps {
  client?: LiveKitApiClient
  config?: LiveKitClientConfig
  children: React.ReactNode
}

/**
 * Configures a shared `LiveKitApiClient` (custom backend `baseUrl`,
 * `apiBasePath`, JWT/Bearer `authToken`, or headers) for all descendant
 * LiveKit components and hooks.
 */
export function LiveKitClientProvider({
  client,
  config,
  children,
}: LiveKitClientProviderProps) {
  const value = useMemo(() => {
    if (client) return client
    if (config) return createLiveKitClient(config)
    return defaultClient
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, config?.baseUrl, config?.apiBasePath, config?.authToken, config?.authScheme, config?.credentials])

  return (
    <LiveKitClientContext.Provider value={value}>
      {children}
    </LiveKitClientContext.Provider>
  )
}

/**
 * Returns the nearest configured `LiveKitApiClient`, falling back to a
 * same-origin `/api/livekit` cookie-authenticated client.
 */
export function useLiveKitClient(override?: LiveKitApiClient): LiveKitApiClient {
  const ctx = useContext(LiveKitClientContext)
  return override ?? ctx ?? defaultClient
}
