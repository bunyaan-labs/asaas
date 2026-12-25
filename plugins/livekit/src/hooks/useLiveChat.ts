'use client'
import { useCallback, useContext } from 'react'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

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

const EMPTY_MESSAGES: ChatMessage[] = []

export function useLiveChat(): UseLiveChatReturn {
  const ctx = useContext(LiveRoomContext)

  const noopSend = useCallback((_text: string) => {}, [])
  const noopClear = useCallback(() => {}, [])

  return {
    messages: ctx?.chatMessages ?? EMPTY_MESSAGES,
    sendMessage: ctx?.sendChatMessage ?? noopSend,
    unreadCount: ctx?.chatUnreadCount ?? 0,
    clearUnread: ctx?.clearChatUnread ?? noopClear,
  }
}
