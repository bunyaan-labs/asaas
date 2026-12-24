'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'

const SUPERCHAT_TOPIC = LIVEKIT_DATA_TOPICS.superchat

export interface SuperChatMessage {
  id: string
  senderName: string
  senderIdentity: string
  text: string
  amount: number
  currency: string
  color: string
  sentAt: number
  isPinned: boolean
}

export interface UseSuperChatReturn {
  superChats: SuperChatMessage[]
  activePinnedTip: SuperChatMessage | null
  sendSuperChat: (options: {
    text: string
    amount: number
    currency: string
    paymentReference?: string
  }) => Promise<void>
  isProcessing: boolean
  error: string | null
}

export function useSuperChat(): UseSuperChatReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [superChats, setSuperChats] = useState<SuperChatMessage[]>([])
  const [activePinnedTip, setActivePinnedTip] = useState<SuperChatMessage | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pinTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())
  const seenIdsRef = useRef<Set<string>>(new Set())

  const scheduleUnpin = useCallback((id: string) => {
    const timer = setTimeout(() => {
      pinTimersRef.current.delete(timer)
      setActivePinnedTip((current) => (current?.id === id ? null : current))
    }, 120_000)
    pinTimersRef.current.add(timer)
  }, [])

  const ingestSuperChat = useCallback(
    (msg: SuperChatMessage) => {
      if (!msg?.id || seenIdsRef.current.has(msg.id)) return
      seenIdsRef.current.add(msg.id)
      setSuperChats((prev) => [msg, ...prev.slice(0, 49)])
      setActivePinnedTip(msg)
      scheduleUnpin(msg.id)
    },
    [scheduleUnpin],
  )

  useEffect(() => {
    const timers = pinTimersRef.current
    return () => {
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  // Only accept server-originated Super Chat packets (`!participant`) to prevent peer spoofing.
  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== SUPERCHAT_TOPIC) return
      if (participant) return
      const data = decodeDataPacket<{ type?: string; superChat?: SuperChatMessage }>(payload)
      if (!data || data.type !== 'superchat' || !data.superChat) return
      ingestSuperChat(data.superChat)
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room, ingestSuperChat])

  const sendSuperChat = useCallback(
    async ({
      text,
      amount,
      currency,
      paymentReference,
    }: {
      text: string
      amount: number
      currency: string
      paymentReference?: string
    }) => {
      if (!roomSlug) {
        setError('Room is not ready')
        return
      }
      setIsProcessing(true)
      setError(null)

      try {
        const res = await client.sendSuperChat(roomSlug, {
          text: text.trim(),
          amount,
          currency,
          ...(paymentReference ? { paymentReference } : {}),
        })
        if (res.superChat) {
          ingestSuperChat(res.superChat)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send Super Chat')
      } finally {
        setIsProcessing(false)
      }
    },
    [client, roomSlug, ingestSuperChat],
  )

  return { superChats, activePinnedTip, sendSuperChat, isProcessing, error }
}
