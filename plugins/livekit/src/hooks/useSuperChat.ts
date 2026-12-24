'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

const SUPERCHAT_TOPIC = 'superchat'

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
  }) => Promise<void>
  isProcessing: boolean
  error: string | null
}

/** Map tip amount to a badge color tier */
function tipColor(amount: number): string {
  if (amount >= 100) return '#fbbf24'
  if (amount >= 50) return '#a855f7'
  if (amount >= 20) return '#3b82f6'
  if (amount >= 5) return '#22c55e'
  return '#94a3b8'
}

export function useSuperChat(): UseSuperChatReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [superChats, setSuperChats] = useState<SuperChatMessage[]>([])
  const [activePinnedTip, setActivePinnedTip] = useState<SuperChatMessage | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pinTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  const scheduleUnpin = useCallback((id: string) => {
    const timer = setTimeout(() => {
      pinTimersRef.current.delete(timer)
      setActivePinnedTip((current) => (current?.id === id ? null : current))
    }, 120_000)
    pinTimersRef.current.add(timer)
  }, [])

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
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          superChat?: SuperChatMessage
        }
        if (data.type !== 'superchat' || !data.superChat) return

        setSuperChats((prev) => [data.superChat!, ...prev.slice(0, 49)])
        setActivePinnedTip(data.superChat!)
        scheduleUnpin(data.superChat!.id)
      } catch {
        /* ignore */
      }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room, scheduleUnpin])

  const sendSuperChat = useCallback(
    async ({ text, amount, currency }: { text: string; amount: number; currency: string }) => {
      if (!room) return
      setIsProcessing(true)
      setError(null)

      try {
        const local = room.localParticipant
        const msg: SuperChatMessage = {
          id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderName: local.name ?? local.identity,
          senderIdentity: local.identity,
          text: text.trim(),
          amount,
          currency,
          color: tipColor(amount),
          sentAt: Date.now(),
          isPinned: true,
        }

        const payload = new TextEncoder().encode(
          JSON.stringify({ type: 'superchat', superChat: msg }),
        )
        await local.publishData(payload, { reliable: true, topic: SUPERCHAT_TOPIC })

        setSuperChats((prev) => [msg, ...prev.slice(0, 49)])
        setActivePinnedTip(msg)
        scheduleUnpin(msg.id)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send Super Chat')
      } finally {
        setIsProcessing(false)
      }
    },
    [room, scheduleUnpin],
  )

  return { superChats, activePinnedTip, sendSuperChat, isProcessing, error }
}
