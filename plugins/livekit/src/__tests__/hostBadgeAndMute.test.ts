import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { livekitPlugin } from '../index'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'
import {
  getParticipantRoleFromMetadata,
  isHostParticipant,
} from '../utils/participantRole'
import { LIVEKIT_STRINGS } from '../components/i18n'

function decodeJwtPayload(token: string): Record<string, any> {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
}

function makeParticipant(options: {
  identity: string
  name: string
  isLocal?: boolean
  metadata?: string
  audioTrackSid?: string
  isAudioMuted?: boolean
}) {
  return {
    identity: options.identity,
    name: options.name,
    isLocal: options.isLocal ?? false,
    metadata: options.metadata,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone && options.audioTrackSid) {
        return {
          trackSid: options.audioTrackSid,
          isMuted: options.isAudioMuted ?? false,
        }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('LiveKit host badge and host mute controls', () => {
  it('stamps server-authoritative role in token metadata and locks canUpdateOwnMetadata for non-hosts', async () => {
    const pluginCfg = await livekitPlugin({
      serverUrl: 'wss://host.livekit.cloud',
      apiKey: 'lk_key',
      apiSecret: 'lk_secret_0123456789abcdef',
      globals: { liveKitSettings: false },
    })({ collections: [], globals: [], endpoints: [] } as any)

    const tokenEp = (pluginCfg.endpoints ?? []).find(
      (e) => e.method === 'post' && e.path === '/livekit/token',
    )!

    const roomDoc = {
      id: 'room_1',
      slug: 'standup',
      livekitRoomName: 'lk_standup',
      roomType: 'conference',
      status: 'live',
      access: 'public',
      host: 'host_user',
    }
    const payload = {
      config: pluginCfg,
      find: vi.fn().mockResolvedValue({ docs: [roomDoc] }),
      create: vi.fn().mockResolvedValue({}),
    }

    // Regular participant trying to spoof metadata.role = 'host'
    const guestRes = await tokenEp.handler({
      payload,
      user: { id: 'member_1', role: 'member', name: 'Guest' },
      headers: new Headers(),
      json: async () => ({
        roomSlug: 'standup',
        metadata: { role: 'host', custom: 'ok' },
      }),
    } as any)
    expect(guestRes.status).toBe(200)
    const guestClaims = decodeJwtPayload((await guestRes.json()).token)
    expect(JSON.parse(guestClaims.metadata)).toEqual({ custom: 'ok', role: 'participant' })
    expect(guestClaims.video.canUpdateOwnMetadata).toBe(false)

    // Host receives role: 'host' and retains canUpdateOwnMetadata: true
    const hostRes = await tokenEp.handler({
      payload,
      user: { id: 'host_user', role: 'admin', name: 'Admin' },
      headers: new Headers(),
      json: async () => ({ roomSlug: 'standup' }),
    } as any)
    expect(hostRes.status).toBe(200)
    const hostClaims = decodeJwtPayload((await hostRes.json()).token)
    expect(JSON.parse(hostClaims.metadata)).toEqual({ role: 'host' })
    expect(hostClaims.video.canUpdateOwnMetadata).toBe(true)
  })

  it('resolves host status via local flag, hostId, or server metadata', () => {
    expect(getParticipantRoleFromMetadata('{"role":"host"}')).toBe('host')
    expect(getParticipantRoleFromMetadata('invalid-json')).toBeNull()
    expect(isHostParticipant({ identity: 'user_h1' }, { hostId: 'h1' })).toBe(true)
    expect(isHostParticipant({ identity: 'user_p1', metadata: '{"role":"host"}' })).toBe(true)
    expect(isHostParticipant({ identity: 'user_p1', isLocal: true }, { isLocalHost: true })).toBe(true)
    expect(isHostParticipant({ identity: 'user_p1', metadata: '{"role":"participant"}' }, { hostId: 'h1' })).toBe(false)
  })

  it('shows Host badge to everyone and quick mute button only to host on unmuted remote tiles', () => {
    const hostParticipant = makeParticipant({
      identity: 'user_h1',
      name: 'Admin',
      metadata: '{"role":"host"}',
      audioTrackSid: 'TR_host_mic',
      isAudioMuted: false,
    })
    const guestParticipant = makeParticipant({
      identity: 'user_g1',
      name: 'Sara',
      metadata: '{"role":"participant"}',
      audioTrackSid: 'TR_guest_mic',
      isAudioMuted: false,
    })
    const mutedGuest = makeParticipant({
      identity: 'user_g2',
      name: 'Omar',
      metadata: '{"role":"participant"}',
      audioTrackSid: 'TR_guest2_mic',
      isAudioMuted: true,
    })

    // Non-host sees Host badge on admin tile and NO mute button
    const guestViewingHost = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: hostParticipant,
        canMute: false,
        onMute: vi.fn(),
        locale: 'en',
      }),
    )
    expect(guestViewingHost).toContain('data-testid="lk-host-badge"')
    expect(guestViewingHost).toContain('Host')
    expect(guestViewingHost).not.toContain('data-testid="lk-tile-mute-btn"')

    // Host sees mute button on unmuted guest tile, not on already-muted guest tile
    const hostViewingUnmuted = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: guestParticipant,
        canMute: true,
        onMute: vi.fn(),
        locale: 'en',
      }),
    )
    expect(hostViewingUnmuted).not.toContain('data-testid="lk-host-badge"')
    expect(hostViewingUnmuted).toContain('data-testid="lk-tile-mute-btn"')

    const hostViewingMuted = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: mutedGuest,
        canMute: true,
        onMute: vi.fn(),
        locale: 'en',
      }),
    )
    expect(hostViewingMuted).not.toContain('data-testid="lk-tile-mute-btn"')
  })

  it('shows Host badge and conditional Mute controls in ParticipantListSheet', () => {
    const participants = [
      makeParticipant({
        identity: 'user_h1',
        name: 'Admin',
        isLocal: true,
        metadata: '{"role":"host"}',
        audioTrackSid: 'TR_h',
        isAudioMuted: false,
      }),
      makeParticipant({
        identity: 'user_g1',
        name: 'Sara',
        metadata: '{"role":"participant"}',
        audioTrackSid: 'TR_g1',
        isAudioMuted: false,
      }),
      makeParticipant({
        identity: 'user_g2',
        name: 'Omar',
        metadata: '{"role":"participant"}',
        audioTrackSid: 'TR_g2',
        isAudioMuted: true,
      }),
    ]

    const hostHtml = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants,
        isHost: true,
        hostId: 'h1',
        onMute: vi.fn(),
        locale: 'en',
      }),
    )
    expect(hostHtml).toContain('data-testid="lk-host-badge"')
    expect(hostHtml).toContain('Mute participant (Sara)')
    expect(hostHtml).toContain('disabled=""')

    const guestHtml = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants: participants.map((p) => ({ ...p, isLocal: p.identity === 'user_g1' })),
        isHost: false,
        hostId: 'h1',
        onMute: vi.fn(),
        locale: 'en',
      }),
    )
    expect(guestHtml).toContain('data-testid="lk-host-badge"')
    expect(guestHtml).not.toContain('Mute participant')

    expect(LIVEKIT_STRINGS.en.host).toBe('Host')
    expect(LIVEKIT_STRINGS.ar.host).toBe('المضيف')
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
