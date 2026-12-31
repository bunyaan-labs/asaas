'use client'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ConnectionState, RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import {
  decodeDataPacket,
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type HandRaiseDataPacket,
} from '../sdk/protocol'
import { isHostParticipant, isWaitingRoomParticipant } from '../utils/participantRole'
import { playHandRaiseSound } from '../utils/notificationSound'

export interface RaisedHandRawEntry {
  identity: string
  name: string
  raisedAt: number
}

export interface RaisedHandEntry extends RaisedHandRawEntry {
  order: number
}

export interface UseLiveHandRaiseOptions {
  enabled?: boolean
  playSound?: boolean
  isHost?: boolean
  hostId?: string
}

export interface UseLiveHandRaiseReturn {
  raisedHands: RaisedHandEntry[]
  raisedByIdentity: Record<string, RaisedHandEntry>
  isLocalHandRaised: boolean
  localHandOrder: number | null
  totalRaisedHands: number
  raiseHand: () => void
  lowerHand: () => void
  toggleHandRaise: () => void
  lowerParticipantHand: (identity: string) => void
}

/**
 * Deduplicates raised-hand entries by participant identity (preserving the
 * earliest `raisedAt`), sorts strictly FIFO by `raisedAt` ascending with a
 * deterministic `identity` tie-break, and assigns 1-based queue order.
 */
export function sortRaisedHands(entries: RaisedHandRawEntry[]): RaisedHandEntry[] {
  const byId = new Map<string, RaisedHandRawEntry>()
  for (const entry of entries) {
    if (!entry || typeof entry.identity !== 'string' || !entry.identity.trim()) continue
    const identity = entry.identity.trim()
    const raisedAt =
      typeof entry.raisedAt === 'number' && Number.isFinite(entry.raisedAt)
        ? entry.raisedAt
        : Date.now()
    const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : identity

    const existing = byId.get(identity)
    if (!existing || raisedAt < existing.raisedAt) {
      byId.set(identity, { identity, name, raisedAt })
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => {
      if (a.raisedAt !== b.raisedAt) return a.raisedAt - b.raisedAt
      return a.identity.localeCompare(b.identity)
    })
    .map((entry, idx) => ({ ...entry, order: idx + 1 }))
}

export function useLiveHandRaise(
  options: UseLiveHandRaiseOptions = {},
): UseLiveHandRaiseReturn {
  const { enabled = true, playSound = true, isHost = false, hostId } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const inWaitingRoom = Boolean(ctx?.inWaitingRoom)

  const handsMapRef = useRef<Map<string, RaisedHandRawEntry>>(new Map())
  const [raisedHands, setRaisedHands] = useState<RaisedHandEntry[]>([])

  const commitMap = useCallback(() => {
    setRaisedHands(sortRaisedHands(Array.from(handsMapRef.current.values())))
  }, [])

  const publishPacket = useCallback(
    (packet: HandRaiseDataPacket) => {
      if (!room || room.state !== ConnectionState.Connected || !room.localParticipant) return
      void room.localParticipant
        .publishData(encodeDataPacket(packet), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.handRaise,
        })
        .catch(() => {
          // Ignore transient publish errors while reconnecting
        })
    },
    [room],
  )

  useEffect(() => {
    if (!room || !enabled || inWaitingRoom) return

    const sendSyncRequest = () => {
      if (room.state !== ConnectionState.Connected || !room.localParticipant) return
      publishPacket({
        type: 'hand_raise',
        action: 'sync_request',
        identity: room.localParticipant.identity,
      })
    }

    const handleData = (
      payload: Uint8Array,
      participant?: {
        identity?: string
        name?: string
        metadata?: string
        isLocal?: boolean
        permissions?: { canPublish?: boolean; canSubscribe?: boolean }
      },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== LIVEKIT_DATA_TOPICS.handRaise) return
      if (participant && isWaitingRoomParticipant(participant)) return

      const data = decodeDataPacket<HandRaiseDataPacket>(payload)
      if (!data || data.type !== 'hand_raise') return

      const senderIdentity = participant?.identity ?? data.identity
      if (!senderIdentity) return

      if (data.action === 'raise') {
        const alreadyRaised = handsMapRef.current.has(senderIdentity)
        const incomingTime =
          typeof data.raisedAt === 'number' && Number.isFinite(data.raisedAt)
            ? data.raisedAt
            : Date.now()
        const existing = handsMapRef.current.get(senderIdentity)
        const raisedAt = existing ? Math.min(existing.raisedAt, incomingTime) : incomingTime
        const name = participant?.name || data.name || existing?.name || senderIdentity

        handsMapRef.current.set(senderIdentity, { identity: senderIdentity, name, raisedAt })
        commitMap()
        if (!alreadyRaised && playSound) {
          playHandRaiseSound()
        }
        return
      }

      if (data.action === 'lower') {
        const targetIdentity = data.identity || senderIdentity
        const canLower =
          senderIdentity === targetIdentity ||
          !participant ||
          isHostParticipant(participant, { hostId })
        if (!canLower) return
        if (handsMapRef.current.delete(targetIdentity)) {
          commitMap()
        }
        return
      }

      if (data.action === 'sync_request') {
        if (handsMapRef.current.size > 0 && room.localParticipant) {
          publishPacket({
            type: 'hand_raise',
            action: 'sync_state',
            identity: room.localParticipant.identity,
            hands: Array.from(handsMapRef.current.values()),
          })
        }
        return
      }

      if (data.action === 'sync_state' && Array.isArray(data.hands)) {
        const connectedIds = new Set<string>()
        if (room.localParticipant?.identity) {
          connectedIds.add(room.localParticipant.identity)
        }
        for (const rp of room.remoteParticipants.values()) {
          connectedIds.add(rp.identity)
        }

        let changed = false
        for (const item of data.hands) {
          if (!item || typeof item.identity !== 'string' || !item.identity.trim()) continue
          if (connectedIds.size > 0 && !connectedIds.has(item.identity)) continue
          const raisedAt =
            typeof item.raisedAt === 'number' && Number.isFinite(item.raisedAt)
              ? item.raisedAt
              : Date.now()
          const name =
            typeof item.name === 'string' && item.name.trim() ? item.name.trim() : item.identity
          const existing = handsMapRef.current.get(item.identity)
          if (!existing || raisedAt < existing.raisedAt) {
            handsMapRef.current.set(item.identity, { identity: item.identity, name, raisedAt })
            changed = true
          }
        }
        if (changed) {
          commitMap()
        }
      }
    }

    const handleParticipantDisconnected = (participant: { identity?: string }) => {
      if (participant?.identity && handsMapRef.current.delete(participant.identity)) {
        commitMap()
      }
    }

    const handleDisconnected = () => {
      if (handsMapRef.current.size > 0) {
        handsMapRef.current.clear()
        commitMap()
      }
    }

    if (room.state === ConnectionState.Connected) {
      sendSyncRequest()
    }

    room
      .on(RoomEvent.DataReceived, handleData as any)
      .on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
      .on(RoomEvent.Connected, sendSyncRequest)
      .on(RoomEvent.Reconnected, sendSyncRequest)
      .on(RoomEvent.Disconnected, handleDisconnected)

    return () => {
      room
        .off(RoomEvent.DataReceived, handleData as any)
        .off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected as any)
        .off(RoomEvent.Connected, sendSyncRequest)
        .off(RoomEvent.Reconnected, sendSyncRequest)
        .off(RoomEvent.Disconnected, handleDisconnected)
    }
  }, [commitMap, enabled, hostId, inWaitingRoom, playSound, publishPacket, room])

  const raiseHand = useCallback(() => {
    if (!enabled || inWaitingRoom || !room?.localParticipant) return
    const local = room.localParticipant
    const identity = local.identity
    if (!identity || handsMapRef.current.has(identity)) return

    const raisedAt = Date.now()
    const name = local.name || identity
    handsMapRef.current.set(identity, { identity, name, raisedAt })
    commitMap()
    if (playSound) {
      playHandRaiseSound()
    }
    publishPacket({
      type: 'hand_raise',
      action: 'raise',
      identity,
      name,
      raisedAt,
    })
  }, [commitMap, enabled, inWaitingRoom, playSound, publishPacket, room])

  const lowerHand = useCallback(() => {
    if (!room?.localParticipant) return
    const identity = room.localParticipant.identity
    if (!identity) return
    if (handsMapRef.current.delete(identity)) {
      commitMap()
    }
    publishPacket({
      type: 'hand_raise',
      action: 'lower',
      identity,
    })
  }, [commitMap, publishPacket, room])

  const lowerParticipantHand = useCallback(
    (targetIdentity: string) => {
      if (!room?.localParticipant || !targetIdentity) return
      const localIdentity = room.localParticipant.identity
      if (targetIdentity !== localIdentity && !isHost) return
      if (handsMapRef.current.delete(targetIdentity)) {
        commitMap()
      }
      publishPacket({
        type: 'hand_raise',
        action: 'lower',
        identity: targetIdentity,
      })
    },
    [commitMap, isHost, publishPacket, room],
  )

  const localIdentity = room?.localParticipant?.identity ?? ''

  const raisedByIdentity = useMemo(() => {
    const record: Record<string, RaisedHandEntry> = {}
    for (const entry of raisedHands) {
      record[entry.identity] = entry
    }
    return record
  }, [raisedHands])

  const localEntry = localIdentity ? raisedByIdentity[localIdentity] : undefined
  const isLocalHandRaised = Boolean(localEntry)
  const localHandOrder = localEntry?.order ?? null

  const toggleHandRaise = useCallback(() => {
    if (isLocalHandRaised) {
      lowerHand()
    } else {
      raiseHand()
    }
  }, [isLocalHandRaised, lowerHand, raiseHand])

  return {
    raisedHands,
    raisedByIdentity,
    isLocalHandRaised,
    localHandOrder,
    totalRaisedHands: raisedHands.length,
    raiseHand,
    lowerHand,
    toggleHandRaise,
    lowerParticipantHand,
  }
}
