import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import {
  LIVEKIT_DATA_TOPICS,
  encodeDataPacket,
  decodeDataPacket,
  type HandRaiseDataPacket,
} from '../sdk/protocol'
import { sortRaisedHands } from '../hooks/useLiveHandRaise'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'
import { HandRaiseButton } from '../components/primitives/HandRaiseButton'
import { LIVEKIT_STRINGS } from '../components/i18n'
import {
  playHandRaiseSound,
  resetNotificationAudioContext,
} from '../utils/notificationSound'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function makeParticipant(identity: string, name: string, options?: { isLocal?: boolean; metadata?: string }) {
  return {
    identity,
    name,
    isLocal: options?.isLocal ?? false,
    metadata: options?.metadata,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone) {
        return { trackSid: `TR_${identity}`, isMuted: true }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('Ordered conference hand-raise queue', () => {
  afterEach(() => {
    resetNotificationAudioContext()
    vi.unstubAllGlobals()
  })

  it('sorts raised hands FIFO, breaks ties deterministically, preserves earliest timestamp, and renumbers cleanly', () => {
    const sorted = sortRaisedHands([
      { identity: 'user_c', name: 'Carol', raisedAt: 300 },
      { identity: 'user_b', name: 'Bob', raisedAt: 200 },
      { identity: 'user_a', name: 'Alice', raisedAt: 200 }, // tie with Bob -> 'user_a' comes first
      { identity: 'user_c', name: 'Carol', raisedAt: 100 }, // duplicate with earlier timestamp -> becomes #1
      { identity: '   ', name: 'Invalid', raisedAt: 50 }, // ignored
    ])

    expect(sorted.map((h) => ({ id: h.identity, order: h.order, raisedAt: h.raisedAt }))).toEqual([
      { id: 'user_c', order: 1, raisedAt: 100 },
      { id: 'user_a', order: 2, raisedAt: 200 },
      { id: 'user_b', order: 3, raisedAt: 200 },
    ])

    // Removing #1 automatically renumbers #2 -> #1 and #3 -> #2
    const remaining = sortRaisedHands(sorted.filter((h) => h.identity !== 'user_c'))
    expect(remaining.map((h) => ({ id: h.identity, order: h.order }))).toEqual([
      { id: 'user_a', order: 1 },
      { id: 'user_b', order: 2 },
    ])
  })

  it('round-trips HandRaiseDataPacket on canonical hand_raise topic', () => {
    expect(LIVEKIT_DATA_TOPICS.handRaise).toBe('hand_raise')
    const packet: HandRaiseDataPacket = {
      type: 'hand_raise',
      action: 'sync_state',
      identity: 'user_h1',
      hands: [
        { identity: 'user_a', name: 'Alice', raisedAt: 1000 },
        { identity: 'user_b', name: 'Bob', raisedAt: 1500 },
      ],
    }
    expect(decodeDataPacket<HandRaiseDataPacket>(encodeDataPacket(packet))).toEqual(packet)
  })

  it('renders ParticipantTile hand badge without number for single hand and with #order when multiple are raised', () => {
    const alice = makeParticipant('user_a', 'Alice', { metadata: '{"role":"host"}' })

    const singleHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        isHandRaised: true,
        handRaiseOrder: 1,
        showHandRaiseOrder: false,
        locale: 'en',
      }),
    )
    expect(singleHtml).toContain('data-testid="lk-host-badge"')
    expect(singleHtml).toContain('data-testid="lk-hand-badge"')
    expect(singleHtml).not.toContain('data-testid="lk-hand-order"')
    expect(singleHtml).not.toContain('#1')

    const multiHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        isHandRaised: true,
        handRaiseOrder: 2,
        showHandRaiseOrder: true,
        locale: 'en',
      }),
    )
    expect(multiHtml).toContain('data-testid="lk-host-badge"')
    expect(multiHtml).toContain('data-testid="lk-hand-badge"')
    expect(multiHtml).toContain('data-testid="lk-hand-order"')
    expect(multiHtml).toContain('#2')
  })

  it('sorts ParticipantListSheet with raised hands first, shows numbers only when >1, and exposes host lower-hand button', () => {
    const bob = makeParticipant('user_b', 'Bob')
    const carol = makeParticipant('user_c', 'Carol')
    const alice = makeParticipant('user_a', 'Alice')

    // Single raised hand -> no #1 shown
    const singleSheet = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants: [bob, carol, alice],
        raisedHands: {
          user_a: { order: 1, raisedAt: 100 },
        },
        totalRaisedHands: 1,
        isHost: true,
        onLowerHand: vi.fn(),
        locale: 'en',
      }),
    )
    expect(singleSheet).toContain('data-testid="lk-hand-badge"')
    expect(singleSheet).not.toContain('data-testid="lk-hand-order"')
    expect(singleSheet).toContain('data-testid="lk-lower-hand-btn"')
    // Alice moved to top ahead of Bob
    expect(singleSheet.indexOf('Alice')).toBeLessThan(singleSheet.indexOf('Bob'))

    // Multiple raised hands -> FIFO order (Carol #1, Alice #2, then Bob)
    const multiSheet = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants: [bob, alice, carol],
        raisedHands: {
          user_c: { order: 1, raisedAt: 100 },
          user_a: { order: 2, raisedAt: 200 },
        },
        totalRaisedHands: 2,
        isHost: true,
        onLowerHand: vi.fn(),
        locale: 'en',
      }),
    )
    expect(multiSheet).toContain('#1')
    expect(multiSheet).toContain('#2')
    expect(multiSheet.indexOf('Carol')).toBeLessThan(multiSheet.indexOf('Alice'))
    expect(multiSheet.indexOf('Alice')).toBeLessThan(multiSheet.indexOf('Bob'))
  })

  it('renders HandRaiseButton order pill only when raised with multiple hands', () => {
    const notRaised = renderToStaticMarkup(
      React.createElement(HandRaiseButton, {
        isRaised: false,
        onToggle: () => {},
        queueOrder: 1,
        showQueueOrder: true,
        locale: 'en',
      }),
    )
    expect(notRaised).toContain('data-testid="lk-hand-raise-btn"')
    expect(notRaised).not.toContain('data-testid="lk-hand-btn-order"')

    const singleRaised = renderToStaticMarkup(
      React.createElement(HandRaiseButton, {
        isRaised: true,
        onToggle: () => {},
        queueOrder: 1,
        showQueueOrder: false,
        locale: 'en',
      }),
    )
    expect(singleRaised).not.toContain('data-testid="lk-hand-btn-order"')

    const multiRaised = renderToStaticMarkup(
      React.createElement(HandRaiseButton, {
        isRaised: true,
        onToggle: () => {},
        queueOrder: 3,
        showQueueOrder: true,
        locale: 'en',
      }),
    )
    expect(multiRaised).toContain('data-testid="lk-hand-btn-order"')
    expect(multiRaised).toContain('#3')
    expect(multiRaised).toContain('(#3)')
  })

  it('schedules distinct Web Audio tones for playHandRaiseSound and safely no-ops without AudioContext', () => {
    const oscs: Array<{ type: string; freqs: number[] }> = []
    class FakeAudioContext {
      currentTime = 0
      state = 'running'
      destination = {}
      createOscillator() {
        const entry = { type: 'sine', freqs: [] as number[] }
        oscs.push(entry)
        return {
          get type() {
            return entry.type
          },
          set type(val: string) {
            entry.type = val
          },
          frequency: { setValueAtTime: (f: number) => entry.freqs.push(f) },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }
      }
      resume = vi.fn(async () => {})
      close = vi.fn(async () => {})
    }

    vi.stubGlobal('window', { AudioContext: FakeAudioContext })
    playHandRaiseSound()
    expect(oscs).toHaveLength(2)
    expect(oscs.map((o) => o.freqs[0])).toEqual([659.25, 783.99])

    resetNotificationAudioContext()
    vi.stubGlobal('window', {})
    expect(() => playHandRaiseSound()).not.toThrow()
  })

  it('wires useLiveHandRaise cleanly into LiveConference & LiveAudioRoom with EN/AR parity and no removeAllListeners', () => {
    const hookSrc = readSrc('hooks/useLiveHandRaise.ts')
    expect(hookSrc).not.toContain('removeAllListeners(')
    expect(hookSrc).toContain('.off(')
    expect(hookSrc).toContain('RoomEvent.ParticipantDisconnected')
    expect(hookSrc).toContain('sync_request')
    expect(hookSrc).toContain('sync_state')

    const confSrc = readSrc('components/composite/LiveConference.tsx')
    expect(confSrc).toContain('useLiveHandRaise')
    expect(confSrc).toContain('enableHandRaise')
    expect(confSrc).toContain('showHandRaiseOrder = totalRaisedHands > 1')
    expect(confSrc).toContain('data-testid="lk-people-hand-badge"')
    expect(confSrc).toContain('lowerParticipantHand')

    const audioSrc = readSrc('components/composite/LiveAudioRoom.tsx')
    expect(audioSrc).toContain('useLiveHandRaise')
    expect(audioSrc).toContain('data-testid="lk-hand-badge"')
    expect(audioSrc).toContain('data-testid="lk-hand-order"')

    const keys = ['handRaised', 'raisedHands', 'lowerParticipantHand'] as const
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
    for (const k of keys) {
      expect(LIVEKIT_STRINGS.en[k].trim().length).toBeGreaterThan(0)
      expect(LIVEKIT_STRINGS.ar[k].trim().length).toBeGreaterThan(0)
    }
  })
})
