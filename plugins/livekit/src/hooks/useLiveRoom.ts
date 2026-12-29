'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState } from 'livekit-client'
import type { LocalParticipant, RemoteParticipant } from 'livekit-client'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import type { LiveKitApiClient } from '../sdk/client'

export type LiveRoomConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

export interface UseLiveRoomOptions {
  /** Pre-fetched token. If omitted, hook fetches via `LiveKitApiClient.getToken`. */
  token?: string
  /** LiveKit server URL paired with a pre-fetched token. */
  serverUrl?: string
  /** Optional room password forwarded when fetching a token. */
  password?: string
  /** Optional custom API client (for mobile / cross-origin / Bearer auth). */
  client?: LiveKitApiClient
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
  const {
    token: initialToken,
    serverUrl: initialServerUrl,
    password,
    client: clientOverride,
    autoConnect = true,
    onConnected,
    onDisconnected,
    onError,
  } = options
  const client = useLiveKitClient(clientOverride)

  const [room] = useState(() => new Room())
  const [connectionState, setConnectionState] = useState<LiveRoomConnectionState>('disconnected')
  const [error, setError] = useState<Error | null>(null)
  const [participants, setParticipants] = useState<(LocalParticipant | RemoteParticipant)[]>([])
  const [activeSpeaker, setActiveSpeaker] = useState<RemoteParticipant | null>(null)
  const mountedRef = useRef(true)
  const connectAttemptRef = useRef(0)
  const onConnectedRef = useRef(onConnected)
  const onDisconnectedRef = useRef(onDisconnected)
  const onErrorRef = useRef(onError)
  onConnectedRef.current = onConnected
  onDisconnectedRef.current = onDisconnected
  onErrorRef.current = onError

  const updateParticipants = useCallback(() => {
    if (!mountedRef.current) return
    setParticipants([room.localParticipant, ...Array.from(room.remoteParticipants.values())])
  }, [room])

  useEffect(() => {
    mountedRef.current = true

    const onStateChanged = (state: ConnectionState) => {
      if (!mountedRef.current) return
      const map: Record<string, LiveRoomConnectionState> = {
        [ConnectionState.Disconnected]: 'disconnected',
        [ConnectionState.Connecting]: 'connecting',
        [ConnectionState.Connected]: 'connected',
        [ConnectionState.Reconnecting]: 'reconnecting',
      }
      setConnectionState(map[state] ?? 'disconnected')
    }

    const onRoomConnected = () => {
      if (!mountedRef.current) return
      setError(null)
      updateParticipants()
      onConnectedRef.current?.(room)
    }

    const onRoomDisconnected = () => {
      if (mountedRef.current) {
        setParticipants([])
        setActiveSpeaker(null)
      }
      onDisconnectedRef.current?.()
    }

    const onActiveSpeakers = (speakers: Array<{ isLocal: boolean }>) => {
      const remote = speakers.find((s) => !s.isLocal)
      if (mountedRef.current) {
        setActiveSpeaker(
          remote && 'identity' in remote ? (remote as unknown as RemoteParticipant) : null,
        )
      }
    }

    room
      .on(RoomEvent.ConnectionStateChanged, onStateChanged)
      .on(RoomEvent.Connected, onRoomConnected)
      .on(RoomEvent.Reconnected, updateParticipants)
      .on(RoomEvent.Disconnected, onRoomDisconnected)
      .on(RoomEvent.ParticipantConnected, updateParticipants)
      .on(RoomEvent.ParticipantDisconnected, updateParticipants)
      .on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers)
      .on(RoomEvent.TrackSubscribed, updateParticipants)
      .on(RoomEvent.TrackUnsubscribed, updateParticipants)

    return () => {
      mountedRef.current = false
      connectAttemptRef.current += 1
      room
        .off(RoomEvent.ConnectionStateChanged, onStateChanged)
        .off(RoomEvent.Connected, onRoomConnected)
        .off(RoomEvent.Reconnected, updateParticipants)
        .off(RoomEvent.Disconnected, onRoomDisconnected)
        .off(RoomEvent.ParticipantConnected, updateParticipants)
        .off(RoomEvent.ParticipantDisconnected, updateParticipants)
        .off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers)
        .off(RoomEvent.TrackSubscribed, updateParticipants)
        .off(RoomEvent.TrackUnsubscribed, updateParticipants)
      void room.disconnect()
    }
  }, [room, updateParticipants])

  const connect = useCallback(
    async (token: string, serverUrl: string) => {
      const attemptId = ++connectAttemptRef.current
      try {
        setError(null)
        setConnectionState('connecting')
        await room.connect(serverUrl, token)
        if (!mountedRef.current || attemptId !== connectAttemptRef.current) return
        if (typeof room.startAudio === 'function') {
          void room.startAudio().catch(() => {})
        }
      } catch (err) {
        if (!mountedRef.current || attemptId !== connectAttemptRef.current) return
        const e = err instanceof Error ? err : new Error('Connection failed')
        setError(e)
        setConnectionState('error')
        onErrorRef.current?.(e)
      }
    },
    [room],
  )

  const disconnect = useCallback(async () => {
    connectAttemptRef.current += 1
    await room.disconnect()
  }, [room])

  // Auto-connect using pre-fetched token+serverUrl OR fetching from /api/livekit/token
  useEffect(() => {
    if (!autoConnect) return

    if (initialToken && initialServerUrl) {
      void connect(initialToken, initialServerUrl)
      return
    }

    void client
      .getToken({
        roomSlug: slug,
        participantName: 'Guest',
        ...(password ? { password } : {}),
      })
      .then((data) => {
        if (!data.token || !data.serverUrl) {
          throw new Error('LiveKit server URL or token missing.')
        }
        return connect(data.token, data.serverUrl)
      })
      .catch((err) => {
        const e = err instanceof Error ? err : new Error('Failed to fetch token')
        if (mountedRef.current) {
          setError(e)
          setConnectionState('error')
        }
        onError?.(e)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, autoConnect, initialToken, initialServerUrl, password, client])

  return { room, connectionState, error, participants, activeSpeaker, connect, disconnect }
}
