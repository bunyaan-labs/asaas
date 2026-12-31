import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { hasActiveScreenShare, findActiveScreenSharer } from '../utils/screenShare'
import { ScreenShareView } from '../components/primitives/ScreenShareView'
import { LIVEKIT_STRINGS } from '../components/i18n'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function makeParticipant(options: {
  identity: string
  name: string
  isLocal?: boolean
  screenPub?: {
    isMuted?: boolean
    trackSid?: string
    isSubscribed?: boolean
    videoTrack?: any
    track?: any
    setSubscribed?: (s: boolean) => void
  }
}) {
  return {
    identity: options.identity,
    name: options.name,
    isLocal: options.isLocal ?? false,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.ScreenShare) return options.screenPub
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('Screen share reliability (desktop host preview/sharing & mobile background handling)', () => {
  it('detects active local/remote screen shares accurately and ignores muted or ended tracks', () => {
    const idleLocal = makeParticipant({ identity: 'host', name: 'Host', isLocal: true })
    const endedLocal = makeParticipant({
      identity: 'host',
      name: 'Host',
      isLocal: true,
      screenPub: {
        isMuted: false,
        videoTrack: { sid: 'tr_end', mediaStreamTrack: { readyState: 'ended' } },
      },
    })
    const mutedLocal = makeParticipant({
      identity: 'host',
      name: 'Host',
      isLocal: true,
      screenPub: {
        isMuted: true,
        videoTrack: { sid: 'tr_muted', mediaStreamTrack: { readyState: 'live' } },
      },
    })
    const liveLocal = makeParticipant({
      identity: 'host',
      name: 'Host',
      isLocal: true,
      screenPub: {
        isMuted: false,
        videoTrack: { sid: 'tr_live', mediaStreamTrack: { readyState: 'live' } },
      },
    })
    const remoteMuted = makeParticipant({
      identity: 'p1',
      name: 'Bob',
      isLocal: false,
      screenPub: { isMuted: true },
    })
    const remoteUnmuted = makeParticipant({
      identity: 'p2',
      name: 'Alice',
      isLocal: false,
      screenPub: { isMuted: false, isSubscribed: false },
    })

    expect(hasActiveScreenShare(idleLocal)).toBe(false)
    expect(hasActiveScreenShare(endedLocal)).toBe(false)
    expect(hasActiveScreenShare(mutedLocal)).toBe(false)
    expect(hasActiveScreenShare(liveLocal)).toBe(true)
    expect(hasActiveScreenShare(remoteMuted)).toBe(false)
    expect(hasActiveScreenShare(remoteUnmuted)).toBe(true)

    expect(findActiveScreenSharer([remoteMuted], idleLocal)).toBeNull()
    expect(findActiveScreenSharer([remoteMuted], endedLocal)).toBeNull()
    // Host sees their own local share when no remote is sharing
    expect(findActiveScreenSharer([remoteMuted], liveLocal)).toBe(liveLocal)
    // Remote active share takes priority over local
    expect(findActiveScreenSharer([remoteMuted, remoteUnmuted], liveLocal)).toBe(remoteUnmuted)
  })

  it('renders ScreenShareView for local preview, remote video, loading state, and hides when inactive', () => {
    const idle = makeParticipant({ identity: 'u0', name: 'Idle' })
    expect(
      renderToStaticMarkup(React.createElement(ScreenShareView, { participant: idle, locale: 'en' })),
    ).toBe('')

    const localSharing = makeParticipant({
      identity: 'host',
      name: 'Host',
      isLocal: true,
      screenPub: {
        isMuted: false,
        trackSid: 'TR_LOCAL_SS',
        videoTrack: { sid: 'TR_LOCAL_SS', mediaStreamTrack: { readyState: 'live' } },
      },
    })
    const localHtml = renderToStaticMarkup(
      React.createElement(ScreenShareView, {
        participant: localSharing,
        locale: 'en',
        onStopSharing: vi.fn(),
      }),
    )
    expect(localHtml).toContain('data-testid="lk-screenshare-view"')
    expect(localHtml).toContain('<video')
    expect(localHtml).toContain('You are sharing your screen')
    expect(localHtml).toContain('data-testid="lk-screenshare-toggle-preview"')
    expect(localHtml).toContain('data-testid="lk-screenshare-stop-btn"')
    expect(localHtml).not.toContain('background-color:#000')

    const remoteSubscribed = makeParticipant({
      identity: 'alice',
      name: 'Alice',
      isLocal: false,
      screenPub: {
        isMuted: false,
        trackSid: 'TR_REMOTE_SS',
        isSubscribed: true,
        videoTrack: { sid: 'TR_REMOTE_SS' },
      },
    })
    const remoteHtml = renderToStaticMarkup(
      React.createElement(ScreenShareView, { participant: remoteSubscribed, locale: 'en' }),
    )
    expect(remoteHtml).toContain('data-testid="lk-screenshare-view"')
    expect(remoteHtml).toContain('<video')
    expect(remoteHtml).toContain('Alice is sharing screen')

    const remoteLoading = makeParticipant({
      identity: 'carol',
      name: 'Carol',
      isLocal: false,
      screenPub: {
        isMuted: false,
        isSubscribed: false,
      },
    })
    const loadingHtml = renderToStaticMarkup(
      React.createElement(ScreenShareView, { participant: remoteLoading, locale: 'en' }),
    )
    expect(loadingHtml).toContain('data-testid="lk-screenshare-view"')
    expect(loadingHtml).toContain('data-testid="lk-screenshare-loading"')
    expect(loadingHtml).toContain('Connecting to shared screen…')
    expect(loadingHtml).not.toContain('<video')
  })

  it('wires Room options, subscription sweep, vp8 non-simulcast screen share, video retries, and composites', () => {
    const provider = readSrc('components/primitives/LiveRoomProvider.tsx')
    expect(provider).toContain('adaptiveStream: true')
    expect(provider).toContain('dynacast: true')
    expect(provider).toContain('disconnectOnPageLeave: false')
    expect(provider).toContain('setSubscribed(true)')
    expect(provider).toContain('RoomEvent.TrackPublished')
    expect(provider).toContain('RoomEvent.TrackUnpublished')

    const participantsHook = readSrc('hooks/useLiveParticipants.ts')
    expect(participantsHook).toContain('RoomEvent.LocalTrackSubscribed')
    expect(participantsHook).toContain('RoomEvent.TrackStreamStateChanged')
    expect(participantsHook).toContain('RoomEvent.TrackSubscriptionFailed')

    const mediaHook = readSrc('hooks/useLiveMedia.ts')
    expect(mediaHook).toContain('ScreenSharePresets')
    expect(mediaHook).toContain("contentHint: 'detail'")
    expect(mediaHook).toContain("videoCodec: 'vp8'")
    expect(mediaHook).toContain('simulcast: false')
    expect(mediaHook).toContain('backupCodec: false')
    expect(mediaHook).toContain('screenInterruptedInBackgroundRef')
    expect(mediaHook).toContain("unpublishTrack(currentScreen, true)")

    const videoView = readSrc('components/primitives/VideoTrackView.tsx')
    expect(videoView).toContain("'loadedmetadata'")
    expect(videoView).toContain("'canplay'")
    expect(videoView).toContain("'unmute'")
    expect(videoView).toContain("'visibilitychange'")

    const screenView = readSrc('components/primitives/ScreenShareView.tsx')
    expect(screenView).toContain('ParticipantEvent.TrackStreamStateChanged')
    expect(screenView).toContain('screenPub.setSubscribed(true)')
    expect(screenView).not.toContain('#000')

    for (const rel of [
      'components/composite/LiveConference.tsx',
      'components/composite/LiveStreamStudio.tsx',
    ]) {
      const src = readSrc(rel)
      expect(src, `${rel} should use findActiveScreenSharer`).toContain('findActiveScreenSharer')
      expect(src, `${rel} should render ScreenShare`).toContain('<ScreenShare')
      expect(src, `${rel} should pass onStopSharing`).toContain('onStopSharing=')
    }
  })

  it('maintains EN/AR i18n parity for all new screen-share strings', () => {
    const keys = [
      'sharingScreen',
      'youAreSharingScreen',
      'connectingScreenShare',
      'hidePreview',
      'showPreview',
      'screenSharePreviewHidden',
      'screenShareStoppedInBackground',
    ] as const

    expect(Object.keys(LIVEKIT_STRINGS.ar).sort()).toEqual(Object.keys(LIVEKIT_STRINGS.en).sort())
    for (const key of keys) {
      expect(LIVEKIT_STRINGS.en[key].trim().length).toBeGreaterThan(0)
      expect(LIVEKIT_STRINGS.ar[key].trim().length).toBeGreaterThan(0)
    }
  })
})
