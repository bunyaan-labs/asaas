'use client'
import { useState, useCallback, useEffect, useContext } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

const MAX_QNA_QUESTIONS = 200
const QNA_TOPIC = 'qna'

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

  const [questions, setQuestions] = useState<QnAQuestion[]>([])

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'qna', ...data }))
      void room.localParticipant.publishData(payload, { reliable: true, topic: QNA_TOPIC })
    },
    [room],
  )

  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      _participant?: unknown,
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== QNA_TOPIC) return
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          action?: string
          question?: QnAQuestion
          questionId?: string
        }
        if (data.type !== 'qna') return
        switch (data.action) {
          case 'ask':
            if (data.question) {
              setQuestions((prev) => [data.question!, ...prev.slice(0, MAX_QNA_QUESTIONS - 1)])
            }
            break
          case 'upvote':
            setQuestions((prev) =>
              prev.map((q) => (q.id === data.questionId ? { ...q, upvotes: q.upvotes + 1 } : q)),
            )
            break
          case 'answered':
            setQuestions((prev) =>
              prev.map((q) => (q.id === data.questionId ? { ...q, isAnswered: true } : q)),
            )
            break
          case 'pin':
            setQuestions((prev) =>
              prev.map((q) => (q.id === data.questionId ? { ...q, isPinned: !q.isPinned } : q)),
            )
            break
          case 'dismiss':
            setQuestions((prev) => prev.filter((q) => q.id !== data.questionId))
            break
        }
      } catch {
        /* ignore */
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
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId && !q.hasUpvoted
            ? { ...q, upvotes: q.upvotes + 1, hasUpvoted: true }
            : q,
        ),
      )
      publish({ action: 'upvote', questionId })
    },
    [publish],
  )

  const markAnswered = useCallback(
    (questionId: string) => {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, isAnswered: true } : q)),
      )
      publish({ action: 'answered', questionId })
    },
    [publish],
  )

  const pinQuestion = useCallback(
    (questionId: string) => {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, isPinned: !q.isPinned } : q)),
      )
      publish({ action: 'pin', questionId })
    },
    [publish],
  )

  const dismissQuestion = useCallback(
    (questionId: string) => {
      setQuestions((prev) => prev.filter((q) => q.id !== questionId))
      publish({ action: 'dismiss', questionId })
    },
    [publish],
  )

  return { questions, submitQuestion, upvoteQuestion, markAnswered, pinQuestion, dismissQuestion }
}
