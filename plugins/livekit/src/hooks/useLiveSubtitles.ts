'use client'
import { useState, useEffect, useCallback, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

export type SubtitleLocale = 'en' | 'ar' | string

export interface SubtitleSegment {
  id: string
  text: string
  locale: SubtitleLocale
  speakerIdentity: string
  speakerName: string
  timestamp: number
  isFinal: boolean
}

export interface UseLiveSubtitlesReturn {
  currentCaption: SubtitleSegment | null
  subtitles: SubtitleSegment[]
  activeLanguage: SubtitleLocale
  setLanguage: (locale: SubtitleLocale) => void
  isSpeaking: boolean
  isAgentConnected: boolean
}

/**
 * Receives real-time subtitle/caption segments broadcasted by a LiveKit Agent
 * (server-side speech-to-text worker using Deepgram or Whisper) over data channels.
 */
export function useLiveSubtitles(
  defaultLanguage: SubtitleLocale = 'en',
): UseLiveSubtitlesReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [subtitles, setSubtitles] = useState<SubtitleSegment[]>([])
  const [currentCaption, setCurrentCaption] = useState<SubtitleSegment | null>(null)
  const [activeLanguage, setActiveLanguage] = useState<SubtitleLocale>(defaultLanguage)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isAgentConnected, setIsAgentConnected] = useState(false)

  useEffect(() => {
    if (!room) return

    // Track whether the AI transcription agent is in the room
    const checkAgent = () => {
      const agentPresent = Array.from(room.remoteParticipants.values()).some(
        (p) => p.identity.startsWith('agent_') || p.metadata?.includes('"role":"transcriber"'),
      )
      setIsAgentConnected(agentPresent)
    }
    checkAgent()
    room.on(RoomEvent.ParticipantConnected, checkAgent)
    room.on(RoomEvent.ParticipantDisconnected, checkAgent)

    // Listen for subtitle data packets
    const handler = (payload: Uint8Array) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          segment?: SubtitleSegment
        }
        if (data.type !== 'subtitle' || !data.segment) return

        const seg = data.segment

        // Filter to active language
        if (seg.locale !== activeLanguage) return

        setIsSpeaking(true)

        if (seg.isFinal) {
          setSubtitles((prev) => [
            ...prev.slice(-99),
            seg,
          ])
          setCurrentCaption(null)
          setIsSpeaking(false)
        } else {
          setCurrentCaption(seg)
        }
      } catch { /* ignore */ }
    }

    room.on(RoomEvent.DataReceived, handler)

    return () => {
      room.off(RoomEvent.DataReceived, handler)
      room.off(RoomEvent.ParticipantConnected, checkAgent)
      room.off(RoomEvent.ParticipantDisconnected, checkAgent)
    }
  }, [room, activeLanguage])

  // Clear current caption after silence
  useEffect(() => {
    if (!currentCaption) return
    const id = setTimeout(() => {
      setCurrentCaption(null)
      setIsSpeaking(false)
    }, 3000)
    return () => clearTimeout(id)
  }, [currentCaption])

  const setLanguage = useCallback((locale: SubtitleLocale) => {
    setActiveLanguage(locale)
    setCurrentCaption(null)
  }, [])

  return {
    currentCaption,
    subtitles,
    activeLanguage,
    setLanguage,
    isSpeaking,
    isAgentConnected,
  }
}
