'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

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

  const [breakoutRooms, setBreakoutRooms] = useState<BreakoutRoom[]>([])
  const [activeBreakoutRoomId, setActiveBreakoutRoomId] = useState<string | null>(null)
  const [timeRemaining, setTimeRemaining] = useState(0)
  const [endsAt, setEndsAt] = useState<number | null>(null)

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'breakout', ...data }))
      void room.localParticipant.publishData(payload, { reliable: true })
    },
    [room],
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

  // Listen for breakout events
  useEffect(() => {
    if (!room) return
    const handler = (payload: Uint8Array) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          action?: string
          rooms?: BreakoutRoom[]
          endsAt?: number
          targetIdentity?: string
          targetRoomId?: string
          message?: string
        }
        if (data.type !== 'breakout') return
        switch (data.action) {
          case 'start':
            if (data.rooms) setBreakoutRooms(data.rooms)
            if (data.endsAt) setEndsAt(data.endsAt)
            // Check if local participant is assigned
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
      } catch { /* ignore */ }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => { room.off(RoomEvent.DataReceived, handler) }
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
      publish({ action: 'start', rooms, endsAt: newEndsAt })
    },
    [room, publish],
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
      publish({ action: 'transfer', targetIdentity: identity, targetRoomId })
    },
    [publish],
  )

  const broadcastAnnouncement = useCallback(
    (message: string) => {
      publish({ action: 'announce', message })
    },
    [publish],
  )

  const endBreakoutRooms = useCallback(() => {
    setBreakoutRooms([])
    setActiveBreakoutRoomId(null)
    setEndsAt(null)
    publish({ action: 'end' })
  }, [publish])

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
