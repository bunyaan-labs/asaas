'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'

const POLL_TOPIC = 'poll'

export interface PollOption {
  id: string
  text: string
  votes: number
}

export interface Poll {
  id: string
  question: string
  options: PollOption[]
  isOpen: boolean
  createdAt: number
  myVoteId: string | null
}

export interface UseLivePollsReturn {
  activePoll: Poll | null
  polls: Poll[]
  submitVote: (pollId: string, optionId: string) => void
  createPoll: (question: string, options: string[]) => void
  closePoll: (pollId: string) => void
  publishResults: (pollId: string) => void
}

export function useLivePolls(): UseLivePollsReturn {
  const ctx = useContext(LiveRoomContext)
  const room = ctx?.room ?? null

  const [polls, setPolls] = useState<Poll[]>([])
  const [activePoll, setActivePoll] = useState<Poll | null>(null)
  const votersByPollRef = useRef<Map<string, Set<string>>>(new Map())

  const publish = useCallback(
    (data: object) => {
      if (!room?.localParticipant) return
      const payload = new TextEncoder().encode(JSON.stringify({ type: 'poll', ...data }))
      void room.localParticipant.publishData(payload, { reliable: true, topic: POLL_TOPIC })
    },
    [room],
  )

  useEffect(() => {
    if (!room) return
    const handler = (
      payload: Uint8Array,
      participant?: { identity?: string },
      _kind?: unknown,
      topic?: string,
    ) => {
      if (topic && topic !== POLL_TOPIC) return
      try {
        const data = JSON.parse(new TextDecoder().decode(payload)) as {
          type?: string
          action?: string
          poll?: Poll
          pollId?: string
          optionId?: string
        }
        if (data.type !== 'poll') return

        switch (data.action) {
          case 'create':
            if (data.poll) {
              setPolls((prev) => [...prev, data.poll!])
              setActivePoll(data.poll!)
            }
            break
          case 'vote':
            if (data.pollId && data.optionId) {
              const voterId = participant?.identity ?? 'unknown'
              let voters = votersByPollRef.current.get(data.pollId)
              if (!voters) {
                voters = new Set()
                votersByPollRef.current.set(data.pollId, voters)
              }
              // Deduplicate votes per voter identity per poll
              if (voters.has(voterId)) return
              voters.add(voterId)

              setPolls((prev) =>
                prev.map((p) => {
                  if (p.id !== data.pollId) return p
                  return {
                    ...p,
                    options: p.options.map((o) =>
                      o.id === data.optionId ? { ...o, votes: o.votes + 1 } : o,
                    ),
                  }
                }),
              )
              setActivePoll((prev) => {
                if (!prev || prev.id !== data.pollId) return prev
                return {
                  ...prev,
                  options: prev.options.map((o) =>
                    o.id === data.optionId ? { ...o, votes: o.votes + 1 } : o,
                  ),
                }
              })
            }
            break
          case 'close':
            setPolls((prev) =>
              prev.map((p) => (p.id === data.pollId ? { ...p, isOpen: false } : p)),
            )
            setActivePoll((prev) => {
              if (!prev || prev.id !== data.pollId) return prev
              return { ...prev, isOpen: false }
            })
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

  const createPoll = useCallback(
    (question: string, options: string[]) => {
      const poll: Poll = {
        id: `poll_${Date.now()}`,
        question,
        options: options.map((text, i) => ({ id: `opt_${i}`, text, votes: 0 })),
        isOpen: true,
        createdAt: Date.now(),
        myVoteId: null,
      }
      setPolls((prev) => [...prev, poll])
      setActivePoll(poll)
      publish({ action: 'create', poll })
    },
    [publish],
  )

  const submitVote = useCallback(
    (pollId: string, optionId: string) => {
      const localIdentity = room?.localParticipant?.identity ?? 'local'
      let voters = votersByPollRef.current.get(pollId)
      if (!voters) {
        voters = new Set()
        votersByPollRef.current.set(pollId, voters)
      }
      if (voters.has(localIdentity)) return
      voters.add(localIdentity)

      setPolls((prev) =>
        prev.map((p) =>
          p.id === pollId
            ? {
                ...p,
                myVoteId: optionId,
                options: p.options.map((o) =>
                  o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
                ),
              }
            : p,
        ),
      )
      setActivePoll((prev) =>
        prev?.id === pollId
          ? {
              ...prev,
              myVoteId: optionId,
              options: prev.options.map((o) =>
                o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
              ),
            }
          : prev,
      )
      publish({ action: 'vote', pollId, optionId })
    },
    [room, publish],
  )

  const closePoll = useCallback(
    (pollId: string) => {
      setPolls((prev) => prev.map((p) => (p.id === pollId ? { ...p, isOpen: false } : p)))
      setActivePoll((prev) => (prev?.id === pollId ? { ...prev, isOpen: false } : prev))
      publish({ action: 'close', pollId })
    },
    [publish],
  )

  const publishResults = useCallback(
    (pollId: string) => {
      const poll = polls.find((p) => p.id === pollId)
      if (!poll) return
      publish({ action: 'results', poll })
    },
    [polls, publish],
  )

  return { activePoll, polls, submitVote, createPoll, closePoll, publishResults }
}
