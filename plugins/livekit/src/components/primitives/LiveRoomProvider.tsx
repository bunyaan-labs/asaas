'use client'
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState, ExternalE2EEKeyProvider } from 'livekit-client'
import type { LocalParticipant, RemoteParticipant } from 'livekit-client'
import { RoomAudioRenderer } from './RoomAudioRenderer'
import { useLiveKitClient } from './LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'
import type { ChatMessage } from '../../hooks/useLiveChat'

const MAX_CHAT_MESSAGES = 500
const CHAT_TOPIC = 'chat'

export interface LiveRoomContextValue {
  room: Room | null
  roomSlug: string
  inWaitingRoom: boolean
  connectionState: ConnectionState
  localParticipant: LocalParticipant | null
  remoteParticipants: RemoteParticipant[]
  activeSpeakers: RemoteParticipant[]
  error: Error | null
  connect: (token: string, serverUrl: string) => Promise<void>
  disconnect: () => Promise<void>
  /** Session-scoped in-memory chat history (persists across sidebar/tab switches). */
  chatMessages?: ChatMessage[]
  chatUnreadCount?: number
  sendChatMessage?: (text: string) => void
  clearChatUnread?: () => void
}

export const LiveRoomContext = createContext<LiveRoomContextValue | null>(null)

export function useLiveRoomContext(): LiveRoomContextValue {
  const ctx = useContext(LiveRoomContext)
  if (!ctx) throw new Error('useLiveRoomContext must be used inside <LiveRoomProvider>')
  return ctx
}

export interface LiveRoomE2EEConfig {
  passphrase: string
  worker: Worker
}

export interface LiveRoomProviderProps {
  slug: string
  token?: string
  serverUrl?: string
  client?: LiveKitApiClient
  autoConnect?: boolean
  renderAudio?: boolean
  e2ee?: LiveRoomE2EEConfig
  password?: string
  onConnected?: (room: Room) => void
  onDisconnected?: () => void
  onError?: (err: Error) => void
  children: React.ReactNode | ((ctx: LiveRoomContextValue) => React.ReactNode)
}

type E2EERoom = Room & { setE2EEEnabled?: (enabled: boolean) => Promise<void> }

export function LiveRoomProvider({
  slug,
  token: initialToken,
  serverUrl: initialServerUrl,
  client: clientOverride,
  autoConnect = true,
  renderAudio = true,
  e2ee,
  password,
  onConnected,
  onDisconnected,
  onError,
  children,
}: LiveRoomProviderProps) {
  const client = useLiveKitClient(clientOverride)
  const keyProviderRef = useRef<ExternalE2EEKeyProvider | null>(null)
  const [room] = useState(() => {
    if (e2ee) {
      const keyProvider = new ExternalE2EEKeyProvider()
      keyProviderRef.current = keyProvider
      return new Room({ e2ee: { keyProvider, worker: e2ee.worker } } as any)
    }
    return new Room()
  })
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected)
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([])
  const [activeSpeakers, setActiveSpeakers] = useState<RemoteParticipant[]>([])
  const [inWaitingRoom, setInWaitingRoom] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatUnreadCount, setChatUnreadCount] = useState(0)
  const mountedRef = useRef(true)
  const chatSeqRef = useRef(0)

  // Reset in-memory chat history only when switching to a different room slug
  useEffect(() => {
    setChatMessages([])
    setChatUnreadCount(0)
  }, [slug])

  // Subscribe to chat packets at the room provider level so messages persist
  // and continue arriving even when the chat panel/tab is closed or unmounted.
  useEffect(() => {
    const handleData = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== CHAT_TOPIC) return
      try {
        const decoded = new TextDecoder().decode(payload)
        const parsed = JSON.parse(decoded) as { type?: string; text?: string }
        if (parsed.type !== 'chat' || typeof parsed.text !== 'string' || !parsed.text.trim()) return

        chatSeqRef.current += 1
        const msg: ChatMessage = {
          id: `${Date.now()}_${chatSeqRef.current}_remote`,
          identity: participant?.identity ?? 'unknown',
          name: participant?.name ?? participant?.identity ?? 'Unknown',
          text: parsed.text,
          timestamp: Date.now(),
          isLocal: false,
        }
        if (mountedRef.current) {
          setChatMessages((prev) => [...prev.slice(-(MAX_CHAT_MESSAGES - 1)), msg])
          setChatUnreadCount((n) => n + 1)
        }
      } catch {
        // ignore malformed packets
      }
    }

    room.on(RoomEvent.DataReceived, handleData)
    return () => {
      room.off(RoomEvent.DataReceived, handleData)
    }
  }, [room])

  const sendChatMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const local = room.localParticipant
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'chat', text: trimmed }))
      void local.publishData(payload, { reliable: true, topic: CHAT_TOPIC })

      chatSeqRef.current += 1
      const msg: ChatMessage = {
        id: `${Date.now()}_${chatSeqRef.current}_local`,
        identity: local.identity,
        name: local.name ?? local.identity,
        text: trimmed,
        timestamp: Date.now(),
        isLocal: true,
      }
      setChatMessages((prev) => [...prev.slice(-(MAX_CHAT_MESSAGES - 1)), msg])
    },
    [room],
  )

  const clearChatUnread = useCallback(() => setChatUnreadCount(0), [])

  const updateRemote = useCallback(() => {
    if (!mountedRef.current) return
    setRemoteParticipants(Array.from(room.remoteParticipants.values()))
  }, [room])

  useEffect(() => {
    mountedRef.current = true
    const onStateChanged = (s: ConnectionState) => {
      if (mountedRef.current) setConnectionState(s)
    }
    const onRoomConnected = () => {
      updateRemote()
      onConnected?.(room)
    }
    const onRoomDisconnected = () => {
      setRemoteParticipants([])
      onDisconnected?.()
    }
    const onActiveSpeakers = (speakers: Array<{ isLocal: boolean }>) => {
      setActiveSpeakers(speakers.filter((s) => !s.isLocal) as RemoteParticipant[])
    }

    room
      .on(RoomEvent.ConnectionStateChanged, onStateChanged)
      .on(RoomEvent.Connected, onRoomConnected)
      .on(RoomEvent.Disconnected, onRoomDisconnected)
      .on(RoomEvent.ParticipantConnected, updateRemote)
      .on(RoomEvent.ParticipantDisconnected, updateRemote)
      .on(RoomEvent.TrackSubscribed, updateRemote)
      .on(RoomEvent.TrackUnsubscribed, updateRemote)
      .on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers)

    return () => {
      mountedRef.current = false
      room.removeAllListeners()
      void room.disconnect()
    }
  }, [room, updateRemote, onConnected, onDisconnected])

  const connect = useCallback(
    async (token: string, serverUrl: string) => {
      try {
        setError(null)
        if (e2ee?.passphrase && keyProviderRef.current) {
          await keyProviderRef.current.setKey(e2ee.passphrase)
          await (room as E2EERoom).setE2EEEnabled?.(true)
        }
        await room.connect(serverUrl, token)
      } catch (err) {
        const e = err instanceof Error ? err : new Error('Connection failed')
        if (mountedRef.current) setError(e)
        onError?.(e)
      }
    },
    [room, e2ee?.passphrase, onError],
  )

  const disconnect = useCallback(async () => {
    await room.disconnect()
  }, [room])

  // Auto-connect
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
      .then((d) => {
        if (!d.token || !d.serverUrl) {
          throw new Error(
            'LiveKit server URL or token missing. Configure LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.',
          )
        }
        if (mountedRef.current) setInWaitingRoom(Boolean(d.inWaitingRoom))
        return connect(d.token, d.serverUrl)
      })
      .catch((err) => {
        const e = err instanceof Error ? err : new Error('Token fetch failed')
        if (mountedRef.current) setError(e)
        onError?.(e)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, autoConnect, initialToken, initialServerUrl, password, client])

  const value: LiveRoomContextValue = {
    room,
    roomSlug: slug,
    inWaitingRoom,
    connectionState,
    localParticipant: room.localParticipant,
    remoteParticipants,
    activeSpeakers,
    error,
    connect,
    disconnect,
    chatMessages,
    chatUnreadCount,
    sendChatMessage,
    clearChatUnread,
  }

  return (
    <LiveRoomContext.Provider value={value}>
      {renderAudio && <RoomAudioRenderer />}
      {typeof children === 'function' ? children(value) : children}
    </LiveRoomContext.Provider>
  )
}
