'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'

const BREAKOUT_TOPIC = LIVEKIT_DATA_TOPICS.breakout

export interface BreakoutRoom {
  id: string
  name: string
  participants: string[]
}

export interface UseBreakoutRoomsReturn {
  breakoutRooms: BreakoutRoom[]
  activeBreakoutRoomId: string | null
  timeRemaining: number
  createBreakoutRooms: (count: number, durationSeconds: number, autoAssign?: boolean) => void
  transferParticipant: (identity: string, targetRoomId: string) => void
  broadcastAnnouncement: (message: string) => void
  endBreakoutRooms: () => void
}

export function useBreakoutRooms(): UseBreakoutRoomsReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [breakoutRooms, setBreakoutRooms] = useState<BreakoutRoom[]>([])
  const [activeBreakoutRoomId, setActiveBreakoutRoomId] = useState<string | null>(null)
  const [timeRemaining, setTimeRemaining] = useState(0)
  const [endsAt, setEndsAt] = useState<number | null>(null)

  const broadcast = useCallback(
    (data: Record<string, unknown>) => {
      if (!roomSlug) return
      void client
        .broadcastData(roomSlug, { topic: BREAKOUT_TOPIC, data: { type: 'breakout', ...data } })
        .catch(() => {
          /* surface via caller if needed */
        })
    },
    [client, roomSlug],
  )

  // Countdown timer
  useEffect(() => {
    if (!endsAt) { setTimeRemaining(0); return }
    const tick = () => {
      const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
      setTimeRemaining(remaining)
      if (remaining === 0) {
        setBreakoutRooms([])
        setActiveBreakoutRoomId(null)
        setEndsAt(null)
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [endsAt])

  // Only honor server-originated breakout events (`!participant`) to prevent participant spoofing.
  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== BREAKOUT_TOPIC) return
      if (participant) return
      const data = decodeDataPacket<{
        type?: string
        action?: string
        rooms?: BreakoutRoom[]
        endsAt?: number
        targetIdentity?: string
        targetRoomId?: string
        message?: string
      }>(payload)
      if (!data || data.type !== 'breakout') return
      switch (data.action) {
        case 'start':
          if (data.rooms) setBreakoutRooms(data.rooms)
          if (data.endsAt) setEndsAt(data.endsAt)
          if (data.rooms && room.localParticipant) {
            const myRoom = data.rooms.find((r) =>
              r.participants.includes(room.localParticipant.identity),
            )
            if (myRoom) setActiveBreakoutRoomId(myRoom.id)
          }
          break
        case 'transfer':
          if (
            data.targetIdentity === room.localParticipant.identity &&
            data.targetRoomId
          ) {
            setActiveBreakoutRoomId(data.targetRoomId)
          }
          break
        case 'end':
          setBreakoutRooms([])
          setActiveBreakoutRoomId(null)
          setEndsAt(null)
          break
      }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room])

  const createBreakoutRooms = useCallback(
    (count: number, durationSeconds: number, autoAssign = true) => {
      const allParticipants = Array.from(room?.remoteParticipants.values() ?? []).map(
        (p) => p.identity,
      )
      const rooms: BreakoutRoom[] = Array.from({ length: count }, (_, i) => ({
        id: `breakout_${i + 1}_${Date.now()}`,
        name: `Room ${i + 1}`,
        participants: [],
      }))

      if (autoAssign) {
        allParticipants.forEach((identity, idx) => {
          rooms[idx % count]!.participants.push(identity)
        })
      }

      const newEndsAt = Date.now() + durationSeconds * 1000
      setBreakoutRooms(rooms)
      setEndsAt(newEndsAt)
      broadcast({ action: 'start', rooms, endsAt: newEndsAt })
    },
    [room, broadcast],
  )

  const transferParticipant = useCallback(
    (identity: string, targetRoomId: string) => {
      setBreakoutRooms((prev) =>
        prev.map((r) => ({
          ...r,
          participants: r.id === targetRoomId
            ? [...r.participants, identity]
            : r.participants.filter((p) => p !== identity),
        })),
      )
      broadcast({ action: 'transfer', targetIdentity: identity, targetRoomId })
    },
    [broadcast],
  )

  const broadcastAnnouncement = useCallback(
    (message: string) => {
      broadcast({ action: 'announce', message })
    },
    [broadcast],
  )

  const endBreakoutRooms = useCallback(() => {
    setBreakoutRooms([])
    setActiveBreakoutRoomId(null)
    setEndsAt(null)
    broadcast({ action: 'end' })
  }, [broadcast])

  return {
    breakoutRooms,
    activeBreakoutRoomId,
    timeRemaining,
    createBreakoutRooms,
    transferParticipant,
    broadcastAnnouncement,
    endBreakoutRooms,
  }
}
