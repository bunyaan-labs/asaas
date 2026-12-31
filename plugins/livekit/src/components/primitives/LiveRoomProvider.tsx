'use client'
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState, ExternalE2EEKeyProvider } from 'livekit-client'
import type { LocalParticipant, RemoteParticipant } from 'livekit-client'
import { RoomAudioRenderer } from './RoomAudioRenderer'
import { useLiveKitClient } from './LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'
import type { ChatMessage } from '../../hooks/useLiveChat'
import { isWaitingRoomParticipant } from '../../utils/participantRole'

const MAX_CHAT_MESSAGES = 500
const CHAT_TOPIC = 'chat'

export interface LiveRoomContextValue {
  room: Room | null
  roomSlug: string
  inWaitingRoom: boolean
  setInWaitingRoom?: (val: boolean) => void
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
  /** Latest non-fatal media toggle error (e.g. permission denied, HTTP on mobile). */
  mediaError?: string | null
  setMediaError?: (err: string | null) => void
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
  inWaitingRoom?: boolean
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
  inWaitingRoom: initialInWaitingRoom = false,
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
  const [inWaitingRoom, setInWaitingRoom] = useState(Boolean(initialInWaitingRoom))
  const [error, setError] = useState<Error | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatUnreadCount, setChatUnreadCount] = useState(0)
  const mountedRef = useRef(true)
  const chatSeqRef = useRef(0)
  const connectAttemptRef = useRef(0)

  // Keep inWaitingRoom synchronized when caller passes it from pre-fetched token
  useEffect(() => {
    setInWaitingRoom(Boolean(initialInWaitingRoom))
  }, [initialInWaitingRoom])

  // Keep consumer callbacks in refs so inline arrow props never tear down the room
  const onConnectedRef = useRef(onConnected)
  const onDisconnectedRef = useRef(onDisconnected)
  const onErrorRef = useRef(onError)
  onConnectedRef.current = onConnected
  onDisconnectedRef.current = onDisconnected
  onErrorRef.current = onError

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
    setRemoteParticipants(
      Array.from(room.remoteParticipants.values()).filter(
        (p) => !isWaitingRoomParticipant(p),
      ),
    )
  }, [room])

  useEffect(() => {
    mountedRef.current = true
    const onStateChanged = (s: ConnectionState) => {
      if (mountedRef.current) setConnectionState(s)
    }
    const syncLocalPermissions = (
      _prev?: unknown,
      participant?: { isLocal?: boolean; identity?: string; permissions?: { canPublish?: boolean; canSubscribe?: boolean } },
    ) => {
      if (!mountedRef.current) return
      updateRemote()
      const target = participant ?? room.localParticipant
      if (!target) return
      if (participant && !participant.isLocal && participant.identity !== room.localParticipant?.identity) {
        return
      }
      const perm = target.permissions
      if (!perm) return
      if (perm.canPublish === false && perm.canSubscribe === false) {
        setInWaitingRoom(true)
      } else if (perm.canPublish === true || perm.canSubscribe === true) {
        setInWaitingRoom(false)
      }
    }
    const onRoomConnected = () => {
      if (!mountedRef.current) return
      setError(null)
      syncLocalPermissions()
      updateRemote()
      onConnectedRef.current?.(room)
    }
    const onRoomReconnected = () => {
      if (!mountedRef.current) return
      syncLocalPermissions()
      updateRemote()
    }
    const onRoomDisconnected = () => {
      if (mountedRef.current) {
        setRemoteParticipants([])
        setActiveSpeakers([])
      }
      onDisconnectedRef.current?.()
    }
    const onActiveSpeakers = (speakers: Array<{ isLocal: boolean }>) => {
      if (mountedRef.current) {
        setActiveSpeakers(speakers.filter((s) => !s.isLocal) as RemoteParticipant[])
      }
    }

    room
      .on(RoomEvent.ConnectionStateChanged, onStateChanged)
      .on(RoomEvent.Connected, onRoomConnected)
      .on(RoomEvent.Reconnected, onRoomReconnected)
      .on(RoomEvent.Disconnected, onRoomDisconnected)
      .on(RoomEvent.ParticipantConnected, updateRemote)
      .on(RoomEvent.ParticipantDisconnected, updateRemote)
      .on(RoomEvent.ParticipantPermissionsChanged, syncLocalPermissions as any)
      .on(RoomEvent.TrackSubscribed, updateRemote)
      .on(RoomEvent.TrackUnsubscribed, updateRemote)
      .on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers)

    return () => {
      mountedRef.current = false
      // Invalidate any in-flight connect attempt so stale rejections are ignored
      connectAttemptRef.current += 1
      // Remove ONLY this provider's listeners — never call room.removeAllListeners(),
      // which would wipe out child listeners (RoomAudioRenderer, useLiveMedia, DataReceived).
      room
        .off(RoomEvent.ConnectionStateChanged, onStateChanged)
        .off(RoomEvent.Connected, onRoomConnected)
        .off(RoomEvent.Reconnected, onRoomReconnected)
        .off(RoomEvent.Disconnected, onRoomDisconnected)
        .off(RoomEvent.ParticipantConnected, updateRemote)
        .off(RoomEvent.ParticipantDisconnected, updateRemote)
        .off(RoomEvent.ParticipantPermissionsChanged, syncLocalPermissions as any)
        .off(RoomEvent.TrackSubscribed, updateRemote)
        .off(RoomEvent.TrackUnsubscribed, updateRemote)
        .off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers)
      void room.disconnect()
    }
  }, [room, updateRemote])

  const connect = useCallback(
    async (token: string, serverUrl: string) => {
      const attemptId = ++connectAttemptRef.current
      try {
        setError(null)
        setMediaError(null)
        if (e2ee?.passphrase && keyProviderRef.current) {
          await keyProviderRef.current.setKey(e2ee.passphrase)
          await (room as E2EERoom).setE2EEEnabled?.(true)
        }
        await room.connect(serverUrl, token)
        if (!mountedRef.current || attemptId !== connectAttemptRef.current) return
        // Best-effort audio playback unlock on connect (auto-prompts UI fallback if blocked)
        if (typeof room.startAudio === 'function') {
          void room.startAudio().catch(() => {})
        }
      } catch (err) {
        if (!mountedRef.current || attemptId !== connectAttemptRef.current) return
        const e = err instanceof Error ? err : new Error('Connection failed')
        setError(e)
        onErrorRef.current?.(e)
      }
    },
    [room, e2ee?.passphrase],
  )

  const disconnect = useCallback(async () => {
    connectAttemptRef.current += 1
    await room.disconnect()
  }, [room])

  // Auto-connect
  useEffect(() => {
    if (!autoConnect) return
    let cancelled = false
    if (initialToken && initialServerUrl) {
      void connect(initialToken, initialServerUrl)
      return () => {
        cancelled = true
      }
    }
    void client
      .getToken({
        roomSlug: slug,
        participantName: 'Guest',
        ...(password ? { password } : {}),
      })
      .then((d) => {
        if (cancelled || !mountedRef.current) return
        if (!d.token || !d.serverUrl) {
          throw new Error(
            'LiveKit server URL or token missing. Configure your server in Admin → Settings → LiveKit Settings.',
          )
        }
        setInWaitingRoom(Boolean(d.inWaitingRoom))
        return connect(d.token, d.serverUrl)
      })
      .catch((err) => {
        if (cancelled || !mountedRef.current) return
        const e = err instanceof Error ? err : new Error('Token fetch failed')
        setError(e)
        onErrorRef.current?.(e)
      })
    return () => {
      cancelled = true
    }
  }, [slug, autoConnect, initialToken, initialServerUrl, password, client, connect])

  const value: LiveRoomContextValue = {
    room,
    roomSlug: slug,
    inWaitingRoom,
    setInWaitingRoom,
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
    mediaError,
    setMediaError,
  }

  return (
    <LiveRoomContext.Provider value={value}>
      {renderAudio && <RoomAudioRenderer />}
      {typeof children === 'function' ? children(value) : children}
    </LiveRoomContext.Provider>
  )
}
