import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'
import { ReactionOverlay } from '../components/primitives/ReactionOverlay'
import { LiveConference } from '../components/composite/LiveConference'
import { LIVEKIT_RESPONSIVE_CSS } from '../components/responsiveStyles'
import { LIVEKIT_STRINGS } from '../components/i18n'
import {
  LIVEKIT_DATA_TOPICS,
  decodeDataPacket,
  encodeDataPacket,
  type ReactionDataPacket,
} from '../sdk/protocol'
import {
  playReactionSound,
  resetNotificationAudioContext,
} from '../utils/notificationSound'
import { LIVEKIT_REACTIONS } from '../hooks/useLiveReactions'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function makeParticipant(options: {
  identity: string
  name: string
  isLocal?: boolean
  metadata?: string
}) {
  return {
    identity: options.identity,
    name: options.name,
    isLocal: options.isLocal ?? false,
    metadata: options.metadata,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone) {
        return { trackSid: `TR_${options.identity}`, isMuted: true }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('Mobile host badge & real-time participant reactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetNotificationAudioContext()
  })

  afterEach(() => {
    vi.useRealTimers()
    resetNotificationAudioContext()
    vi.unstubAllGlobals()
  })

  it('adds compact mobile and filmstrip CSS classes for the Host badge', () => {
    const host = makeParticipant({
      identity: 'user_h1',
      name: 'Admin',
      isLocal: true,
      metadata: '{"role":"host"}',
    })

    const tileHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, { participant: host, locale: 'en' }),
    )
    expect(tileHtml).toContain('class="lk-host-badge"')
    expect(tileHtml).toContain('data-testid="lk-host-badge"')

    const listHtml = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants: [host],
        isHost: true,
        hostId: 'h1',
        locale: 'en',
      }),
    )
    expect(listHtml).toContain('class="lk-host-badge-inline"')

    expect(LIVEKIT_RESPONSIVE_CSS).toContain('.lk-conference-filmstrip .lk-host-badge')
    expect(LIVEKIT_RESPONSIVE_CSS).toMatch(/@media \(max-width: 639px\)[\s\S]*\.lk-host-badge/)
    expect(LIVEKIT_RESPONSIVE_CSS).toMatch(/@media \(max-width: 639px\)[\s\S]*\.lk-host-badge-inline/)
  })

  it('round-trips ReactionDataPacket over canonical reaction topic', () => {
    const packet: ReactionDataPacket = {
      type: 'reaction',
      id: 'rx_1',
      emoji: '👍',
      senderIdentity: 'user_a',
      senderName: 'Sara',
      timestamp: 1735600000000,
    }
    expect(LIVEKIT_DATA_TOPICS.reaction).toBe('reaction')
    const decoded = decodeDataPacket<ReactionDataPacket>(encodeDataPacket(packet))
    expect(decoded).toEqual(packet)
  })

  it('plays distinct Web Audio sound effects per reaction emoji and enforces cooldown', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1000)

    const oscillators: Array<{ type: string; freq: number }> = []
    class MockAudioContext {
      state = 'running'
      currentTime = 0
      destination = {}
      resume = vi.fn().mockResolvedValue(undefined)
      close = vi.fn().mockResolvedValue(undefined)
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
      createOscillator() {
        const entry = { type: 'sine', freq: 0 }
        oscillators.push(entry)
        return {
          set type(v: string) {
            entry.type = v
          },
          get type() {
            return entry.type
          },
          frequency: {
            setValueAtTime: (freq: number) => {
              entry.freq = freq
            },
          },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
      }
    }

    vi.stubGlobal('window', { AudioContext: MockAudioContext })

    const results: Record<string, Array<{ type: string; freq: number }>> = {}
    for (const item of LIVEKIT_REACTIONS) {
      playReactionSound(item.emoji)
      results[item.emoji] = oscillators.splice(0)
      // Rapid duplicate within 120ms cooldown is ignored
      playReactionSound(item.emoji)
      expect(oscillators).toHaveLength(0)
      vi.advanceTimersByTime(150)
    }

    expect(results['👍'].map((o) => o.freq)).toEqual([520, 780])
    expect(results['❤️'].map((o) => o.freq)).toEqual([587.33, 880])
    expect(results['👏']).toHaveLength(3)
    expect(results['🎉']).toHaveLength(4)
    expect(results['😂'].map((o) => o.freq)).toEqual([660, 784, 660])
    expect(results['🔥'].map((o) => o.freq)).toEqual([493.88, 739.99])

    // Safe no-op without AudioContext
    resetNotificationAudioContext()
    vi.stubGlobal('window', {})
    expect(() => playReactionSound('👍')).not.toThrow()
  })

  it('renders floating ReactionOverlay with sender pill, lane positioning, and tile badge', () => {
    const overlayHtml = renderToStaticMarkup(
      React.createElement(ReactionOverlay, {
        reactions: [
          { id: 'r1', emoji: '🎉', sender: 'Sara', lanePercent: 32, swayPx: -14 },
        ],
      }),
    )
    expect(overlayHtml).toContain('data-testid="lk-reaction-overlay"')
    expect(overlayHtml).toContain('class="lk-floating-reaction"')
    expect(overlayHtml).toContain('🎉')
    expect(overlayHtml).toContain('Sara')
    expect(overlayHtml).toContain('left:32%')
    expect(overlayHtml).toContain('--lk-sway:-14px')

    const alice = makeParticipant({ identity: 'user_alice', name: 'Alice' })
    const tileWithRx = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        activeReaction: { id: 'rx_9', emoji: '❤️' },
        locale: 'en',
      }),
    )
    expect(tileWithRx).toContain('data-testid="lk-tile-reaction"')
    expect(tileWithRx).toContain('❤️')

    const tileWithoutRx = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: alice,
        activeReaction: null,
        locale: 'en',
      }),
    )
    expect(tileWithoutRx).not.toContain('data-testid="lk-tile-reaction"')

    expect(LIVEKIT_RESPONSIVE_CSS).toContain('@keyframes lk-reaction-float')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('@keyframes lk-tile-reaction-pop')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('prefers-reduced-motion: reduce')
  })

  it('wires reactions into LiveConference (hidden in waiting room) and keeps EN/AR i18n synced', () => {
    const activeHtml = renderToStaticMarkup(
      React.createElement(LiveConference, {
        slug: 'team-sync',
        token: 'tok',
        serverUrl: 'wss://lk.example.com',
        locale: 'en',
      }),
    )
    expect(activeHtml).toContain('data-testid="lk-reactions-btn"')
    expect(activeHtml).toContain('data-testid="lk-reaction-overlay"')

    const waitingHtml = renderToStaticMarkup(
      React.createElement(LiveConference, {
        slug: 'team-sync',
        token: 'tok',
        serverUrl: 'wss://lk.example.com',
        inWaitingRoom: true,
        locale: 'en',
      }),
    )
    expect(waitingHtml).not.toContain('data-testid="lk-reactions-btn"')
    expect(waitingHtml).not.toContain('data-testid="lk-reaction-overlay"')

    const streamSrc = readSrc('components/composite/LiveStreamPlayer.tsx')
    expect(streamSrc).toContain('useLiveReactions')
    expect(streamSrc).toContain('LIVEKIT_REACTIONS')

    expect(LIVEKIT_STRINGS.en.reactions).toBe('Reactions')
    expect(LIVEKIT_STRINGS.ar.reactions).toBe('تفاعلات')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
