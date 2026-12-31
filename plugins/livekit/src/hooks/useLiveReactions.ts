'use client'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ConnectionState, RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import {
  decodeDataPacket,
  encodeDataPacket,
  LIVEKIT_DATA_TOPICS,
  type ReactionDataPacket,
  type ReactionStatsDataPacket,
} from '../sdk/protocol'
import { isHostParticipant, isWaitingRoomParticipant } from '../utils/participantRole'
import { playReactionSound } from '../utils/notificationSound'

export interface LiveKitReactionOption {
  emoji: string
  key: string
  labelEn: string
  labelAr: string
  points: number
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
  { emoji: '❤️', key: 'love', labelEn: 'Love', labelAr: 'أحببته', points: 5 },
  { emoji: '👍', key: 'like', labelEn: 'Like', labelAr: 'إعجاب', points: 1 },
  { emoji: '🦁', key: 'lion', labelEn: 'Lion', labelAr: 'أسد', points: 100, featured: true },
  { emoji: '🔥', key: 'fire', labelEn: 'Fire', labelAr: 'رائع', points: 10 },
  { emoji: '👏', key: 'clap', labelEn: 'Clap', labelAr: 'تصفيق', points: 3 },
  { emoji: '🎉', key: 'celebrate', labelEn: 'Celebrate', labelAr: 'احتفال', points: 15 },
  { emoji: '👑', key: 'crown', labelEn: 'Crown', labelAr: 'تاج', points: 75, featured: true },
  { emoji: '🚀', key: 'rocket', labelEn: 'Rocket', labelAr: 'صاروخ', points: 50, featured: true },
  { emoji: '💎', key: 'diamond', labelEn: 'Diamond', labelAr: 'ألماس', points: 35, featured: true },
  { emoji: '😂', key: 'laugh', labelEn: 'Laugh', labelAr: 'ضحك', points: 2 },
  { emoji: '🌟', key: 'star', labelEn: 'Star', labelAr: 'نجمة', points: 20 },
  { emoji: '🌹', key: 'rose', labelEn: 'Rose', labelAr: 'وردة', points: 10 },
  { emoji: '💯', key: 'hundred', labelEn: '100', labelAr: 'ممتاز', points: 25 },
  { emoji: '🫶', key: 'heartHands', labelEn: 'Love Hands', labelAr: 'حب ودعم', points: 8 },
] as const

export const LIVEKIT_FEATURED_REACTION_EMOJIS = new Set<string>(['🦁', '👑', '🚀', '💎'])

export const LIVEKIT_REACTION_POINTS: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(LIVEKIT_BROADCAST_REACTIONS.map((item) => [item.emoji, item.points])),
)

export interface BroadcastRankTier {
  key: string
  emoji: string
  labelEn: string
  labelAr: string
  minPoints: number
}

export const LIVEKIT_BROADCAST_RANKS: readonly BroadcastRankTier[] = [
  { key: 'starter', emoji: '🌱', labelEn: 'Starter', labelAr: 'مبتدئ', minPoints: 0 },
  { key: 'rising', emoji: '⭐', labelEn: 'Rising', labelAr: 'صاعد', minPoints: 25 },
  { key: 'fire', emoji: '🔥', labelEn: 'On Fire', labelAr: 'متألق', minPoints: 100 },
  { key: 'vip', emoji: '💎', labelEn: 'VIP', labelAr: 'مميز', minPoints: 250 },
  { key: 'royal', emoji: '👑', labelEn: 'Royal', labelAr: 'ملكي', minPoints: 500 },
  { key: 'lion_king', emoji: '🦁', labelEn: 'Lion King', labelAr: 'ملك الأسود', minPoints: 1000 },
] as const

export function getReactionPoints(
  emoji: string,
  pointsByEmoji?: Record<string, number>,
): number {
  const custom = pointsByEmoji?.[emoji]
  if (typeof custom === 'number' && Number.isFinite(custom) && custom > 0) return custom
  return LIVEKIT_REACTION_POINTS[emoji] ?? 1
}

export function getBroadcastRank(totalPoints: number): BroadcastRankTier {
  const safePoints = Number.isFinite(totalPoints) && totalPoints > 0 ? totalPoints : 0
  let current = LIVEKIT_BROADCAST_RANKS[0]
  for (const tier of LIVEKIT_BROADCAST_RANKS) {
    if (safePoints >= tier.minPoints) {
      current = tier
    }
  }
  return current
}

export interface ReactionTallyEntry {
  emoji: string
  key: string
  labelEn: string
  labelAr: string
  count: number
  pointsEach: number
  totalPoints: number
  featured: boolean
}

export interface ReactionScoreSummary {
  totalPoints: number
  totalReactions: number
  breakdown: ReactionTallyEntry[]
  /** Same entries sorted by count descending (top most-awarded emojis first). */
  topAwarded: ReactionTallyEntry[]
  rank: BroadcastRankTier
}

export function buildReactionScoreSummary(
  countsByEmoji: Record<string, number>,
  options: {
    reactionOptions?: readonly LiveKitReactionOption[]
    pointsByEmoji?: Record<string, number>
  } = {},
): ReactionScoreSummary {
  const catalog =
    options.reactionOptions && options.reactionOptions.length > 0
      ? options.reactionOptions
      : LIVEKIT_BROADCAST_REACTIONS
  const catalogMap = new Map(catalog.map((item) => [item.emoji, item]))

  let totalPoints = 0
  let totalReactions = 0
  const breakdown: ReactionTallyEntry[] = []

  for (const [emoji, rawCount] of Object.entries(countsByEmoji)) {
    const count = Math.floor(Number(rawCount))
    if (!Number.isFinite(count) || count <= 0) continue

    const meta = catalogMap.get(emoji)
    const pointsEach =
      options.pointsByEmoji?.[emoji] ?? meta?.points ?? getReactionPoints(emoji)
    const entryPoints = count * pointsEach

    totalReactions += count
    totalPoints += entryPoints

    breakdown.push({
      emoji,
      key: meta?.key ?? emoji,
      labelEn: meta?.labelEn ?? emoji,
      labelAr: meta?.labelAr ?? emoji,
      count,
      pointsEach,
      totalPoints: entryPoints,
      featured: Boolean(meta?.featured || LIVEKIT_FEATURED_REACTION_EMOJIS.has(emoji)),
    })
  }

  breakdown.sort((a, b) => {
    if (b.pointsEach !== a.pointsEach) return b.pointsEach - a.pointsEach
    if (b.count !== a.count) return b.count - a.count
    return a.key.localeCompare(b.key)
  })

  const topAwarded = [...breakdown].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
    if (b.pointsEach !== a.pointsEach) return b.pointsEach - a.pointsEach
    return a.key.localeCompare(b.key)
  })

  return {
    totalPoints,
    totalReactions,
    breakdown,
    topAwarded,
    rank: getBroadcastRank(totalPoints),
  }
}

const MAX_ACTIVE_REACTIONS = 24
const DEFAULT_TTL_MS = 2800
const SEND_THROTTLE_MS = 180
const LANES = [16, 30, 44, 58, 72, 84, 24, 38, 52, 66, 78] as const

export interface LiveReaction {
  id: string
  emoji: string
  points: number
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
  isHost?: boolean
  hostId?: string
  reactionOptions?: readonly LiveKitReactionOption[]
  pointsByEmoji?: Record<string, number>
}

export interface UseLiveReactionsReturn {
  reactions: LiveReaction[]
  activeByParticipant: Record<string, { id: string; emoji: string }>
  countsByEmoji: Record<string, number>
  totalPoints: number
  totalReactions: number
  reactionBreakdown: ReactionTallyEntry[]
  topAwardedReactions: ReactionTallyEntry[]
  broadcastRank: BroadcastRankTier
  sendReaction: (emoji: string) => void
}

export function useLiveReactions(
  options: UseLiveReactionsOptions = {},
): UseLiveReactionsReturn {
  const {
    enabled = true,
    playSound = true,
    ttlMs = DEFAULT_TTL_MS,
    isHost = false,
    hostId,
    reactionOptions,
    pointsByEmoji,
  } = options
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const inWaitingRoom = Boolean(ctx?.inWaitingRoom)

  const [reactions, setReactions] = useState<LiveReaction[]>([])
  const [activeByParticipant, setActiveByParticipant] = useState<
    Record<string, { id: string; emoji: string }>
  >({})
  const [countsByEmoji, setCountsByEmoji] = useState<Record<string, number>>({})

  const countsRef = useRef<Record<string, number>>({})
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const seqRef = useRef(0)
  const lastSentAtRef = useRef(0)
  const laneIdxRef = useRef(0)

  const mergedPointsMap = useMemo(() => {
    const map: Record<string, number> = { ...LIVEKIT_REACTION_POINTS }
    if (reactionOptions) {
      for (const item of reactionOptions) {
        if (typeof item.points === 'number' && Number.isFinite(item.points) && item.points > 0) {
          map[item.emoji] = item.points
        }
      }
    }
    if (pointsByEmoji) {
      for (const [emoji, pts] of Object.entries(pointsByEmoji)) {
        if (typeof pts === 'number' && Number.isFinite(pts) && pts > 0) {
          map[emoji] = pts
        }
      }
    }
    return map
  }, [pointsByEmoji, reactionOptions])

  // Reset tally when switching rooms
  useEffect(() => {
    countsRef.current = {}
    setCountsByEmoji({})
  }, [room])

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
      const points = getReactionPoints(input.emoji, mergedPointsMap)

      const entry: LiveReaction = {
        ...input,
        points,
        lanePercent,
        swayPx,
      }

      setReactions((prev) => [...prev.slice(-(MAX_ACTIVE_REACTIONS - 1)), entry])
      setCountsByEmoji((prev) => {
        const next = { ...prev, [entry.emoji]: (prev[entry.emoji] ?? 0) + 1 }
        countsRef.current = next
        return next
      })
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
    [mergedPointsMap, playSound, ttlMs],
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
        metadata?: string
        permissions?: { canPublish?: boolean; canSubscribe?: boolean }
      },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (!enabled || inWaitingRoom) return
      if (topic && topic !== LIVEKIT_DATA_TOPICS.reaction) return
      if (participant && isWaitingRoomParticipant(participant)) return

      const data = decodeDataPacket<ReactionDataPacket | ReactionStatsDataPacket>(payload)
      if (!data) return

      if (data.type === 'reaction_stats') {
        // Only trust score snapshots sent by a verified host
        if (!isHostParticipant(participant, { hostId })) return
        if (!data.counts || typeof data.counts !== 'object') return
        setCountsByEmoji((prev) => {
          let changed = false
          const next = { ...prev }
          for (const [emoji, rawCount] of Object.entries(data.counts)) {
            if (typeof emoji !== 'string' || emoji.trim().length < 1 || emoji.length > 12) continue
            const count = Math.floor(Number(rawCount))
            if (!Number.isFinite(count) || count <= 0) continue
            if (count > (next[emoji] ?? 0)) {
              next[emoji] = count
              changed = true
            }
          }
          if (!changed) return prev
          countsRef.current = next
          return next
        })
        return
      }

      if (data.type !== 'reaction' || typeof data.emoji !== 'string') return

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

    const handleParticipantConnected = () => {
      if (!enabled || !isHost) return
      if (room.state !== ConnectionState.Connected || !room.localParticipant) return
      if (Object.keys(countsRef.current).length === 0) return
      const statsPacket: ReactionStatsDataPacket = {
        type: 'reaction_stats',
        counts: countsRef.current,
        timestamp: Date.now(),
      }
      void room.localParticipant
        .publishData(encodeDataPacket(statsPacket), {
          reliable: true,
          topic: LIVEKIT_DATA_TOPICS.reaction,
        })
        .catch(() => {
          // Ignore transient publish errors while reconnecting
        })
    }

    room
      .on(RoomEvent.DataReceived, handleData as any)
      .on(RoomEvent.ParticipantConnected, handleParticipantConnected)
    return () => {
      room
        .off(RoomEvent.DataReceived, handleData as any)
        .off(RoomEvent.ParticipantConnected, handleParticipantConnected)
    }
  }, [enabled, hostId, inWaitingRoom, isHost, pushReaction, room])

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

  const summary = useMemo(
    () =>
      buildReactionScoreSummary(countsByEmoji, {
        reactionOptions,
        pointsByEmoji: mergedPointsMap,
      }),
    [countsByEmoji, mergedPointsMap, reactionOptions],
  )

  return {
    reactions,
    activeByParticipant,
    countsByEmoji,
    totalPoints: summary.totalPoints,
    totalReactions: summary.totalReactions,
    reactionBreakdown: summary.breakdown,
    topAwardedReactions: summary.topAwarded,
    broadcastRank: summary.rank,
    sendReaction,
  }
}
