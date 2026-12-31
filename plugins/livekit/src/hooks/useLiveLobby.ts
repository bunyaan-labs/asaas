'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { ConnectionState, RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'
import type { LobbyDataPacket } from '../sdk/protocol'

const LOBBY_TOPIC = LIVEKIT_DATA_TOPICS.lobby
const LOBBY_POLL_INTERVAL_MS = 3000

export type LobbyStatus = 'none' | 'waiting' | 'admitted' | 'declined'

export interface WaitingParticipant {
  identity: string
  name: string
  requestedAt: number
}

export interface UseLiveLobbyOptions {
  /**
   * When true, polls `GET /api/livekit/rooms/:slug/participants` so the host
   * always sees waiting participants even if they joined before the host arrived
   * or if a live data packet was missed.
   */
  isHost?: boolean
}

export interface UseLiveLobbyReturn {
  inWaitingRoom: boolean
  lobbyStatus: LobbyStatus
  waitingParticipants: WaitingParticipant[]
  error: string | null
  admitParticipant: (identity: string) => void
  admitAll: () => void
  declineParticipant: (identity: string) => void
  requestAdmission: (name: string) => void
}

interface SfuParticipantEntry {
  identity?: string
  name?: string
  permission?: {
    canPublish?: boolean
    canSubscribe?: boolean
  }
}

export function useLiveLobby(options: UseLiveLobbyOptions = {}): UseLiveLobbyReturn {
  const { isHost = false } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const ctxInWaitingRoom = Boolean(ctx?.inWaitingRoom)
  const setCtxInWaitingRoom = ctx?.setInWaitingRoom
  const setCtxMediaError = ctx?.setMediaError
  const client = useLiveKitClient()

  const [inWaitingRoom, setInWaitingRoom] = useState(ctxInWaitingRoom)
  const [lobbyStatus, setLobbyStatus] = useState<LobbyStatus>(
    ctxInWaitingRoom ? 'waiting' : 'none',
  )
  const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipant[]>([])
  const [error, setError] = useState<string | null>(null)
  const lobbyStatusRef = useRef<LobbyStatus>(lobbyStatus)
  lobbyStatusRef.current = lobbyStatus

  const reportError = useCallback(
    (msg: string | null) => {
      setError(msg)
      if (msg) setCtxMediaError?.(msg)
    },
    [setCtxMediaError],
  )

  useEffect(() => {
    if (lobbyStatusRef.current === 'declined') return
    if (ctxInWaitingRoom) {
      setInWaitingRoom(true)
      setLobbyStatus('waiting')
    } else if (lobbyStatusRef.current === 'waiting') {
      setInWaitingRoom(false)
      setLobbyStatus('admitted')
    }
  }, [ctxInWaitingRoom])

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant || room.state !== ConnectionState.Connected) return
      const payload = encodeDataPacket({ type: 'lobby', ...data })
      void room.localParticipant
        .publishData(payload, { reliable: true, topic: LOBBY_TOPIC })
        .catch(() => {
          // Ignore transient publish errors while connecting/reconnecting
        })
    },
    [room],
  )

  const sendSelfLobbyRequest = useCallback(() => {
    const lp = room?.localParticipant
    if (!room || !lp || room.state !== ConnectionState.Connected) return
    if (!lp.identity) return
    publish({
      action: 'request',
      identity: lp.identity,
      name: lp.name || lp.identity,
    })
  }, [publish, room])

  // Sync lobby queue authoritatively from SFU for hosts/admins (handles late-joining hosts)
  const syncWaitingFromServer = useCallback(async () => {
    if (!isHost || !roomSlug) return
    try {
      const res = await client.getParticipants(roomSlug)
      const list = Array.isArray(res?.participants)
        ? (res.participants as SfuParticipantEntry[])
        : []
      const localIdentity = room?.localParticipant?.identity ?? ''
      const serverWaiting = list.filter(
        (p) =>
          typeof p?.identity === 'string' &&
          p.identity.length > 0 &&
          p.identity !== localIdentity &&
          p.permission?.canPublish === false &&
          p.permission?.canSubscribe === false,
      )

      setWaitingParticipants((prev) => {
        const prevMap = new Map(prev.map((item) => [item.identity, item]))
        const next: WaitingParticipant[] = serverWaiting.map((p) => {
          const identity = p.identity as string
          const existing = prevMap.get(identity)
          return {
            identity,
            name: (typeof p.name === 'string' && p.name.trim()) || existing?.name || identity,
            requestedAt: existing?.requestedAt ?? Date.now(),
          }
        })
        if (
          next.length === prev.length &&
          next.every((item, idx) => item.identity === prev[idx]?.identity && item.name === prev[idx]?.name)
        ) {
          return prev
        }
        return next
      })
    } catch {
      // Non-fatal: live DataReceived packets still update the host queue
    }
  }, [client, isHost, room, roomSlug])

  useEffect(() => {
    if (!room) return

    const handleData = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LOBBY_TOPIC) return
      const data = decodeDataPacket<LobbyDataPacket>(payload)
      if (!data || data.type !== 'lobby') return

      switch (data.action) {
        case 'request': {
          const reqIdentity = participant?.identity ?? data.identity ?? ''
          if (!reqIdentity || reqIdentity === room.localParticipant?.identity) return
          setWaitingParticipants((prev) => {
            if (prev.some((p) => p.identity === reqIdentity)) return prev
            return [
              ...prev,
              {
                identity: reqIdentity,
                name: data.name ?? participant?.name ?? reqIdentity,
                requestedAt: Date.now(),
              },
            ]
          })
          break
        }
        case 'admit':
          // Only honor server-originated admit packets (`!participant`) sent by /lobby/admit
          if (participant) return
          if (data.identity === room.localParticipant?.identity) {
            setInWaitingRoom(false)
            setCtxInWaitingRoom?.(false)
            setLobbyStatus('admitted')
          }
          setWaitingParticipants((prev) => prev.filter((p) => p.identity !== data.identity))
          break
        case 'decline':
          // Only honor server-originated decline packets (`!participant`)
          if (participant) return
          if (data.identity === room.localParticipant?.identity) {
            setInWaitingRoom(true)
            setLobbyStatus('declined')
          }
          setWaitingParticipants((prev) => prev.filter((p) => p.identity !== data.identity))
          break
      }
    }

    const handlePermissionsChanged = (
      _prev: unknown,
      participant?: {
        isLocal?: boolean
        identity?: string
        permissions?: { canPublish?: boolean; canSubscribe?: boolean }
      },
    ) => {
      if (!participant) return
      if (!participant.isLocal && participant.identity !== room.localParticipant?.identity) return
      const perm = participant.permissions
      if (!perm) return
      if (perm.canPublish === true || perm.canSubscribe === true) {
        setInWaitingRoom(false)
        setCtxInWaitingRoom?.(false)
        setLobbyStatus('admitted')
      } else if (
        perm.canPublish === false &&
        perm.canSubscribe === false &&
        lobbyStatusRef.current !== 'declined'
      ) {
        setInWaitingRoom(true)
        setCtxInWaitingRoom?.(true)
        setLobbyStatus('waiting')
      }
    }

    const handleParticipantConnected = () => {
      if (inWaitingRoom && lobbyStatusRef.current === 'waiting') {
        sendSelfLobbyRequest()
      }
      if (isHost) {
        void syncWaitingFromServer()
      }
    }

    const handleParticipantDisconnected = (participant?: { identity?: string }) => {
      if (participant?.identity) {
        setWaitingParticipants((prev) => prev.filter((p) => p.identity !== participant.identity))
      }
      if (isHost) {
        void syncWaitingFromServer()
      }
    }

    const handleConnectedOrReconnected = () => {
      const lpPerm = room.localParticipant?.permissions
      if (lpPerm && lpPerm.canPublish === false && lpPerm.canSubscribe === false) {
        if (lobbyStatusRef.current !== 'declined') {
          setInWaitingRoom(true)
          setCtxInWaitingRoom?.(true)
          setLobbyStatus('waiting')
        }
        sendSelfLobbyRequest()
      } else if (lpPerm && (lpPerm.canPublish === true || lpPerm.canSubscribe === true)) {
        setInWaitingRoom(false)
        setCtxInWaitingRoom?.(false)
        setLobbyStatus('admitted')
      } else if (inWaitingRoom && lobbyStatusRef.current === 'waiting') {
        sendSelfLobbyRequest()
      }
      if (isHost) {
        void syncWaitingFromServer()
      }
    }

    room
      .on(RoomEvent.DataReceived, handleData)
      .on(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
      .on(RoomEvent.ParticipantConnected, handleParticipantConnected)
      .on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
      .on(RoomEvent.Connected, handleConnectedOrReconnected)
      .on(RoomEvent.Reconnected, handleConnectedOrReconnected)

    return () => {
      room
        .off(RoomEvent.DataReceived, handleData)
        .off(RoomEvent.ParticipantPermissionsChanged, handlePermissionsChanged as any)
        .off(RoomEvent.ParticipantConnected, handleParticipantConnected)
        .off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
        .off(RoomEvent.Connected, handleConnectedOrReconnected)
        .off(RoomEvent.Reconnected, handleConnectedOrReconnected)
    }
  }, [inWaitingRoom, isHost, room, sendSelfLobbyRequest, setCtxInWaitingRoom, syncWaitingFromServer])

  // Broadcast lobby request automatically once connected while waiting
  useEffect(() => {
    if (!room || !inWaitingRoom || lobbyStatus === 'declined') return
    if (room.state === ConnectionState.Connected) {
      sendSelfLobbyRequest()
    }
  }, [inWaitingRoom, lobbyStatus, room, sendSelfLobbyRequest])

  // Host polling ensures waiting participants are always visible (even if they arrived first)
  useEffect(() => {
    if (!isHost || !roomSlug) return
    void syncWaitingFromServer()
    const timer = setInterval(() => {
      void syncWaitingFromServer()
    }, LOBBY_POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isHost, roomSlug, syncWaitingFromServer])

  const requestAdmission = useCallback(
    (name: string) => {
      setInWaitingRoom(true)
      setCtxInWaitingRoom?.(true)
      setLobbyStatus('waiting')
      publish({
        action: 'request',
        identity: room?.localParticipant?.identity,
        name,
      })
    },
    [publish, room, setCtxInWaitingRoom],
  )

  const admitParticipant = useCallback(
    (identity: string) => {
      if (!roomSlug) return
      reportError(null)
      void client
        .admitLobbyParticipant(roomSlug, identity)
        .then(() => {
          setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
        })
        .catch((err) => {
          reportError(err instanceof Error ? err.message : 'Failed to admit participant.')
          void syncWaitingFromServer()
        })
    },
    [client, reportError, roomSlug, syncWaitingFromServer],
  )

  const admitAll = useCallback(() => {
    if (!roomSlug || waitingParticipants.length === 0) return
    reportError(null)
    const targets = waitingParticipants.map((p) => p.identity)
    void Promise.allSettled(
      targets.map((identity) => client.admitLobbyParticipant(roomSlug, identity)),
    ).then((results) => {
      const succeeded = new Set<string>()
      let failed = 0
      results.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          succeeded.add(targets[idx])
        } else {
          failed += 1
        }
      })
      if (succeeded.size > 0) {
        setWaitingParticipants((prev) => prev.filter((p) => !succeeded.has(p.identity)))
      }
      if (failed > 0) {
        reportError('Failed to admit one or more waiting participants.')
        void syncWaitingFromServer()
      }
    })
  }, [client, reportError, roomSlug, syncWaitingFromServer, waitingParticipants])

  const declineParticipant = useCallback(
    (identity: string) => {
      if (!roomSlug) return
      reportError(null)
      void client
        .declineLobbyParticipant(roomSlug, identity)
        .then(() => {
          setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
        })
        .catch((err) => {
          reportError(err instanceof Error ? err.message : 'Failed to decline participant.')
          void syncWaitingFromServer()
        })
    },
    [client, reportError, roomSlug, syncWaitingFromServer],
  )

  return {
    inWaitingRoom,
    lobbyStatus,
    waitingParticipants,
    error,
    admitParticipant,
    admitAll,
    declineParticipant,
    requestAdmission,
  }
}
