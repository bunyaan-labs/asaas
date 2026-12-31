import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { LIVEKIT_STRINGS } from '../components/i18n'
import { LIVEKIT_RESPONSIVE_CSS } from '../components/responsiveStyles'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')
const roomClientViewPath = path.resolve(
  __dirname,
  '../../../../dev/livekit-demo/src/app/(frontend)/rooms/[slug]/RoomClientView.tsx',
)

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function makeMockParticipant(options: {
  identity?: string
  name?: string
  isLocal?: boolean
  cameraPub?: {
    isMuted: boolean
    trackSid?: string
    videoTrack?: any
    track?: any
  }
  audioPub?: { isMuted: boolean }
}) {
  return {
    identity: options.identity ?? 'u1',
    name: options.name ?? 'Alice',
    isLocal: options.isLocal ?? true,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Camera) return options.cameraPub
      if (source === Track.Source.Microphone) return options.audioPub
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('LiveKit mobile toolbar, camera rendering, and audio playback fixes', () => {
  it('never calls room.removeAllListeners() in provider or hooks', () => {
    const files = [
      'components/primitives/LiveRoomProvider.tsx',
      'hooks/useLiveRoom.ts',
      'hooks/useLiveParticipants.ts',
      'hooks/useLiveMedia.ts',
      'components/primitives/RoomAudioRenderer.tsx',
      'components/primitives/ParticipantTile.tsx',
      'components/primitives/ScreenShareView.tsx',
    ]

    for (const file of files) {
      const content = stripComments(readSrc(file))
      expect(content, `${file} must not wipe child listeners`).not.toContain('removeAllListeners(')
      expect(content, `${file} should clean up listeners with .off(`).toContain('.off(')
    }

    const provider = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(provider).toContain('onConnectedRef')
    expect(provider).toContain('onDisconnectedRef')
    expect(provider).toContain('onErrorRef')
    expect(provider).toContain('room.startAudio()')
  })

  it('keeps remote audio elements active and unlocks autoplay via gesture + fallback button', () => {
    const renderer = readSrc('components/primitives/RoomAudioRenderer.tsx')
    expect(renderer).not.toMatch(/display:\s*['"]none['"]/)
    expect(renderer).toContain('el.autoplay = true')
    expect(renderer).toContain('el.muted = false')
    expect(renderer).toContain('el.volume = 1')
    expect(renderer).toContain("el.setAttribute('playsinline', 'true')")
    expect(renderer).toContain("el.setAttribute('webkit-playsinline', 'true')")
    expect(renderer).toContain('room.startAudio()')
    expect(renderer).toContain('RoomEvent.AudioPlaybackStatusChanged')
    expect(renderer).toContain('room.canPlaybackAudio')
    expect(renderer).toContain('data-testid="lk-enable-audio-btn"')
    expect(renderer).toContain('RoomEvent.TrackUnmuted')
    expect(renderer).toContain('RoomEvent.Reconnected')
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
      expect(renderer).toContain(`'${ev}'`)
    }
  })

  it('subscribes to local and remote track events and uses immutable snapshots in video views', () => {
    const requiredEvents = [
      'ParticipantEvent.TrackMuted',
      'ParticipantEvent.TrackUnmuted',
      'ParticipantEvent.TrackPublished',
      'ParticipantEvent.TrackUnpublished',
      'ParticipantEvent.TrackSubscribed',
      'ParticipantEvent.TrackUnsubscribed',
      'ParticipantEvent.LocalTrackPublished',
      'ParticipantEvent.LocalTrackUnpublished',
      'ParticipantEvent.LocalTrackSubscribed',
    ]

    for (const file of [
      'components/primitives/ParticipantTile.tsx',
      'components/primitives/ScreenShareView.tsx',
    ]) {
      const content = readSrc(file)
      for (const ev of requiredEvents) {
        expect(content, `${file} missing ${ev}`).toContain(ev)
      }
      expect(content).toContain('videoTrack:')
    }

    const tile = readSrc('components/primitives/ParticipantTile.tsx')
    expect(tile).toContain('audioPub ? audioPub.isMuted : true')

    const videoView = readSrc('components/primitives/VideoTrackView.tsx')
    expect(videoView).toContain('el.muted = true')
    expect(videoView).toContain('el.playsInline = true')
    expect(videoView).toContain('el.autoplay = true')
    expect(videoView).toContain("el.setAttribute('playsinline', 'true')")
    expect(videoView).toContain("el.setAttribute('webkit-playsinline', 'true')")
    expect(videoView).toContain("display: 'block'")
    expect(videoView).toContain('el.play?.()')
  })

  it('renders ParticipantTile video only when unmuted track exists and defaults mic to muted', () => {
    const noTracks = makeMockParticipant({ identity: 'u1', name: 'Alice' })
    const noTracksHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, { participant: noTracks, locale: 'en' }),
    )
    expect(noTracksHtml).not.toContain('<video')
    expect(noTracksHtml).toContain('data-icon="audio-off"')

    const mutedCam = makeMockParticipant({
      identity: 'u2',
      name: 'Bob',
      cameraPub: { isMuted: true, trackSid: 'TR_muted', videoTrack: { sid: 'TR_muted' } },
      audioPub: { isMuted: false },
    })
    const mutedCamHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, { participant: mutedCam, locale: 'en' }),
    )
    expect(mutedCamHtml).not.toContain('<video')
    expect(mutedCamHtml).toContain('data-icon="audio-on"')

    const activeCam = makeMockParticipant({
      identity: 'u3',
      name: 'Carol',
      cameraPub: {
        isMuted: false,
        trackSid: 'TR_live',
        videoTrack: { sid: 'TR_live', attach: vi.fn(), detach: vi.fn() },
      },
      audioPub: { isMuted: false },
    })
    const activeCamHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, { participant: activeCam, locale: 'en' }),
    )
    expect(activeCamHtml).toContain('<video')
    expect(activeCamHtml).toContain('playsInline')
    expect(activeCamHtml).toContain('muted')
  })

  it('hardens mobile media toggles, control bar stacking, and composite error banners', () => {
    const hook = readSrc('hooks/useLiveMedia.ts')
    expect(hook).toContain('micPendingRef')
    expect(hook).toContain('cameraPendingRef')
    expect(hook).toContain('sharePendingRef')
    expect(hook).toContain('ConnectionState.Disconnected')
    expect(hook).toContain('ConnectionState.Connecting')
    expect(hook).toContain('room.startAudio()')
    expect(hook).toContain('try {')
    expect(hook).toContain('catch (err)')
    expect(hook).toContain('setMediaError')

    for (const [file, flag] of [
      ['components/primitives/MicToggle.tsx', 'isTogglingMic'],
      ['components/primitives/CameraToggle.tsx', 'isTogglingCamera'],
      ['components/primitives/ScreenShareToggle.tsx', 'isTogglingScreenShare'],
    ] as const) {
      const content = readSrc(file)
      expect(content).toContain(`disabled={${flag}}`)
      expect(content).toContain(`aria-busy={${flag}}`)
      expect(content).toContain("touchAction: 'manipulation'")
      expect(content).toContain("WebkitTapHighlightColor: 'transparent'")
    }

    const controlBar = readSrc('components/primitives/ControlBar.tsx')
    expect(controlBar).toContain("position: 'relative'")
    expect(controlBar).toContain('zIndex: 20')
    expect(controlBar).toContain("pointerEvents: 'auto'")

    expect(LIVEKIT_RESPONSIVE_CSS).toContain('touch-action: manipulation;')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('width: 42px !important;')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('height: 42px !important;')

    for (const composite of [
      'components/composite/LiveConference.tsx',
      'components/composite/LiveStreamStudio.tsx',
      'components/composite/LiveAudioRoom.tsx',
    ]) {
      const content = readSrc(composite)
      expect(content, `${composite} missing status banner`).toContain('data-testid="lk-status-banner"')
      expect(content).toContain('mediaError')
      expect(content).toContain('connectionState')
      expect(content).toContain('env(safe-area-inset-bottom, 0px)')
    }

    const roomClientView = fs.readFileSync(roomClientViewPath, 'utf8')
    expect(roomClientView).toContain('relative z-[60]')
    expect(roomClientView).not.toContain('dev/livekit-demo/.env')
  })

  it('includes EN/AR i18n strings for audio unlock and connection/media errors', () => {
    const keys = [
      'enableAudio',
      'connecting',
      'reconnecting',
      'disconnected',
      'httpsRequired',
      'mediaPermissionDenied',
      'roomNotConnected',
    ] as const

    for (const key of keys) {
      expect(LIVEKIT_STRINGS.en[key]).toBeTruthy()
      expect(LIVEKIT_STRINGS.ar[key]).toBeTruthy()
    }
    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
  })
})
