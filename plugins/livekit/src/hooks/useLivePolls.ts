'use client'
import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { RoomEvent } from 'livekit-client'
import { LiveRoomContext } from '../components/primitives/LiveRoomProvider'
import { useLiveKitClient } from '../components/primitives/LiveKitClientProvider'
import { decodeDataPacket, encodeDataPacket, LIVEKIT_DATA_TOPICS } from '../sdk/protocol'

const POLL_TOPIC = LIVEKIT_DATA_TOPICS.poll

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
  const roomSlug = ctx?.roomSlug ?? ''
  const client = useLiveKitClient()

  const [polls, setPolls] = useState<Poll[]>([])
  const [activePoll, setActivePoll] = useState<Poll | null>(null)
  const votersByPollRef = useRef<Map<string, Set<string>>>(new Map())

  const publishVote = useCallback(
    (pollId: string, optionId: string) => {
      if (!room?.localParticipant) return
      const payload = encodeDataPacket({ type: 'poll', action: 'vote', pollId, optionId })
      void room.localParticipant.publishData(payload, { reliable: true, topic: POLL_TOPIC })
    },
    [room],
  )

  const broadcastHostAction = useCallback(
    (data: Record<string, unknown>) => {
      if (!roomSlug) return
      void client
        .broadcastData(roomSlug, { topic: POLL_TOPIC, data: { type: 'poll', ...data } })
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
      if (topic && topic !== POLL_TOPIC) return
      const data = decodeDataPacket<{
        type?: string
        action?: string
        poll?: Poll
        pollId?: string
        optionId?: string
      }>(payload)
      if (!data || data.type !== 'poll') return

      switch (data.action) {
        case 'create':
          // Only honor server-originated poll creation (`!participant`)
          if (participant || !data.poll) return
          setPolls((prev) =>
            prev.some((p) => p.id === data.poll!.id) ? prev : [...prev, data.poll!],
          )
          setActivePoll(data.poll!)
          break
        case 'vote':
          if (data.pollId && data.optionId) {
            const voterId = participant?.identity ?? 'unknown'
            let voters = votersByPollRef.current.get(data.pollId)
            if (!voters) {
              voters = new Set()
              votersByPollRef.current.set(data.pollId, voters)
            }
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
          if (participant) return
          setPolls((prev) =>
            prev.map((p) => (p.id === data.pollId ? { ...p, isOpen: false } : p)),
          )
          setActivePoll((prev) => {
            if (!prev || prev.id !== data.pollId) return prev
            return { ...prev, isOpen: false }
          })
          break
        case 'results':
          if (participant || !data.poll) return
          setPolls((prev) =>
            prev.some((p) => p.id === data.poll!.id)
              ? prev.map((p) => (p.id === data.poll!.id ? { ...data.poll!, myVoteId: p.myVoteId } : p))
              : [...prev, data.poll!],
          )
          setActivePoll((prev) =>
            prev?.id === data.poll!.id
              ? { ...data.poll!, myVoteId: prev.myVoteId }
              : data.poll!,
          )
          break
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
      broadcastHostAction({ action: 'create', poll })
    },
    [broadcastHostAction],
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
      publishVote(pollId, optionId)
    },
    [room, publishVote],
  )

  const closePoll = useCallback(
    (pollId: string) => {
      setPolls((prev) => prev.map((p) => (p.id === pollId ? { ...p, isOpen: false } : p)))
      setActivePoll((prev) => (prev?.id === pollId ? { ...prev, isOpen: false } : prev))
      broadcastHostAction({ action: 'close', pollId })
    },
    [broadcastHostAction],
  )

  const publishResults = useCallback(
    (pollId: string) => {
      const poll = polls.find((p) => p.id === pollId)
      if (!poll) return
      broadcastHostAction({ action: 'results', poll })
    },
    [polls, broadcastHostAction],
  )

  return { activePoll, polls, submitVote, createPoll, closePoll, publishResults }
}
