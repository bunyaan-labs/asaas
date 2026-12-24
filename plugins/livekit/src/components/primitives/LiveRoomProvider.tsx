'use client'
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState } from 'livekit-client'
import type { LocalParticipant, RemoteParticipant } from 'livekit-client'

export interface LiveRoomContextValue {
  room: Room | null
  connectionState: ConnectionState
  localParticipant: LocalParticipant | null
  remoteParticipants: RemoteParticipant[]
  activeSpeakers: RemoteParticipant[]
  error: Error | null
  connect: (token: string, serverUrl: string) => Promise<void>
  disconnect: () => Promise<void>
}

export const LiveRoomContext = createContext<LiveRoomContextValue | null>(null)

export function useLiveRoomContext(): LiveRoomContextValue {
  const ctx = useContext(LiveRoomContext)
  if (!ctx) throw new Error('useLiveRoomContext must be used inside <LiveRoomProvider>')
  return ctx
}

export interface LiveRoomProviderProps {
  slug: string
  token?: string
  serverUrl?: string
  autoConnect?: boolean
  onConnected?: (room: Room) => void
  onDisconnected?: () => void
  onError?: (err: Error) => void
  children: React.ReactNode | ((ctx: LiveRoomContextValue) => React.ReactNode)
}

export function LiveRoomProvider({
  slug,
  token: initialToken,
  serverUrl: initialServerUrl,
  autoConnect = true,
  onConnected,
  onDisconnected,
  onError,
  children,
}: LiveRoomProviderProps) {
  const [room] = useState(() => new Room())
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected)
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([])
  const [activeSpeakers, setActiveSpeakers] = useState<RemoteParticipant[]>([])
  const [error, setError] = useState<Error | null>(null)
  const mountedRef = useRef(true)

  const updateRemote = useCallback(() => {
    if (!mountedRef.current) return
    setRemoteParticipants(Array.from(room.remoteParticipants.values()))
  }, [room])

  useEffect(() => {
    mountedRef.current = true
    room
      .on(RoomEvent.ConnectionStateChanged, (s) => { if (mountedRef.current) setConnectionState(s) })
      .on(RoomEvent.Connected, () => { updateRemote(); onConnected?.(room) })
      .on(RoomEvent.Disconnected, () => { setRemoteParticipants([]); onDisconnected?.() })
      .on(RoomEvent.ParticipantConnected, updateRemote)
      .on(RoomEvent.ParticipantDisconnected, updateRemote)
      .on(RoomEvent.TrackSubscribed, updateRemote)
      .on(RoomEvent.TrackUnsubscribed, updateRemote)
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        setActiveSpeakers(speakers.filter((s) => !s.isLocal) as RemoteParticipant[])
      })
    return () => { mountedRef.current = false; room.removeAllListeners() }
  }, [room, updateRemote, onConnected, onDisconnected])

  const connect = useCallback(async (token: string, serverUrl: string) => {
    try {
      setError(null)
      await room.connect(serverUrl, token)
    } catch (err) {
      const e = err instanceof Error ? err : new Error('Connection failed')
      if (mountedRef.current) setError(e)
      onError?.(e)
    }
  }, [room, onError])

  const disconnect = useCallback(async () => { await room.disconnect() }, [room])

  // Auto-connect
  useEffect(() => {
    if (!autoConnect) return
    if (initialToken && initialServerUrl) {
      void connect(initialToken, initialServerUrl)
      return
    }
    void fetch('/api/livekit/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ roomSlug: slug, participantName: 'Guest' }),
    })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as {
          token?: string
          serverUrl?: string
          error?: string
        }
        if (!r.ok) {
          throw new Error(d.error || `Token request failed (${r.status})`)
        }
        if (!d.token || !d.serverUrl) {
          throw new Error(
            d.error ||
              'LiveKit server URL or token missing. Configure LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.',
          )
        }
        return connect(d.token, d.serverUrl)
      })
      .catch((err) => {
        const e = err instanceof Error ? err : new Error('Token fetch failed')
        if (mountedRef.current) setError(e)
        onError?.(e)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, autoConnect, initialToken, initialServerUrl])

  const value: LiveRoomContextValue = {
    room,
    connectionState,
    localParticipant: room.localParticipant,
    remoteParticipants,
    activeSpeakers,
    error,
    connect,
    disconnect,
  }

  return (
    <LiveRoomContext.Provider value={value}>
      {typeof children === 'function' ? children(value) : children}
    </LiveRoomContext.Provider>
  )
}
