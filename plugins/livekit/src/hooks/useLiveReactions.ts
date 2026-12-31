'use client'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ConnectionState, RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import {
  decodeDataPacket,
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type ReactionDataPacket,
} from '../sdk/protocol'
import { isWaitingRoomParticipant } from '../utils/participantRole'
import { playReactionSound } from '../utils/notificationSound'

export interface LiveKitReactionOption {
  emoji: string
  key: string
  labelEn: string
  labelAr: string
  featured?: boolean
}

export const LIVEKIT_REACTIONS = [
  { emoji: '👍', key: 'like', labelEn: 'Like', labelAr: 'إعجاب' },
  { emoji: '❤️', key: 'love', labelEn: 'Love', labelAr: 'أحببته' },
  { emoji: '👏', key: 'clap', labelEn: 'Clap', labelAr: 'تصفيق' },
  { emoji: '🎉', key: 'celebrate', labelEn: 'Celebrate', labelAr: 'احتفال' },
  { emoji: '😂', key: 'laugh', labelEn: 'Laugh', labelAr: 'ضحك' },
  { emoji: '🔥', key: 'fire', labelEn: 'Fire', labelAr: 'رائع' },
] as const

export const LIVEKIT_BROADCAST_REACTIONS: readonly LiveKitReactionOption[] = [
  { emoji: '❤️', key: 'love', labelEn: 'Love', labelAr: 'أحببته' },
  { emoji: '👍', key: 'like', labelEn: 'Like', labelAr: 'إعجاب' },
  { emoji: '🦁', key: 'lion', labelEn: 'Lion', labelAr: 'أسد', featured: true },
  { emoji: '🔥', key: 'fire', labelEn: 'Fire', labelAr: 'رائع' },
  { emoji: '👏', key: 'clap', labelEn: 'Clap', labelAr: 'تصفيق' },
  { emoji: '🎉', key: 'celebrate', labelEn: 'Celebrate', labelAr: 'احتفال' },
  { emoji: '👑', key: 'crown', labelEn: 'Crown', labelAr: 'تاج', featured: true },
  { emoji: '🚀', key: 'rocket', labelEn: 'Rocket', labelAr: 'صاروخ', featured: true },
  { emoji: '💎', key: 'diamond', labelEn: 'Diamond', labelAr: 'ألماس', featured: true },
  { emoji: '😂', key: 'laugh', labelEn: 'Laugh', labelAr: 'ضحك' },
  { emoji: '🌟', key: 'star', labelEn: 'Star', labelAr: 'نجمة' },
  { emoji: '🌹', key: 'rose', labelEn: 'Rose', labelAr: 'وردة' },
  { emoji: '💯', key: 'hundred', labelEn: '100', labelAr: 'ممتاز' },
  { emoji: '🫶', key: 'heartHands', labelEn: 'Love Hands', labelAr: 'حب ودعم' },
] as const

export const LIVEKIT_FEATURED_REACTION_EMOJIS = new Set<string>(['🦁', '👑', '🚀', '💎'])

const MAX_ACTIVE_REACTIONS = 24
const DEFAULT_TTL_MS = 2800
const SEND_THROTTLE_MS = 180
const LANES = [16, 30, 44, 58, 72, 84, 24, 38, 52, 66, 78] as const

export interface LiveReaction {
  id: string
  emoji: string
  senderIdentity: string
  senderName: string
  timestamp: number
  isLocal?: boolean
  lanePercent: number
  swayPx: number
}

export interface UseLiveReactionsOptions {
  enabled?: boolean
  playSound?: boolean
  ttlMs?: number
}

export interface UseLiveReactionsReturn {
  reactions: LiveReaction[]
  activeByParticipant: Record<string, { id: string; emoji: string }>
  sendReaction: (emoji: string) => void
}

export function useLiveReactions(
  options: UseLiveReactionsOptions = {},
): UseLiveReactionsReturn {
  const { enabled = true, playSound = true, ttlMs = DEFAULT_TTL_MS } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const inWaitingRoom = Boolean(ctx?.inWaitingRoom)

  const [reactions, setReactions] = useState<LiveReaction[]>([])
  const [activeByParticipant, setActiveByParticipant] = useState<
    Record<string, { id: string; emoji: string }>
  >({})

  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const seqRef = useRef(0)
  const lastSentAtRef = useRef(0)
  const laneIdxRef = useRef(0)

  const pushReaction = useCallback(
    (input: {
      id: string
      emoji: string
      senderIdentity: string
      senderName: string
      timestamp: number
      isLocal?: boolean
    }) => {
      const idx = laneIdxRef.current++
      const baseLane = LANES[idx % LANES.length]
      const jitter = ((idx * 7) % 7) - 3
      const lanePercent = Math.min(86, Math.max(14, baseLane + jitter))
      const swayMagnitude = 8 + ((idx * 5) % 11)
      const swayPx = idx % 2 === 0 ? swayMagnitude : -swayMagnitude

      const entry: LiveReaction = {
        ...input,
        lanePercent,
        swayPx,
      }

      setReactions((prev) => [...prev.slice(-(MAX_ACTIVE_REACTIONS - 1)), entry])
      if (entry.senderIdentity) {
        setActiveByParticipant((prev) => ({
          ...prev,
          [entry.senderIdentity]: { id: entry.id, emoji: entry.emoji },
        }))
      }

      if (playSound) {
        playReactionSound(entry.emoji)
      }

      const prevTimer = timersRef.current.get(entry.id)
      if (prevTimer) clearTimeout(prevTimer)

      const timer = setTimeout(() => {
        timersRef.current.delete(entry.id)
        setReactions((prev) => prev.filter((item) => item.id !== entry.id))
        if (entry.senderIdentity) {
          setActiveByParticipant((prev) => {
            if (prev[entry.senderIdentity]?.id !== entry.id) return prev
            const next = { ...prev }
            delete next[entry.senderIdentity]
            return next
          })
        }
      }, ttlMs)
      timersRef.current.set(entry.id, timer)
    },
    [playSound, ttlMs],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  useEffect(() => {
    if (!room) return

    const handleData = (
      payload: Uint8Array,
      participant?: {
        identity?: string
        name?: string
        permissions?: { canPublish?: boolean; canSubscribe?: boolean }
      },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (!enabled || inWaitingRoom) return
      if (topic && topic !== LIVEKIT_DATA_TOPICS.reaction) return
      if (participant && isWaitingRoomParticipant(participant)) return

      const data = decodeDataPacket<ReactionDataPacket>(payload)
      if (!data || data.type !== 'reaction' || typeof data.emoji !== 'string') return

      const emoji = data.emoji.trim()
      if (emoji.length < 1 || emoji.length > 12) return

      const senderIdentity = participant?.identity ?? data.senderIdentity ?? 'remote'
      const senderName = participant?.name || data.senderName || 'Guest'
      const id =
        typeof data.id === 'string' && data.id.trim().length > 0
          ? data.id
          : `rx_${Date.now()}_${++seqRef.current}`

      pushReaction({
        id,
        emoji,
        senderIdentity,
        senderName,
        timestamp: typeof data.timestamp === 'number' ? data.timestamp : Date.now(),
        isLocal: false,
      })
    }

    room.on(RoomEvent.DataReceived, handleData as any)
    return () => {
      room.off(RoomEvent.DataReceived, handleData as any)
    }
  }, [enabled, inWaitingRoom, pushReaction, room])

  const sendReaction = useCallback(
    (rawEmoji: string) => {
      if (!enabled || inWaitingRoom || !room) return
      const emoji = typeof rawEmoji === 'string' ? rawEmoji.trim() : ''
      if (emoji.length < 1 || emoji.length > 12) return

      const now = Date.now()
      if (now - lastSentAtRef.current < SEND_THROTTLE_MS) return
      lastSentAtRef.current = now

      const local = room.localParticipant
      const packet: ReactionDataPacket = {
        type: 'reaction',
        id: `rx_${now}_${++seqRef.current}`,
        emoji,
        senderIdentity: local?.identity ?? 'local',
        senderName: local?.name || local?.identity || 'You',
        timestamp: now,
      }

      if (room.state === ConnectionState.Connected && local) {
        void local
          .publishData(encodeDataPacket(packet), {
            reliable: true,
            topic: LIVEKIT_DATA_TOPICS.reaction,
          })
          .catch(() => {
            // Ignore transient publish errors while reconnecting
          })
      }

      pushReaction({
        ...packet,
        isLocal: true,
      })
    },
    [enabled, inWaitingRoom, pushReaction, room],
  )

  return {
    reactions,
    activeByParticipant,
    sendReaction,
  }
}
