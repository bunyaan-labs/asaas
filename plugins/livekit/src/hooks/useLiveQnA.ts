'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'

const MAX_QNA_QUESTIONS = 200
const QNA_TOPIC = LIVEKIT_DATA_TOPICS.qna

export interface QnAQuestion {
  id: string
  text: string
  askedBy: string
  askedByName: string
  upvotes: number
  isAnswered: boolean
  isPinned: boolean
  askedAt: number
  hasUpvoted: boolean
}

export interface UseLiveQnAReturn {
  questions: QnAQuestion[]
  submitQuestion: (text: string) => void
  upvoteQuestion: (questionId: string) => void
  markAnswered: (questionId: string) => void
  pinQuestion: (questionId: string) => void
  dismissQuestion: (questionId: string) => void
}

export function useLiveQnA(): UseLiveQnAReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [questions, setQuestions] = useState<QnAQuestion[]>([])
  const upvotersByQuestionRef = useRef<Map<string, Set<string>>>(new Map())

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = encodeDataPacket({ type: 'qna', ...data })
      void room.localParticipant.publishData(payload, { reliable: true, topic: QNA_TOPIC })
    },
    [room],
  )

  const broadcastHostAction = useCallback(
    (data: Record<string, unknown>) => {
      if (!roomSlug) return
      void client
        .broadcastData(roomSlug, { topic: QNA_TOPIC, data: { type: 'qna', ...data } })
        .catch(() => {
          /* surface via caller if needed */
        })
    },
    [client, roomSlug],
  )

  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== QNA_TOPIC) return
      const data = decodeDataPacket<{
        type?: string
        action?: string
        question?: QnAQuestion
        questionId?: string
      }>(payload)
      if (!data || data.type !== 'qna') return

      switch (data.action) {
        case 'ask':
          if (data.question) {
            setQuestions((prev) =>
              prev.some((q) => q.id === data.question!.id)
                ? prev
                : [data.question!, ...prev.slice(0, MAX_QNA_QUESTIONS - 1)],
            )
          }
          break
        case 'upvote':
          if (data.questionId) {
            const voterId = participant?.identity ?? 'unknown'
            let voters = upvotersByQuestionRef.current.get(data.questionId)
            if (!voters) {
              voters = new Set()
              upvotersByQuestionRef.current.set(data.questionId, voters)
            }
            if (voters.has(voterId)) return
            voters.add(voterId)

            setQuestions((prev) =>
              prev.map((q) => (q.id === data.questionId ? { ...q, upvotes: q.upvotes + 1 } : q)),
            )
          }
          break
        case 'answered':
          if (participant) return
          setQuestions((prev) =>
            prev.map((q) => (q.id === data.questionId ? { ...q, isAnswered: true } : q)),
          )
          break
        case 'pin':
          if (participant) return
          setQuestions((prev) =>
            prev.map((q) => (q.id === data.questionId ? { ...q, isPinned: !q.isPinned } : q)),
          )
          break
        case 'dismiss':
          if (participant) return
          setQuestions((prev) => prev.filter((q) => q.id !== data.questionId))
          break
      }
    }
    room.on(RoomEvent.DataReceived, handler)
    return () => {
      room.off(RoomEvent.DataReceived, handler)
    }
  }, [room])

  const submitQuestion = useCallback(
    (text: string) => {
      if (!room || !text.trim()) return
      const local = room.localParticipant
      const question: QnAQuestion = {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: text.trim(),
        askedBy: local.identity,
        askedByName: local.name ?? local.identity,
        upvotes: 0,
        isAnswered: false,
        isPinned: false,
        askedAt: Date.now(),
        hasUpvoted: false,
      }
      setQuestions((prev) => [question, ...prev.slice(0, MAX_QNA_QUESTIONS - 1)])
      publish({ action: 'ask', question })
    },
    [room, publish],
  )

  const upvoteQuestion = useCallback(
    (questionId: string) => {
      const localIdentity = room?.localParticipant?.identity ?? 'local'
      let voters = upvotersByQuestionRef.current.get(questionId)
      if (!voters) {
        voters = new Set()
        upvotersByQuestionRef.current.set(questionId, voters)
      }
      if (voters.has(localIdentity)) return
      voters.add(localIdentity)

      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId && !q.hasUpvoted
            ? { ...q, upvotes: q.upvotes + 1, hasUpvoted: true }
            : q,
        ),
      )
      publish({ action: 'upvote', questionId })
    },
    [room, publish],
  )

  const markAnswered = useCallback(
    (questionId: string) => {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, isAnswered: true } : q)),
      )
      broadcastHostAction({ action: 'answered', questionId })
    },
    [broadcastHostAction],
  )

  const pinQuestion = useCallback(
    (questionId: string) => {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, isPinned: !q.isPinned } : q)),
      )
      broadcastHostAction({ action: 'pin', questionId })
    },
    [broadcastHostAction],
  )

  const dismissQuestion = useCallback(
    (questionId: string) => {
      setQuestions((prev) => prev.filter((q) => q.id !== questionId))
      broadcastHostAction({ action: 'dismiss', questionId })
    },
    [broadcastHostAction],
  )

  return { questions, submitQuestion, upvoteQuestion, markAnswered, pinQuestion, dismissQuestion }
}
