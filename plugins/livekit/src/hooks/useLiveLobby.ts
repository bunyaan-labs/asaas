'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'
import type { LobbyDataPacket } from '../sdk/protocol'

const LOBBY_TOPIC = LIVEKIT_DATA_TOPICS.lobby

export interface WaitingParticipant {
  identity: string
  name: string
  requestedAt: number
}

export interface UseLiveLobbyReturn {
  inWaitingRoom: boolean
  waitingParticipants: WaitingParticipant[]
  admitParticipant: (identity: string) => void
  admitAll: () => void
  declineParticipant: (identity: string) => void
  requestAdmission: (name: string) => void
}

export function useLiveLobby(): UseLiveLobbyReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [inWaitingRoom, setInWaitingRoom] = useState(Boolean(ctx?.inWaitingRoom))
  const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipant[]>([])

  useEffect(() => {
    if (ctx?.inWaitingRoom) {
      setInWaitingRoom(true)
    }
  }, [ctx?.inWaitingRoom])

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = encodeDataPacket({ type: 'lobby', ...data })
      void room.localParticipant.publishData(payload, { reliable: true, topic: LOBBY_TOPIC })
    },
    [room],
  )

  useEffect(() => {
    if (!room) return

    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LOBBY_TOPIC) return
      const data = decodeDataPacket<LobbyDataPacket>(payload)
      if (!data || data.type !== 'lobby') return

        switch (data.action) {
          case 'request':
            setWaitingParticipants((prev) => {
              const reqIdentity = participant?.identity ?? data.identity ?? ''
              if (!reqIdentity || prev.some((p) => p.identity === reqIdentity)) return prev
              return [
                ...prev,
                {
                  identity: reqIdentity,
                  name: data.name ?? participant?.name ?? 'Unknown',
                  requestedAt: Date.now(),
                },
              ]
            })
            break
          case 'admit':
            // Only honor server-originated admit packets (`!participant`) sent by /lobby/admit
            if (participant) return
            if (data.identity === room.localParticipant.identity) {
              setInWaitingRoom(false)
            }
            setWaitingParticipants((prev) => prev.filter((p) => p.identity !== data.identity))
            break
          case 'decline':
            // Only honor server-originated decline packets (`!participant`)
            if (participant) return
            if (data.identity === room.localParticipant.identity) {
              setInWaitingRoom(false)
            }
            setWaitingParticipants((prev) => prev.filter((p) => p.identity !== data.identity))
            break
        }
    }

    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room])

  const requestAdmission = useCallback(
    (name: string) => {
      setInWaitingRoom(true)
      publish({
        action: 'request',
        identity: room?.localParticipant.identity,
        name,
      })
    },
    [publish, room],
  )

  const admitParticipant = useCallback(
    (identity: string) => {
      if (roomSlug) {
        void client.admitLobbyParticipant(roomSlug, identity).catch(() => {
          /* surface via error boundary / caller */
        })
      }
      setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
    },
    [client, roomSlug],
  )

  const admitAll = useCallback(() => {
    if (roomSlug) {
      waitingParticipants.forEach((p) => {
        void client.admitLobbyParticipant(roomSlug, p.identity).catch(() => {})
      })
    }
    setWaitingParticipants([])
  }, [client, roomSlug, waitingParticipants])

  const declineParticipant = useCallback(
    (identity: string) => {
      if (roomSlug) {
        void client.declineLobbyParticipant(roomSlug, identity).catch(() => {})
      }
      setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
    },
    [client, roomSlug],
  )

  return {
    inWaitingRoom,
    waitingParticipants,
    admitParticipant,
    admitAll,
    declineParticipant,
    requestAdmission,
  }
}
