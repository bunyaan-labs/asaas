'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState } from 'livekit-client'
import type { LocalParticipant, RemoteParticipant } from 'livekit-client'

export type LiveRoomConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'

export interface UseLiveRoomOptions {
  /** Pre-fetched token. If omitted, hook fetches from /api/livekit/token. */
  token?: string
  /** Auto-connect on mount. @default true */
  autoConnect?: boolean
  /** Called when connection is established. */
  onConnected?: (room: Room) => void
  /** Called when disconnected. */
  onDisconnected?: () => void
  /** Called on connection error. */
  onError?: (error: Error) => void
}

export interface UseLiveRoomReturn {
  room: Room | null
  connectionState: LiveRoomConnectionState
  error: Error | null
  participants: (LocalParticipant | RemoteParticipant)[]
  activeSpeaker: RemoteParticipant | null
  connect: (token: string, serverUrl: string) => Promise<void>
  disconnect: () => Promise<void>
}

export function useLiveRoom(slug: string, options: UseLiveRoomOptions = {}): UseLiveRoomReturn {
  const { token: initialToken, autoConnect = true, onConnected, onDisconnected, onError } = options

  const [room] = useState(() => new Room())
  const [connectionState, setConnectionState] = useState<LiveRoomConnectionState>('disconnected')
  const [error, setError] = useState<Error | null>(null)
  const [participants, setParticipants] = useState<(LocalParticipant | RemoteParticipant)[]>([])
  const [activeSpeaker, setActiveSpeaker] = useState<RemoteParticipant | null>(null)
  const mountedRef = useRef(true)

  const updateParticipants = useCallback(() => {
    if (!mountedRef.current) return
    setParticipants([room.localParticipant, ...Array.from(room.remoteParticipants.values())])
  }, [room])

  useEffect(() => {
    mountedRef.current = true

    room
      .on(RoomEvent.ConnectionStateChanged, (state) => {
        if (!mountedRef.current) return
        const map: Record<string, LiveRoomConnectionState> = {
          [ConnectionState.Disconnected]: 'disconnected',
          [ConnectionState.Connecting]: 'connecting',
          [ConnectionState.Connected]: 'connected',
          [ConnectionState.Reconnecting]: 'reconnecting',
        }
        setConnectionState(map[state] ?? 'disconnected')
      })
      .on(RoomEvent.Connected, () => {
        updateParticipants()
        onConnected?.(room)
      })
      .on(RoomEvent.Disconnected, () => {
        setParticipants([])
        onDisconnected?.()
      })
      .on(RoomEvent.ParticipantConnected, updateParticipants)
      .on(RoomEvent.ParticipantDisconnected, updateParticipants)
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const remote = speakers.find((s) => !s.isLocal)
        setActiveSpeaker(remote instanceof Object && 'identity' in remote ? remote as RemoteParticipant : null)
      })
      .on(RoomEvent.TrackSubscribed, updateParticipants)
      .on(RoomEvent.TrackUnsubscribed, updateParticipants)

    return () => {
      mountedRef.current = false
      room.removeAllListeners()
    }
  }, [room, updateParticipants, onConnected, onDisconnected])

  const connect = useCallback(
    async (token: string, serverUrl: string) => {
      try {
        setError(null)
        setConnectionState('connecting')
        await room.connect(serverUrl, token)
      } catch (err) {
        const e = err instanceof Error ? err : new Error('Connection failed')
        if (mountedRef.current) {
          setError(e)
          setConnectionState('error')
        }
        onError?.(e)
      }
    },
    [room, onError],
  )

  const disconnect = useCallback(async () => {
    await room.disconnect()
  }, [room])

  // Auto-connect when token is provided
  useEffect(() => {
    if (!autoConnect || !initialToken) return
    void fetch(`/api/livekit/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ roomSlug: slug, participantName: 'Guest', role: 'participant' }),
    })
      .then((r) => r.json())
      .then((data: { token?: string; serverUrl?: string }) => {
        if (data.token && data.serverUrl) {
          return connect(data.token, data.serverUrl)
        }
      })
      .catch((err) => {
        const e = err instanceof Error ? err : new Error('Failed to fetch token')
        setError(e)
        setConnectionState('error')
        onError?.(e)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, autoConnect, initialToken])

  return { room, connectionState, error, participants, activeSpeaker, connect, disconnect }
}
