'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

const LOBBY_TOPIC = 'lobby'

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

  const [inWaitingRoom, setInWaitingRoom] = useState(false)
  const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipant[]>([])

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'lobby', ...data }))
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
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          action?: string
          identity?: string
          name?: string
        }
        if (data.type !== 'lobby') return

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
      } catch {
        // ignore malformed packets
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
      publish({ action: 'admit', identity })
      setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
    },
    [publish],
  )

  const admitAll = useCallback(() => {
    waitingParticipants.forEach((p) => publish({ action: 'admit', identity: p.identity }))
    setWaitingParticipants([])
  }, [publish, waitingParticipants])

  const declineParticipant = useCallback(
    (identity: string) => {
      publish({ action: 'decline', identity })
      setWaitingParticipants((prev) => prev.filter((p) => p.identity !== identity))
    },
    [publish],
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
