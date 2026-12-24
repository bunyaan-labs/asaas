'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

const MAX_CHAT_MESSAGES = 500
const CHAT_TOPIC = 'chat'

export interface ChatMessage {
  id: string
  identity: string
  name: string
  text: string
  timestamp: number
  isLocal: boolean
}

export interface UseLiveChatReturn {
  messages: ChatMessage[]
  sendMessage: (text: string) => void
  unreadCount: number
  clearUnread: () => void
}

export function useLiveChat(): UseLiveChatReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (!room) return

    const handleData = (
      payload: Uint8Array,
      participant?: { identity?: string; name?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== CHAT_TOPIC) return
      try {
        const decoded = new TextDecoder().decode(payload)
        const parsed = JSON.parse(decoded) as { type?: string; text?: string }
        if (parsed.type !== 'chat' || !parsed.text) return

        const msg: ChatMessage = {
          id: `${Date.now()}_${Math.random()}`,
          identity: participant?.identity ?? 'unknown',
          name: participant?.name ?? participant?.identity ?? 'Unknown',
          text: parsed.text,
          timestamp: Date.now(),
          isLocal: false,
        }
        setMessages((prev) => [...prev.slice(-(MAX_CHAT_MESSAGES - 1)), msg])
        setUnreadCount((n) => n + 1)
      } catch {
        // ignore malformed packets
      }
    }

    room.on(RoomEvent.DataReceived, handleData)
    return () => {
      room.off(RoomEvent.DataReceived, handleData)
    }
  }, [room])

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (!room || !trimmed) return
      const local = room.localParticipant
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'chat', text: trimmed }))
      void local.publishData(payload, { reliable: true, topic: CHAT_TOPIC })

      const msg: ChatMessage = {
        id: `${Date.now()}_local`,
        identity: local.identity,
        name: local.name ?? local.identity,
        text: trimmed,
        timestamp: Date.now(),
        isLocal: true,
      }
      setMessages((prev) => [...prev.slice(-(MAX_CHAT_MESSAGES - 1)), msg])
    },
    [room],
  )

  const clearUnread = useCallback(() => setUnreadCount(0), [])

  return { messages, sendMessage, unreadCount, clearUnread }
}
