'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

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
  if (amount >= 100) return '#fbbf24' // Gold
  if (amount >= 50) return '#a855f7'  // Purple
  if (amount >= 20) return '#3b82f6'  // Blue
  if (amount >= 5) return '#22c55e'   // Green
  return '#94a3b8'                    // Grey
}

export function useSuperChat(): UseSuperChatReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [superChats, setSuperChats] = useState<SuperChatMessage[]>([])
  const [activePinnedTip, setActivePinnedTip] = useState<SuperChatMessage | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Listen for incoming super chats via data channel
  useEffect(() => {
    if (!room) return
    const handler = (payload: Uint8Array) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          superChat?: SuperChatMessage
        }
        if (data.type !== 'superchat' || !data.superChat) return

        setSuperChats((prev) => [data.superChat!, ...prev.slice(0, 49)])

        // Pin it briefly
        setActivePinnedTip(data.superChat!)
        setTimeout(() => {
          setActivePinnedTip((current) =>
            current?.id === data.superChat!.id ? null : current,
          )
        }, 120_000) // show for 2 minutes
      } catch { /* ignore */ }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => { room.off(RoomEvent.DataReceived, handler) }
  }, [room])

  const sendSuperChat = useCallback(
    async ({
      text,
      amount,
      currency,
    }: {
      text: string
      amount: number
      currency: string
    }) => {
      if (!room) return
      setIsProcessing(true)
      setError(null)

      try {
        // In a real integration this would call a Stripe/Asaas payments endpoint first.
        // Here we build the message and broadcast it via data channel (payment is assumed
        // to have been confirmed client-side before this hook is called).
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
        await local.publishData(payload, { reliable: true })

        setSuperChats((prev) => [msg, ...prev.slice(0, 49)])
        setActivePinnedTip(msg)
        setTimeout(() => {
          setActivePinnedTip((current) => (current?.id === msg.id ? null : current))
        }, 120_000)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send Super Chat')
      } finally {
        setIsProcessing(false)
      }
    },
    [room],
  )

  return { superChats, activePinnedTip, sendSuperChat, isProcessing, error }
}
